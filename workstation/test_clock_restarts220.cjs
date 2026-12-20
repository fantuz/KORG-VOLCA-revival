// Matched interrupted rehearsals, not a replacement for test_long_ui.cjs.
// node workstation/test_clock_restarts220.cjs previous.html studio.html [--smoke]
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {createHash}=require('node:crypto')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./project')
require('./benchmark')
require('./long_rehearsal')

const order=process.env.CONTROL_ORDER||'forward'
const smoke=process.argv.includes('--smoke')
const pauseStudy=process.argv.includes('--pause-study')
const files=process.argv.slice(2).filter(x=>!['--smoke','--pause-study'].includes(x))
const editions=['2.19','2.20']
// Each host sees both editions, scores and prior actions. Rotate which
// action occurs first. Each run starts with a separate muted browser.
const conditions=[[0,'reference'],[1,'reference'],[1,'dense'],[0,'dense']]
  .flatMap(([index,workload],i)=>[i%2===1,i%2===0].map(cancel=>[index,workload,cancel]))
assert.ok(['forward','reverse'].includes(order))
if(pauseStudy){
  // A test-only wait after the canceled run closes. Both arms use the same
  // dense 2.20 rehearsal, recorder and timeout. Balance first and last.
  const delays=order==='reverse'?[1500,0,0,1500]:[0,1500,1500,0]
  conditions.splice(0,conditions.length,...delays.map(ms=>[1,'dense',true,ms]))
}else if(order==='reverse')conditions.reverse()
assert.equal(files.length,2,'Supply the 2.19 and 2.20 editors in that order')
const hashes=files.map(file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex'))
assert.equal(hashes[0],'a640209cf7befd234e6afe5eee69a83eeafb8690ceba8fe0730d0c9c328add75')

// Same observer, clock poll, cancellation point and unmodified recorder for
// both versions. In particular, cancel before shortening the smoke score.
function observe(){
  const stamp=()=>Math.round(performance.now()*1000)/1000
  const history=window.tcHistory={contexts:[],starts:[],midiRequests:0}
  Object.defineProperty(navigator,'requestMIDIAccess',{value(){
    history.midiRequests++
    throw Error('Unexpected MIDI access')
  }})
  document.addEventListener('click',e=>{
    const id=e.target.closest('button')?.id
    if(id==='tcLongRun')history.starts.push(stamp())
    if(id==='tcLongCancel')history.cancel=stamp()
  },true)
  const close=AudioContext.prototype.close
  window.AudioContext=class extends AudioContext{
    constructor(...args){
      const at=stamp()
      super(...args)
      const row={at,created:stamp(),rate:this.sampleRate}
      history.contexts.push(row)
      const probe=setInterval(()=>{
        if(this.currentTime>0||this.state==='closed'){
          clearInterval(probe)
          if(this.currentTime>0){row.progress=stamp();row.seconds=this.currentTime}
        }
      },10)
      this.close=(...a)=>{
        row.closing=stamp()
        const done=close.apply(this,a)
        done.then(()=>{row.closed=stamp()},()=>{row.failed=stamp()})
        return done
      }
    }
  }
  window.addEventListener('DOMContentLoaded',()=>{
    const recorder=TakeRecorder.prototype
    const arm=recorder.start
    recorder.start=async function(...args){
      const row=history.contexts.at(-1)
      row.starting=stamp()
      await arm.apply(this,args)
      row.armed=stamp()
      row.armClock=this.ctx.currentTime
    }
    for(const key of ['discardProbe','stop']){
      const finish=recorder[key]
      if(!finish)continue
      recorder[key]=function(...args){
        const row=history.contexts.at(-1),node=this.node
        row[key]=stamp()
        const result=finish.apply(this,args)
        row.detached=node?.port.onmessage===null
        return result
      }
    }
  },{once:true})
}

async function trial(index,workload,cancel,pauseMs=0){
  const edition=editions[index]
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(observe)
    await page.goto(pathToFileURL(files[index]).href)
    assert.equal(await page.title(),'Volca Revival Studio '+edition)
    const snapshot=()=>page.evaluate(()=>JSON.stringify([p,localStorage,ports.access,playing,!!ctx]))
    const before=await snapshot()
    await page.click('#midi')
    await page.click('#toTest')
    await page.click('#tcLong summary')
    await page.selectOption('#tcLongMode','live')
    await page.selectOption('#tcLongLoad',workload)
    if(cancel){
      await page.click('#tcLongRun')
      await page.waitForFunction(()=>$('tcLongProgress').value>0&&!$('tcLongProgress').hidden)
      await page.click('#tcLongCancel')
      await page.waitForSelector('#tcLongCancel',{state:'hidden'})
      assert.match(await page.textContent('#tcLongStatus'),/cancelled/)
    }
    if(smoke)await page.evaluate(()=>{
      const original=StudioBenchmark
      window.StudioBenchmark={...original,rehearse:args=>original.rehearse({...args,cycles:1})}
    })
    // Standard comparisons have no added wait after cancellation.
    if(pauseMs)await page.waitForTimeout(pauseMs)
    await page.click('#tcLongRun')
    await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})
    const history=await page.evaluate(()=>window.tcHistory)
    const interrupted=await page.isVisible('#tcLongPartialSave')
    const status=await page.textContent('#tcLongStatus')
    const details={order,edition,workload,cancel,...(pauseStudy?{pauseMs}:{}),host:process.env.RUNNER_IMAGE||process.platform,sha256:hashes[index],arch:process.arch,
      browser:browser.version(),history}
    assert.equal(await snapshot(),before)
    assert.deepEqual(errors,[])
    assert.equal(history.midiRequests,0)
    assert.equal(history.starts.length,cancel?2:1)
    // A refused restart can leave the earlier cancellation report visible.
    // Never attribute that saved timeline to the requested second run.
    if(history.contexts.length!==(cancel?2:1)||!interrupted&&await page.isHidden('#tcLongSave')){
      console.error('Restart refused '+JSON.stringify({...details,status}))
      throw Error('No rehearsal result after cancellation')
    }
    const [file]=await Promise.all([page.waitForEvent('download'),
      page.click(interrupted?'#tcLongPartialSave':'#tcLongSave')])
    const raw=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    const r=interrupted?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
    assert.deepEqual([r.mode,r.workload,r.cycles],['live',workload,smoke?1:8])
    if(interrupted&&!['timeout','stopped'].includes(r.reason)){
      console.error('Restart interrupted '+JSON.stringify({...details,status,partial:r}))
      throw Error('Expected a fresh clock measurement after cancellation')
    }
    if(!smoke&&index===1){
      const expected=StudioLongRehearsal.recoveryText(r)
      const visible=await page.textContent(interrupted?'#tcLongPartialWindows':'#tcLongWindows')
      assert.ok(visible.includes(expected))
    }
    const recovery=StudioLongRehearsal.clockRecovery(r)
    console.log('Mac restart '+JSON.stringify({...details,recovery,[interrupted?'partial':'report']:r}))
    if(!cancel){
      assert.equal(history.cancel,undefined)
      assert.ok(history.starts[0]<=history.contexts[0].at)
      return
    }
    const [a,b]=history.contexts
    assert.equal(history.contexts.length,2)
    assert.ok(history.starts[0]<=a.at&&a.armed<=history.cancel&&history.cancel<=a.closing)
    assert.ok(history.starts[1]>=history.cancel&&history.starts[1]<=b.at)
    if(cancel){
      if(pauseMs)assert.ok(history.starts[1]-history.cancel>=pauseMs-1)
      assert.equal(a.detached,true)
      assert.ok(a.discardProbe>=history.cancel&&a.discardProbe<=a.closing)
      assert.ok(a.closed<=b.at,'Previous context must close before the next one opens')
    }
  }finally{await browser.close()}
}

async function main(){
  for(const item of conditions)await trial(...item)
}
main().catch(error=>{console.error(error);process.exitCode=1})

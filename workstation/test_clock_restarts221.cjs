// node workstation/test_clock_restarts221.cjs previous.html studio.html [--smoke]
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {createHash}=require('node:crypto')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./long_rehearsal')
const order=process.env.CONTROL_ORDER||'forward'
const smoke=process.argv.includes('--smoke')
const files=process.argv.slice(2).filter(arg=>arg!=='--smoke')
assert.equal(files.length,2)
assert.ok(['forward','reverse'].includes(order))
const hashes=files.map(f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex'))
assert.equal(hashes[0],'20d4cc4587bc9b02ad86e5dc773b2203a1369e80dee8df644fdc2b3beb32fc9f')

function observe(short){
  const stamp=()=>Math.round(performance.now()*1000)/1000
  const history=window.tcHistory={contexts:[],starts:[],cancels:[],midiRequests:0}
  Object.defineProperty(navigator,'requestMIDIAccess',{value(){
    history.midiRequests++
    throw Error('Unexpected MIDI access')
  }})
  document.addEventListener('click',e=>{
    const id=e.target.closest('button')?.id
    if(id==='tcLongRun')history.starts.push(stamp())
    if(id==='tcLongCancel')history.cancels.push(stamp())
  },true)
  const latest=()=>history.contexts.at(-1)
  window.AudioContext=class extends AudioContext{
    constructor(...args){
      const at=stamp()
      super(...args)
      const c={at,created:stamp(),rate:this.sampleRate,initial:this.currentTime}
      history.contexts.push(c)
      const probe=setInterval(()=>{
        if(this.currentTime>c.initial||this.state==='closed'){
          clearInterval(probe)
          if(this.currentTime>c.initial){c.progress=stamp();c.seconds=this.currentTime}
        }
      },10)
    }
    async close(){
      const c=latest()
      c.closing=stamp()
      await super.close()
      c.closed=stamp()
    }
  }
  const start=TakeRecorder.prototype.start,discard=TakeRecorder.prototype.discardProbe
  TakeRecorder.prototype.start=async function(...args){
    const c=latest()
    c.starting=stamp()
    c.beforeArm=this.ctx.currentTime
    await start.apply(this,args)
    c.armed=stamp()
    c.armClock=this.ctx.currentTime
  }
  TakeRecorder.prototype.discardProbe=function(...args){
    const node=this.node,c=latest()
    c.discard=stamp()
    discard.apply(this,args)
    c.detached=node?.port.onmessage===null
  }
  const api=StudioBenchmark
  window.StudioBenchmark={...api,rehearse:args=>api.rehearse({...args,
    cycles:short&&history.starts.length===2?1:8,
    onRestart:sample=>{latest().restart=sample;args.onRestart?.(sample)},
    onClock:clock=>{
      const c=latest()
      if(clock.tail&&clock.tail.playbackMs>=1000&&!c.firstSecond)c.firstSecond=clock.tail
      args.onClock(clock)
    }
  })}
}

async function trial(browser,index,pauseMs,round){
  const edition=['2.20','2.21'][index],errors=[]
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  try{
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(files[index]).href)
    assert.equal(await page.title(),'Volca Revival Studio '+edition)
    await page.evaluate(observe,smoke)
    const snapshot=()=>page.evaluate(()=>JSON.stringify([p,localStorage,ports.access,playing,!!ctx]))
    const before=await snapshot()
    await page.click('#midi')
    await page.click('#toTest')
    await page.click('#tcLong summary')
    await page.selectOption('#tcLongMode','live')
    await page.selectOption('#tcLongLoad','dense')
    async function cancel(afterTimeout=false){
      await page.click('#tcLongRun')
      await page.waitForFunction(wait=>{
        const p=$('tcLongProgress')
        return !p.hidden&&p.value>0&&(!wait||window.tcHistory.contexts.at(-1).firstSecond)
      },afterTimeout)
      await page.click('#tcLongCancel')
      await page.waitForSelector('#tcLongCancel',{state:'hidden'})
      assert.match(await page.textContent('#tcLongStatus'),/cancelled/)
    }
    await cancel()
    if(pauseMs)await page.waitForTimeout(pauseMs)
    await page.click('#tcLongRun')
    await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})
    const interrupted=await page.isVisible('#tcLongPartialSave')
    const status=await page.textContent('#tcLongStatus')
    const [file]=await Promise.all([page.waitForEvent('download'),
      page.click(interrupted?'#tcLongPartialSave':'#tcLongSave')])
    const raw=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    const r=interrupted?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
    if(interrupted)assert.ok(['timeout','stopped'].includes(r.reason),status)
    assert.deepEqual([r.mode,r.workload,r.cycles],['live','dense',smoke?1:8])
    if(index===1){
      const sample=await page.evaluate(()=>window.tcHistory.contexts[1].restart)
      assert.equal(await page.textContent('#tcLongRestart'),StudioLongRehearsal.restartText(sample))
      assert.ok(await page.isVisible('#tcLongRestart'))
    }
    // A timeout stays in the record. Observe only startup and the first
    // second of the next clock before canceling the extra take.
    if(interrupted)await cancel(true)
    const history=await page.evaluate(()=>window.tcHistory)
    assert.deepEqual(errors,[])
    assert.equal(await snapshot(),before)
    assert.equal(history.midiRequests,0)
    assert.equal(history.contexts.length,interrupted?3:2)
    assert.equal(history.starts.length,history.contexts.length)
    assert.equal(history.cancels.length,interrupted?2:1)
    for(const [i,c] of history.contexts.entries()){
      assert.ok(history.starts[i]<=c.at&&c.created<=c.starting&&c.starting<=c.armed)
      assert.ok(c.detached&&c.armed<=c.discard&&c.discard<=c.closing&&c.closing<=c.closed)
      if(i>0){
        assert.ok(history.contexts[i-1].closed<=c.at)
        if(index===1)assert.ok(c.restart.ready&&c.restart.advances>=2&&c.restart.audioClockMs>=12)
        assert.ok(c.firstSecond)
      }
    }
    assert.ok(history.starts[1]-history.cancels[0]>=pauseMs-1)
    const recovery=StudioLongRehearsal.clockRecovery(r)
    console.log('Mac restart '+JSON.stringify({round,order,edition,pauseMs,host:process.env.RUNNER_IMAGE||process.platform,
      sha256:hashes[index],arch:process.arch,browser:browser.version(),history,recovery,[interrupted?'partial':'report']:r}))
  }finally{await page.close()}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const plan=[[0,0],[1,1500],[1,0],[0,1500]]
    if(!smoke)plan.push(...[...plan].reverse())
    for(const [n,[i,ms]] of plan.entries()){
      if(order==='reverse')await trial(browser,1-i,1500-ms,n+1)
      else await trial(browser,i,ms,n+1)
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

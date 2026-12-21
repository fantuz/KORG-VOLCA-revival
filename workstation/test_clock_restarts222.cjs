// node workstation/test_clock_restarts222.cjs studio.html [--smoke]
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
assert.equal(files.length,1)
if(!smoke)assert.equal(process.platform,'darwin')
assert.ok(['forward','reverse'].includes(order))
const sha256=createHash('sha256').update(fs.readFileSync(files[0])).digest('hex')

function observe({smoke,intervention,pauseMs}){
  if(smoke)Object.defineProperty(navigator,'platform',{value:'MacIntel'})
  const long=StudioLongRehearsal
  if(long.retryDelay()!==1500)throw Error('Expected the Mac release policy')
  // Only the controlled retry overrides the policy. The direct and built-in
  // trials leave it intact. The observation after a timeout also uses it.
  if(intervention==='controlled')window.StudioLongRehearsal={...long,
    retryDelay:()=>history.starts.length===2?pauseMs:long.retryDelay()}

  const stamp=()=>Math.round(performance.now()*1000)/1000
  const history=window.tcHistory={contexts:[],starts:[],cancels:[],waits:[],midiRequests:0}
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
    cycles:smoke?1:8,
    onRetry:ms=>{history.waits.push({run:history.starts.length,at:stamp(),ms});args.onRetry?.(ms)},
    onRestart:sample=>{latest().restart=sample;args.onRestart?.(sample)},
    onClock:clock=>{
      const c=latest()
      if(clock.tail&&clock.tail.playbackMs>=1000&&!c.firstSecond)c.firstSecond=clock.tail
      args.onClock(clock)
    }
  })}
}

async function trial(browser,kind,round){
  const intervention=typeof kind==='number'?'controlled':kind
  const pauseMs=intervention==='direct'?null:intervention==='auto'?1500:kind
  const index=intervention==='direct'?0:1
  const edition='2.22',errors=[]
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  try{
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(files[0]).href)
    assert.equal(await page.title(),'Volca Revival Studio '+edition)
    await page.evaluate(observe,{smoke,intervention,pauseMs})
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
    // Every restart clicks Run as soon as cancellation completes. The policy
    // alone waits out the remaining interval from confirmed closure.
    if(index)await cancel()
    await page.click('#tcLongRun')
    await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})
    const interrupted=await page.isVisible('#tcLongPartialSave')
    const status=await page.textContent('#tcLongStatus')
    assert.ok(interrupted||await page.isVisible('#tcLongSave'),status)
    const [file]=await Promise.all([page.waitForEvent('download'),
      page.click(interrupted?'#tcLongPartialSave':'#tcLongSave')])
    const raw=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    const r=interrupted?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
    if(interrupted)assert.ok(['timeout','stopped'].includes(r.reason),status)
    assert.deepEqual([r.mode,r.workload,r.cycles],['live','dense',smoke?1:8])
    if(index){
      const sample=await page.evaluate(()=>window.tcHistory.contexts[1].restart)
      assert.equal(await page.textContent('#tcLongRestart'),StudioLongRehearsal.restartText(sample))
    }
    assert.equal(await page.isVisible('#tcLongRestart'),!!index)
    // Preserve any timeout before checking a separate one-second restart.
    if(interrupted)await cancel(true)
    const history=await page.evaluate(()=>window.tcHistory)
    assert.deepEqual(errors,[])
    assert.equal(await snapshot(),before)
    assert.equal(history.midiRequests,0)
    assert.equal(history.contexts.length,index+1+Number(interrupted))
    assert.equal(history.starts.length,history.contexts.length)
    assert.equal(history.cancels.length,index+Number(interrupted))
    for(const [i,c] of history.contexts.entries()){
      assert.ok(history.starts[i]<=c.at&&c.at<=c.created&&c.created<=c.starting&&c.starting<=c.armed)
      assert.ok(c.detached&&c.armed<=c.discard&&c.discard<=c.closing&&c.closing<=c.closed)
      if(i>0){
        assert.ok(history.contexts[i-1].closed+(i===index?pauseMs:1500)<=c.at+1)
        assert.ok(c.restart.ready&&c.restart.advances>=2&&c.restart.audioClockMs>=12)
      }
      if(i>=index)assert.ok(c.firstSecond)
    }
    const c=history.contexts[index],prev=history.contexts[index-1]
    const gapMs=prev?+(c.at-prev.closed).toFixed(3):null
    const requestMs=+(c.at-history.starts[index]).toFixed(3)
    const recovery=StudioLongRehearsal.clockRecovery(r)
    console.log('Mac retry '+JSON.stringify({round,order,edition,intervention,pauseMs,gapMs,requestMs,
      host:process.env.RUNNER_IMAGE||process.platform,sha256,arch:process.arch,browser:browser.version(),
      history,recovery,[interrupted?'partial':'report']:r}))
  }finally{await page.close()}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const plan=smoke?['direct',0,'auto']:['direct',0,1000,'auto',500,1500]
    if(order==='reverse')plan.reverse()
    if(!smoke)plan.push(...[...plan].reverse())
    for(const [n,kind] of plan.entries())await trial(browser,kind,n+1)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

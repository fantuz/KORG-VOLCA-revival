// node workstation/test_clock_restarts225.cjs studio.html [--smoke]
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
for(const module of ['project','benchmark','long_rehearsal'])require('./'+module)
const order=process.env.CONTROL_ORDER||'forward'
const edition=process.argv.includes('--studio251')?'2.51':process.argv.includes('--studio250')?'2.50':process.argv.includes('--studio249')?'2.49':process.argv.includes('--studio248')?'2.48':process.argv.includes('--studio247')?'2.47':process.argv.includes('--studio246')?'2.46':process.argv.includes('--studio245')?'2.45':process.argv.includes('--studio244')?'2.44':process.argv.includes('--studio243')?'2.43':process.argv.includes('--studio242')?'2.42':process.argv.includes('--studio241')?'2.41':process.argv.includes('--studio240')?'2.40':process.argv.includes('--studio239')?'2.39':process.argv.includes('--studio238')?'2.38':process.argv.includes('--studio237')?'2.37':process.argv.includes('--studio236')?'2.36':process.argv.includes('--studio235')?'2.35':process.argv.includes('--studio234')?'2.34':process.argv.includes('--studio233')?'2.33':process.argv.includes('--studio232')?'2.32':process.argv.includes('--studio231')?'2.31':process.argv.includes('--studio230')?'2.30':process.argv.includes('--studio229')?'2.29':process.argv.includes('--studio228')?'2.28':process.argv.includes('--studio227')?'2.27':process.argv.includes('--studio226')?'2.26':'2.25'
const smoke=process.argv.includes('--smoke')
const file=process.argv[2]
const sha256=createHash('sha256').update(fs.readFileSync(file)).digest('hex')
if(!smoke)assert.equal(process.platform,'darwin')
assert.ok(['forward','reverse'].includes(order))

function observe(short){
  if(short)Object.defineProperty(navigator,'platform',{value:'MacIntel'})
  if(StudioLongRehearsal.retryDelay()!==1500)throw Error('Expected Mac retry policy')
  const history=window.tcHistory={contexts:[],clicks:[],midiRequests:0}
  const stamp=()=>Math.round(performance.now()*1000)/1000
  const latest=()=>history.contexts.at(-1)
  document.addEventListener('click',e=>{
    if(e.target.closest('#tcLongRun'))history.clicks.push(stamp())
  },true)
  Object.defineProperty(navigator,'requestMIDIAccess',{value(){
    history.midiRequests++
    throw Error('Unexpected MIDI request')
  }})
  window.AudioContext=class extends AudioContext{
    constructor(options){
      const at=stamp()
      super(options)
      history.contexts.push({at,created:stamp(),rate:this.sampleRate,buffer:options.latencyHint,
        baseMs:Math.round(this.baseLatency*1e6)/1000})
    }
    async close(){
      const c=latest()
      c.closing=stamp()
      await super.close()
      c.closed=stamp()
    }
  }
  const api=StudioBenchmark
  window.StudioBenchmark={...api,rehearse:args=>api.rehearse({...args,cycles:short?1:8,
    onRestart:r=>{latest().restart=r;args.onRestart(r)},
    onClock:r=>{
      const c=latest()
      if(!c.firstSecond&&r.tail?.playbackMs>=1000)c.firstSecond=r.tail
      args.onClock(r)
      if(r.stall){
        const text=document.querySelector('#tcLongNow')
        if(!text.classList.contains('tcWarning')||!text.textContent.includes('Scheduling stall'))
          throw Error('Missing live stall indication')
        c.firstWarning??={step:r.stall.step,elapsedMs:stamp()-c.at}
      }
    }
  })}
}

async function trial(browser,[buffer,intervention],round){
  const page=await browser.newPage({serviceWorkers:'block',offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
    await page.goto(pathToFileURL(file).href)
    assert.equal(await page.title(),'Volca Revival Studio '+edition)
    await page.evaluate(observe,smoke)
    const snapshot=()=>page.evaluate(()=>JSON.stringify([p,localStorage,ports.access,playing,!!ctx]))
    const before=await snapshot()
    for(const selector of ['#midi','#toTest','#outputPanel summary'])await page.click(selector)
    await page.selectOption('#outputHint',buffer)
    await page.click('#useOutput')
    await page.click('#tcLong summary')
    await page.selectOption('#tcLongMode','live')
    const retry=intervention==='auto'
    if(retry){
      await page.click('#tcLongRun')
      await page.waitForFunction(()=>!$('tcLongProgress').hidden&&$('tcLongProgress').value>0)
      await page.click('#tcLongCancel')
      await page.waitForSelector('#tcLongCancel',{state:'hidden'})
      assert.match(await page.textContent('#tcLongStatus'),/cancelled/)
    }
    await page.click('#tcLongRun')
    await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})
    const partial=await page.isVisible('#tcLongPartialSave')
    assert.ok(partial||await page.isVisible('#tcLongSave'),await page.textContent('#tcLongStatus'))
    const [download]=await Promise.all([page.waitForEvent('download'),
      page.click(partial?'#tcLongPartialSave':'#tcLongSave')])
    const raw=JSON.parse(fs.readFileSync(await download.path(),'utf8'))
    const take=partial?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
    if(partial)assert.ok(['timeout','stopped'].includes(take.reason))
    assert.deepEqual([take.mode,take.workload,take.cycles],['live','dense',smoke?1:8])
    assert.equal(!!take.before20,!smoke)
    assert.equal(!!take.after20,take.clocks.length>=5)
    const stall=StudioLongRehearsal.schedulingStall(take)
    const label=await page.textContent(partial?'#tcLongPartialWindows':'#tcLongWindows')
    if(stall&&!smoke)assert.ok(label.includes(StudioLongRehearsal.stallText(take)))
    const history=await page.evaluate(()=>window.tcHistory)
    const {contexts,clicks,midiRequests}=history
    assert.deepEqual(errors,[])
    assert.equal(midiRequests,0)
    assert.equal(await snapshot(),before)
    assert.equal(contexts.length,retry?2:1)
    assert.equal(clicks.length,contexts.length)
    for(const [i,c] of contexts.entries()){
      assert.equal(c.buffer,buffer)
      assert.ok(clicks[i]<=c.at&&c.at<=c.created&&c.created<=c.closing&&c.closing<=c.closed)
    }
    const c=contexts.at(-1)
    assert.ok(c.firstSecond)
    if(c.firstWarning)assert.equal(c.firstWarning.step,stall?.step)
    if(retry)assert.ok(c.restart?.ready&&c.at>=contexts[0].closed+1499)
    const gapMs=retry?+(c.at-contexts[0].closed).toFixed(3):null
    const early=StudioLongRehearsal.earlySlowdown(take)
    const slowdown=StudioLongRehearsal.lateSlowdown(take)
    const recovery=StudioLongRehearsal.clockRecovery(take)
    console.log('Mac clocks '+JSON.stringify({round,order,edition,buffer,intervention,
      host:process.env.RUNNER_IMAGE||process.platform,arch:process.arch,browser:browser.version(),
      sha256,gapMs,history,early,slowdown,recovery,stall,[partial?'partial':'report']:take}))
  }finally{await page.close()}
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const plan=[['interactive','direct'],['balanced','auto']]
    if(!smoke)plan.push(['interactive','auto'],['balanced','direct'])
    if(order==='reverse')plan.reverse()
    if(!smoke)plan.push(...[...plan].reverse())
    for(const [i,kind] of plan.entries())await trial(browser,kind,i+1)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

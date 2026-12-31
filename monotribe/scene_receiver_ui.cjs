// node monotribe/scene_receiver_ui.cjs [URL or local monotribe.html] [--long | --extended | --pending | --guard | --drain]
// Rehearse a partial final turn with an independent, simulated output queue.
// A Worker time is software evidence only. No physical MIDI access or audio output.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {setup}=require('./test_scenes_ui.cjs')
const round=x=>+x.toFixed(3)

function receive(){
  let heard=[],jobs=new Map(),observerAt,clocks=0,cancelledDue=0,atLoss
  const now=()=>performance.timeOrigin+performance.now()
  onmessage=({data})=>{
    if(data==='done'){
      // Let an already due receiver callback run. No future timestamp
      // gets a grace period, and a clear of due messages stays visible.
      const cutoff=now(),dueAtCollection=jobs.size
      function finish(){
        if(jobs.size&&now()-cutoff<150&&[...jobs.values()].every(at=>at<=cutoff)){
          setTimeout(finish,2)
          return
        }
        postMessage({heard,pending:jobs.size,observerAt,dueAtCollection,cancelledDue,atLoss})
      }
      finish()
    }else if(data.watch){
      const sampled=now(),future=[...jobs.values()].filter(t=>t>sampled)
      atLoss={pending:jobs.size,future:future.length,
        depthMs:+(Math.max(sampled,...future)-sampled).toFixed(3)}
      setTimeout(()=>{observerAt=now()},Math.max(0,data.watch-now()))
    }else if(data==='clear'){
      for(const [id,due] of jobs){
        if(due<=now())cancelledDue++
        clearTimeout(id)
      }
      jobs.clear()
    }else{
      const arrival=now()
      if(data.bytes[0]===248)clocks++
      const deliver=data.due+(data.drain&&clocks===366&&[0x80,0xf0].includes(data.bytes[0]&240)?60:0)
      function fire(){
        jobs.delete(timer)
        if(deliver>now())return arm()
        heard.push({...data,arrival,played:now()})
      }
      let timer
      function arm(){
        timer=setTimeout(fire,Math.max(0,deliver-now()))
        jobs.set(timer,data.due)
      }
      arm()
    }
  }
  postMessage('ready')
}

async function measure(browser,target,at,ms=500,action='replay',cancellable=true){
  const {page,set,errors,$,click}=await setup(browser,target)
  const drain=action==='drain',local=action==='local',external=action==='dropout'||local,cancel=action==='cancel'
  const take={format:'monotribe-scenes/1',set,clock:'internal',steps:61,end:'stop',
    launches:[{at:16,grid:8,slot:1},{at:32,grid:32,slot:2},{at:40,grid:8,slot:1}]}
  await $('file').setInputFiles({name:'partial.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(take))})
  await $('replayScenes').waitFor({state:'visible'})
  if(external){
    await page.locator('#sync > summary').click()
    await click('midiConnect')
    await $('midiInput').selectOption('rehearsal-in')
  }
  await page.evaluate(async ({src,at,ms,external,cancel,cancellable,local,drain})=>{
    if(ms>500)rehearse.extendRing()
    const port=(await navigator.requestMIDIAccess()).outputs.get('rehearsal-out')
    if(port?.id!=='rehearsal-out')throw Error('Expected the rehearsal fixture')
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
    const worker=new Worker(url)
    await new Promise((resolve,reject)=>{worker.onmessage=resolve;worker.onerror=reject})
    URL.revokeObjectURL(url)
    const send=port.send.bind(port),clear=port.clear.bind(port)
    port.send=(bytes,stamp=performance.now())=>{
      worker.postMessage({drain,bytes:[...bytes],due:performance.timeOrigin+stamp})
      send(bytes,stamp)
    }
    if(cancellable)port.clear=()=>{worker.postMessage('clear');clear()}
    else delete port.clear
    const change=id=>document.getElementById(id).dispatchEvent(new Event('change'))
    change('outOffset')
    if(document.getElementById('releaseRisk').hidden!==(!external||cancellable))throw Error('Output risk visibility')
    if(local){
      document.getElementById('localFollower').checked=true
      change('localFollower')
      if(!document.getElementById('clockOutState').textContent.includes('local sound'))throw Error('Missing route warning')
    }
    window.collect=()=>new Promise(resolve=>{
      worker.onmessage=({data})=>{worker.terminate();resolve(data)}
      worker.postMessage('done')
    })
    const probe=window.sceneProbe
    window.sceneProbe=(run,pulse,...args)=>{
      probe(run,pulse,...args)
      if(pulse<at||run.block)return
      run.release=document.getElementById('releaseState')?.textContent
      run.trigger=pulse
      if(external){
        run.lastPulse=performance.timeOrigin+run.clock[pulse].when
        worker.postMessage({watch:run.lastPulse+250})
      }
      if(cancel)document.getElementById('play').click()
      const start=performance.now()
      while(performance.now()-start<ms){}
      run.block=[performance.timeOrigin+start,performance.timeOrigin+performance.now()]
    }
    rehearse.begin({mode:external?'follower':'master',tempos:[192,external?156:192],action:'replayScenes'})
  },{src:'('+receive.toString()+')()',at,ms,external,cancel,cancellable,local,drain})
  await page.waitForFunction(()=>rehearse.done)
  await page.waitForSelector('#play.running',{state:'detached'})
  if(external)ok((await $('midiState').textContent()).includes('Clock lost'))
  if(ms>500)ok(await $('releaseState').isHidden())
  const buffer=await page.evaluate(()=>rehearse.finish())
  const {heard,pending,observerAt,dueAtCollection,cancelledDue,atLoss}=await page.evaluate(()=>collect())
  const loss=external&&!local?await $('clockHistory').textContent():null
  await page.close()
  eq(errors,[])
  const by=status=>heard.filter(e=>e.bytes[0]===status)
  const note=kind=>heard.filter(e=>e.bytes[0]>>4===kind).map(e=>e.bytes[1])
  const gaps=heard.map(e=>e.played-e.due).sort((a,b)=>a-b)
  const [from,to]=buffer.block
  const during=heard.filter(e=>e.due>=from&&e.due<to)
  const expected=[57,69,76,81,57,76,81,76].slice(0,cancel?2:external?5:8)
  const wrongPitch=expected.filter((note,i)=>!Number.isFinite(buffer.hz[i])||
    Math.abs(buffer.hz[i]-440*2**((note-69)/12))>65).length
  const report={action,cancellable,steps:take.steps,pauseAtPulse:buffer.trigger,blockedMs:round(to-from),pending,dueAtCollection,cancelledDue,
    start:by(250).length,stop:by(252).length,clock:by(248).length,
    attacks:note(9),releases:note(8),missedFrames:buffer.missed,wrongPitch,releaseAtPause:buffer.release,
    dueDuringPause:during.length,processedDuringPause:during.filter(e=>e.played>=from&&e.played<to).length,
    queuedBeforePause:during.filter(e=>e.arrival<from).length,
    workerDelayP95Ms:gaps.length?round(gaps[Math.ceil(gaps.length*.95)-1]):null,workerDelayMaxMs:gaps.length?round(gaps.at(-1)):null}
  if(external){
    report.atLoss=atLoss
    report.loss=loss
    const last=buffer.clock[at]
    report.audioAfterPulseMs=round(buffer.endMs+1000*(buffer.anchors.at(-1)+120/156-last.time))
    report.observerAfterPulseMs=round(observerAt-buffer.lastPulse)
    if(!local){
      report.midiAfterPulseMs=round(1000*(buffer.releases.at(-1).time-last.time))
      report.workerAfterPulseMs=round(heard.findLast(e=>e.bytes[0]>>4===8).played-buffer.lastPulse)
    }
  }else if(cancel){
    report.afterStop=heard.filter(e=>e.due>from&&e.bytes[0]>>4===9).length
    report.audioStopMs=round(buffer.endMs+1000*(buffer.anchors.at(-1)+120/192-buffer.anchors[0])-buffer.trigger*2500/192)
  }else report.audioEndMs=round(buffer.endMs+(64-take.steps)*15000/192)
  console.log(JSON.stringify(report))
  eq([pending,report.missedFrames,wrongPitch],[0,0,0])
  eq(report.attacks,local?[]:expected)
  eq(report.releases,report.attacks)
  eq([report.start,report.stop],external?[0,0]:[1,1])
  if(external){
    eq(report.clock,0)
    ok(Math.abs(report.audioAfterPulseMs-250)<50)
    ok(report.observerAfterPulseMs>=245&&report.observerAfterPulseMs<ms)
    if(local){eq(heard,[]);return}
    if(cancellable||at===239){
      const expected=cancellable?250:2500/156
      eq(report.releaseAtPause,cancellable?'MIDI release guarded':'MIDI release queued')
      ok(Math.abs(report.midiAfterPulseMs-expected)<40)
      ok(Math.abs(report.workerAfterPulseMs-expected)<65)
      eq([report.dueDuringPause,report.processedDuringPause],[1,1])
    }else{
      eq(report.releaseAtPause,'MIDI release pending')
      ok(report.workerAfterPulseMs>=ms-10)
    }
    return
  }
  if(cancel){
    eq(report.afterStop,0)
    ok(report.clock>0&&report.clock<at+6)
    ok(Math.abs(report.audioStopMs)<50)
    return
  }
  if(drain){
    eq(cancelledDue,0)
    for(const row of [heard.findLast(e=>e.bytes[0]>>4===8),by(252)[0]])ok(row.played-row.due>=59)
  }
  eq(report.clock,61*6)
  ok(Math.abs(report.audioEndMs)<3)
  // Keep the raw edge counts. The boundary clocks could be only a
  // fraction of a millisecond from the start or end of the pause.
  const core=during.filter(e=>e.due>=from+40&&e.due<to-40)
  ok(core.length>0&&core.every(e=>e.arrival<from&&e.played>=from&&e.played<to))
  if(ms>500&&at===285)eq(report.releaseAtPause,'MIDI release queued')
}

module.exports={receive}
if(require.main===module)(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const args=process.argv.slice(2),target=args.find(a=>!a.startsWith('--'))
    if(args.includes('--loss238')){
      for(const run of [0,1,2])for(const at of run%2?[239,215]:[215,239])
        for(const clear of run%2?[false,true]:[true,false])
          await measure(browser,target,at,2000,'dropout',clear)
    }else if(args.includes('--drain')){
      for(const ms of [500,1500,2000])await measure(browser,target,167,ms,'drain')
    }else if(args.includes('--guard')){
      for(const ms of [1200,2000,2000,1200])await measure(browser,target,215,ms,'dropout',false)
      await measure(browser,target,215,2000,'local',false)
    }else if(args.includes('--pending')){
      // Repeat the unguardable case separately from the cancellable control.
      for(const ms of [1200,2000,2000,1200])await measure(browser,target,215,ms,'dropout',false)
    }else if(args.includes('--extended')){
      await measure(browser,target,167,1500)
      await measure(browser,target,167,2000)
      await measure(browser,target,285,2000)
      await measure(browser,target,80,2000,'cancel')
      await measure(browser,target,239,2000,'dropout')
      await measure(browser,target,239,2000,'dropout',false)
      await measure(browser,target,215,2000,'dropout',false)
    }else if(args.includes('--long')){
      await measure(browser,target,167,1200)
      await measure(browser,target,285,1200)
      await measure(browser,target,80,1200,'cancel')
      await measure(browser,target,239,1200,'dropout')
    }else for(const at of [228,354])await measure(browser,target,at)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

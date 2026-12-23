// node monotribe/scene_receiver_ui.cjs [URL or local monotribe.html]
// Rehearse a partial final turn with an independent, simulated output queue.
// A Worker time is software evidence only. No physical MIDI access or audio output.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {setup}=require('./test_scenes_ui.cjs')
const round=x=>+x.toFixed(3)

function receive(){
  let heard=[],jobs=new Set()
  const now=()=>performance.timeOrigin+performance.now()
  onmessage=({data})=>{
    if(data==='done'){
      postMessage({heard,pending:jobs.size})
      heard=[]
    }else if(data==='clear'){
      for(const id of jobs)clearTimeout(id)
      jobs.clear()
    }else{
      const arrival=now()
      function fire(){
        jobs.delete(timer)
        if(data.due>now())return arm()
        heard.push({...data,arrival,played:now()})
      }
      let timer
      function arm(){
        timer=setTimeout(fire,Math.max(0,data.due-now()))
        jobs.add(timer)
      }
      arm()
    }
  }
  postMessage('ready')
}

async function measure(browser,target,at){
  const {page,set,errors,$}=await setup(browser,target)
  const take={format:'monotribe-scenes/1',set,clock:'internal',steps:61,end:'stop',
    launches:[{at:16,grid:8,slot:1},{at:32,grid:32,slot:2},{at:40,grid:8,slot:1}]}
  await $('file').setInputFiles({name:'partial.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(take))})
  await $('replayScenes').waitFor({state:'visible'})
  await page.evaluate(async ({src,at})=>{
    const port=(await navigator.requestMIDIAccess()).outputs.get('rehearsal-out')
    if(port?.id!=='rehearsal-out')throw Error('Expected the rehearsal fixture')
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
    const worker=new Worker(url)
    await new Promise((resolve,reject)=>{worker.onmessage=resolve;worker.onerror=reject})
    URL.revokeObjectURL(url)
    const send=port.send.bind(port),clear=port.clear.bind(port)
    port.send=(bytes,stamp=performance.now())=>{
      worker.postMessage({bytes:[...bytes],due:performance.timeOrigin+stamp})
      send(bytes,stamp)
    }
    port.clear=()=>{worker.postMessage('clear');clear()}
    window.collect=()=>new Promise(resolve=>{
      worker.onmessage=({data})=>{worker.terminate();resolve(data)}
      worker.postMessage('done')
    })
    const probe=window.sceneProbe
    window.sceneProbe=(run,pulse,...args)=>{
      probe(run,pulse,...args)
      if(pulse<at||run.block)return
      const start=performance.now()
      while(performance.now()-start<500){}
      run.block=[performance.timeOrigin+start,performance.timeOrigin+performance.now()]
    }
    rehearse.begin({mode:'master',tempos:[192,192],action:'replayScenes'})
  },{src:'('+receive.toString()+')()',at})
  await page.waitForFunction(()=>rehearse.done)
  await page.waitForSelector('#play.running',{state:'detached'})
  const buffer=await page.evaluate(()=>rehearse.finish())
  const {heard,pending}=await page.evaluate(()=>collect())
  await page.close()
  eq(errors,[])
  const by=status=>heard.filter(e=>e.bytes[0]===status)
  const note=kind=>heard.filter(e=>e.bytes[0]>>4===kind).map(e=>e.bytes[1])
  const gaps=heard.map(e=>e.played-e.due).sort((a,b)=>a-b)
  const [from,to]=buffer.block
  const during=heard.filter(e=>e.due>=from&&e.due<to)
  const report={steps:take.steps,pauseAtPulse:at,blockedMs:round(to-from),pending,
    start:by(250).length,stop:by(252).length,clock:by(248).length,
    attacks:note(9),releases:note(8),missedFrames:buffer.missed,
    audioEndMs:round(buffer.endMs+(64-take.steps)*15000/192),
    dueDuringPause:during.length,processedDuringPause:during.filter(e=>e.played>=from&&e.played<to).length,
    queuedBeforePause:during.filter(e=>e.arrival<from).length,
    workerDelayP95Ms:round(gaps[Math.ceil(gaps.length*.95)-1]),workerDelayMaxMs:round(gaps.at(-1))}
  console.log(JSON.stringify(report))
  eq([pending,report.start,report.stop,report.clock,report.missedFrames],[0,1,1,61*6,0])
  eq(report.attacks,[57,69,76,81,57,76,81,76])
  eq(report.releases,report.attacks)
  ok(Math.abs(report.audioEndMs)<3)
  ok(during.length>0&&report.processedDuringPause>0)
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const at of [228,354])await measure(browser,process.argv[2],at)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

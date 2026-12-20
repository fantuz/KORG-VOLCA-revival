// node workstation/test_opening_restart_ui.cjs [previous.html] studio.html
// Exercise the production scheduler, independent of the benchmark pump.
// Inject the archived delay. Use offline audio and a synthetic MIDI bus.
'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

async function replay(scenario){
  p=Score.make()
  p.bpm=120
  const boundary=scenario==='new scene',offset=boundary?15:0
  if(boundary){p.chaining=true;p.chain='AB'}
  const lane=p.scenes[0][0]
  Object.assign(lane.steps[offset],{note:36,gate:2})
  if(scenario==='retrigger')Object.assign(lane.steps[1],{note:36,gate:2})
  if(scenario==='pair')Object.assign(p.scenes[0][1].steps[0],{note:43,gate:2})
  p.mix[0].decay=0
  Score.validate(p)
  if(!setTimingMode('live'))throw Error('Live unavailable')
  const live=new OfflineAudioContext(2,44100,44100)
  let now=0
  Object.defineProperty(live,'currentTime',{get:()=>now,configurable:true})
  ctx=live
  graph=new StudioMix(ctx,p,true)
  graph.output.connect(ctx.destination)
  voices=graph.voices
  health={check:()=>true}
  clock={...Score.cursor(p),position:offset,step:offset}
  lastScene=clock.scene
  if(scenario==='pending')clock.queued=1
  write=scenario==='overdub'
  const midi=[]
  if(scenario==='midi'){
    const port={send:bytes=>midi.push(bytes[0]>>4),clear:()=>midi.push('clear')}
    ports.notes=true
    ports.output=port
    ports.buses=[{port,sent:new Map(),cc:new Map(),available:()=>true,rows:[{}]}]
  }
  when=timing.begin(ctx,p,clock,ports,write)
  const hit=graph.hit.bind(graph),calls=[]
  graph.hit=(...args)=>{
    if(!calls.length)now=.261224
    const t=hit(...args)
    calls.push(t)
    return t
  }
  playing=true
  schedule()
  const restart=timing.openingStep?.restart??null
  if(restart&&!timing.report(ctx).includes('Opening restart'))throw Error('Missing timing report')
  if(scenario==='stop'||scenario==='pause')halt(scenario==='stop')
  const sources=[...voices.live].map(n=>[n.t,n.end].map(t=>Math.round(t*1e6)/1000))
  playing=false
  delete live.currentTime
  const audio=await live.startRendering()
  if(ports.access)throw Error('Unexpected MIDI access')
  const pcm=audio.getChannelData(0)
  const signal=pcm.findIndex(x=>Math.abs(x)>=.002)
  return {edition:document.title,scenario,calls:calls.length,late:timing.lateVoices,
    restarts:timing.restarts,restart,sources,midi,
    onsetMs:signal<0?null:+(signal*1000/live.sampleRate).toFixed(3)}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('No hardware in a replay')}
    }))
    const files=process.argv.slice(2)
    for(const file of files.length?files:['studio.html']){
      for(const scenario of ['rest','stop','pause','pair','retrigger','new scene','pending','overdub','midi']){
        await page.goto(pathToFileURL(file).href)
        const row=await page.evaluate(replay,scenario)
        console.log(JSON.stringify({browser:browser.version(),...row}))
        const prior=row.edition.endsWith(' 2.18')
        const kept=!prior&&scenario==='rest'
        const retrigger=scenario==='retrigger'
        assert.deepEqual(errors,[])
        assert.equal(row.restarts,1)
        assert.equal(row.late,scenario==='pair'?2:1)
        assert.equal(row.calls,scenario==='pair'||retrigger?2:1)
        assert.deepEqual(row.midi,scenario==='midi'?[9,8,'clear',8]:[])
        if(prior||['overdub','pair','midi'].includes(scenario))assert.equal(row.restart,null)
        else assert.deepEqual(row.restart,{startMs:261.224,stopMs:261.224,
          action:['rest','stop','pause'].includes(scenario)?'kept':'discarded'})
        if(kept){
          assert.deepEqual(row.sources,[[261.224,273.224]])
          assert.ok(row.onsetMs>=261.224&&row.onsetMs<273.224)
        }else if(retrigger){
          assert.equal(row.sources.length,1)
          assert.equal(row.sources[0][0],273.224)
          assert.ok(row.onsetMs>=273.224)
        }else{
          assert.equal(row.onsetMs,null)
          assert.deepEqual(row.sources,[])
        }
      }
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

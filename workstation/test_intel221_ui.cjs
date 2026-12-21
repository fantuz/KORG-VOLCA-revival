// node workstation/test_intel221_ui.cjs [previous.html] studio.html
// Compare step 415 on both editors, then exercise two close restarts while
// a scene is pending. The audio comes from a rendered offline master bus.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {events,replay415}=require('./test_intel221.cjs')

async function secondStall(routed){
  p=Score.make()
  p.chaining=true
  p.chain='ABC'
  p.timing=[{bar:1,tick:0,meter:'4/4',us:500000},
    {bar:2,tick:0,meter:'3/8',us:600000},{bar:2,tick:72,us:500000}]
  p.mix[0].decay=0
  for(let i=0;i<6;i++)Object.assign(p.scenes[1][0].steps[i],{note:43+i,gate:1})
  Object.assign(p.scenes[6][0].steps[0],{note:60,gate:1})
  Score.validate(p)
  if(!setTimingMode('live'))throw Error('Cannot select Live')
  let ms=0,packets=[]
  const output={state:'connected',id:'test',send([status,n],at){
    if(status===0xf8||status===0x90)packets.push({at,status,n})
  },clear(){packets=packets.filter(e=>e.at<=ms)}}
  if(routed){
    ports.access={inputs:new Map(),outputs:new Map([[output.id,output]])}
    ports.connect('',output.id,'send',true)
  }
  Object.defineProperty(performance,'now',{value:()=>ms})
  ctx=new OfflineAudioContext(2,48000*4,48000)
  Object.defineProperty(ctx,'currentTime',{get:()=>ms/1000,configurable:true})
  graph=new StudioMix(ctx,p,true)
  meter=ctx.createAnalyser()
  levels=new Float32Array(meter.fftSize)
  graph.output.connect(meter).connect(ctx.destination)
  recorder=new TakeRecorder(ctx,meter,saveTake)
  voices=graph.voices
  health={check:()=>true}
  const paint=()=>{update();cancelAnimationFrame(paintFrame)}
  const label=()=>$('sceneLaunch').textContent
  const times=[],hit=graph.hit.bind(graph)
  graph.hit=(song,track,event,due,...args)=>{
    times.push([event.note,+(due*1000).toFixed(4)])
    return hit(song,track,event,due,...args)
  }
  start();clearInterval(timer)
  const stalls=[],bars=[]
  let requested=null
  while(ms<3700){
    const count=timing.steps,stall=count===16||count===19
    ms=stall?1000*when+80:ms+8
    schedule();paint()
    if(stall){
      stalls.push({step:count+1,remainingMs:+((timing.recovery?.remaining??0)*1000).toFixed(4)})
      if(count===16){
        bank[6].click()
        requested=label()
      }
    }
    if(shown?.bar>0&&!shown.step&&!bars[shown.bar-1]){
      bars.push([S.letters[shown.scene],shown.meter,+(shown.when*1000).toFixed(4)])
      if(shown.scene===6)break
    }
  }
  const reached=label()
  delete ctx.currentTime
  const rendered=await ctx.startRendering(),data=rendered.getChannelData(0),attacks=[]
  let last=-10000
  for(let i=0;i<data.length;i++)if(Math.abs(data[i])>.002){
    if(i-last>720)attacks.push(+(i/48).toFixed(3))
    last=i
  }
  const notes=packets.filter(e=>e.status===0x90).map(e=>[e.n,+e.at.toFixed(4)])
  const ticks=packets.filter(e=>e.status===0xf8).map(e=>+e.at.toFixed(4))
  return {routed,stalls,bars,restarts:timing.restarts,times,attacks,notes,
    ticks:ticks.filter(t=>t>=times[3]?.[1]).slice(0,6),requested,reached}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected hardware access')}
    }))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const files=process.argv.slice(2)
    if(!files.length)files.push('studio.html')
    for(const file of files){
      const url=pathToFileURL(file).href
      await page.goto(url)
      const edition=await page.title(),current=file===files.at(-1)
      for(let phase=0;phase<8;phase++){
        const r=await page.evaluate(replay415,{events,phase})
        console.log(JSON.stringify({edition,case:'step415',...r}))
        assert.deepEqual([r.attacks,r.steps,r.total,r.voices,r.restarts,r.maxGapMs],
          [160,448,5504,4,0,262.2])
        assert.equal(r.misses,current?0:4)
        assert.equal(r.protectedBeforeGap,current)
        if(current)assert.ok(r.marginMs>0&&r.windowMs===288)
        else assert.deepEqual([r.marginMs,r.entryMs],[-21.351,-15.546])
      }
      for(const routed of [false,true]){
        await page.goto(url)
        const r=await page.evaluate(secondStall,routed)
        console.log(JSON.stringify({edition,case:'secondStall',...r}))
        assert.deepEqual(r.stalls,[{step:17,remainingMs:routed?0:89.8125},{step:20,remainingMs:0}])
        assert.equal(r.restarts,2)
        assert.match(r.requested,/^Scene G · Bar 03/)
        assert.match(r.reached,/^Scene G · Bar 03 · Reached/)
        const first=2116,interval=routed?150:147.8125,next=first+3*interval+92
        const times=[first,first+interval,first+2*interval,next,next+125,next+250,next+375]
        assert.deepEqual(r.bars,[['B','3/8',first],['G','4/4',times.at(-1)]])
        assert.deepEqual(r.times,times.map((t,i)=>[i===6?60:43+i,t]))
        assert.deepEqual(r.notes,routed?r.times:[])
        assert.deepEqual(r.ticks,routed?Array.from({length:6},(_,i)=>+(next+i*125/6).toFixed(4)):[])
        assert.equal(r.attacks.length,times.length)
        const delay=r.attacks[0]-first
        assert.ok(delay>=0&&delay<10)
        assert.ok(r.attacks.every((time,i)=>Math.abs(time-times[i]-delay)<1))
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

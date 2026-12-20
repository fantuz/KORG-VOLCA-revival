// node workstation/test_scene_transition220_ui.cjs [previous.html] studio.html
// Use the actual transport with a controlled clock. The audio assertions read
// rendered samples, independently of the note and pulse timestamps at send().
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

async function trial(scenario){
  const reverse=scenario==='short'
  p=Score.make()
  p.chaining=true
  p.chain='ABC'
  p.timing=reverse?[
    {bar:1,tick:0,meter:'1/16',us:250000},
    {bar:2,tick:0,meter:'1/16',us:400000},
    {bar:3,tick:0,meter:'1/8',us:500000}
  ]:[
    {bar:1,tick:0,meter:'2/16',us:500000},
    {bar:2,tick:0,meter:'3/16',us:600000},
    {bar:2,tick:36,us:400000}
  ]
  p.mix[0].decay=0
  // Leave A silent. Bass pitch identifies every following scene and step.
  for(let s=1;s<8;s++)for(let n=0;n<(s<3?3:1);n++)
    Object.assign(p.scenes[s][0].steps[n],{note:40+4*s+n,gate:1})
  Score.validate(p)
  if(!setTimingMode('stage'))throw Error('Stage mode unavailable')
  let ms=0,packets=[],clears=0
  const output={id:'fixture',state:'connected',send([status,n],at){
    if(status===0xf8||status===0x90)packets.push({at,status,n})
  },clear(){
    packets=packets.filter(e=>e.at<=ms)
    clears++
  }}
  ports.access={inputs:new Map(),outputs:new Map([[output.id,output]])}
  ports.connect('',output.id,'send',true)
  selectProgram=true
  Object.defineProperty(performance,'now',{value:()=>ms})
  ctx=new OfflineAudioContext(2,48000*2,48000)
  Object.defineProperty(ctx,'currentTime',{get:()=>ms/1000,configurable:true})
  graph=new StudioMix(ctx,p,true)
  meter=ctx.createAnalyser();levels=new Float32Array(meter.fftSize)
  graph.output.connect(meter).connect(ctx.destination)
  recorder=new TakeRecorder(ctx,meter,saveTake)
  voices=graph.voices
  health={check:()=>true}
  const play=()=>{start();clearInterval(timer)}
  const paint=()=>{update();cancelAnimationFrame(paintFrame)}
  const state=()=>$('sceneLaunch').textContent
  const resume=t=>{halt(false);ms=t;play();paint()}

  play()
  ms=130;paint()
  // B has been read in the chain. For the short case, C has too.
  bank[3].click();bank[4].click()
  ports.receive([0xc0,6],ms)
  const requested=state()
  if(scenario==='between paints'){
    ms=370;schedule() // B has sounded since the last animation frame.
    resume(400)
  }else if(scenario!=='continuous'){
    resume(180)
    if(scenario!=='once'){
      bank[5].click();bank[6].click()
      resume(200)
    }
  }
  const resumed=state(),bars=[]
  for(;ms<1450;ms+=10){
    schedule();paint()
    if(shown?.bar>0&&!shown.step&&!bars[shown.bar-1]){
      bars[shown.bar-1]=[S.letters[shown.scene],shown.meter,Math.round(shown.when*1000)]
      if(shown.scene===6)break
    }
  }
  const final=state()
  const notes=packets.filter(e=>e.status===0x90).slice(0,4).map(e=>[e.n,+e.at.toFixed(3)])
  const ticks=packets.filter(e=>e.status===0xf8).map(e=>+e.at.toFixed(3))
  delete ctx.currentTime
  const audio=await ctx.startRendering()
  const samples=audio.getChannelData(0),attacks=[]
  let last=-10000
  for(let i=0;i<samples.length;i++)if(Math.abs(samples[i])>.002){
    if(i-last>720)attacks.push(+(i/48).toFixed(3))
    last=i
  }
  return {scenario,requested,resumed,final,bars,notes,ticks,clears,attacks}
}

async function main(){
  const files=process.argv.slice(2)
  if(!files.length)files.push('studio.html')
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected hardware access')}
    }))
    for(const file of files)for(const scenario of ['continuous','once','twice','short','between paints']){
      await page.goto(pathToFileURL(file).href)
      const r=await page.evaluate(trial,scenario)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({edition:await page.title(),...r}))
      if(file!==files.at(-1))continue
      const short=scenario==='short',late=scenario==='between paints'
      const target=short?'04':'03'
      for(const cue of [r.requested,r.resumed])
        assert.ok(cue.startsWith('Scene G · Bar '+target+' · '),cue)
      assert.ok(r.final.startsWith('Scene G · Bar '+target+' · Reached'))
      assert.equal(r.clears,scenario==='continuous'?0:scenario==='once'||late?1:2)
      const first={continuous:350,once:405,twice:425,short:300,'between paints':350}[scenario]
      const times=short?[300,400,525,650]:late?[350,500,625,725]:[first,first+150,first+275,first+375]
      assert.ok(r.requested.endsWith('Replaced E · '+(short?'C already scheduled for bar 03':'B already scheduled for bar 02')))
      assert.deepEqual(r.bars,short?[['B','1/16',300],['C','1/8',400],['G','1/16',650]]:
        [['B','3/16',first],['G','2/16',times[3]]])
      assert.deepEqual(r.notes,times.map((ms,n)=>[(short?[44,48,49,64]:[44,45,46,64])[n],ms]))
      assert.equal(r.attacks.length,4)
      // Include the master compressor's lookahead and the Bass attack.
      const delay=r.attacks[0]-times[0]
      assert.ok(delay>=0&&delay<10)
      for(const [n,t] of times.entries())assert.ok(Math.abs(r.attacks[n]-t-delay)<1)
      // Tempo switches halfway through B's second step. Check all six
      // outgoing clock ticks, including those following the tempo change.
      const index=r.ticks.indexOf(times[1])
      assert.ok(index>=0)
      const pulse=short?[0,20.833,41.667,62.5,83.333,104.167]:[0,25,50,75,91.667,108.333]
      assert.deepEqual(r.ticks.slice(index,index+6),pulse.map(t=>+(times[1]+t).toFixed(3)))
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

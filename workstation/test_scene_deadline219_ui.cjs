// node workstation/test_scene_deadline219_ui.cjs [studio.html]
// Real scene controls, scheduler, transport display and offline audio. The
// clock, final chord cost and incoming MIDI callbacks are controlled here.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

function setup(short){
  p=Score.make()
  p.bpm=40
  if(short){
    p.chaining=true
    p.chain='ABCA'
    p.timing=[{bar:1,tick:0,meter:'1/16'}]
  }
  for(const [s,root] of [36,41,43,48].entries()){
    const cell=i=>p.scenes[s][i].steps[s===0&&!short?15:0]
    cell(0).note=root;cell(1).note=root+7;cell(2).note=root+12
    Object.assign(cell(3),{note:root+24,chord:'Major',gate:8})
    cell(12).velocity=cell(13).velocity=90
  }
  Score.validate(p)
  if(!setTimingMode('live'))throw Error('Live mode unavailable')
  ctx=new OfflineAudioContext(2,44100*13,44100)
  let now=0
  Object.defineProperty(ctx,'currentTime',{get:()=>now/1000,configurable:true})
  graph=new StudioMix(ctx,p,true)
  meter=ctx.createAnalyser();levels=new Float32Array(meter.fftSize)
  graph.output.connect(meter).connect(ctx.destination)
  recorder=new TakeRecorder(ctx,meter,saveTake)
  voices=graph.voices
  health={check:()=>true}
  clock=Score.cursor(p)
  when=timing.begin(ctx,p,clock,ports,false)
  const wake=timing.wake.bind(timing)
  timing.wake=(_, ...args)=>wake(now,...args)
  window.at=ms=>{now=ms}
  window.paint=()=>{update();cancelAnimationFrame(paintFrame)}
  window.label=()=>[ $('nextLaunch').textContent, $('sceneLaunch').textContent ]
  playing=true
}

async function replay({costMs,replaceLeadMs}){
  // Repeat the 2.18 A/B/C fixture. Only delay the setup of A's last hit.
  const dueMs=Math.round((when+16*Score.duration(p))*1000)
  const requests=[[dueMs-750,1],[dueMs-replaceLeadMs,2]]
  const reads=[],changes=[],clicks=[]
  const hit=graph.hit.bind(graph)
  graph.hit=(song,i,event,start,...args)=>{
    const result=hit(song,i,event,start,...args)
    if(i===0)reads.push([event.note,Math.round((start-ctx.currentTime)*1000)])
    if(i===13&&clock.bar===0)at(ctx.currentTime*1000+costMs)
    return result
  }
  for(let poll=0;poll<=dueMs+6020;poll=Math.max(ctx.currentTime*1000,poll+timing.settings.poll)){
    while(requests.length&&requests[0][0]<=poll){
      const [time,index]=requests.shift()
      if(time<ctx.currentTime*1000)throw Error('Click during simulated setup')
      at(time)
      const before=label()
      bank[index].click()
      clicks.push({before,after:label()})
    }
    at(poll)
    const n=reads.length
    schedule()
    if(n!==reads.length||frames[0]?.when<=ctx.currentTime)paint()
    const text=label()[1]
    if(text&&text!==changes.at(-1))changes.push(text)
  }
  const pressed=bank.findIndex(b=>b.getAttribute('aria-pressed')==='true')
  const final=label()
  const late=timing.lateVoices,restarts=timing.restarts
  delete ctx.currentTime
  const audio=await ctx.startRendering()
  if(ports.access||!audio.getChannelData(0).some(v=>Math.abs(v)>.002))throw Error('Expected local audio')
  return {costMs,replaceLeadMs,dueMs,reads,clicks,changes,final,pressed,late,restarts}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected MIDI access')}
    }))
    async function open(short){
      await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
      assert.ok(await page.isHidden('#sceneTiming'))
      await page.evaluate(setup,short)
    }
    for(const costMs of [0,25])for(const replaceLeadMs of [420,360,10]){
      await open(false)
      const row=await page.evaluate(replay,{costMs,replaceLeadMs})
      const late=replaceLeadMs===10||costMs===25&&replaceLeadMs===360
      const bar=late?'03':'02',next='Next launch · Bar '+bar
      const detail=late?' · B already scheduled for bar 02':' · Replaced B'
      const caption=state=>'Scene C · Bar '+bar+' · '+state+detail
      assert.equal(row.dueMs,6024)
      assert.deepEqual(row.reads.map(([n])=>n),[36,late?41:43,43])
      assert.equal(row.reads[1][1],costMs?383:32)
      assert.equal(row.late+row.restarts,0)
      assert.equal(row.pressed,2)
      assert.deepEqual(row.clicks[0].after,['Next launch · Bar 02','Scene B · Bar 02 · Queued'])
      assert.deepEqual(row.clicks[1].before,[next,'Scene B · Bar 02 · '+(late?'Scheduled':'Queued')])
      assert.deepEqual(row.clicks[1].after,[next,caption('Queued')])
      assert.deepEqual(row.changes.slice(-3),['Queued','Scheduled','Reached'].map(caption))
      assert.deepEqual(row.final,['Next launch · Bar 04',caption('Reached')])
      console.log(JSON.stringify(row))
    }
    // A 25 ms setup reads B before the last beat of A sounds. Pause can
    // now rewind across that read. Preserve both B and any later request.
    for(const choice of ['B','before','after','stop']){
      await open(false)
      const result=await page.evaluate(choice=>{
        const hit=graph.hit.bind(graph)
        graph.hit=(song,i,...args)=>{
          const result=hit(song,i,...args)
          if(i===13&&clock.bar===0&&clock.step===15)at(ctx.currentTime*1000+25)
          return result
        }
        for(let ms=0;ms<=5616;ms+=8){
          at(ms)
          if(ms===5304)bank[1].click()
          schedule();paint()
        }
        const prior=label()
        if(choice==='before')bank[2].click()
        halt(false)
        const paused=[$('sceneTiming').hidden,clock.scene,clock.step]
        if(choice==='stop')halt(true)
        start();clearInterval(timer);paint()
        if(choice==='after')bank[2].click()
        const resumed=label()
        const bars=[]
        for(let ms=5672;ms<=12100;ms+=8){
          at(ms);schedule();paint()
          if(shown?.bar>0)bars[shown.bar-1]=S.letters[shown.scene]
        }
        const final=label()
        halt(true)
        return {prior,paused,resumed,bars:bars.join(''),final}
      },choice)
      assert.deepEqual(result.prior,['Next launch · Bar 03','Scene B · Bar 02 · Scheduled'])
      assert.deepEqual(result.paused,[true,0,15])
      if(choice==='stop'){
        assert.deepEqual(result.resumed,['Next launch · Bar 02',''])
        assert.equal(result.final[1],'')
      }else{
        const cue=choice==='B'?'Scene B · Bar 02 · Scheduled':
          'Scene C · Bar 03 · Queued · B already scheduled for bar 02'
        assert.deepEqual(result.resumed,['Next launch · Bar 03',cue])
        assert.equal(result.bars,choice==='B'?'BB':'BC')
        assert.equal(result.final[1],cue.replace(/Scheduled|Queued/,'Reached'))
      }
    }
    // If advance already consumed B but its downbeat was never read,
    // Resume must still permit C to replace B in bar 2.
    await open(false)
    const replaceable=await page.evaluate(()=>{
      for(let ms=0;ms<=5616;ms+=8){
        at(ms)
        if(ms===5304)bank[1].click()
        schedule();paint()
      }
      const prior=label()
      halt(false);start();clearInterval(timer);paint()
      const resumed=label()
      bank[2].click()
      const changed=label()
      for(let ms=5624;ms<=6072;ms+=8){at(ms);schedule();paint()}
      return {prior,resumed,changed,scene:shown.scene}
    })
    assert.deepEqual(replaceable.prior,['Next launch · Bar 02','Scene B · Bar 02 · Queued'])
    assert.deepEqual(replaceable.resumed,replaceable.prior)
    assert.deepEqual(replaceable.changed,['Next launch · Bar 02','Scene C · Bar 02 · Queued · Replaced B'])
    assert.equal(replaceable.scene,2)
    // Very short bars can put several downbeats ahead of the painted cursor.
    // A fresh click must consult the scheduler even between animation frames.
    await open(true)
    const short=await page.evaluate(()=>{
      scheduleOne(.25)
      at(250);paint()
      bank[1].click()
      bank[2].click()
      const before=label()
      scheduleOne(.5);scheduleOne(.75)
      const stale=label()
      selectProgram=true
      ports.handlers.program(1,3)
      const after=label()
      scheduleOne(1)
      paint()
      return {before,stale,after,read:label(),bank:bank.map(b=>b.classList.contains('queued')),
        bars:frames.map(f=>S.letters[f.scene]).join(''),chain:p.chaining}
    })
    assert.deepEqual(short.before,['Next launch · Bar 02','Scene C · Bar 02 · Queued · Replaced B'])
    assert.deepEqual(short.stale,short.before)
    assert.equal(short.bars,'CCD')
    assert.equal(short.chain,false)
    assert.deepEqual(short.after,['Next launch · Bar 04','Scene D · Bar 04 · Queued · C already scheduled for bar 02'])
    assert.deepEqual(short.read,['Next launch · Bar 05',short.after[1].replace('Queued','Scheduled')])
    assert.deepEqual(short.bank,[false,false,false,true,false,false,false,false])
    for(const width of [320,390,768,1040,1440]){
      await page.setViewportSize({width,height:780})
      assert.ok(await page.evaluate(()=>['sceneTiming','nextLaunch','sceneLaunch'].every(key=>{
        const el=$(key),r=el.getBoundingClientRect()
        return r.left>=0&&r.right<=innerWidth&&r.height>0&&el.scrollWidth<=el.clientWidth+1
      })))
    }
    await page.click('#chain')
    assert.equal(await page.textContent('#sceneLaunch'),'')
    assert.equal(await page.locator('#bank .queued').count(),0)
    await page.click('#stop')
    assert.ok(await page.isHidden('#sceneTiming'))
    // A Follow start waits for the initial pulse. A request cannot displace
    // the first bar. Clicking again on the same target replaces the request.
    await open(true)
    const follow=await page.evaluate(()=>{
      ports.mode='follow'
      bank[1].click()
      const request=label()
      realtime(0xf8,0)
      at(10);paint()
      const after=label()
      bank[2].click()
      const replace=label()
      for(let i=1;i<=6;i++)realtime(0xf8,i*25)
      const selected=frames[0].scene
      $('stop').click()
      return {request,after,replace,selected}
    })
    assert.deepEqual(follow.request,['Next launch · Bar 02','Scene B · Bar 02 · Queued'])
    assert.deepEqual(follow.after,follow.request)
    assert.deepEqual(follow.replace,short.before)
    assert.equal(follow.selected,2)
    assert.ok(await page.isHidden('#sceneTiming'))
    assert.equal(await page.textContent('#sceneLaunch'),'')
    await open(false)
    const paused=await page.evaluate(()=>{
      ports.mode='follow'
      bank[1].click()
      $('play').click()
      const hidden=$('sceneTiming').hidden
      start();paint()
      const resumed=label()
      $('stop').click()
      return {hidden,resumed}
    })
    assert.deepEqual(paused,{hidden:true,resumed:follow.request})
    assert.ok(await page.isHidden('#sceneTiming'))
    assert.deepEqual(errors,[])
    console.log('Scene deadlines passed for six replacement times, Pause before and after the downbeat read, short bars, chain, MIDI callbacks, Stop and five widths.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

// node monotribe/test_rehearsal_ui.cjs [--long] [published monotribe.html URL]
// Exercise real browser audio and simulator transport with synthetic MIDI.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const model=require('./performance.js')

function instrument(){
  let ctx,tap,run,previous,timer
  const ring=new Float32Array(32768)
  const destinations=new WeakMap(),tapped=new WeakSet()
  const $=id=>document.getElementById(id)
  const grant=new EventTarget()
  const port=(id,type)=>Object.assign(new EventTarget(),{
    id,name:id,type,state:'connected',connection:'closed',
    async open(){this.connection='open';return this},
    async close(){this.connection='closed';return this},
    clear(){
      if(!run)return
      run.clears++
      // Follower replay can renew its clock-loss releases. Keep only
      // note-offs that had become due when the mock output was cleared.
      const now=performance.now()
      run.releases=run.releases.filter(e=>e.when<=now)
    },
    send(data,when=performance.now()){
      if(!run)return
      const time=ctx.currentTime+(when-performance.now())/1000
      if(data[0]===248){
        if(run.mode==='master')run.clock.push({time,when})
        else run.echoes++
      }
      else if(data[0]>=240)run.transport.push(data[0])
      else if(data[0]>>4===9&&data[2])run.attacks.push({channel:1+(data[0]&15),time,note:data[1]})
      else if(data[0]>>4===8)run.releases.push({channel:1+(data[0]&15),time,when,note:data[1]})
    }
  })
  const input=port('rehearsal-in','input')
  grant.inputs=new Map([[input.id,input]])
  grant.outputs=new Map([['rehearsal-out',port('rehearsal-out','output')]])
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>grant})
  function send(stamp,...bytes){
    const event=new Event('midimessage')
    Object.defineProperty(event,'timeStamp',{value:stamp})
    event.data=Uint8Array.from(bytes)
    input.dispatchEvent(event)
  }
  window.AudioContext=class extends AudioContext{
    constructor(...args){
      super(...args)
      ctx=this
      tap=this.createAnalyser()
      tap.fftSize=ring.length
      const mute=this.createGain()
      mute.gain.value=0
      tap.connect(mute)
      mute.connect(this.destination)
    }
    createGain(){
      const gain=super.createGain(), connect=gain.connect.bind(gain)
      gain.connect=(output,...args)=>{
        destinations.set(gain,output)
        return connect(output,...args)
      }
      return gain
    }
    createBufferSource(){
      const node=super.createBufferSource()
      const connect=node.connect.bind(node), start=node.start.bind(node)
      let target
      node.connect=output=>{target=output;return connect(output)}
      node.start=(at,offset)=>{
        // Monitor the post-fade backing only. Exclude ribbon, live input
        // and control oscillators so they cannot conceal a missing turn.
        if(run&&node.loop&&node.buffer.duration>=1.9){
          // A finite follower adds a common clock-loss gate after the
          // individual fades. Count that shared output only once.
          const bus=destinations.get(target)
          const final=bus instanceof GainNode?bus:target
          if(!tapped.has(final)){final.connect(tap);tapped.add(final)}
          run.starts.push({at,offset,duration:node.buffer.duration})
        }
        return start(at,offset)
      }
      return node
    }
  }
  const frame=()=>Math.round(ctx.currentTime*ctx.sampleRate)
  // The analyser holds only 32,768 frames. For the longer pauses capture
  // overlapping delayed copies of that same post-fade monitor. Each copy
  // ends one stride earlier. No extra signal reaches the audio output.
  const history=[]
  let stride=ring.length
  function extendRing(){
    const mute=ctx.createGain()
    mute.gain.value=0
    mute.connect(ctx.destination)
    stride=Math.min(24576,Math.round(ctx.sampleRate/2))
    for(let samples=stride;samples<ctx.sampleRate*2.9;samples+=stride){
      const delay=ctx.createDelay(3),monitor=ctx.createAnalyser()
      delay.delayTime.value=samples/ctx.sampleRate
      monitor.fftSize=ring.length
      tap.connect(delay).connect(monitor).connect(mute)
      history.push(monitor)
    }
  }
  function capture(){
    if(!run)return
    const end=frame(), count=end-previous
    if(!count)return
    const blocks=[]
    for(let i=0;i<=history.length&&i*stride<count;i++){
      const source=i?history[i-1]:tap
      source.getFloatTimeDomainData(ring)
      blocks.unshift(ring.slice(-Math.min(stride,count-i*stride)))
    }
    if(frame()!==end)return
    // Do not invent samples if a busy renderer missed an entire ring.
    const capacity=stride*(1+history.length)
    if(count>capacity)run.missed+=count-capacity
    run.blocks.push(...blocks)
    previous=end
  }
  setInterval(capture,50)
  function begin({tempos,mode,load,action}){
    const master=mode==='master', resume=mode==='continue'
    previous=frame()
    run={mode,tempos,action,base:previous,rate:ctx.sampleRate,missed:0,blocks:[],starts:[],
      transport:[],clock:[],attacks:[],releases:[],clears:0,echoes:0,partial:false,done:false,loadBursts:0}
    const steps=tempos.length*192, duration=tempos.length*480/tempos[0]
    let marker=0, next=performance.now(), n=0, stress=next+350
    const scene=window.sceneProbe
    if(action)$(action).click()
    else if(master)$(scene?'play':'dub').click()
    if(!master){
      if(resume)send(next,242,8,0)
      send(next,resume?251:250)
    }
    function advance(){
      const now=performance.now()
      if(load && now>=stress){
        // Simulate a small competing main-thread task in the long run.
        while(performance.now()-now<6){}
        stress+=350
        run.loadBursts++
      }
      if(master){
        if(!run.starts.length)return
        const elapsed=ctx.currentTime-run.starts[0].at
        const beat=60/tempos[0]
        if(scene)scene(run,Math.floor(elapsed*24/beat),send,now)
        else{
          if(!marker && elapsed>=beat/2){send(now,148,60,100);marker++}
          if(marker===1 && elapsed>=beat){send(now,132,60,0);marker++}
        }
        if(elapsed<duration)return
      }else{
        const limit=steps+(resume||scene?0:24)
        while(next<=now && n<limit){
          const bpm=tempos[Math.min(tempos.length-1,Math.floor(n/192))]
          const late=performance.now()-next
          run.clock.push({when:next,time:ctx.currentTime-late/1000,late})
          send(next,248)
          if(scene)scene(run,n,send,next)
          else if(!resume){
            if(n===60)send(next,184,11,88)
            if(n===72)send(next,184,11,112)
            // Begin a pass on A, then remove the clock halfway through it.
            if(n===steps-24){
              document.querySelector('[data-bank=a]').click()
              $('dub').click()
            }
            if(n===steps+4)send(next,148,71,90)
            if(n===steps+14)send(next,132,71,0)
          }
          n++
          next+=2500/bpm
        }
        if(n<limit)return
        run.partial=$('dub').getAttribute('aria-pressed')==='true'&&parseFloat($('progress').style.width)>20
      }
      clearInterval(timer)
      run.done=true
    }
    timer=setInterval(advance,4)
  }
  function finish(){
    capture()
    const data=run
    if(data.mode==='continue'||window.sceneProbe&&data.mode==='follower')send(performance.now(),252)
    if(data.mode==='master'&&$('play').classList.contains('running'))$('play').click()
    run=null
    const {rate,base,blocks,clock,mode,tempos,starts}=data
    const pcm=new Float32Array(blocks.reduce((n,a)=>n+a.length,0))
    let pos=0
    for(const a of blocks){pcm.set(a,pos);pos+=a.length}
    const turns=tempos.length*4, master=mode==='master'
    const anchors=Array.from({length:turns},(_,i)=>master?
      starts[0].at+i*120/tempos[0]:clock[i*48].time)
    const index=t=>Math.round(t*rate)-base
    let silent=0,gap=0,peak=0
    const last=anchors.at(-1)+120/tempos.at(-1)
    const end=Math.min(pcm.length,index(last-.025))
    const first=pcm.findIndex(x=>Math.abs(x)>1e-4)
    const final=pcm.findLastIndex(x=>Math.abs(x)>1e-4)
    const endMs=1000*(final+1-index(last))/rate
    const openingMs=1000*(first-index(anchors[0]))/rate
    for(let i=first;i<end;i++){
      const magnitude=Math.abs(pcm[i])
      peak=Math.max(peak,magnitude)
      silent=magnitude<1e-6?silent+1:0
      gap=Math.max(gap,silent)
    }
    // Find the minimum 1 ms energy between sustained, disjoint pitches.
    // This measures real post-gain PCM, independent of the painted playhead.
    const width=Math.round(rate*.001), radius=Math.round(rate*.105)
    const transitions=anchors.slice(1).map(t=>{
      const center=index(t)
      let best=Infinity, at=0, sum=0
      for(let i=center-radius;i<center+radius;i++){
        sum+=pcm[i]*pcm[i]
        if(i>=center-radius+width)sum-=pcm[i-width]*pcm[i-width]
        if(i>=center-radius+width && sum<best){best=sum;at=i-width/2}
      }
      return {phase:1000*(at-center)/rate,energy:Math.sqrt(best/width)}
    })
    const hz=anchors.map((t,i)=>{
      const midpoint=t+60/tempos[Math.floor(i/4)]
      const start=index(midpoint-.04), stop=index(midpoint+.04)
      let rises=0
      for(let k=start;k<stop;k++)if(pcm[k-1]<0&&pcm[k]>=0)rises++
      return rises*rate/(stop-start)
    })
    delete data.blocks
    return {...data,hz,anchors,transitions,peak,openingMs,endMs,gapMs:1000*gap/rate,samples:pcm.length}
  }
  window.rehearse={begin,finish,extendRing,get done(){return run?.done},
    disconnect(){input.state='disconnected';grant.dispatchEvent(new Event('statechange'))}}
}

const round=n=>Number(n.toFixed(3))
function stats(values){
  const ordered=values.map(Math.abs).sort((a,b)=>a-b)
  return {count:values.length,p95Ms:round(ordered[Math.ceil(.95*ordered.length)-1]),maxMs:round(ordered.at(-1))}
}
function summary(data){
  const {mode,clock,anchors,tempos,attacks,hz,starts,transitions}=data
  const master=mode==='master', b=i=>!!((i+(mode==='continue'?1:0))%2)
  const wrong=hz.filter((v,i)=>b(i)?v<480||v>1450:v<100||v>430).length
  const notes=anchors.map((t,i)=>Math.min(...attacks.filter(a=>a.channel===(b(i)?9:5)).map(a=>Math.abs(a.time-t)*1000)))
  const phase=stats(transitions.map(e=>e.phase))
  const report={mode,tempos,turns:hz.length,wrongTurns:wrong,sampleRate:data.rate,
    samples:data.samples,missedSamples:data.missed,peak:round(data.peak),maxSilenceMs:round(data.gapMs),
    pcmPhase:phase,clockPulses:clock.length,midiAttackPhase:stats(notes.slice(1)),
    firstPcmMs:round(data.openingMs),firstMidiMs:round(notes[0]),
    sourceStarts:starts.length,initialBufferBpm:Math.round(480/starts[0].duration),
    finalBufferBpm:Math.round(480/starts.at(-1).duration),loadBursts:data.loadBursts,transport:data.transport,
    clockEchoes:data.echoes,maxTroughRms:round(Math.max(...transitions.map(t=>t.energy)))}
  if(master){
    report.clockInterval=stats(clock.slice(1).map((p,i)=>p.when-clock[i].when-2500/tempos[0]))
    report.clockPhase=stats(anchors.map((time,i)=>1000*(clock[i*48]?.time-time)))
  }else report.inputDelivery=stats(clock.map(e=>e.late))
  return report
}

async function check(browser,url,long){
  const page=await browser.newPage({offline:!url,acceptDownloads:true,serviceWorkers:'block'})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(instrument)
  const response=await page.goto(url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href,{timeout:30000})
  if(url)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const click=id=>$(id).click()
  const factory=JSON.parse(await $('reference').textContent()).project
  factory.mode='link'
  factory.bpm=192
  for(const [name,note] of [['a',57],['b',81]]){
    const unit=factory[name]
    unit.tone={wave:'triangle',env:'gate',cutoff:4500}
    for(const pad of unit.synth)Object.assign(pad,{active:true,note,half:null,volume:100,gate:24,tie:true})
    for(const part of ['kick','snare','hat'])for(const pad of unit[part])
      Object.assign(pad,{active:true,level:0,half:0,roll:1})
  }
  const set=model.modern(model.read(factory))
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('open')])
  await chooser.setFiles({name:'rehearsal.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(set))})
  await $('status').filter({hasText:/Project opened/}).waitFor()
  await page.locator('#ports > summary').click()
  await click('notesConnect')
  await $('notesInput').selectOption('rehearsal-in')
  await $('inCC').check()
  await click('outConnect')
  await $('notesOutput').selectOption('rehearsal-out')
  await $('outClock').check()
  const results=[]
  async function play(mode,tempos){
    await page.evaluate(opts=>rehearse.begin(opts),{tempos,mode,load:long})
    await page.waitForFunction(()=>rehearse.done,null,{timeout:tempos.length*5000+10000})
    const data=await page.evaluate(()=>rehearse.finish())
    results.push(summary(data))
    return data
  }
  async function save(){
    const [file]=await Promise.all([page.waitForEvent('download'),click('save')])
    return JSON.parse(await readFile(await file.path(),'utf8'))
  }
  await play('master',Array(long?16:2).fill(192))
  const clockHistory=await page.evaluate(()=>{
    document.getElementById('readClockHistory').click()
    return document.getElementById('clockHistory').textContent
  })
  console.log('Master clock',clockHistory)
  ok(clockHistory.startsWith('50 ms queue target'))
  const recorded=await save()
  const note=recorded.patterns[0].flux.a.events.find(e=>e.pitch===6000)
  await click('rewind')
  await page.locator('#sync > summary').click()
  await click('midiConnect')
  await $('midiInput').selectOption('rehearsal-in')
  ok(await $('outClock').isDisabled())
  await page.locator('[data-bank=b]').click()
  await page.locator('#automation > summary').click()
  await $('controller').selectOption('11')
  await click('ccArm')
  const ramp=[192,156,216,180]
  const external=await play('follower',long?Array(4).fill(ramp).flat():ramp.slice(0,3))
  await $('midiState').filter({hasText:/Clock lost/}).waitFor()
  eq(await $('dub').getAttribute('aria-pressed'),'false')
  eq(await page.locator('#play.running').count(),0)
  const after=await save()
  const lane=after.patterns[0].automation.b
  await play('continue',Array(long?8:2).fill(192))
  eq(await page.locator('#play.running').count(),0)
  const report={long,syntheticMidi:true,clockHistory,results,flux:{at:note?.at,gate:note?.gate},
    controller:lane,partialBeforeLoss:external.partial,errors}
  console.log(JSON.stringify(report,null,2))
  eq(errors,[])
  ok(external.partial)
  eq(results[2].initialBufferBpm,results[1].tempos.at(-1))
  eq(after.patterns[0].flux,recorded.patterns[0].flux)
  ok(note&&Math.abs(note.at-48)<=8&&Math.abs(note.gate-48)<=8)
  eq(lane.map(e=>[e.cc,e.value]),[[11,88],[11,112]])
  ok(lane.every((e,i)=>Math.abs(e.at-(i+1)*48)<=5))
  for(const r of results){
    const master=r.mode==='master'
    eq(r.missedSamples,0)
    eq(r.wrongTurns,0)
    eq(r.clockEchoes,0)
    ok(r.sourceStarts>=2)
    eq(r.finalBufferBpm,r.tempos.at(-1))
    ok(Math.abs(r.firstPcmMs)<75 && r.firstMidiMs<75)
    ok(r.peak>.05 && r.maxSilenceMs<1)
    ok(r.pcmPhase.p95Ms<(master?5:35) && r.pcmPhase.maxMs<(master?10:75))
    ok(r.midiAttackPhase.p95Ms<(master?10:30) && r.midiAttackPhase.maxMs<80)
    if(master){
      eq(r.transport,[250,252])
      ok(r.clockPulses>=r.turns*48)
      ok(r.clockInterval.p95Ms<3 && r.clockPhase.maxMs<14)
    }else eq(r.transport,[])
  }
}

module.exports={instrument,stats}
if(require.main===module)(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  const args=process.argv.slice(2)
  try{await check(browser,args.find(s=>s!=='--long'),args.includes('--long'))}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

// node monotribe/test_overdub_ui.cjs [published monotribe.html URL]
// A real muted Chromium audio graph, synthetic MIDI, no device permissions.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const model=require('./performance.js')

function probe(){
  const trace={loops:[],tasks:[],midi:[],beats:0,pulses:0}
  const test=window.probe={trace,delay:350}
  setInterval(()=>trace.beats++,15)
  const grant=new EventTarget()
  function port(id,type){
    return Object.assign(new EventTarget(),{
      id,name:id,type,state:'connected',connection:'closed',
      async open(){this.connection='open';return this},
      async close(){this.connection='closed';return this},
      clear(){},
      send(data,time){trace.midi.push({status:data[0],time})}
    })
  }
  const input=port('probe-in','input'), output=port('probe-out','output')
  grant.inputs=new Map([[input.id,input]])
  grant.outputs=new Map([[output.id,output]])
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>grant})
  const inject=(value,stamp)=>{
    const e=new Event('midimessage')
    Object.defineProperty(e,'timeStamp',{value:stamp})
    e.data=Uint8Array.of(value)
    input.dispatchEvent(e)
  }
  let timer
  test.start=()=>{
    let next=performance.now()
    inject(250,next)
    function advance(){
      const now=performance.now()
      while(next<=now){
        inject(248,next)
        trace.pulses++
        next+=2500/200
      }
    }
    timer=setInterval(advance,4)
    advance()
  }
  test.stop=()=>{clearInterval(timer);inject(252,performance.now())}
  test.loss=()=>clearInterval(timer)

  // Stretch an actual worker calculation without blocking the UI thread.
  // Its original entry point still renders the real, checked chain.
  window.Blob=class extends Blob{
    constructor(parts,options){
      if(options?.type==='text/javascript'){
        parts=[...parts,`
          const renderTask=self.onmessage
          self.onmessage=e=>{
            const end=performance.now()+${test.delay}
            while(performance.now()<end){}
            renderTask(e)
          }
        `]
      }
      super(parts,options)
    }
  }
  const stamp=()=>({beats:trace.beats,pulses:trace.pulses,
    clocks:trace.midi.filter(m=>m.status===248).length,now:performance.now()})
  window.Worker=class extends Worker{
    constructor(...args){
      if(test.block)throw Error('Workers unavailable for test')
      super(...args)
    }
    postMessage(data){
      const task=this.task={start:stamp(),count:data.plan.order.length*data.plan.length}
      trace.tasks.push(task)
      const callback=this.onmessage
      test.replayStale=()=>callback({data:{count:task.count,
        samples:new Float32Array(Math.round(data.rate*task.count*15/data.bpm))}})
      this.addEventListener('message',()=>task.finish=stamp())
      super.postMessage(data)
    }
    terminate(){if(this.task)this.task.terminated=true;super.terminate()}
  }
  window.AudioContext=class extends AudioContext{
    createBufferSource(){
      const node=super.createBufferSource()
      const start=node.start.bind(node), stop=node.stop.bind(node), connect=node.connect.bind(node)
      let entry,target
      node.connect=output=>{target=output;return connect(output)}
      node.start=(at,offset)=>{
        if(node.loop && node.buffer.duration>1){
          // Tap just the two backing sources after their gain ramps. The
          // ribbon preview must never mask a gap in the active loop.
          if(!this.analyser){
            const analyser=this.analyser=this.createAnalyser()
            analyser.fftSize=32768
            const muted=this.createGain()
            muted.gain.value=0
            analyser.connect(muted)
            muted.connect(this.destination)
            test.capture=()=>{
              const last=trace.loops.at(-1)
              const age=this.currentTime-last.at
              if(age<.070)return null
              const samples=new Float32Array(analyser.fftSize)
              analyser.getFloatTimeDomainData(samples)
              const at=samples.length-Math.round(age*this.sampleRate)
              const width=Math.round(.040*this.sampleRate)
              if(at<width)throw Error('Missed the PCM inspection window')
              let silence=0,gap=0,peak=0
              for(const value of samples.slice(at-width,at+width)){
                peak=Math.max(peak,Math.abs(value))
                silence=Math.abs(value)<1e-6?silence+1:0
                gap=Math.max(gap,silence)
              }
              return {peak,gapMs:1000*gap/this.sampleRate}
            }
          }
          target.connect(this.analyser)
          entry={at,offset,duration:node.buffer.duration,now:this.currentTime,ramps:[]}
          trace.loops.push(entry)
          const ramp=target.gain.linearRampToValueAtTime.bind(target.gain)
          target.gain.linearRampToValueAtTime=(value,time)=>{
            entry.ramps.push({value,time})
            return ramp(value,time)
          }
        }
        return start(at,offset)
      }
      node.stop=when=>{
        if(entry)entry.stop=when??this.currentTime
        return stop(when)
      }
      return node
    }
  }
}

async function check(browser,url){
  const page=await browser.newPage({offline:!url,serviceWorkers:'block',acceptDownloads:true})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.stack))
  await page.addInitScript(probe)
  const response=await page.goto(url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href,{timeout:30000})
  if(url)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const click=id=>$(id).click()
  const state=()=>page.evaluate(()=>probe.trace)
  const factory=JSON.parse(await $('reference').textContent()).project
  factory.bpm=200
  factory.mode='a'
  const set=model.modern(model.read(factory))
  set.patterns=Array.from({length:8},(_,i)=>{
    const pat=structuredClone(set.patterns[0])
    pat.panel.a.synth.forEach(s=>Object.assign(s,{active:true,note:57+i,half:null,tie:true,gate:24}))
    pat.panel.a.tone.env='gate'
    return pat
  })
  set.chain=true
  set.order=Array.from({length:16},(_,i)=>i%8)
  model.validate(set)
  async function load(){
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('open')])
    await chooser.setFiles({name:'probe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(set))})
    await $('status').filter({hasText:/Project opened/}).waitFor()
  }
  async function save(){
    const [d]=await Promise.all([page.waitForEvent('download'),click('save')])
    return JSON.parse(await readFile(await d.path(),'utf8'))
  }
  await load()
  await page.locator('#ports > summary').click()
  await click('outConnect')
  await $('notesOutput').selectOption('probe-out')
  await $('outClock').check()
  await page.locator('#automation > summary').click()
  await $('controller').selectOption('74')
  async function arm(kind,external,continuing=false){
    if(!continuing)await click('rewind')
    await click(kind==='Flux'?'dub':'ccArm')
    if(external&&!continuing)await page.evaluate(()=>probe.start())
    await page.locator('#play.running').waitFor()
    if(kind==='Flux'){
      await $('ribbon').focus()
      await page.keyboard.press('Home')
      await page.keyboard.down('Space')
      await page.waitForFunction(()=>parseFloat(document.getElementById('progress').style.width)>5)
      await page.keyboard.up('Space')
    }else{
      await $('ccState').filter({hasText:/Recording/}).waitFor()
      await $('ccValue').press('End')
      await $('ccValue').press('ArrowLeft')
    }
  }
  async function exercise(kind,external){
    const before=await state()
    await arm(kind,external)
    await $('status').filter({hasText:/Overdub playing/}).waitFor().catch(async error=>{
      const {tasks,loops}=await state()
      console.error({tasks,loops,errors,status:await $('status').innerText(),
        ribbon:await $('recordStatus').innerText(),cc:await $('ccState').innerText()})
      throw error
    })
    const pcm=await (await page.waitForFunction(()=>probe.capture())).jsonValue()
    ok(pcm.peak>.01 && pcm.gapMs<1,'Unexpected backing silence '+JSON.stringify(pcm))
    const snapshot=await state()
    const task=snapshot.tasks.at(-1)
    ok(task.terminated && task.finish)
    eq(task.count,512)
    ok(task.finish.beats-task.start.beats>=3,'Main thread stalled during render')
    const loops=snapshot.loops.slice(before.loops.length)
    const [old,next]=loops.slice(-2)
    ok(old.stop>next.at && next.at>next.now,'Outgoing audio must overlap a scheduled source')
    eq(old.ramps.at(-1),{value:0,time:next.ramps[0].time})
    eq(next.ramps[0].value,1)
    ok(next.ramps[0].time>next.at)
    if(external){
      ok(task.finish.pulses-task.start.pulses>3)
      eq(snapshot.midi.slice(before.midi.length).filter(m=>m.status>=240),[])
      await page.evaluate(()=>probe.stop())
    }else{
      eq(loops.length,2)
      const position=(old.offset+next.at-old.at)%old.duration
      ok(Math.abs(next.offset-position)*44100<1,'Handoff moved by a sample or more')
      ok(task.finish.clocks-task.start.clocks>3)
      eq(snapshot.midi.slice(before.midi.length).filter(m=>m.status>=240&&m.status!==248).map(m=>m.status),[250])
      await click('play')
    }
    const saved=await save()
    if(kind==='Flux')ok(saved.patterns[0].flux.a.events.some(e=>e.pitch===4800))
    else ok(saved.patterns[0].automation.a.some(e=>e.cc===74&&e.value===126))
    eq(saved.patterns.slice(1),set.patterns.slice(1))
    console.log(kind,external?'external':'internal','worker ms',Math.round(task.finish.now-task.start.now),
      'max silence ms',pcm.gapMs.toFixed(3),'UI ticks',task.finish.beats-task.start.beats,
      'clocks',external?task.finish.pulses-task.start.pulses:
      task.finish.clocks-task.start.clocks)
    await load()
  }
  await exercise('Flux',false)
  await exercise('CC',false)
  // A second take while the first render is still busy supersedes it.
  // The latest job must include both changes without restarting the clock.
  await page.evaluate(()=>probe.delay=4000)
  const prior=await state()
  await arm('Flux',false)
  await $('status').filter({hasText:/Updating the backing/}).waitFor()
  await page.evaluate(()=>{probe.delay=350;probe.late=probe.replayStale})
  await arm('CC',false,true)
  await $('status').filter({hasText:/Overdub playing/}).waitFor()
  await page.evaluate(()=>probe.late())
  const revised=await state()
  eq(revised.tasks.length,prior.tasks.length+2)
  ok(revised.tasks.at(-2).terminated&&!revised.tasks.at(-2).finish)
  eq(revised.loops.length,prior.loops.length+2)
  eq(revised.midi.slice(prior.midi.length).filter(m=>m.status>=240&&m.status!==248).map(m=>m.status),[250])
  await click('play')
  const merged=(await save()).patterns[0]
  ok(merged.flux.a.events.length&&merged.automation.a.length)
  await load()
  await page.evaluate(()=>probe.delay=1500)
  await arm('Flux',false)
  await $('status').filter({hasText:/Updating the backing/}).waitFor()
  await click('undo')
  const stopped=await state()
  ok(stopped.tasks.at(-1).terminated)
  await page.evaluate(()=>probe.replayStale())
  eq((await state()).loops.length,stopped.loops.length)
  eq(await save(),set)
  await page.evaluate(()=>{probe.delay=350;probe.block=true})
  await arm('CC',false)
  await $('status').filter({hasText:/previous backing/}).waitFor()
  eq(await page.locator('#play.running').count(),1)
  await click('play')
  ok((await save()).patterns[0].automation.a.length)
  await page.evaluate(()=>probe.block=false)
  await load()
  await page.locator('#sync > summary').click()
  await click('midiConnect')
  await $('midiInput').selectOption('probe-in')
  await exercise('Flux',true)
  await exercise('CC',true)
  await page.evaluate(()=>probe.delay=1500)
  await arm('CC',true)
  await $('status').filter({hasText:/Updating the backing/}).waitFor()
  await page.evaluate(()=>probe.loss())
  await $('midiState').filter({hasText:/Clock lost/}).waitFor()
  const lost=await state()
  ok(lost.tasks.at(-1).terminated)
  await page.evaluate(()=>probe.replayStale())
  eq((await state()).loops.length,lost.loops.length)
  eq(await page.locator('#play.running').count(),0)
  ok((await save()).patterns[0].automation.a.length)
  eq(errors,[])
  console.log('Worker handoffs, continuous clock, cancellation, stale replies, blocked workers and lost clock passed.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2])}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

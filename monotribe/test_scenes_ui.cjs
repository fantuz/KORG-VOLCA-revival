// node monotribe/test_scenes_ui.cjs [--long] [URL or local monotribe.html]
// Shared audio tap and simulated Web MIDI grant from the clock rehearsal.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {instrument,stats}=require('./test_rehearsal_ui.cjs')
const model=require('./performance.js')

function actions(){
  const $=id=>document.getElementById(id)
  const slot=n=>$('sceneSlots').children[n-1].click()
  window.sceneProbe=(run,pulse,send,stamp)=>{
    window.sceneSend=(...data)=>send(performance.now(),...data)
    run.cues??=[]
    run.labels??=[]
    const cue=(index,grid=8)=>{
      $('sceneGrid').value=grid
      slot(index)
      run.cues.push($('sceneStatus').textContent)
    }
    // Poll timing is independent of the step display. Exercise replacement,
    // cancellation and a launch that must wait for the B overdub to finish.
    for(let n=(run.testPulse??-1)+1;n<=pulse;n++){
      const at=n%384
      if(run.action==='replayScenes'){
        if(n%48===24)run.labels.push($('chainStep').textContent)
        run.testPulse=n
        continue
      }
      if(n===6){
        slot(2)
        $('cancelScene').click()
        run.cancelled=!document.querySelector('#sceneSlots .queued')
        $('ccArm').click()
      }
      if(n===12){cue(3);cue(2)}
      if(n===60)send(stamp,184,11,run.mode==='master'?100:97)
      if(n===72)send(stamp,184,11,120)
      if(n>=384&&at===60)cue(2)
      if(at===108)cue(3,32)
      if(at===204)cue(2)
      if(at===348)cue(1)
      if(n%48===24)run.labels.push($('chainStep').textContent)
      run.testPulse=n
    }
  }
}

function review(data){
  const master=data.mode==='master'
  const notes=[57,69,76,81,57,76,81,76]
  const slots=[1,1,2,2,3,2,2,2]
  const expected=data.hz.map((_,i)=>notes[i%notes.length])
  const firsts=data.anchors.map((time,i)=>{
    const event=data.attacks.find(e=>e.note===expected[i]&&Math.abs(e.time-time)<.09)
    return event?1000*(event.time-time):Infinity
  })
  const errors=data.hz.map((hz,i)=>Math.abs(hz-440*2**((expected[i]-69)/12)))
  const report={mode:data.mode,turns:expected.length,wrongPitch:errors.filter(e=>e>65).length,
    cues:data.cues.length,missedSamples:data.missed,nearSilenceMs:+data.gapMs.toFixed(3),
    midiError:stats(firsts),transport:data.transport,echoes:data.echoes,
    clears:data.clears,loadBursts:data.loadBursts}
  if(master)report.clockError=stats(data.clock.slice(1).map((e,i)=>e.when-data.clock[i].when-2500/data.tempos[0]))
  console.log(JSON.stringify(report))
  if(report.wrongPitch||firsts.some(t=>Math.abs(t)>80))
    console.log({hz:data.hz,firsts,labels:data.labels,cues:data.cues,attacks:data.attacks.map(e=>e.note)})
  if(data.action!=='replayScenes')ok(data.cancelled)
  ok(data.cues.every(c=>c.startsWith('Queued')))
  eq(data.labels.map(l=>Number(l.split(' ')[0])),expected.map((_,i)=>slots[i%8]))
  eq(report.wrongPitch,0)
  eq(data.missed,0)
  eq(data.echoes,0)
  if(data.action!=='replayScenes')eq(data.clears,1)
  else if(!master)ok(data.clears>1)
  else{
    // A saved take ends naturally. Its timestamped releases and Stop
    // must be allowed to drain even if the last callback arrives late.
    eq(data.clears,0)
    const key=e=>[e.channel,e.note]
    eq(data.releases.map(key),data.attacks.map(key))
  }
  ok(data.gapMs<5)
  ok(report.midiError.maxMs<80)
  eq(data.transport,master?[250,252]:[])
  if(master){
    ok(data.clock.length>=expected.length*48)
    ok(report.clockError.p95Ms<3)
  }
}

async function setup(browser,target){
  const local=!target||!target.startsWith('http')
  const url=local?pathToFileURL(resolve(target||'docs/monotribe.html')).href:target
  const page=await browser.newPage({offline:local,acceptDownloads:true,serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(instrument)
  await page.addInitScript(actions)
  const response=await page.goto(url,{timeout:30000})
  if(!local)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const click=id=>$(id).click()
  const panel=JSON.parse(await $('reference').textContent()).project
  panel.mode='link'
  panel.bpm=192
  const set=model.modern(model.read(panel))
  set.patterns.push(structuredClone(set.patterns[0]))
  set.chain=true
  set.order=[0,1,0]
  for(const [i,p] of set.patterns.entries()){
    for(const [name,note] of [['a',i?76:57],['b',i?81:69]]){
      const unit=p.panel[name]
      unit.tone={wave:'triangle',env:'gate',cutoff:4500}
      for(const pad of unit.synth)Object.assign(pad,{active:true,note,half:null,volume:100,gate:24,tie:true})
      for(const part of ['kick','snare','hat'])for(const pad of unit[part])
        Object.assign(pad,{active:true,level:0,half:0,roll:1})
    }
  }
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('open')])
  await chooser.setFiles({name:'scenes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(set))})
  await $('status').filter({hasText:/Project opened/}).waitFor()
  eq(await page.locator('#sceneSlots button').count(),3)
  for(const width of [320,390,680,1280]){
    await page.setViewportSize({width,height:940})
    ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.locator('#ports > summary').click()
  await click('notesConnect')
  await $('notesInput').selectOption('rehearsal-in')
  await $('inCC').check()
  await click('outConnect')
  await $('notesOutput').selectOption('rehearsal-out')
  await $('outClock').check()
  await page.locator('[data-bank=b]').click()
  await page.locator('#automation > summary').click()
  await $('controller').selectOption('11')
  return {page,errors,set,$,click}
}

async function check(browser,target,long){
  const {page,errors,set,$,click}=await setup(browser,target)
  async function play(mode,tempos){
    await page.evaluate(opts=>rehearse.begin(opts),{tempos,mode,load:long})
    await page.waitForFunction(()=>rehearse.done,null,{timeout:tempos.length*5000+10000})
    const data=await page.evaluate(()=>rehearse.finish())
    review(data)
    eq(errors,[])
    eq(await page.locator('#sceneSlots .queued').count(),0)
    eq(await page.locator('#sceneSlots button:disabled').count(),3)
    const [file]=await Promise.all([page.waitForEvent('download'),click('save')])
    const saved=JSON.parse(await readFile(await file.path(),'utf8'))
    eq(saved.order,set.order)
    eq(saved.selected,set.selected)
    eq(saved.patterns[1],set.patterns[1])
    eq(saved.patterns[0].automation.b.map(e=>[e.cc,e.value]),[[11,mode==='master'?100:97],[11,120]])
  }
  await play('master',Array(long?16:2).fill(192))
  await click('rewind')
  await page.locator('#sync > summary').click()
  await click('midiConnect')
  await $('midiInput').selectOption('rehearsal-in')
  await play('follower',long?Array(4).fill([192,156,216,180]).flat():[192,156])
  // Stop arrived just before the last queued jump from slot 2 to 1.
  // Continue remembers the landed phase. Clock loss cancels the next
  // uncommitted scene. A subsequent absolute locate resets that phase.
  const resumed=await page.evaluate(()=>{
    sceneSend(251)
    sceneSend(248)
    document.querySelector('#sceneSlots button').click()
    return [document.querySelector('#chainStep').textContent,
      document.querySelectorAll('#sceneSlots .queued').length]
  })
  eq(resumed,['2 / 3 · P2',1])
  await $('midiState').filter({hasText:/Clock lost/}).waitFor()
  eq(await page.locator('#sceneSlots .queued').count(),0)
  const reset=await page.evaluate(()=>{
    const current=()=>document.querySelector('#chainStep').textContent
    sceneSend(242,32,0)
    sceneSend(251)
    sceneSend(248)
    const located=current()
    sceneSend(252)
    sceneSend(250)
    sceneSend(248)
    const fresh=current()
    sceneSend(252)
    return [located,fresh]
  })
  eq(reset,['2 / 3 · P2','1 / 3 · P1'])
  eq(errors,[])
  console.log('Scene launch passed on both clocks with replacement, cancellation, distinct repeated slots, recorded CC, Continue, lost clock and absolute locate.')
}
module.exports={setup,review}
if(require.main===module)(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  const args=process.argv.slice(2)
  try{await check(browser,args.find(s=>s!=='--long'),args.includes('--long'))}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

// node monotribe/test_scene_take_ui.cjs [--long] [URL or local monotribe.html]
// The same pitch, MIDI and PCM probes observe both the performance and replay.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {setup,review}=require('./test_scenes_ui.cjs')
const scene=require('./scenes.js')

async function check(browser,target,long){
  const {page,errors,set,$,click}=await setup(browser,target)
  const save=async id=>{
    const [d]=await Promise.all([page.waitForEvent('download'),click(id)])
    return JSON.parse(await readFile(await d.path(),'utf8'))
  }
  const open=raw=>$('file').setInputFiles({
    name:'take.json',mimeType:'application/json',buffer:Buffer.from(raw)})
  const size=long?8:2
  async function play(mode,action){
    const tempos=Array.from({length:size},(_,i)=>mode==='master'?192:[192,156,216,180][i%4])
    await page.evaluate(opts=>rehearse.begin(opts),{mode,tempos,action,load:long})
    if(action==='replayScenes'){
      await page.waitForSelector('#play.running')
      eq(await page.locator('#sceneSlots button:disabled').count(),3)
      ok(await $('cancelScene').isHidden())
    }
    await page.waitForFunction(()=>rehearse.done,null,{timeout:tempos.length*5000+10000})
    if(action==='replayScenes'&&mode==='master')
      await page.waitForSelector('#play.running',{state:'detached',timeout:2000})
    const data=await page.evaluate(()=>rehearse.finish())
    review(data)
    eq(errors,[])
    return data
  }
  for(const mode of ['master','follower']){
    if(mode==='follower'){
      await page.locator('#sync > summary').click()
      await click('midiConnect')
      await $('midiInput').selectOption('rehearsal-in')
    }
    const first=await play(mode,'recordScenes')
    const original=await save('save')
    const saved=scene.read(await save('saveScenes'))
    eq(saved.clock,mode==='master'?'internal':'midi')
    eq(saved.end,'stop')
    eq(saved.set,original)
    eq(original.order,set.order)
    eq(original.patterns[0].automation.b.map(e=>e.value),[mode==='master'?100:97,120])
    const expected=[]
    for(let at=0;at<size*32;at+=64){
      if(at)expected.push({at,slot:0,grid:8})
      expected.push({at:at+16,slot:1,grid:8},{at:at+32,slot:2,grid:32},{at:at+40,slot:1,grid:8})
    }
    if(saved.steps>size*32)expected.push({at:size*32,slot:0,grid:8})
    if(mode==='follower')eq(saved.steps,size*32)
    else ok(saved.steps>=size*32&&saved.steps<=size*32+3)
    eq(saved.launches,expected)
    eq(await page.locator('#takeEvents li').count(),expected.length)
    const again=await play(mode,'replayScenes')
    eq(first.labels,again.labels)
    eq(await save('saveScenes'),saved)
    eq(await save('save'),original)
    console.log(mode,saved.steps,'steps',saved.launches.length,'landed launches, replay matched')
  }
  // A pending launch can be armed yet never land. Simulate a dropped
  // external clock while the next cue is already locked for output.
  await click('recordScenes')
  await page.evaluate(()=>{
    sceneSend(250)
    for(let i=0;i<=47;i++){
      sceneSend(248)
      if(i===2)document.querySelector('#sceneSlots button').click()
    }
  })
  await $('takeStatus').filter({hasText:/Clock lost/}).waitFor()
  const interrupted=await save('saveScenes')
  eq([interrupted.end,interrupted.steps,interrupted.launches],['loss',8,[]])
  await click('recordScenes')
  await page.evaluate(()=>{sceneSend(251);sceneSend(248);sceneSend(252)})
  eq(await save('saveScenes'),interrupted)
  const raw=JSON.stringify(interrupted)
  await open(raw.replace('"steps":8','"st\\u0065ps":9,"steps":8'))
  await $('status').filter({hasText:/Cannot open/}).waitFor()
  eq(await save('saveScenes'),interrupted)
  await click('recordScenes')
  await page.evaluate(()=>{
    sceneSend(250)
    for(let i=0;i<=48;i++){
      sceneSend(248)
      if(i===2)document.querySelectorAll('#sceneSlots button')[2].click()
    }
    rehearse.disconnect()
  })
  await $('takeStatus').filter({hasText:/Disconnected/}).waitFor()
  const lost=await save('saveScenes')
  eq([lost.end,lost.steps,lost.launches],['disconnect',9,[{at:8,slot:2,grid:8}]])
  await click('midiConnect')
  await click('chain')
  ok(await $('replayScenes').isDisabled())
  eq(await save('saveScenes'),lost)
  await open(raw)
  await $('status').filter({hasText:/Scene take opened/}).waitFor()
  eq(await save('saveScenes'),interrupted)
  await click('tryScenes')
  match(await $('takeStatus').textContent(),/Take ready.*96 steps.*4 launches/)
  ok(await $('replayScenes').isEnabled())
  await page.locator('#sceneHistory summary').click()
  for(const width of [320,390,680,1280]){
    await page.setViewportSize({width,height:940})
    ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  eq(errors,[])
  console.log('Unplayed cues, MIDI interruption, Continue, duplicate keys, source edits and file exchange passed.')
}
;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  const args=process.argv.slice(2)
  try{await check(browser,args.find(s=>s!=='--long'),args.includes('--long'))}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})

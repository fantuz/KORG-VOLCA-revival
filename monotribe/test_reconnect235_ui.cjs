// Controlled internal-clock gaps with the original rehearsal rig. No device I/O.
'use strict'
const {chromium}=require('playwright')
const {strict:assert}=require('node:assert')
const fs=require('node:fs')
const path=require('node:path')
const {instrument}=require('../monotribe/test_rehearsal_ui.cjs')
const model=require('../monotribe/performance.js')
const source=fs.readFileSync(path.resolve(__dirname,'../docs/monotribe.html'),'utf8')
async function trial(browser,follower,cancellable){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
    const url='https://studio.invalid/monotribe.html'
    await page.route(url,route=>route.fulfill({contentType:'text/html',body:source}))
    await page.addInitScript(instrument)
    await page.goto(url)
    const click=id=>page.click('#'+id)
    const ref=JSON.parse(await page.textContent('#reference')).project
    ref.mode='link'
    ref.bpm=192
    const original=model.modern(model.read(ref))
    const [choose]=await Promise.all([page.waitForEvent('filechooser'),click('open')])
    await choose.setFiles({name:'clock.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(original))})
    await page.locator('#status').filter({hasText:/Project opened/}).waitFor()
    await page.click('#ports > summary')
    await click('notesConnect')
    await page.selectOption('#notesInput','rehearsal-in')
    await page.check('#inCC')
    await click('outConnect')
    await page.selectOption('#notesOutput','rehearsal-out')
    await page.check('#outClock')
    if(follower){
      await click('sync > summary')
      await click('midiConnect')
      await page.selectOption('#midiInput','rehearsal-in')
    }
    await page.evaluate(async ({follower,cancellable})=>{
      const access=await navigator.requestMIDIAccess()
      const out=access.outputs.get('rehearsal-out'),input=access.inputs.get('rehearsal-in')
      if(!cancellable)out.clear=undefined
      const rows=window.rows=[]
      out.send=(data,at)=>rows.push({data:Array.from(data),at:at??performance.now()})
      window.drop=(p,connection)=>{
        const port=p==='output'?out:input
        port.connection=connection
        port.dispatchEvent(new Event('statechange'))
        access.dispatchEvent(new Event('statechange'))
      }
      window.send=(...bytes)=>{
        const event=new Event('midimessage')
        event.data=Uint8Array.from(bytes)
        input.dispatchEvent(event)
      }
      window.start=()=>{
        if(follower){
          send(250)
          window.timer=setInterval(()=>send(248),13)
        }else document.getElementById('dub').click()
      }
      start()
    },{follower,cancellable})
    await page.waitForFunction(()=>rows.some(e=>e.data[0]>>4===9))
    if(follower)await click('dub')
    await page.evaluate(()=>send(148,64,90))
    await page.waitForTimeout(80)
    await page.evaluate(()=>{send(132,64,0);drop('output','pending')})
    assert.equal(await page.locator('#play.running').count(),0)
    assert.equal(await page.inputValue('#notesOutput'),'')
    const notice=await page.textContent('#portState')
    assert.match(notice,/Releases unconfirmed/)
    assert.match(notice,cancellable?/queue cancellation requested/:/queue cancellation unavailable/)
    const before=await page.evaluate(()=>{drop('output','closed');return rows.length})
    await page.waitForTimeout(110)
    assert.equal(await page.evaluate(()=>rows.length),before)
    assert.match(await page.textContent('#notesOutput'),/reconnect/)
    await page.selectOption('#notesOutput','rehearsal-out')
    await page.waitForFunction(()=>document.getElementById('routeHistory').textContent.includes('Output selected manually'))
    assert.match(await page.textContent('#routeHistory'),/Lost output/)
    assert.equal(await page.locator('#receiverWarning').getAttribute('hidden'),null)
    assert.match(await page.textContent('#receiverWarning'),/survive the queue deadline/)
    assert.equal(await page.isChecked('#outClock'),false)
    assert.equal(await page.isChecked('#outCC'),false)
    assert.equal(await page.evaluate(()=>rows.length),before)
    if(follower){
      await page.evaluate(()=>{clearInterval(timer);drop('input','pending');drop('input','closed');send(250);send(248)})
      for(const field of ['notesInput','midiInput']){
        assert.equal(await page.inputValue('#'+field),'')
        await page.selectOption('#'+field,'rehearsal-in')
      }
      assert.equal(await page.isChecked('#inCC'),false)
      assert.equal(await page.locator('#play.running').count(),0)
    }else await page.check('#outClock')
    await page.evaluate(()=>start())
    await page.waitForFunction(n=>rows.slice(n).some(e=>e.data[0]>>4===9),before)
    await click('play')
    const summary=await page.evaluate(n=>{
      clearInterval(window.timer)
      const attacks=group=>group.filter(e=>e.data[0]>>4===9).length
      return {before:attacks(rows.slice(0,n)),after:attacks(rows.slice(n)),
        clocks:rows.filter(e=>e.data[0]===248).length,
        transport:rows.filter(e=>[250,251,252].includes(e.data[0])).map(e=>e.data[0])}
    },before)
    assert.deepEqual(errors,[])
    assert.equal(await page.locator('#play.running').count(),0)
    if(follower){assert.equal(summary.clocks,0);assert.deepEqual(summary.transport,[])}
    else assert.ok(summary.clocks>0&&summary.transport.at(-1)===252)
    console.log(JSON.stringify({follower,cancellable,...summary}))
  }finally{await page.close()}
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const follower of [false,true])for(const cancellable of [true,false])
      await trial(browser,follower,cancellable)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

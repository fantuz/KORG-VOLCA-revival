// Exercise the actual editor and Web Audio queue without sending MIDI.
// The synthetic lead lets us inspect pending voices before they sound.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

// Set only the scheduler's clock readings for one synchronous edit, keeping
// the actual sources safely in the future. A real muted master tap checks
// the resulting notes. These are controlled offsets, not physical latency.
async function replay(page,example,short){
  const result=await page.evaluate(async({example,short})=>{
    const song=Score.make(),lane=song.scenes[0][0]
    const index=example.step-1,n=short?0:index
    song.bpm=60;song.mix[0].decay=0
    if(short)lane.length=2
    lane.steps[n].gate=2
    if(!project(song))throw Error('Cannot open replay')
    await audio()
    let finish
    const wav=new Promise(resolve=>{finish=resolve})
    const tap=new TakeRecorder(ctx,meter,finish)
    await tap.start({timing:true})
    const due=ctx.currentTime+.35
    clock={...Score.cursor(p),bar:example.bar-1,step:index,position:index}
    playing=true
    let time=due-example.readMs/1000,prior,queuedAtCopy
    const copy=remember
    Object.defineProperty(ctx,'currentTime',{configurable:true,get:()=>time})
    try{
      scheduleOne(due)
      if(!short){bank[1].click();bank[2].click()}
      prior=JSON.stringify(p)
      // The real reports give no cost breakdown. Test an illustrative
      // copy delay that would reduce the remaining lead to just 4.7 ms.
      remember=()=>{
        queuedAtCopy=voices.live.size
        time+=.010
        copy()
      }
      time=due-example.clickMs/1000
      lines[0].pads[n].click()
    }finally{delete ctx.currentTime;remember=copy}
    const edited=JSON.stringify(p),decision=liveEdits.entries[0]
    const label=$('editList').querySelector('.editTiming')?.textContent
    scheduleOne(due+.25)
    scheduleOne(due+.50)
    const scenes=frames.map(f=>S.letters[f.scene]).join('')
    const limit=performance.now()+5000
    while(ctx.currentTime<due+.70&&performance.now()<limit)await new Promise(r=>setTimeout(r,15))
    tap.stop()
    halt(true)
    const take=await StudioBenchmark.measure(await wav)
    $('undo').click()
    const restored=JSON.stringify(p)===prior
    $('redo').click()
    const reapplied=JSON.stringify(p)===edited
    return {bar:example.bar,short,queuedAtCopy,scenes,restored,reapplied,label,
      decision:decision.text,previous:decision.previous,attacks:take.attacks.length}
  },{example,short})
  assert.equal(result.queuedAtCopy,1)
  assert.equal(result.decision,'Queued')
  assert.equal(result.scenes,short?'AAA':'AAC')
  assert.equal(result.attacks,short?2:1)
  assert.ok(result.restored&&result.reapplied)
  const ageMs=example.bar===4?58.6:18.6
  assert.deepEqual(result.previous,{bar:example.bar-1,step:14,ageMs,leadMs:14.7})
  assert.equal(result.label,'Last read '+String(example.bar).padStart(2,'0')+'.15 · '+ageMs+' ms before edit · 14.7 ms to that step')
  return result
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(/^https?:/,route=>route.abort())
    await page.addInitScript(()=>{
      window.confirm=()=>true
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        window.midiRequests++
        throw Error('Unexpected MIDI request')
      }})
    })
    await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
    const status=page.locator('#editFeedback')
    assert.equal(await status.getAttribute('role'),'status')
    assert.equal(await status.getAttribute('aria-live'),'polite')
    assert.equal(await status.getAttribute('aria-atomic'),'true')
    assert.equal(await status.textContent(),'')
    const byStep=n=>page.getByRole('button',{name:'Volca Bass VCO 1 step '+n,exact:true})
    await page.evaluate(async()=>{
      if(!project(Score.make())||!setTimingMode('live'))throw Error('Could not start the test')
      await audio()
      playing=true
      clock=Score.cursor(p)
      scheduleOne(ctx.currentTime+20,performance.now()+20000)
      window.originalStatus=$('status').textContent
    })
    const first=byStep(1),log=[]
    const check=async(expected,n,count)=>{
      const text=await status.textContent()
      assert.equal(text,expected+' · Scene A · Volca Bass VCO 1 · step 0'+n)
      assert.equal(await page.evaluate(()=>voices.live.size),count)
      assert.ok(await page.evaluate(()=>$('status').textContent===originalStatus))
      assert.ok(await status.evaluate(el=>el.scrollWidth<=el.clientWidth))
      log.push(text)
    }
    await first.focus()
    await page.keyboard.press('Enter')
    await check('Queued',1,1)
    assert.ok(await first.evaluate(el=>el===document.activeElement))
    await page.keyboard.press('Enter')
    await check('Removed pending hits',1,0)
    await byStep(2).click()
    await check('In pattern · on next read',2,0)
    await page.evaluate(()=>{write=true})
    await first.click()
    await check('Next loop · queued step unchanged',1,0)
    await page.evaluate(()=>{
      write=false
      // A frame may reach its timestamp before the next paint. It has no voices.
      frames[0].when=ctx.currentTime
      lines[0].pads[0].click()
      lines[0].pads[0].click()
    })
    await check('Next loop · step passed',1,0)
    await page.evaluate(()=>$('undo').click())
    assert.equal(await status.textContent(),'')
    await byStep(3).click()
    await check('In pattern · on next read',3,0)
    await page.evaluate(()=>halt(true))
    assert.equal(await status.textContent(),'')
    // Pause, Undo and Stop clear the live announcement, while a review
    // remains possible after the passage. Closed history builds no rows.
    const open=page.locator('#showEdits'),list=page.locator('#editList')
    const rows=list.locator('li'),only=page.locator('#deferredEdits')
    const count=page.locator('#editCount'),clear=page.locator('#clearEdits')
    const position=()=>rows.locator('.editWhen').allTextContents()
    assert.equal(await rows.count(),0)
    assert.equal(await open.getAttribute('aria-expanded'),'false')
    assert.equal(await open.getAttribute('aria-controls'),'editHistory')
    await open.focus()
    await page.keyboard.press('Space')
    assert.equal(await open.getAttribute('aria-expanded'),'true')
    assert.ok(await open.evaluate(el=>el===document.activeElement))
    assert.equal(await rows.count(),7)
    assert.equal((await position()).at(-1),'#1 · Lead-in')
    assert.equal((await position())[0],'#7 · 01.01')
    assert.equal(await list.getAttribute('aria-live'),null)
    assert.equal(await page.evaluate(()=>playing),false)
    await only.check()
    assert.deepEqual(await position(),['#6 · 01.01','#5 · 01.01','#4 · Lead-in'])
    const visits=()=>rows.locator('.editVisit').allTextContents()
    assert.deepEqual(await visits(),['Undo before read','Edited again before read','Edited again before read'])
    assert.equal(await count.textContent(),'7 recent · 3 deferred')
    const before=()=>page.evaluate(()=>[JSON.stringify(p),undo.length,redo.length,localStorage.getItem(storageKey)])
    const stored=await before()
    await clear.click()
    assert.deepEqual(await before(),stored)
    assert.equal(await rows.count(),0)
    assert.ok(await page.locator('#editEmpty').isVisible())
    assert.ok(!await only.isChecked())
    await page.evaluate(()=>{
      // The destination must survive even when the selection changes.
      playing=true
      clock=Score.cursor(p)
      const edit=(id,value)=>{
        $(id).value=value
        $(id).dispatchEvent(new Event('change'))
      }
      toggle(3,2)
      edit('chord','Major')
      edit('pitch','62')
      toggle(12,3)
      edit('stutter','48')
      edit('depth','73')
      edit('condition','odd')
      toggle(22,4)
      edit('roll','3/1')
      $('accent').click()
      halt(false)
    })
    assert.deepEqual(await rows.locator('strong').allTextContents(),['Accent on','Roll · 3/1','Step on',
      'Pass · Odd','Depth · 73','Stutter · Triple','Step on','Pitch · D4','Chord · Major','Step on'])
    assert.equal(await rows.first().locator('.editWhat').textContent(),'Scene A · Volca Kick Bass drum · step 05')
    assert.equal(await rows.last().locator('.editWhat').textContent(),'Scene A · Volca Keys Chords · step 03')
    for(const width of [320,390,800,1060,1440]){
      await page.setViewportSize({width,height:740})
      assert.ok(await page.evaluate(()=>['editHistory','editList','showEdits'].every(id=>
        $(id).scrollWidth<=$(id).clientWidth)), 'History overflow at '+width)
    }
    // Filtering never gives deferred rows a longer lifetime.
    await only.check()
    await page.evaluate(()=>{
      reportEdit('late','Step on')
      for(let i=0;i<31;i++)reportEdit('queued','Step off')
    })
    assert.equal(await rows.count(),1)
    await page.evaluate(()=>reportEdit('queued','Step on'))
    assert.equal(await rows.count(),0)
    assert.ok(await page.locator('#editEmpty').isVisible())
    await only.uncheck()
    assert.equal(await rows.count(),32)
    await open.click()
    assert.equal(await rows.count(),0)
    await open.click()
    assert.equal(await rows.count(),32)
    const earlier=await position()
    await page.evaluate(()=>{
      try{project(Score.make(),[],()=>{throw Error('Simulated failure')})}
      catch(e){if(e.message!=='Simulated failure')throw e}
    })
    assert.deepEqual(await position(),earlier)
    await page.evaluate(()=>project(Score.make()))
    assert.equal(await rows.count(),0)
    assert.equal(await count.textContent(),'0 recent · 0 deferred')
    // A two-step lane repeats before the next bar. Read only the selected
    // address, keep the polite message intact and do not steal review focus.
    await page.evaluate(()=>{
      p.scenes[0][3].length=p.scenes[0][0].length=2
      playing=true
      clock=Score.cursor(p)
      scheduleOne(ctx.currentTime+20)
      frames[0].when=ctx.currentTime
      toggle(3,0)
      scheduleOne(ctx.currentTime+21)
    })
    const announcement=await status.textContent()
    assert.deepEqual(await visits(),['Waiting for read'])
    await list.focus()
    await page.evaluate(()=>scheduleOne(ctx.currentTime+22))
    await page.waitForFunction(()=>$('visit-1').textContent.startsWith('Read'))
    assert.deepEqual(await visits(),['Read 01.03 · 3 attacks'])
    assert.equal(await status.textContent(),announcement)
    assert.ok(await list.evaluate(el=>el===document.activeElement))
    assert.equal(await page.evaluate(()=>voices.live.size),3)
    assert.match(await rows.first().locator('.editTiming').innerText(),/^Last read 01\.01/)
    // This time an already queued repetition takes the edit immediately.
    await page.evaluate(()=>toggle(0,0))
    assert.deepEqual(await visits(),['Read 01.03 · 1 attack','Read 01.03 · 3 attacks'])
    assert.equal(await page.evaluate(()=>voices.live.size),4)
    // Emulate the routed flag without opening a port. Removing both cells
    // leaves all queued voices intact and the next pattern read sees them off.
    await open.click()
    await page.evaluate(()=>{
      ports.notes=true
      toggle(0,0)
      toggle(3,0)
      ports.notes=false
      scheduleOne(ctx.currentTime+23)
      scheduleOne(ctx.currentTime+24)
    })
    assert.equal(await rows.count(),0)
    assert.equal(await page.evaluate(()=>voices.live.size),4)
    await open.click()
    assert.deepEqual(await visits(),['Read 01.05 · step off','Read 01.05 · step off',
      'Read 01.03 · 1 attack','Read 01.03 · 3 attacks'])
    assert.match(await rows.first().textContent(),/MIDI queue unchanged/)
    assert.match(await page.locator('#editHelp').textContent(),/MIDI delivery/)
    await page.evaluate(()=>{
      write=true
      toggle(0,0)
      write=false
      halt(true)
    })
    assert.equal((await visits())[0],'Stopped before read')
    assert.equal(await page.evaluate(()=>liveEdits.pending.size),0)
    // One sixteenth per bar. The same address in scene B must never
    // consume scene A's pending edit. Repeat with the return already queued.
    await page.evaluate(()=>{
      window.shortSong=chain=>{
        const song=Score.make()
        song.chaining=chain
        song.chain='AB'
        song.timing=[{bar:1,tick:0,meter:'1/16'}]
        if(!project(song))throw Error('Cannot open short song')
        playing=true
        clock=Score.cursor(p)
        scheduleOne(ctx.currentTime)
      }
      shortSong(true)
      toggle(3,0)
      scheduleOne(ctx.currentTime+20)
    })
    await page.waitForFunction(()=>$('visit-1')?.textContent.endsWith('A → B'))
    assert.deepEqual(await visits(),['Waiting for read · A → B'])
    await page.evaluate(()=>scheduleOne(ctx.currentTime+21))
    await page.waitForFunction(()=>$('visit-1').textContent.startsWith('Read'))
    assert.deepEqual(await visits(),['Read 03.01 · 3 attacks · A → B → A'])
    await page.evaluate(()=>{
      halt(true)
      shortSong(true)
      scheduleOne(ctx.currentTime+20)
      scheduleOne(ctx.currentTime+21)
      toggle(3,0)
    })
    assert.match(await status.textContent(),/^Queued for scene return/)
    assert.deepEqual(await visits(),['Read 03.01 · 3 attacks · A → B → A'])
    // A queued launch may be replaced before any new scene has been read.
    // This edit is initially ahead of the playhead and outside the filter.
    await page.evaluate(()=>{halt(true);shortSong(false);toggle(0,1)})
    await only.check()
    assert.equal(await rows.count(),0)
    await page.evaluate(()=>{bank[1].click();bank[2].click()})
    assert.equal(await count.textContent(),'1 recent · 0 deferred')
    assert.ok(await only.evaluate(el=>el===document.activeElement))
    await page.evaluate(()=>{
      scheduleOne(ctx.currentTime+20)
      scheduleOne(ctx.currentTime+21)
    })
    await page.waitForFunction(()=>$('visit-1')?.textContent.endsWith('A → C'))
    assert.deepEqual(await visits(),['Waiting for read · A → C'])
    assert.equal(await count.textContent(),'1 recent · 1 deferred')
    assert.match(await status.textContent(),/^In pattern · on next read/)
    assert.ok(await only.evaluate(el=>el===document.activeElement))
    await page.evaluate(()=>{
      bank[0].click()
      scheduleOne(ctx.currentTime+22)
      scheduleOne(ctx.currentTime+23)
      halt(true)
    })
    assert.deepEqual(await visits(),['Read 05.01 · 1 attack · A → C → A'])
    // The A/B tool renders snapshots independently. Its range crosses the
    // A/B chain boundary here and plays the target, but cannot confirm a
    // live read ended by Pause, even after alternating both snapshots.
    await page.evaluate(()=>{
      shortSong(true)
      toggle(3,0)
      scheduleOne(ctx.currentTime+20)
      $('openLoop').click()
      if($('rehearsal').open)throw Error('Unexpected rehearsal during playback')
      halt(false)
    })
    assert.deepEqual(await visits(),['Paused before read · A → B'])
    const saved=await before()
    await page.click('#openLoop')
    await page.fill('#loopLength','2')
    await page.click('#loopKeep')
    await page.click('[data-hear=alternate]')
    await page.click('#loopPlay')
    await page.waitForFunction(()=>$('loopStatus').textContent.includes('current · alternating'))
    await page.keyboard.press('Escape')
    assert.deepEqual(await visits(),['Paused before read · A → B'])
    assert.deepEqual(await before(),saved)
    const missed=require('./edits-2.17.json').minutes.filter(m=>m.edition.endsWith('2.17'))
      .flatMap(m=>m.rows.filter(r=>r.add&&r.onsetMs===null))
    assert.equal(missed.length,2)
    const replays=[]
    for(const example of missed)for(const short of [true,false])
      replays.push(await replay(page,example,short))
    await page.setViewportSize({width:320,height:780})
    assert.ok(await list.evaluate(el=>el.scrollWidth<=el.clientWidth))
    assert.equal(await rows.first().locator('.editTiming').innerText(),replays.at(-1).label)
    assert.equal(await page.evaluate(()=>window.midiRequests),0)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({chromium:browser.version(),log,replays}))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

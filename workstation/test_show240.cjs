'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
for(const name of ['samples','synth','project','automation','benchmark','setlist','show',
    '../recovery/preservation','../recovery/rig','../recovery/rig_refs','../recovery/transaction',
    'archive','inspection','preservation_drill'])require('./'+name)
const {reconnect}=require('../monotribe/restart239.cjs')
const {restartGuard}=require('../monotribe/ports')
const V=require('../monotribe/voice')
test('three set identities survive two passes and invalid boundaries are rejected',()=>{
  const scores=StudioSetlist.evening().projects
  const plan=StudioShow.plan(scores,2,[1,1,1])
  assert.deepEqual(plan.order.map(x=>[x.pass,x.set,x.localSong]),[[1,1,1],[1,2,1],[1,3,1],[2,1,1],[2,2,1],[2,3,1]])
  for(const bad of [[],[1,1],[1,0,2],[1,1,1,1,1],[3.5],['3']])assert.throws(()=>StudioShow.plan(scores,1,bad))
  assert.deepEqual(StudioShow.countMarkers(4,[1,2,2,4,9]),{missing:1,duplicates:1,unexpected:1,ordered:false})
  assert.equal(StudioShow.countMarkers(3,[2,1,3]).ordered,false)
})
test('a private checklist cannot fill in unknown working or saved evidence or switch instruments',()=>{
  const set=StudioSetlist.evening(),book=PreservationDrill.fixture().preservation
  const units=structuredClone(book.manual)
  for(const u of Object.values(units))delete u.note
  book.report={units,programs:Array(32).fill('recorded'),references:Array(16).fill(1)}
  units.keys.working='recorded'
  units.bass.slots[0]='recorded'
  units.kick.alias='another'
  const input=JSON.stringify(book)
  const r=PreservationDrill.review([set,book])
  assert.equal(r.units.length,7)
  assert.equal(r.songs,3)
  assert.equal(r.units.find(i=>i.id==='kick').conflicts,16)
  assert.equal(r.units.find(i=>i.id==='keys').working,'partial')
  assert.equal(r.units.find(i=>i.id==='bass').conflicts,1)
  assert.ok(r.units.every(i=>i.startup==='unknown'))
  r.units.at(-1).startup='conflict'
  const file=PreservationDrill.checklist(r)
  assert.deepEqual(PreservationDrill.review([book,file,set]),r)
  assert.equal(JSON.stringify(book),input)
  assert.ok(!JSON.stringify(file).includes('Example only'))
  file.units['monotribe-a'].alias=file.units['monotribe-b'].alias
  for(const rows of [[set,file,book],[set,book,set],[set],[{...set,projects:[{}]},book]])
    assert.throws(()=>PreservationDrill.review(rows))
})
test('a returning output under a changed ID waits even after a successful clear request',async()=>{
  const rows=await reconnect()
  for(const changed of [true,false]){
    const group=rows.filter(r=>r.changed===changed),guarded=group.filter(r=>!r.control)
    assert.equal(guarded.length,8)
    assert.ok(guarded.every(r=>!r.truncated))
    assert.equal(guarded.filter(r=>r.manualRelease).length,5)
    assert.equal(group.filter(r=>r.control&&r.truncated).length,3)
  }
  let now=100
  const guard=restartGuard(()=>now)
  guard.remember({id:'old',until:350},'requested')
  guard.remember({id:'new',until:200},'failed')
  assert.equal(guard.remaining('new'),250)
  assert.equal(guard.remaining(''),0)
  now=349.8
  assert.equal(guard.remaining('changed'),1)
  now=350
  assert.equal(guard.remaining('new'),0)
  guard.remember({id:'old',until:440})
  guard.lost('old')
  assert.equal(guard.remaining('new'),90)
})
test('standalone voice pitches, presets, pedal, pitch wheel and priority',()=>{
  const events=[],drums=[],changes=[]
  const keys=V.keys(e=>events.push(e),(...d)=>drums.push(d),(...c)=>changes.push(c))
  keys.down('local',44)
  for(const b of [[144,66,98],[176,64,127],[144,66,0],[224,0,96],[153,42,72],[176,74,127]])keys.midi(b,1)
  assert.equal(events.at(-1).note,67)
  keys.midi([176,64,0],1)
  assert.deepEqual(events.at(-1),{note:44,velocity:100,trigger:false})
  assert.deepEqual(drums,[['hat',72]])
  assert.deepEqual(changes,[['cutoff',100]])
  keys.clear()
  assert.deepEqual(events.at(-1),{panic:true})
  for(const octave of V.menus.octave){
    const p={...V.defaults,octave}
    assert.equal(V.pitchAt(1,p)-V.pitchAt(0,p),17)
    assert.equal(V.pitchAt(1,{...p,ribbon:'wide'}),114)
    assert.equal(V.pitchAt(.5,{...p,ribbon:'narrow'})%1,.5)
  }
  for(const bad of [{peak:101},{wave:'wrong'},{level:NaN},{extra:'x'}])
    assert.throws(()=>V.validate({...V.defaults,...bad}))
})
test('audio kernel has bounded output across rates and presets, releases, and silences on panic',()=>{
  for(const rate of [44100,48000,96000])for(const values of Object.values(V.patches)){
    const engine=new V.Engine(rate,V.validate({...V.defaults,...values}))
    const out=new Float32Array(rate/4)
    engine.command({note:60,velocity:127,trigger:true})
    engine.render(out)
    assert.ok(out.some(x=>Math.abs(x)>.001))
    engine.command({patch:{...engine.p,peak:100,noise:100,level:100,rate:100,cutoff:100,depth:100}})
    engine.command({note:127,velocity:127,trigger:true})
    engine.render(out)
    assert.ok(out.every(x=>Number.isFinite(x)&&Math.abs(x)<=.60001))
    engine.command({off:true});engine.render(out)
    assert.ok(out.slice(-128).every(x=>x===0))
    engine.command({note:64,velocity:120,trigger:true});engine.render(out)
    engine.command({panic:true});engine.render(out)
    assert.ok(out.every(x=>x===0))
  }
})

test('Cycle observations distinguish partial coverage, unmonitored intervals and different divisions',()=>{
  const D=PreservationDrill
  const review=D.review([StudioSetlist.evening(),D.fixture().preservation])
  review.panel=D.panelSheet(review)
  review.context=D.observationSheet(review)
  review.cycles=D.cycleSheet(review)
  const log=review.context.keys[0],cycle=review.cycles.keys[0]
  Object.assign(log,{fromMs:0,toMs:1000,input:'quiet'})
  const legacy=D.dated(review,'2026-10-30')
  assert.equal(legacy.format,'revival-review/4')
  Object.assign(cycle,{startMs:100,endMs:1100,clock:'MIDI',channel:3,division:'1/2'})
  const a=D.dated(review,'2026-11-01')
  log.toMs=1200;cycle.division='1/4'
  const b=D.dated(review,'2026-11-02')
  const rows=(a,b)=>D.compareDates(a,b).rows.flatMap(r=>r.panel).join(' ')
  assert.ok(rows(a,b).includes('Division 1/2 → 1/4'))
  assert.ok(rows(b,a).includes('100 ms unresolved → monitored throughout'))
  assert.ok(rows(legacy,b).includes('Input coverage unknown → monitored throughout'))
  for(const invalid of [{channel:0},{channel:17},{channel:2.5},{endMs:99},{division:'1/3'},{clock:'auto'}]){
    const bad=structuredClone(b)
    Object.assign(bad.cycles.keys[0],invalid)
    assert.throws(()=>D.compareDates(a,bad))
  }
})

test('Per-cycle logs keep clocks separate from channel traffic and preserve missing passes',()=>{
  const D=PreservationDrill,r=D.review([StudioSetlist.evening(),D.fixture().preservation])
  r.panel=D.panelSheet(r);r.context=D.observationSheet(r);r.cycles=D.cycleSheet(r);r.passes=D.passSheet(r)
  Object.assign(r.context.keys[0],{fromMs:0,toMs:4000,input:'active'})
  r.cycles.keys[0].channel=4
  const list=r.passes.keys[0]
  list.push({startMs:0,endMs:2000,notes:'quiet',pulse:'active',transport:'active'})
  const a=D.dated(r,'2026-11-01')
  assert.equal(a.format,'revival-review/6')
  list.push({...list[0],startMs:2000,endMs:4000,transport:'quiet'})
  const b=D.dated(r,'2026-11-02')
  assert.equal(a.passes.keys[0].length,1)
  const text=D.compareDates(a,b).rows.flatMap(row=>row.panel).join(' ')
  assert.ok(text.includes('Notes/CC quiet · MIDI clock active'))
  assert.ok(text.includes('Pass 2 · unknown → 2000–4000 ms'))
  for(const bad of [v=>v[1].startMs=1000,v=>v[1].endMs=5000,v=>v[1].pulse='silent',v=>v.push(...Array(16).fill(v[1]))]){
    const c=structuredClone(b);bad(c.passes.keys[0]);assert.throws(()=>D.compareDates(a,c))
  }
  r.cycles.keys[0].channel=null;assert.throws(()=>D.dated(r,'2026-11-02'))
  r.cycles.keys[0].channel=4;r.context.keys[0].input='quiet';assert.throws(()=>D.dated(r,'2026-11-02'))
})

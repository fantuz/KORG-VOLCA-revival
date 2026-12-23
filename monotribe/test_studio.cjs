'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
require('../workstation/project.js')
const {fromStudio,toStudio}=require('./studio.js')
const model=require('./performance.js')
const panel=require('./panel.js')
const json=x=>JSON.parse(JSON.stringify(x))

test('both Studio units play their own independent rows, intermediate notes, ties and velocity',()=>{
  const p=Score.make(true)
  p.scene=7
  p.scenes[0][4].steps[7].note=0
  for(const linked of [true,false]){
    p.linked=linked
    const {set,counts}=fromStudio(p)
    model.validate(set)
    eq(set.format,'monotribe-set/2')
    eq(set.selected,7)
    eq(set.order,[0,0,1,2])
    eq([counts.patterns,counts.notes,counts.hits],[8,58,130])
    const first=set.patterns[0].panel
    eq(first.a.synth[7],{active:false,note:0,half:null,gate:14,tie:false,volume:100})
    const frames=panel.render(first,32)
    const a=frames.filter(f=>f.unit==='a')
    eq(a[1].notes,[{tick:0,pitch:72,gate:8,tie:true}])
    eq(a[2].notes,[{tick:12,pitch:67,gate:9,tie:false}])
    for(let n=0;n<32;n++) for(const [unit,first] of [['a',4],['b',8]]){
      const pos=Score.timeAt(p,first,n)
      const frame=frames.find(f=>f.index===n && f.unit===unit)
      if(pos===null){eq(frame,undefined);continue}
      eq(frame.local,pos)
      for(let i=first+1;i<first+4;i++){
        const hits=frame.hits.filter(h=>h.part===Score.tracks[i].type)
        eq(hits.map(h=>h.level),Score.events(p.scenes[0][i],i,pos).map(h=>h.velocity))
      }
    }
    eq(toStudio(set,p).project,p)
  }
})

test('overlay is detached and preserves native samples, patches, arrangement, locks and unused data',()=>{
  const p=Score.prism()
  p.chain='ABCDEFGH'.repeat(32)
  p.timing=[{bar:1,tick:0,meter:'3/4'},{bar:2,tick:2,us:600000}]
  p.automation=[{channel:5,cc:7,points:[[0,100],[800,96]]}]
  p.scenes[7][11].locks[3]={cutoff:58,color:45,decay:28}
  p.mix[4].mute=true
  const before=json(p)
  const {set,counts,warnings}=fromStudio(p)
  eq(set.order.length,16)
  eq([counts.truncated,counts.muted,counts.locks,counts.timing,counts.automation],[240,1,1,2,1])
  ok(counts.otherCells>0)
  ok(warnings.some(s=>s.includes('240')))
  eq(toStudio(set,p).project,before)
  set.patterns[7].panel.b.hat[3].level=113
  set.patterns[4].panel.a.synth[1].half=0
  for(const pat of set.patterns)pat.panel.bpm=99
  const {project}=toStudio(set,p)
  const expected=json(before)
  expected.scenes[7][11].steps[3].velocity=113
  expected.scenes[4][4].steps[1].half=0
  eq(Score.validate(json(project)),expected)
  project.meta.artist='Detached'
  project.scenes[0][0].steps[0].note=3
  eq(p,before)
})

test('fresh Studio project validates, plays 32 steps per scene and accepts both original simulator formats',()=>{
  const p=Score.make(true)
  p.linked=true
  p.chaining=true
  p.chain='HBHH'
  const {set}=fromStudio(p)
  const {project}=toStudio(set)
  const map=Score.timeline(json(project))
  eq(map.steps.length,128)
  eq(map.bars.map(b=>b.scene),[7,1,7,7])
  eq(project.linked,true)
  for(const [i,scene] of project.scenes.entries()){
    eq(scene.slice(4,12),p.scenes[i].slice(4,12))
    for(const [n,row] of scene.entries()) if(n<4||n>=12)eq(row,Score.empty(n))
  }
  const v1=set.patterns[0].panel
  const old=model.read(v1)
  eq(toStudio(v1).project,toStudio(old).project)
  eq(toStudio(v1).project,toStudio(model.upgrade(old)).project)
})

test('skip packing and the selected window follow the audible source in a shortened linked lane',()=>{
  const p=Score.make(true)
  p.linked=true
  const {set}=fromStudio(p), pat=set.patterns[0]
  pat.start=32
  pat.panel.a.kick[2].active=false
  pat.panel.a.kick[2].level=123
  Object.assign(pat.panel.b.hat[1],{level:51,half:84,roll:3})
  const {project,counts}=toStudio(set)
  eq([counts.drumHits,counts.droppedHits],[5,0])
  const legacy=toStudio(set,null,{preserveFlux:false})
  eq(legacy.counts.droppedHits,5)
  ok(!Object.hasOwn(legacy.project,'monotribeDrums'))
  eq(legacy.project.scenes,project.scenes)
  ok(counts.packed>=2)
  eq(project.scenes[0][5].steps[7].velocity,123)
  const native=fromStudio(project).set.patterns[0]
  eq(native.panel.a.kick,pat.panel.a.kick)
  eq(native.panel.b.hat,pat.panel.b.hat)
  const a=panel.render(pat.panel,32,32), b=panel.render(native.panel,32,native.start)
  for(const [i,f] of b.entries()){
    eq(f.notes,a[i].notes)
    eq(f.hits,a[i].hits)
  }
})

test('Flux projection reports collisions and pitch rounding, splits long gates and counts disabled takes',()=>{
  const {set}=fromStudio(Score.make()), pat=set.patterns[0]
  pat.flux.a={on:true,events:[
    {at:0,pitch:3000,gate:1,tie:false},
    {at:1,pitch:6070,gate:55,tie:true},
    {at:72,pitch:0,gate:12,tie:false},
    {at:84,pitch:12700,gate:3,tie:true},
    {at:191,pitch:1100,gate:1,tie:false}
  ]}
  pat.flux.b.events=[{at:1,pitch:6100,gate:5,tie:false}]
  const {project,counts,warnings}=toStudio(set)
  eq([counts.flux,counts.storedFlux,counts.collisions,counts.rounded,counts.shifted],[5,1,1,1,2])
  eq([counts.retriggered,counts.gates],[2,1])
  ok(warnings.some(s=>s.includes('Flux')))
  const row=project.scenes[0][4]
  eq(Score.events(row,4,0),[{note:61,offset:0,gate:55,velocity:96}])
  eq(Score.events(row,4,1),[])
  eq(Score.events(row,4,3).map(e=>e.note),[0,127])
  eq(Score.events(row,4,7)[0].offset,12)
  eq(project.scenes[0][8],Score.empty(8))
})

test('solo, mixed link modes, and overlaying fewer patterns keep untouched Studio rows intact',()=>{
  const p=Score.make(true)
  const {set}=fromStudio(p)
  set.patterns.length=2
  set.order=[0,1]
  set.patterns[0].panel.mode='a'
  set.patterns[1].panel.mode='link'
  const {project,counts}=toStudio(set)
  eq([counts.skippedUnits,counts.linkChanges],[1,1])
  eq(project.scenes[0][8],Score.empty(8))
  eq(toStudio(set,p).project,p)
})

test('legacy Studio projects use Studio migration and malformed data fail closed on either side',()=>{
  const p=Score.make(true)
  const old={format:'volca-revival/project-1',name:p.name,bpm:120,master:68,scene:2,chain:'DCB',chaining:true,
    mix:p.mix.slice(0,12).map(({pan,send,...m})=>m),
    scenes:p.scenes.slice(0,4).map(s=>s.slice(0,12).map(({locks,...row})=>row))}
  const {set}=fromStudio(old)
  eq(toStudio(set,old).project,Score.upgrade(old))
  const bad=json(p)
  bad.scenes[7][22].steps[15].gate=0
  throws(()=>fromStudio(bad))
  throws(()=>toStudio(set,bad))
  set.patterns[7].panel.a.synth[7].gate=0
  throws(()=>toStudio(set,p))
})

function takes(){
  const {set}=fromStudio(Score.make(true))
  set.patterns[0].flux.a={on:true,events:[
    {at:3,pitch:6071,gate:2,tie:false},
    {at:5,pitch:6062,gate:48,tie:true},
    {at:53,pitch:6251,gate:40,tie:true}
  ]}
  set.patterns[0].flux.b={on:true,events:[{at:175,pitch:0,gate:17,tie:false}]}
  set.patterns[3].flux.a={on:false,events:[{at:191,pitch:12700,gate:1,tie:false}]}
  return set
}

test('Studio saves exact enabled and disabled Flux alongside independent playable notes',()=>{
  const set=takes(), original=json(set), p=Score.prism()
  p.meta.notes='x'.repeat(4096)
  const {project,counts}=toStudio(set,p)
  eq([counts.takes,counts.preserved],[3,5])
  eq(project.meta,p.meta)
  eq(project.mix,p.mix)
  const saved=json(Score.snapshot(project))
  eq(Score.timeline(saved).steps.length,128)
  const restored=fromStudio(saved)
  eq([restored.counts.takes,restored.counts.preserved,restored.counts.stale],[3,5,0])
  eq(restored.set.patterns.map(x=>x.flux),original.patterns.map(x=>x.flux))
  eq(toStudio(restored.set,saved).project,saved)
  project.scenes[0][4].steps[0].note=100
  eq(project.monotribeFlux[0].steps[0].note,61)
  restored.set.patterns[0].flux.a.events[0].pitch=5111
  eq(saved.monotribeFlux[0].events[0].pitch,6071)
  eq(set,original)
})

test('Studio note, tie, gate, intermediate, length or scene changes disarm only affected recordings',()=>{
  const set=takes(), original=toStudio(set).project
  for(const edit of [
    row=>row.steps[0].note=48,
    row=>row.steps[0].tie=true,
    row=>row.steps[0].gate=1,
    row=>row.steps[0].half=0,
    row=>row.length=7,
    row=>row.steps[7].note=127,
    (row,p)=>p.scenes[0][4]=p.scenes[1][4]
  ]){
    const p=json(original)
    edit(p.scenes[0][4],p)
    const {set:loaded,counts,warnings}=fromStudio(p)
    eq(counts.stale,1)
    ok(warnings.some(s=>s.includes('scene A / unit A')))
    eq(loaded.patterns[0].flux.a,{...set.patterns[0].flux.a,on:false})
    eq(loaded.patterns[0].flux.b,set.patterns[0].flux.b)
    eq(toStudio(loaded,p).project,p)
    const guarded=toStudio(set,p)
    eq(guarded.counts.protected,1)
    eq(guarded.project.scenes[0][4],p.scenes[0][4])
  }
  const p=json(original)
  ;[p.scenes[0],p.scenes[1]]=[p.scenes[1],p.scenes[0]]
  const moved=fromStudio(p)
  eq(moved.counts.stale,2)
  eq(toStudio(moved.set,p).project,p)
})

test('stale disabled takes respect hidden edits while unrelated locks, mix and key order remain safe',()=>{
  const set=takes(), p=toStudio(set).project
  p.scenes[3][4].steps[7].note=39
  p.scenes[0][4].locks[1]={cutoff:2,color:0,decay:60}
  p.mix[4].mute=true
  p.scenes[0][5].steps[1].velocity=64
  const row=p.scenes[0][4]
  row.steps=row.steps.map(({note,gate,tie,half})=>({half,tie,gate,note}))
  const restored=fromStudio(p)
  eq(restored.counts.stale,1)
  eq(restored.set.patterns[0].flux.a.on,true)
  eq(restored.set.patterns[3].flux.a.on,false)
  eq(toStudio(restored.set,p).project,p)
  eq(toStudio(set,p).project.scenes[3][4],p.scenes[3][4])
  restored.set.patterns[3].panel.a.synth[1].note=66
  const updated=toStudio(restored.set,p).project
  eq(updated.scenes[3][4].steps[1].note,66)
  eq(fromStudio(updated).counts.stale,0)
  eq(fromStudio(updated).set.patterns[3].flux.a,set.patterns[3].flux.a)
})

test('all 3072 pitch points survive ordinary JSON save, snapshot and restore',()=>{
  const set=takes()
  for(const [i,pattern] of set.patterns.entries())for(const unit of ['a','b']){
    pattern.flux[unit]={on:true,events:Array.from({length:192},(_,at)=>({
      at,gate:1,pitch:at*51+i*17+(unit==='b'?12:0),tie:at>0
    }))}
  }
  const {project,counts}=toStudio(set)
  eq([counts.takes,counts.preserved],[16,3072])
  const copy=fromStudio(json(Score.snapshot(project)))
  eq(copy.counts.stale,0)
  eq(copy.set.patterns.map(p=>p.flux),set.patterns.map(p=>p.flux))
})

test('muted unit audio stays silent, legacy export strips takes, clearing removes only that take',()=>{
  const set=takes()
  set.patterns[0].panel.mode='a'
  const {project,counts}=toStudio(set)
  eq(counts.suppressed,1)
  eq(project.scenes[0][8],Score.empty(8))
  eq(fromStudio(project).set.patterns[0].flux.b,{...set.patterns[0].flux.b,on:false})
  for(const source of [undefined,project]){
    const result=toStudio(set,source,{preserveFlux:false})
    ok(!Object.hasOwn(result.project,'monotribeFlux'))
    eq(result.project.scenes,project.scenes)
    eq(result.counts.preserved,0)
    ok(result.warnings.some(w=>w.includes('Compatibility export')))
  }
  const loaded=fromStudio(project).set
  loaded.patterns[0].flux.a={on:false,events:[]}
  eq(toStudio(loaded,project).project.monotribeFlux,project.monotribeFlux.slice(1))
  ok(!Object.hasOwn(toStudio(fromStudio(Score.make()).set).project,'monotribeFlux'))
})

test('invalid takes fail validation, valid but inconsistent event data never replace Studio notes',()=>{
  const original=toStudio(takes()).project
  for(const edit of [
    list=>list.push(list[0]),
    list=>list[0].unit='c',
    list=>list[0].scene=8,
    list=>list[0].length=9,
    list=>list[0].steps[7].half=-1,
    list=>list[2].events=[],
    list=>list[0].events[0].tie=true,
    list=>list[0].events[1].at=4,
    list=>list[0].events[1].pitch=12701
  ]){
    const p=json(original)
    edit(p.monotribeFlux)
    throws(()=>fromStudio(p))
    throws(()=>toStudio(takes(),p))
  }
  const p=json(original)
  p.monotribeFlux[0].events[1].pitch=9000
  const loaded=fromStudio(p)
  eq(loaded.counts.stale,1)
  eq(loaded.set.patterns[0].flux.a.on,false)
  eq(loaded.set.patterns[0].panel.a.synth[0].note,61)
})

test('v3 controller and drum settings stay out of the Studio grid and its automation',()=>{
  const set=model.modern(takes())
  set.patterns[0].automation.a=[{at:0,cc:1,value:90},{at:15,cc:74,value:40}]
  set.patterns[1].automation.b=[{at:99,cc:7,value:0}]
  set.patterns[7].analog.a.drums.kick.tune=8
  const base=Score.make(true)
  base.automation=[{channel:1,cc:74,points:[[0,10]]}]
  const {project,warnings,counts}=toStudio(set,base)
  eq(counts.automation,3)
  ok(warnings.some(s=>s.includes('3 simulator CC events')))
  const plain=toStudio(takes(),base).project
  eq(project.scenes,plain.scenes)
  eq(project.automation,plain.automation)
  eq(project.monotribeDrums,plain.monotribeDrums)
  eq(fromStudio(project).set.patterns[0].automation,set.patterns[0].automation)
  eq(fromStudio(project).set.patterns[0].flux.a,set.patterns[0].flux.a)
})

function drumPattern(linked=true){
  const source=Score.make(true)
  source.linked=linked
  const {set}=fromStudio(source)
  const p=set.patterns[0]
  p.start=32
  Object.assign(p.panel.a.kick[3],{active:false,half:71,roll:4})
  Object.assign(p.panel.a.kick[4],{level:0,half:37,roll:3})
  Object.assign(p.panel.a.snare[0],{level:36,half:21,roll:4})
  Object.assign(p.panel.b.hat[3],{level:20,half:96,roll:2})
  Object.assign(p.panel.b.kick[6],{level:0,half:102})
  return set
}

test('active masks, hidden strikes, linked turns and rotated rolls match both playback models',()=>{
  for(const linked of [true,false]){
    const set=drumPattern(linked), src=set.patterns[0]
    const {project}=toStudio(set)
    eq(Score.drumTake(project,0,5).pads,src.panel.a.kick)
    eq(Score.drumTake(project,0,5).rotation,(linked?16:32)%7)
    const native=fromStudio(project).set, target=native.patterns[0]
    const input=panel.render(src.panel,64,src.start)
    const output=panel.render(target.panel,64,target.start)
    for(const [j,f] of input.entries()){
      eq(output[j].hits,f.hits)
      eq(output[j].pads.kick,f.pads.kick)
      eq(output[j].notes,f.notes)
      for(const i of f.unit==='a'?[5,6,7]:[9,10,11]){
        const pos=Score.timeAt(project,i,f.index-src.start)
        const played=Score.playEvents(project,0,i,pos)
        eq(played.map(h=>[h.offset,h.velocity]),f.hits.filter(h=>h.part===Score.tracks[i].type)
          .map(h=>[h.tick,h.level]))
        for(const h of played)ok(h.gate<=12 && h.gate>0 && h.gate+h.offset<=24)
      }
    }
    eq(toStudio(native,project).project,project)
    eq(Score.drumTake(project,0,4),null)
    eq(Score.drumTake(project,0,12),null)
    eq(Score.drumEvents(project,0,5,null),[])
  }
})

test('an intermediate-only lane stays audible and four strikes per half have independent velocities',()=>{
  const {set}=fromStudio(Score.make())
  Object.assign(set.patterns[0].panel.b.hat[0],{half:97,roll:4})
  const {project,counts}=toStudio(set)
  eq([counts.hits,counts.drumHits],[0,4])
  const expected=[12,15,18,21].map(offset=>({offset,velocity:97,note:42,gate:3}))
  eq(Score.playEvents(project,0,11,0),expected)
  eq(Score.playEvents(project,0,11,1),[])
  ok(!fromStudio(project).warnings.some(s=>s.includes('silence')))
  eq(Score.playEvents(project,0,11,8),expected)
  eq(Score.drumEvents(project,0,9,0),null)
})

test('incompatible linked window keeps the playing order and an untouched overlay keeps its original pads',()=>{
  const source=Score.make()
  source.linked=true
  const {set}=fromStudio(source)
  const p=set.patterns[0]
  p.start=32
  p.panel.a.kick.forEach((s,j)=>Object.assign(s,{active:[1,3,5].includes(j),half:30+j}))
  const {project}=toStudio(set)
  eq(Score.drumTake(project,0,5).rotation,1)
  // The new 24-step cycle has no room for a second 32-step window.
  project.linked=false
  const loaded=fromStudio(project)
  ok(loaded.warnings.some(s=>s.includes('no common pad start')))
  eq(loaded.set.patterns[0].panel.a.kick.slice(0,3).map(s=>s.half),[33,35,31])
  eq(toStudio(loaded.set,project).project,project)
  loaded.set.patterns[0].panel.a.kick[0].half=60
  eq(Score.playEvents(toStudio(loaded.set,project).project,0,5,0)[0].velocity,60)
})

test('any grid velocity or length edit invalidates only its drum row and never resurrects stale strikes',()=>{
  const set=drumPattern(), original=toStudio(set).project
  for(const mutate of [
    row=>row.length=6,
    row=>row.steps[0].velocity=8,
    row=>row.steps[7].velocity=90
  ]){
    const p=json(original), row=p.scenes[0][5]
    mutate(row)
    eq(Score.drumTake(p,0,5),null)
    ok(Score.drumTake(p,0,6))
    for(let n=0;n<8;n++)eq(Score.playEvents(p,0,5,n),Score.events(row,5,n))
    const loaded=fromStudio(p)
    eq(loaded.counts.staleDrums,1)
    ok(loaded.warnings.some(s=>s.includes('scene A / unit A kick')))
    ok(loaded.set.patterns[0].panel.a.kick.every(s=>!s.half&&s.roll===1))
    eq(toStudio(loaded.set,p).project,p)
    const guarded=toStudio(set,p)
    eq(guarded.counts.protectedDrums,1)
    eq(guarded.project.scenes[0][5],row)
    eq(guarded.project.monotribeDrums,p.monotribeDrums)
    eq(toStudio(set,p,{preserveFlux:false}).project.scenes[0][5],row)
  }
})

test('locks preserve drum takes, explicit edits replace them, and clearing extra strikes removes the field',()=>{
  const {set}=fromStudio(Score.make())
  set.patterns[0].panel.b.snare[4].half=82
  const {project}=toStudio(set)
  project.scenes[0][10].locks[4]={cutoff:92,color:1,decay:48}
  project.mix[10].mute=true
  const loaded=fromStudio(project).set
  const pad=loaded.patterns[0].panel.b.snare[4]
  eq(pad.half,82)
  pad.half=126
  eq(Score.playEvents(toStudio(loaded,project).project,0,10,4)[0].velocity,126)
  eq(Score.playEvents(project,0,10,4)[0].velocity,82)
  pad.half=0
  ok(!Object.hasOwn(toStudio(loaded,project).project,'monotribeDrums'))
})

test('all 48 drum lanes survive JSON and malformed or duplicate attachments fail validation',()=>{
  const {set}=fromStudio(Score.make())
  for(const scene of set.patterns)for(const u of ['a','b'])for(const part of ['kick','snare','hat'])
    for(const pad of scene.panel[u][part])Object.assign(pad,{level:49,half:100,roll:4})
  const {project,counts}=toStudio(set)
  eq([counts.drumRows,counts.drumHits],[48,48*8*7])
  eq(fromStudio(json(project)).set,set)
  for(const edit of [
    list=>list.length=0,
    list=>list[0]=list[1],
    list=>list[0].part='synth',
    list=>list[0].unit='c',
    list=>list[0].scene=8,
    list=>list[0].rotation=8,
    list=>list[0].pads.pop(),
    list=>list[0].pads.forEach(s=>s.active=false),
    list=>list[0].pads[4].active=0,
    list=>list[0].pads[7].half=128,
    list=>list[0].pads[7].roll=0,
    list=>list[0].pads[3].level=-1
  ]){
    const p=json(project)
    edit(p.monotribeDrums)
    throws(()=>Score.validate(p))
    throws(()=>fromStudio(p))
  }
})

function motionSet(linked=true){
  const set=model.modern(drumPattern(linked))
  const p=set.patterns[0]
  const synth=p.panel.a.synth
  synth[1].active=false
  synth[6].active=true
  synth.forEach((s,j)=>s.volume=j*16)
  p.panel.b.synth[4].volume=0
  p.flux.a={on:true,events:[{at:0,pitch:6077,gate:187,tie:false}]}
  p.automation.a=[
    {at:0,cc:1,value:0},{at:3,cc:74,value:99},
    {at:24,cc:7,value:64},{at:25,cc:1,value:81},
    {at:32,cc:11,value:19},{at:191,cc:1,value:127},{at:191,cc:7,value:0}
  ]
  p.automation.b=[{at:120,cc:1,value:3}]
  return set
}

test('physical volumes use the original cycle even under an eight-cell Flux grid',()=>{
  for(const linked of [true,false]){
    const set=motionSet(linked),p=set.patterns[0]
    const {project,counts}=toStudio(set)
    const take=Score.motionTake(project,0,4)
    eq(take.length,8)
    eq(take.pads,p.panel.a.synth)
    eq(take.rotation,(linked?16:32)%5)
    eq([counts.motionRows,counts.motionPoints,counts.volumePads],[2,8,9])
    const restored=fromStudio(json(project)).set
    eq(restored,set)
    eq(toStudio(restored,project).project,project)
    const frames=model.full(p).filter(f=>f.index>=p.start&&f.index<p.start+128)
    eq(frames.length,linked?128:256)
    for(const f of frames){
      const i=f.unit==='a'?4:8, n=Score.timeAt(project,i,f.index-p.start)
      const t=Score.motionTake(project,0,i)
      eq(Score.motionAt(t,n).volume,f.volume)
      eq(Score.motionEvents(t,n),f.controls??[])
    }
    restored.patterns[0].automation.a[0].value=69
    restored.patterns[0].panel.a.synth[0].volume=12
    eq(take.points[0].value,0)
    eq(take.pads[0].volume,0)
  }
})

test('controls wrap across silence, chase a partial measure and keep zero exactly',()=>{
  const {project}=toStudio(motionSet())
  const take=Score.motionTake(project,0,4)
  eq(Score.motionAt(take,0).controls,{1:0,7:0,11:19,74:99})
  eq(Score.motionAt(take,1,0).controls,{1:0,7:64,11:19,74:99})
  eq(Score.motionAt(take,1,1).controls,{1:81,7:64,11:19,74:99})
  eq(Score.motionAt(take,7,24),Score.motionAt(take,8))
  eq(Score.motionEvents(take,1,{chase:true}),[
    {tick:0,cc:1,value:0},{tick:0,cc:7,value:64},{tick:0,cc:11,value:19},
    {tick:0,cc:74,value:99},{tick:1,cc:1,value:81},{tick:8,cc:11,value:19}
  ])
  eq(Score.motionEvents(take,8),Score.motionEvents(take,0))
  eq(Score.motionEvents(null,2),[])
  eq(Score.motionEvents(take,null),[])
  eq(Score.motionAt(null,1),{volume:100,controls:{}})
  eq(Score.motionTake(project,0,5),null)
  eq(Score.motionTake(project,0,12),null)
})

test('edited synth rows disarm only their own CC and pad data, and old sets cannot overwrite newer grids',()=>{
  const set=motionSet(), original=toStudio(set).project
  for(const change of [
    row=>row.length=3, row=>row.steps[0].note=122, row=>row.steps[5].half=0,
    row=>row.steps[0].tie=true, row=>row.steps[0].gate=2
  ]){
    const p=json(original), row=p.scenes[0][8]
    change(row)
    eq(Score.motionTake(p,0,8),null)
    ok(Score.motionTake(p,0,4))
    ok(Score.drumTake(p,0,11))
    const {set:loaded,counts}=fromStudio(p)
    eq(counts.staleMotion,1)
    eq(loaded.patterns[0].automation.b,[])
    ok(loaded.patterns[0].panel.b.synth.every(s=>s.volume===100))
    eq(toStudio(loaded,p).project,p)
    eq(toStudio(set,p).project.scenes[0][8],row)
    eq(toStudio(set,p,{preserveFlux:false}).project.scenes[0][8],row)
  }
  original.monotribeFlux[0].on=false
  eq(Score.motionTake(original,0,4),null)
  eq(fromStudio(original).counts.staleMotion,1)
  eq(toStudio(fromStudio(original).set,original).project,original)
})

test('plain grids stay plain, only necessary rows transfer and compatibility copies lose the optional data',()=>{
  const {set}=fromStudio(Score.make())
  ok(!Object.hasOwn(toStudio(set).project,'monotribeMotion'))
  set.patterns[0].panel.b.synth[7].volume=14
  const {project}=toStudio(set)
  eq(project.monotribeMotion.length,1)
  eq(project.monotribeMotion[0].unit,'b')
  eq(fromStudio(project).set,set)
  set.patterns[0].panel.b.synth[7].volume=100
  ok(!Object.hasOwn(toStudio(set,project).project,'monotribeMotion'))
  const active=motionSet()
  const rich=toStudio(active).project
  for(const source of [undefined,rich]){
    const {project:grid,counts}=toStudio(active,source,{preserveFlux:false})
    eq(grid.scenes,rich.scenes)
    eq(counts.motionPoints,0)
    for(const key of ['monotribeMotion','monotribeFlux','monotribeDrums'])ok(!Object.hasOwn(grid,key))
  }
})

test('full 12,288-point controller set survives a native Studio JSON save',()=>{
  const set=model.modern(fromStudio(Score.make()).set)
  for(const p of set.patterns)for(const unit of ['a','b'])for(let at=0;at<192;at++)
    for(const cc of [1,7,11,74])p.automation[unit].push({at,cc,value:(cc+at)%128})
  const {project,counts}=toStudio(set)
  eq([counts.motionRows,counts.motionPoints],[16,12288])
  const reopened=fromStudio(json(Score.snapshot(project))).set
  eq(reopened,set)
  eq(toStudio(reopened,project).project,project)
})

test('malformed snapshots, skipped pads, point order and duplicates fail full validation',()=>{
  const original=toStudio(motionSet()).project
  for(const edit of [
    list=>list.push(list[0]),list=>list.length=0,list=>list[0].flux=1,
    list=>list[0].steps[0].gate=25,list=>list[0].rotation=5,
    list=>list[0].pads[1].volume=128,list=>list[0].pads[1].note=128,
    list=>list[0].pads.forEach(p=>p.active=false),list=>list[0].points[0].cc=120,
    list=>list[0].points[0].value=-1,list=>list[0].points.at(-1).at=192,
    list=>list[0].points.reverse(),list=>list[0].points.push(list[0].points.at(-1))
  ]){
    const p=json(original)
    edit(p.monotribeMotion)
    throws(()=>Score.validate(p))
    throws(()=>fromStudio(p))
  }
})

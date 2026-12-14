// Pure song and route fixtures. Never request a device or enumerate MIDI ports.
'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
for(const file of ['project','midi','devices','ports','setlist','preflight'])require('./'+file+'.js')
const {check,inspect}=StudioPreflight
const route=(id,config,flags={})=>({
  id,config:config?MidiDevices.prepare(config):null,notes:true,clock:false,...flags
})
const fm=(channel,transpose=0)=>({id:'fm2',track:3,channel,transpose})
const reversed=Array.from({length:14},(_,i)=>16-i)

test('same destination reserves complete channel maps even for silent parts',()=>{
  const bank=route('port',{id:'drum'},{clock:true})
  const result=inspect([bank,route('port',fm(7)),route('port',fm(6),{clock:true}),
    route('private-other',fm(6),{clock:true}),route('port',null,{notes:false})])
  assert.deepEqual(result.conflicts,[{a:1,b:3,channels:[6],clock:true}])
  assert.deepEqual(result.routes.map(r=>r.channels),[[1,2,3,4,5,6],[7],[6],[6],[]])
  assert.match(result.issues[0],/1 and 3.*6.*clock/)
  assert.deepEqual(result.missing,[])
  const map=route('port',null,{channels:reversed})
  assert.deepEqual(inspect([map,bank]).conflicts,[{a:1,b:2,channels:[3,4,5,6],clock:false}])
  assert.equal(inspect([map,route('port',fm(2))]).conflicts.length,0)
})

test('clock-only and note routes are independent and disabled routes reserve nothing',()=>{
  const clock=route('port',null,{notes:false,clock:true})
  const split=inspect([clock,route('port',fm(1))])
  assert.deepEqual(split.conflicts,[])
  assert.deepEqual(split.routes.map(r=>r.channels),[[],[1]])
  const duplicate=inspect([clock,clock])
  assert.deepEqual(duplicate.conflicts,[{a:1,b:2,channels:[],clock:true}])
  assert.deepEqual(inspect([route('',null,{notes:false,available:false})]).issues,[])
})

test('blank and unavailable ports keep musical forecasts, hide identities and never merge blank IDs',async()=>{
  const p=Score.make(true)
  p.name='secret-title';p.meta.notes='private-notes'
  const routes=[route('',fm(4),{clock:true}),route('',fm(4),{clock:true}),
    route('unknown-device',fm(5),{available:false})]
  const before=JSON.stringify([p,routes])
  const result=await check([p],routes)
  assert.deepEqual(result.missing,[1,2,3])
  assert.equal(result.conflicts.length,0)
  assert.equal(result.issues.length,3)
  assert.equal(result.notes,36)
  assert.deepEqual(result.songs[0].routes.map(row=>row.notes),[12,12,12])
  assert.doesNotMatch(JSON.stringify(result),/secret-title|private-notes|unknown-device/)
  assert.equal(JSON.stringify([p,routes]),before)
  const disabled=await check([p],[])
  assert.equal(disabled.notes,0)
  assert.ok(disabled.filtered>0)
})

test('chord range drops count individual pitches while filtering and muting count parts',async()=>{
  const p=Score.make()
  p.scenes[0][0].steps[0].note=36
  p.scenes[0][3].steps[0].note=102 // 102, 105, 109 before a +24 shift
  p.scenes[0][12].steps[1].velocity=100
  p.mix[0].mute=true
  const routes=[route('keys',fm(4,24)),route('bass',{id:'synth',track:0})]
  const result=await check([p],routes)
  assert.deepEqual([result.notes,result.dropped,result.filtered,result.muted],[1,2,1,1])
  assert.deepEqual(result.songs[0].parts,{filtered:[12],muted:[0],routed:[3],dropped:[3]})
  assert.match(result.lines[0],/2 out of range/)
  // The same part can also play in full on a second destination.
  p.mix[3].solo=true
  const two=await check([p],[...routes,route('full',null,{channels:reversed})])
  assert.deepEqual([two.notes,two.dropped,two.filtered,two.muted],[4,2,0,2])
  assert.deepEqual(two.songs[0].channels,[4,13])
})

test('a full mixed-meter chain includes later passes and resets conditions on scene change',async()=>{
  const p=Score.make()
  p.chaining=true;p.chain='AABA'
  p.timing=[{bar:1,tick:0,meter:'3/4'},{bar:1,tick:48,us:400000},
    {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4'}]
  Object.assign(p.scenes[0][12].steps[1],{condition:'even',velocity:80,stutter:48})
  const checkDrum=()=>check([p],[route('drum',{id:'drum'})])
  const result=await checkDrum()
  assert.deepEqual([result.bars,result.steps,result.notes],[4,58,3])
  assert.deepEqual(result.songs[0].channels,[1])
  p.chaining=false
  const one=await checkDrum()
  assert.deepEqual([one.bars,one.steps,one.notes],[1,12,0])
})

test('linked turns and ties follow the score across an uneven bar boundary',async()=>{
  const p=Score.make()
  p.linked=true;p.chain='AA';p.chaining=true
  p.timing=[{bar:1,tick:0,meter:'5/16'},{bar:2,tick:0,meter:'11/16'}]
  for(const i of [4,8]){
    const lane=p.scenes[0][i]
    Object.assign(lane.steps[0],{note:57,gate:24})
    Object.assign(lane.steps[1],{note:57,tie:true,half:64})
  }
  const result=await check([p],[route('studio',null)])
  assert.deepEqual([result.steps,result.notes],[16,4])
  assert.deepEqual(result.songs[0].channels,[5,9])
})

test('Evening set counts one pass per song and preserves order and partial assignments',async()=>{
  const p=StudioSetlist.evening().projects
  const result=await check(p,[route('one',fm(4)),route('two',{id:'sample2-single',channel:10}),
    route('one',{id:'synth',track:8,channel:16})])
  assert.deepEqual(result.issues,[])
  assert.deepEqual(result.songs.map(x=>[x.index,x.bars,x.notes]),[[1,8,170],[2,3,60],[3,12,319]])
  assert.equal(result.songs[1].steps,42)
  assert.equal(result.notes,549)
  assert.match(result.summary,/3 songs · 23 bars · 549 notes/)
  assert.match(result.lines[1],/Song 2.*Out 3 · 9 on Ch 16/)
})

test('a full mixed-meter forecast matches timestamped mock output on every profile and Studio channels',async()=>{
  const p=StudioSetlist.evening().projects[2]
  p.timing=[{bar:1,tick:0,meter:'5/4'},{bar:2,tick:8,us:500000},{bar:7,tick:0,meter:'5/8'}]
  const routes=MidiDevices.profiles.map(({id})=>route(id,{id,track:3,channel:15,transpose:12}))
  routes.push(route('studio',null,{channels:reversed}))
  const forecast=await check([p],routes)
  const map=Score.timeline(p)
  for(const [k,r] of routes.entries()){
    const live=new LiveMidi({}),hits=[]
    const output={id:r.id,state:'connected',clear(){},send(bytes,time){
      if(bytes[0]>>4===9)hits.push({channel:(bytes[0]&15)+1,time})
    }}
    live.access={outputs:new Map([[r.id,output]])}
    live.connect('',r.id,'internal',true,false,r.channels,{device:r.config})
    const c=Score.cursor(p)
    for(const bar of map.bars)for(let step=0;step<bar.steps;step++){
      const tick=bar.tick+step*24,start=map.secondsAt(tick)
      for(const [i,row] of p.scenes[c.scene].entries()){
        if(!Score.audible(p,i))continue
        const n=Score.timeAt(p,i,c.position)
        for(const event of Score.events(row,i,n,Infinity,{linked:p.linked}))
          live.hit(i,event,p.mix[i],start*1000,delta=>(map.secondsAt(tick+delta)-start)*1000)
      }
      Score.advance(c,p,bar.steps)
    }
    const expected=forecast.songs[0].routes[k]
    assert.equal(hits.length,expected.notes,r.id)
    assert.deepEqual([...new Set(hits.map(x=>x.channel))].sort((a,b)=>a-b),expected.channels)
    assert.ok(hits.every(x=>Number.isFinite(x.time)&&x.time>=0&&x.time<map.seconds*1000))
  }
})

test('invalid settings reject before analysis and cancellation never returns partial counts',async()=>{
  for(const invalid of [[],Array(33),[{}]])await assert.rejects(check(invalid,[]))
  assert.throws(()=>inspect([route('test',null,{channels:Array(14).fill(2)})]),/channels/)
  assert.throws(()=>inspect([{id:'test',notes:'yes',clock:false}]),/output/)
  assert.throws(()=>inspect([{id:'test',notes:true,clock:false,config:{id:'unknown'}}]),/profile/)
  const controller=new AbortController(),p=Score.make(true)
  p.chain='A'.repeat(256);p.chaining=true;p.timing=[{bar:1,tick:0,meter:'8/4'}]
  const pending=check(Array(32).fill(p),[route('test',null)],{signal:controller.signal})
  controller.abort()
  await assert.rejects(pending,{name:'AbortError'})
  await assert.rejects(check([p],[],{signal:controller.signal}),{name:'AbortError'})
})

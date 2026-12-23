'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const model=require('./performance.js')
const cpu=require('./cpu.js')
const midi=require('./midi.js')
const audio=require('./audio.js')
const root=path.join(__dirname,'..')
const html=fs.readFileSync(path.join(root,'docs/monotribe.html'),'utf8')
const program=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1])
const demo=()=>model.demo(program.project)

test('sub-step glides keep the attack through a pitch change, gaps create a fresh attack',()=>{
  const r=model.record()
  r.write(0,5237)
  r.write(0,5380)
  r.write(13,5380)
  r.write(18,5810)
  r.write(30,null)
  r.write(72,6000)
  r.write(72,null)
  r.write(191,6000)
  const events=r.finish(192)
  eq(events,[
    {at:0,pitch:5380,gate:18,tie:false},
    {at:18,pitch:5810,gate:12,tie:true},
    {at:72,pitch:6000,gate:1,tie:false},
    {at:191,pitch:6000,gate:1,tie:false}
  ])
  eq(cpu.ribbon(program.ribbon,events).ticks,model.expand(events))
  const s=demo().patterns[0]
  s.flux.a.events=events
  const {frames}=model.checked(s,program)
  eq(frames[1].notes,[{tick:0,pitch:58.1,gate:6,tie:true,flux:true}])
  eq(frames[16].notes[0].tie,false)
  const padNotes=TribePanel.render(s.panel,32)
  s.flux.a.on=false
  eq(model.checked(s,program).frames,padNotes)
})

test('project saves retain inactive events, slots and order without changing an old panel',()=>{
  const s=model.read(program.project)
  eq(model.save(s),program.project)
  s.patterns[0].flux.b={on:false,events:[{at:15,gate:3,pitch:0,tie:false}]}
  s.patterns[0].analog.b.seed=65535
  const saved=model.save(s)
  eq(model.read(saved),s)
  saved.patterns[0].analog.b.seed=52
  eq(s.patterns[0].analog.b.seed,65535)
  eq(model.order('2 1, 1 2',2),[1,0,0,1])
  for(const text of ['0','1.5','-1','1 3','1 '.repeat(17),''])throws(()=>model.order(text,2))
  for(const mutate of [
    p=>p.patterns[0].flux.b.events[0].tie=true,
    p=>p.patterns[0].flux.b.events[0].gate=200,
    p=>p.patterns[0].flux.a.on=true,
    p=>p.patterns[0].analog.b.hold=7,
    p=>p.patterns[0].analog.a.depth=101,
    p=>p.patterns[0].start=1,p=>p.order.push(2),p=>p.selected=2,p=>p.input='port',
    p=>p.patterns.push({...p.patterns[0],panel:{...program.project,bpm:80}})
  ]){
    const copy=structuredClone(s)
    mutate(copy)
    throws(()=>model.read(copy))
  }
})

test('chain, edited loop and densest two-unit ribbon agree with Unicorn tick for tick',()=>{
  const cases=[demo(),demo(),model.liveDemo(program.project),model.motionDemo(program.project)]
  for(const unit of ['a','b'])for(const cc of model.controllers)
    model.lane(cases[3].patterns[1],unit,cc,Array.from({length:191},(_,i)=>[i+1,(i*cc)%128]))
  cases[1].patterns[0].start=64
  const dense=cases[2].patterns[1]
  dense.start=32
  for(const k of ['a','b']) {
    dense.flux[k]={on:true,events:Array.from({length:192},(_,i)=>({
      at:i,gate:1,tie:i>0,pitch:4100+i*7
    }))}
  }
  const checks=JSON.parse(execFileSync(process.env.PYTHON||'python',['-c',[
    'import sys,json','from monotribe.flux import verify',
    'print(json.dumps([verify(s, True) for s in json.load(sys.stdin)]))'
  ].join('\n')],{cwd:root,encoding:'utf8',input:JSON.stringify(cases),maxBuffer:4*1024*1024}))
  cases.forEach((s,i)=>{
    const {frames,loops}=model.chain(s,program)
    eq(frames,checks[i])
    eq(frames.length,128)
    eq(frames.at(-1).index,95)
    eq(loops.size,2)
    ok(midi.encode(frames,120).length>1000)
    const samples=audio.render(loops.get(1).frames,120,44100,model.patch(s.patterns[1]))
    ok(samples.every(Number.isFinite))
  })
})

test('per-voice settings and recorded lanes validate even in skipped patterns and wrap on tick zero',()=>{
  const old=demo(),s=model.modern(old)
  const {compare}=require('../recovery/monotribe_performance.cjs')
  eq(compare(old,s).sameProject,true)
  const pat=s.patterns[1]
  pat.analog.a.drums.hat.level=0
  model.lane(pat,'a',74,[[190,24],[80,16]])
  eq(pat.automation.a,[{at:80,cc:74,value:16},{at:190,cc:74,value:24}])
  const check=compare(old,s).patterns[0].A
  eq(check.changedControllers,[74])
  eq(check.drumControls,[{part:'hat',fields:['level']}])
  const frames=model.checked(pat,program).frames
  eq(frames[0].controls,[{cc:74,tick:0,value:24}])
  eq(frames[6].controls,[{cc:74,tick:8,value:16}])
  eq(frames[16].controls,frames[0].controls)
  eq(frames[1].controls,undefined)
  eq(model.full(pat)[0].controls,frames[0].controls)
  s.order=[0]
  for(const change of [
    p=>p.automation.a.push(p.automation.a[1]),
    p=>p.automation.a[0].cc=123,p=>p.automation.a[1].at=192,
    p=>p.automation.a[0].value=128,p=>p.automation.b=null,
    p=>p.analog.b.drums.kick.decay=201,p=>p.analog.a.drums.hat.tune=-13,
    p=>p.analog.a.drums.snare.level=true,p=>delete p.analog.b.drums.hat
  ]){
    const broken=structuredClone(s)
    change(broken.patterns[1])
    throws(()=>model.read(broken))
  }
  eq(model.read(model.save(s)),s)
})

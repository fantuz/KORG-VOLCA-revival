'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {readFileSync}=require('node:fs')
for(const f of ['project','mix','benchmark','timing_compare'])require('./'+f)
const env={Score,performance:{now:()=>0}}
vm.runInNewContext(readFileSync(require.resolve('./latency.js'),'utf8'),env)
const T=env.StudioTiming
const ports=()=>({mode:'internal',buses:[],input:null,output:null})
const dense=StudioBenchmark.denseFixture(),sparse=StudioBenchmark.fixture()
const ctx=()=>({currentTime:0,state:'running'})
test('the cold chord uses the existing poll after its timer has started',async()=>{
  const events=[]
  const context={setTimeout(resolve,ms){events.push(ms);resolve()}}
  vm.runInNewContext(readFileSync(require.resolve('./latency.js'),'utf8'),context)
  for(const [mode,poll] of [['live',8],['balanced',20]]){
    const timing=new context.StudioTiming()
    timing.select(mode)
    await timing.startupPoll({prepareOpening(){events.push('prepare')}})
    await timing.startupPoll(null)
    assert.deepEqual(events.splice(0),[poll,'prepare',poll])
  }
})
function check(t,score=dense,io=ports(),write=false){
  const clock=ctx(),start=Score.timeline(score).steps[0]
  const gate=t.startupGate(clock,score,start,io,write)
  return {clock,start,gate,at(ms,audio=ms,armed=write){
    clock.currentTime=audio/1000
    return gate(ms,armed)
  }}
}
test('steady local clock advances a cold start without spending first-step protection',()=>{
  for(const [score,lead,target] of [[dense,.128,307],[sparse,.035,400]]){
    const t=new T(),run=check(t,score)
    for(let i=0;i<=80;i+=20)assert.equal(run.at(i),null)
    const d=run.at(100)
    assert.equal(d.policy,'steady')
    assert.equal(d.targetMs,target)
    assert.equal(d.steady,5)
    assert.equal(d.waitMs,100)
    assert.equal(d.firstProgressMs,20)
    assert.equal(t.begin(run.clock,score,run.start),lead)
    assert.equal(t.startupGate(run.clock,score,run.start)().policy,'warm')
    assert.equal(t.begin(run.clock,score,run.start),.035)
  }
})
test('a stalled, jumping or uneven clock must settle again before starting',()=>{
  const {at}=check(new T())
  for(const [wall,age] of [[20,0],[40,0],[60,20],[80,40],[100,110],[120,130],[140,150],[190,200],[210,220],[230,240]])
    assert.equal(at(wall,age),null)
  assert.equal(at(250,260).steady,3)
  const s=check(new T())
  for(const n of [75,150,225,300])assert.equal(s.at(n),null)
  assert.equal(s.at(375).policy,'fallback')
  const frozen=check(new T())
  for(let n=20;n<=3000;n+=20)assert.equal(frozen.at(n,0),null)
  const suspended=check(new T())
  suspended.clock.state='suspended'
  for(let n=20;n<=180;n+=20)assert.equal(suspended.at(n),null)
})
test('routing, follow, note entry, sparse Live and Stage retain their warm-up while dense Live borrows 20 ms',()=>{
  for(const io of [{input:{}},{output:{}},{buses:[{}]},{mode:'send'},{mode:'follow'},{write:true}]){
    const s=check(new T(),dense,{...ports(),...io},!!io.write)
    for(let n=20;n<400;n+=20)assert.equal(s.at(n),null)
    assert.equal(s.at(400).policy,'fixed')
  }
  const armed=check(new T())
  for(const n of [20,40,60,80,100,200,307,399])assert.equal(armed.at(n,n,n>=80),null)
  const d=armed.at(400,400,true)
  assert.deepEqual([d.policy,d.targetMs],['fixed',400])
  for(const [mode,age,song] of [['live',60,sparse],['live',40,dense],['stage',400,dense]]){
    const t=new T()
    t.select(mode)
    const s=check(t,song)
    for(let n=20;n<age;n+=20)assert.equal(s.at(n),null)
    assert.equal(s.at(age).policy,'fixed')
  }
  const io=ports(),s=check(new T(),dense,io)
  for(let n=20;n<100;n+=20)s.at(n)
  assert.equal(s.at(100,100,true),null)
  io.output={}
  assert.equal(s.at(120),null)
})
test('startup phases remain blank for older reports and inconsistent or unsafe fields',()=>{
  const C=StudioTimingCompare
  const p=structuredClone(require('../docs/studio-2.9/Windows-2.8-vs-2.9.json').find(x=>x.edition==='Studio 2.9'))
  const extract=()=>C.starts(C.review(p))[0].take.startup
  assert.equal(extract(),undefined)
  const s=p.balanced
  s.startup={...check(new T()).at(400),waitMs:70,firstProgressMs:20,contextMs:10,graphMs:4,resumeMs:1,clockMs:75,recorderMs:s.startupMs-90}
  assert.equal(extract().policy,'fallback')
  assert.ok(C.startsCsv(C.review(p)).includes('"fallback"'))
  for(const field of ['contextMs','graphMs','resumeMs','clockMs','recorderMs','policy','targetMs','checks']){
    const old=s.startup[field]
    s.startup[field]='=1+1'
    assert.equal(extract(),undefined)
    assert.ok(!C.startsCsv(C.review(p)).includes('=1+1'))
    s.startup[field]=old
  }
  s.startup.graphMs+=1
  assert.equal(extract(),undefined)
})

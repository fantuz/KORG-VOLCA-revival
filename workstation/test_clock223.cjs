'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./long_rehearsal')
const {session,reviewPartial,lateSlowdown,clockCsv}=StudioLongRehearsal

function drive(){
  const s=session('live',8)
  s.arm(0,0)
  for(let n=0;n<=5;n++){
    s.step(56*n,false,null,7.5*n)
    s.observeClock(7.5*n,7500*n)
  }
  return s
}

test('the first sustained slowdown uses observed seconds starting after bar 20',()=>{
  const s=drive()
  s.observeClock(38.2,38499)
  assert.deepEqual(s.snapshot('snapshot').after20,[])
  s.observeClock(38.4,38501)
  const first=reviewPartial(s.snapshot('snapshot'))
  assert.equal(lateSlowdown(first),null)
  s.observeClock(39.2,39520)
  s.observeClock(40.2,40520)
  const saved=reviewPartial(s.snapshot('snapshot'))
  assert.deepEqual(first.after20,[[1001,900]])
  assert.deepEqual(saved.after20,[[1001,900],[1019,800],[1000,1000]])
  assert.deepEqual(lateSlowdown(saved),{fromMs:0,toMs:2020,audioMs:1700,speed:100*1700/2020})
  saved.after20[0][1]=0
  assert.deepEqual(first.after20,s.snapshot('cancelled').after20.slice(0,1))
  assert.match(clockCsv(first),/"tail","21","","true","live","dense","snapshot"/)
})

test('one bad reading, exactly 95% and exactly 125 ms combined loss do not qualify',()=>{
  const run=(...audio)=>lateSlowdown({after20:audio.map(a=>[1000,a])})
  for(const series of [[0],[100,1000,900],[900,950],[939,936]])assert.equal(run(...series),null)
  assert.equal(run(0,950,939,935.999,0,0).fromMs,2000)
  assert.equal(lateSlowdown({clocks:[]}),null)
})

test('the saved interval series must fit elapsed and audio time from the fifth boundary onward',()=>{
  const s=drive()
  s.observeClock(38,38500)
  s.observeClock(38.5,39501)
  const saved=s.snapshot('snapshot')
  assert.equal(reviewPartial(saved),saved)
  for(const after20 of [null,[],[[1000,500]],[[1002,500],[1000,500]],[[1000,501],[1000,500]],
    [[999,500],[1001,500]],[[1000,-1],[1000,500]],[[1000,50,'label'],[1000,50]],
    [[1000,50],[1000,'text']],Array(151).fill([1000,0])]){
    assert.throws(()=>reviewPartial({...saved,after20}))
  }
  const short=session('live',1)
  short.arm(0,0)
  short.observeClock(0,1)
  assert.throws(()=>reviewPartial(short.snapshot('snapshot')))
  short.observeClock(1.1,1100)
  assert.throws(()=>reviewPartial({...short.snapshot('snapshot'),after20:[]}))
  assert.throws(()=>reviewPartial(short.snapshot('running')))
  short.elapsed(0,7100,0,7.1)
  assert.throws(()=>reviewPartial(short.snapshot('snapshot')))
  assert.ok(reviewPartial(short.snapshot('interrupted')))
})

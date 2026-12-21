'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./long_rehearsal')
const {session,reviewPartial,earlySlowdown,lateSlowdown,clockCsv,review,parse}=StudioLongRehearsal

test('the first sustained slowdown survives recovery before the first four bars finish',()=>{
  const live=[],s=session('live',8,null,'dense',r=>live.push(r))
  s.arm(4,350)
  s.observeClock(4,350)
  s.observeClock(4.8,1349)
  assert.deepEqual(s.snapshot('interrupted').before20,[])
  s.observeClock(4.8,1350)
  const first=reviewPartial(s.snapshot('snapshot'))
  s.observeClock(5.7,2370)
  s.observeClock(7,3370)
  const saved=reviewPartial(s.snapshot('cancelled'))
  assert.deepEqual(first.before20,[[1000,800]])
  assert.equal(earlySlowdown(first),null)
  assert.deepEqual(saved.before20,[[1000,800],[1020,900],[1000,1300]])
  assert.equal(saved.clocks.length,0)
  assert.equal(saved.after20,undefined)
  assert.equal(lateSlowdown(saved),null)
  assert.deepEqual(earlySlowdown(saved),{fromMs:0,toMs:2020,audioMs:1700,speed:170000/2020})
  assert.deepEqual(earlySlowdown(live.at(-2)),earlySlowdown(saved))
  saved.before20[0][1]=10
  assert.deepEqual(s.snapshot('cancelled').before20[0],first.before20[0])
})

test('the split uses the observed boundary and neither counts the short remainder nor pairs across it',()=>{
  const s=session('live',8)
  s.arm(0,0)
  for(let n=0;n<5;n++){
    s.step(56*n,false,null,7.5*n)
    s.observeClock(7.5*n,7500*n)
  }
  s.step(280,false,null,37.5)
  s.observeClock(36.6,36600)
  s.observeClock(37.4,37600)
  const opening=reviewPartial(s.snapshot('snapshot'))
  assert.equal(opening.after20,undefined)
  s.observeClock(37.51,37710)
  s.observeClock(38.41,38710)
  const split=reviewPartial(s.snapshot('snapshot'))
  assert.deepEqual(split.before20,opening.before20)
  assert.deepEqual(split.after20,[[1000,900]])
  assert.equal(earlySlowdown(split),null)
  assert.equal(lateSlowdown(split),null)
  s.observeClock(39.31,39710)
  assert.equal(lateSlowdown(reviewPartial(s.snapshot('snapshot'))).fromMs,0)
  delete split.after20
  assert.throws(()=>reviewPartial(split))
})

test('a reading due exactly at the boundary closes the first series only',()=>{
  const s=session('live',8)
  s.arm(0,0)
  for(let n=0;n<=5;n++){
    s.step(56*n,false,null,7.5*n)
    s.observeClock(7.5*n,9000*n)
  }
  const r=reviewPartial(s.snapshot('snapshot'))
  assert.equal(r.before20.length,5)
  assert.equal(earlySlowdown(r).toMs,18000)
  assert.deepEqual(r.after20,[])
})

test('early series reject malformed or out-of-range readings on open and export',()=>{
  const s=session('live',8)
  s.arm(0,0)
  s.observeClock(1,1200)
  s.observeClock(1.9,2200)
  const r=reviewPartial(s.snapshot('timeout'))
  for(const before20 of [null,[],[[1000,900]],[[1201,900],[1000,1000]],[[1200,901],[1000,1000]],
    [[999,900],[1001,900]],[[1100,0],[1100,-1]],[[1100,0],[1100,'note']],[[2200,1900,'text']],
    Array(151).fill([1000,0])]){
    for(const check of [reviewPartial,clockCsv])assert.throws(()=>check({...r,before20}))
  }
  const short={...r,cycles:1}
  assert.throws(()=>reviewPartial(short))
  const old=require('./clock-restarts-2.23.json').find(t=>t.report).report
  assert.equal(earlySlowdown(review(old)),null)
  const minutes=old.clocks.slice(0,5)
  const before20=minutes.map(c=>[c.playbackMs,c.audioClockMs])
  const newer={...old,before20}
  assert.deepEqual(parse(JSON.stringify(newer)),newer)
  assert.equal(clockCsv(newer),clockCsv(old))
  const conflict=structuredClone(newer)
  conflict.before20[0][0]-=100
  conflict.before20[0][1]+=200
  conflict.before20[1][0]+=100
  conflict.before20[1][1]-=200
  assert.throws(()=>review(conflict))
  for(const before20 of [[],[[old.playbackMs,old.audioClockMs]]])
    assert.throws(()=>parse(JSON.stringify({...old,before20})))
})

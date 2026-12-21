'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {validate}=require('./polls225.cjs')
const {hosts,run,editor}=require('./polling-2.25.json')

test('five machines use the same editor and four separately balanced blocks of 20 pairs',()=>{
  assert.equal(editor,'f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466')
  assert.equal(run,50857185173)
  assert.deepEqual(Object.keys(hosts),["Apple silicon · macOS 26","Apple silicon · macOS 15","Intel · macOS 15","Windows · Hosted","Windows · Local"])
  const ids=new Set()
  for(const [host,{job,pairs}] of Object.entries(hosts)){
    if(host==='Windows · Local')assert.equal(job,null)
    else assert.ok(Number.isSafeInteger(job)&&job>0)
    assert.ok(!ids.has(job));ids.add(job)
    assert.equal(pairs.length,160)
    assert.equal(new Set(pairs.map(r=>r.seed)).size,4)
    for(let i=0;i<4;i++){
      const group=pairs.slice(i*40,i*40+40)
      assert.equal(group[0].block,i)
      validate(group)
    }
  }
})

test('recorded totals, clock checks, deadline margins and writer observations are internally consistent',()=>{
  for(const {pairs,prep} of Object.values(hosts)){
    assert.equal(prep.length,40)
    for(const [i,t] of prep.entries()){
      assert.equal(t.run,i+1)
      assert.equal(t.prepared,Number('01101001'[i%8]))
      assert.equal(t.measurement.context,t.prepared?'warm':'cold')
      if(t.prepared)assert.ok(Number.isFinite(t.measurement.prepMs)&&t.measurement.prepMs>=0)
    }
    for(const {measurement:m} of [...pairs,...prep]){
      const {gateTrace:g,clock:c,wav:w}=m
      assert.equal(m.edition,'Volca Revival Studio 2.25')
      assert.equal(m.button,'Record')
      assert.equal(c.targetMs,40)
      assert.equal(m.leadMs,44)
      assert.ok(Math.abs(g.firstMs+g.afterFirstMs-c.waitMs)<.002)
      assert.ok(g.maxPollMs<=c.waitMs+.001&&g.flatMs<=c.waitMs+.001)
      assert.equal(m.opening.voices,12)
      assert.equal(m.opening.minimumMs<0,m.opening.late>0)
      assert.ok(w.first>=0&&w.frames>w.first)
      assert.ok(m.polls.at(-1)[1]>=40)
      assert.equal(m.status==='observed',m.initialSilence>=128&&m.audioMs>=m.armMs&&m.armMs>=0&&w.first>=128&&w.deltaFrames===0)
    }
  }
})

test('missing observations, changed orders and shortened thresholds fail validation',()=>{
  const block=Object.values(hosts)[0].pairs.slice(0,40)
  assert.throws(()=>validate(block.slice(0,-1)))
  for(const change of [v=>v.seed++,v=>v.measurement.clock.targetMs--,
                       v=>v.measurement.samples.longMs=1e5,v=>v.measurement.leadMs--,
                       v=>v.measurement.delays.push(4),v=>v.measurement.initialSilence=0]){
    const next=structuredClone(block)
    change(next.find(x=>x.measurement.status==='observed'))
    assert.throws(()=>validate(next))
  }
})

'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','benchmark','long_rehearsal'])require('./'+name)
const trace=name=>require('./'+name+'-2.20.json')
const editions=['Volca Revival Studio 2.19','Volca Revival Studio 2.20']

test('the same-clock restart preserves one short onset only on the eligible rest',()=>{
  const rows=trace('opening-restart')
  const scenarios=['rest','stop','pause','pair','retrigger','new scene','pending','overdub','midi']
  assert.equal(rows.length,2*scenarios.length)
  for(const edition of editions){
    const local=rows.filter(r=>r.edition===edition)
    assert.deepEqual(local.map(r=>r.scenario),scenarios)
    for(const {scenario:s,calls,restarts,restart,sources,midi,onsetMs} of local){
      const keep=s==='rest'
      assert.deepEqual([calls,restarts],[s==='pair'||s==='retrigger'?2:1,1])
      assert.deepEqual(midi,s==='midi'?[9,8,'clear',8]:[])
      assert.equal(sources.length,keep||s==='retrigger'?1:0)
      if(keep){
        assert.equal(restart.action,'kept')
        assert.equal(restart.startMs,restart.stopMs)
        assert.deepEqual(sources,[[restart.startMs,restart.startMs+12]])
      }
      if(sources.length)assert.ok(onsetMs>=sources[0][0]&&onsetMs<sources[0][1])
      else assert.equal(onsetMs,null)
    }
  }
})

test('both editions preserve all six attacks under two sparse delays',()=>{
  const rows=trace('sparse-probe')
  const plan=['none/normal','before/normal','before/retain','before/advance','during/normal','during/retain','during/advance']
  assert.equal(rows.length,2*plan.length)
  for(const edition of editions){
    const local=rows.filter(r=>r.edition===edition)
    assert.deepEqual(local.map(r=>r.delay+'/'+r.control),plan)
    for(const r of local){
      const delayed=r.delay!=='none',same=delayed&&r.control==='normal'
      assert.equal(r.step2.restart,delayed)
      if(same)assert.equal(r.stopMinusStartMs,0)
      assert.equal(r.retries,Number(r.delay==='during'))
      assert.deepEqual([r.monitor.attack,r.first.attackMs!==null],[true,true])
      assert.deepEqual([r.status,r.attacks,r.unmatched],['ok',6,[]])
    }
  }
})

test('140 Windows clicks have a silent lead-in and twelve on-time voices',()=>{
  const rows=trace('windows-starts')
  assert.equal(rows.length,140)
  for(const condition of ['cold','silent','preview']){
    const cold=condition==='cold',local=rows.filter(r=>r.condition===condition)
    assert.equal(local.map(r=>r.arm).join(''),(cold?'012210120021':'01101001').repeat(5))
    for(const [i,{run,arm,edition,measurement:t}] of local.entries()){
      assert.deepEqual([run,t.edition,t.prepared],[i+1,editions[Number(arm>0)],arm!==2])
      assert.equal(t.edition,'Volca Revival Studio '+edition)
      assert.deepEqual([t.mode,t.context,t.status],['live',cold?'cold':'warm','observed'])
      assert.ok(t.initialSilence>=128&&t.audioMs>=t.armMs&&t.armMs>=0)
      assert.ok(condition==='preview'?t.previewPeak>=.002:t.previewPeak===null)
      assert.deepEqual([t.opening.voices,t.opening.late],[12,0])
      assert.ok(t.opening.minimumMs>=0)
      if(arm>0){
        assert.equal(t.margins.firstMs,+t.firstMarginMs.toFixed(3))
        assert.ok(t.margins.lastMs>=t.opening.minimumMs)
      }
    }
  }
})

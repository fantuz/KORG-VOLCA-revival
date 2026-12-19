// Check the saved observations. Neither a browser nor an audio device is needed.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const docs=name=>readFileSync(require.resolve('./'+name),'utf8')
const edits=require('./edit-latency-2.11.json')
const starts=require('./resume-2.11.json')
const continuity=require('./continuity-2.11.json')
const initial='b1cc85a8383ecce647b8bfadc70d1754878a521f155406b2b72f657b722a55c5'
const revised='d80ae3c8147017f18a6be7c73d05f0f3a6bb12328f8bab1d5539675410d77f24'
const leads=[460,330,120,84,60,40,22]
const median=xs=>{
  const sorted=[...xs].sort((a,b)=>a-b)
  return (sorted[(xs.length-1)>>1]+sorted[xs.length>>1])/2
}
const summary=xs=>[Math.min(...xs),median(xs),Math.max(...xs)].map(x=>Number(x.toFixed(1)))

test('2.11 timing and continuity evidence identify the two distinct editor snapshots',()=>{
  assert.ok(docs('resume-2.11.md').includes(initial)&&docs('resume-2.11.md').includes('5de99ea'))
  assert.ok(docs('live-edits.md').includes(initial))
  assert.ok(starts.every(r=>r.sha256===initial))
  assert.equal(continuity.releases['2.11.0'].htmlSha256,revised)
  for(const r of [...edits,...starts]){
    assert.equal(r.error,undefined)
    assert.equal(r.platform,'win32')
    assert.equal(r.chromium,continuity.chromium)
    assert.equal(r.edition,'Volca Revival Studio 2.11')
  }
})

test('nine trials retain controls and improve advance removals from 31 to 63',()=>{
  const baseline=require('./edit-latency-2.10.json')
  assert.equal(baseline.flatMap(t=>t.rows).filter(e=>e.clickMs>0&&e.onsetMs===null).length,31)
  assert.equal(edits.length,10)
  const short=edits.slice(0,9)
  for(const [mode,count] of Object.entries({live:8,balanced:9,stage:18})){
    const trials=short.filter(t=>t.mode===mode)
    assert.deepEqual(trials.map(t=>t.run),[1,2,3])
    for(const t of trials){
      assert.deepEqual([t.controls,t.nextPassSilent,t.rate],[3,7,48000])
      assert.deepEqual(t.rows.map(e=>e.targetMs),leads)
      assert.ok(t.jumpFrames<=t.rate*.08)
    }
    const rows=trials.flatMap(t=>t.rows)
    assert.equal(rows.filter(e=>e.committed).length,count)
    assert.ok(rows.every(e=>e.clickMs>0&&e.onsetMs===null&&e.committed===(e.readyMs!==null)))
  }
  assert.equal(Math.min(...short.flatMap(t=>t.rows.map(e=>e.clickMs))),4)
})

test('two live minutes distinguish late clicks and additions first heard on repeat',()=>{
  const t=edits.at(-1)
  assert.deepEqual([t.mode,t.seconds,t.controls,t.repeats,t.jumps,t.jumpFrames],
    ['live',120,31,70,48,8576])
  assert.equal(t.rows.length,140)
  for(const [i,e] of t.rows.entries()){
    const add=i%14<7
    assert.deepEqual([e.bar,e.step,e.add,e.targetMs],
      [3*Math.floor(i/14)+(add?1:3),3+2*(i%7),add,leads[i%7]])
  }
  for(const [minute,heard,removed] of [[1,21,35],[2,22,33]]){
    const block=t.rows.filter(e=>Math.ceil(e.bar/15)===minute)
    const added=block.filter(e=>e.add&&e.onsetMs!==null)
    assert.equal(added.length,heard)
    assert.equal(median(added.map(e=>e.clickToAttackMs)),119.8)
    assert.equal(block.filter(e=>!e.add&&e.clickMs>0&&e.onsetMs===null).length,removed)
  }
  const off=t.rows.filter(e=>!e.add)
  assert.equal(off.filter(e=>e.committed&&e.onsetMs===null).length,29)
  assert.deepEqual(off.filter(e=>e.onsetMs!==null).map(e=>e.clickMs),[-6.7,-6.7])
  const deferred=t.rows.filter(e=>e.add&&e.onsetMs===null)
  assert.equal(deferred.length,27)
  assert.equal(median(deferred.map(e=>e.clickToAttackMs)),4038.8)
})

test('36 first signals preserve clock policy and reproduce the published medians',()=>{
  assert.equal(starts.length,12)
  const report=docs('resume-2.11.md')
  const total=r=>r.restoreMs+r.nextClickMs+r.restored.audioMs
  for(const chord of ['Sparse','Dense'])for(const button of ['Play','Record']){
    const set=starts.filter(r=>r.chord===chord.toLowerCase()&&r.button===button)
    assert.deepEqual(set.map(r=>r.run),[1,2,3])
    const values=[r=>r.cold.audioMs,r=>r.idle.audioMs,r=>r.restored.audioMs,total]
      .map(f=>median(set.map(f)).toFixed(1))
    assert.ok(report.includes(['',chord,button,...values,''].join(' | ').trim()))
  }
  for(const r of starts){
    assert.ok(r.requestedIdleMs===5000&&r.idleMs>=r.requestedIdleMs)
    for(const key of ['cold','idle','restored']){
      const s=r[key],warm=key==='idle',dense=r.chord==='dense'
      assert.equal(s.context,key==='restored'?2:1)
      assert.equal(s.clock.policy,warm?'warm':'steady')
      assert.equal(s.clock.targetMs,warm?0:dense?307:400)
      assert.equal(s.leadMs,dense&&!warm?128:35)
      assert.ok(s.rate===48000&&s.initialSilence>=128&&s.audioMs>=s.armMs&&s.noticeMs>0)
      if(r.button==='Record')assert.ok(Math.abs(s.audioMs-s.recordEstimateMs)<=1.401)
    }
  }
  assert.deepEqual(summary(starts.map(r=>r.idle.audioMs)),[41.5,41.9,42.3])
  assert.deepEqual(summary(starts.map(r=>r.cold.audioMs)),[244.3,416,598.6])
  assert.deepEqual(summary(starts.map(r=>r.restoreMs)),[110.1,191.7,296.7])
  assert.deepEqual(summary(starts.map(total)),[306.2,432.3,720.7])
})

test('seven editors retain Project MIDI, six sequences, loopback and multitrack exports',()=>{
  const prior=require('./continuity-2.10.json').releases
  const versions=['1.0.0-rc.1','1.0.0-rc.2','2.7.0','2.8.0','2.9.0','2.10.0','2.11.0']
  const reference=prior['2.10.0']
  assert.deepEqual(Object.keys(continuity.releases),versions)
  for(const [i,version] of versions.entries()){
    const r=continuity.releases[version]
    assert.equal(r.htmlSha256,prior[version]?.htmlSha256??revised)
    assert.deepEqual([r.priorProjects,r.attacks,r.loopback],[i,251,32])
    assert.equal(r.projectMidiSha256,reference.projectMidiSha256)
    assert.equal(Object.keys(r.sequenceSha256).length,6)
    assert.deepEqual(r.sequenceSha256,reference.sequenceSha256)
    assert.equal(r.stepTapAndBeatgrid,i>0)
    assert.equal(r.ccThinning,i>=2)
    assert.equal(r.controller.dedicatedImport,i>=2)
    if(i>=2)assert.deepEqual([r.controller.unedited,r.controller.thinned,r.controller.peak],[33,18,6])
    for(const [name,count,audible] of [['groups',6,6],['parts',23,20]]){
      const group=r[name]
      assert.deepEqual([group.frames,group.count,group.audible],[251370,count,audible])
      for(const key of ['timing','markers','sequenceSha256'])assert.deepEqual(group[key],reference[name][key])
      assert.deepEqual(Object.keys(group.versus),versions.slice(0,i))
      for(const cmp of Object.values(group.versus)){
        assert.equal(cmp.samples,2*count*group.frames)
        assert.ok(cmp.different>0&&cmp.different<=cmp.samples)
        assert.equal(cmp.maxDelta,1)
      }
    }
  }
})

test('release recheck retains the on-beat exception and 36 first-audio observations',()=>{
  const {sha256,edits,starts}=require('./wake-2.11.json')
  assert.equal(sha256,revised)
  assert.equal(edits.length,9)
  assert.ok(edits.every(t=>t.controls===3&&t.nextPassSilent===7))
  const rows=edits.flatMap(t=>t.rows)
  const advance=rows.filter(t=>t.clickMs>0)
  assert.equal(rows.length,63)
  assert.equal(advance.length,62)
  assert.equal(advance.filter(t=>t.committed).length,36)
  assert.ok(advance.every(t=>t.onsetMs===null))
  assert.equal(rows.filter(t=>t.clickMs===0&&t.committed&&Number.isFinite(t.onsetMs)).length,1)
  assert.equal(starts.length,12)
  for(const r of starts){
    assert.equal(r.sha256,revised)
    assert.equal(r.cold.context,r.idle.context)
    assert.notEqual(r.idle.context,r.restored.context)
    assert.ok(r.idleMs>=5000&&r.idle.clock.policy==='warm')
  }
  assert.equal(summary(starts.map(t=>t.cold.audioMs))[1],325.8)
  assert.equal(summary(starts.map(t=>t.idle.audioMs))[1],41.8)
  assert.equal(summary(starts.map(t=>t.restoreMs+t.nextClickMs+t.restored.audioMs))[1],330.9)
})

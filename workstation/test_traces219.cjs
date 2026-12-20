'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','benchmark','long_rehearsal'])require('./'+name)
const trace=name=>require('./'+name+'-2.19.json')
const editions=['Volca Revival Studio 2.18','Volca Revival Studio 2.19']

test('the same-clock restart preserves one short onset only on the eligible rest',()=>{
  const rows=trace('opening-restart')
  const scenarios=['rest','stop','pause','pair','retrigger','new scene','pending','overdub','midi']
  assert.equal(rows.length,2*scenarios.length)
  for(const edition of editions){
    const local=rows.filter(r=>r.edition===edition)
    assert.deepEqual(local.map(r=>r.scenario),scenarios)
    for(const {scenario:s,calls,restarts,restart,sources,midi,onsetMs} of local){
      const keep=edition===editions[1]&&s==='rest'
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

test('both sparse delays lose the first marker in 2.18 and preserve all six attacks in 2.19',()=>{
  const rows=trace('sparse-probe')
  const plan=['none/normal','before/normal','before/retain','before/advance','during/normal','during/retain','during/advance']
  assert.equal(rows.length,2*plan.length)
  for(const edition of editions){
    const local=rows.filter(r=>r.edition===edition)
    assert.deepEqual(local.map(r=>r.delay+'/'+r.control),plan)
    for(const r of local){
      const delayed=r.delay!=='none',same=delayed&&r.control==='normal'
      const lost=same&&edition===editions[0]
      assert.equal(r.step2.restart,delayed)
      if(same)assert.equal(r.stopMinusStartMs,0)
      assert.equal(r.retries,Number(r.delay==='during'))
      assert.deepEqual([r.monitor.attack,r.first.attackMs!==null],[!lost,!lost])
      assert.deepEqual([r.status,r.attacks,r.unmatched],lost?['incomplete',5,[1]]:['ok',6,[]])
    }
  }
})

test('scene feedback targets the bar whose downbeat was still replaceable',()=>{
  const rows=trace('scenes')
  assert.deepEqual(rows.map(r=>[r.costMs,r.replaceLeadMs]),[0,25].flatMap(cost=>[420,360,10].map(ms=>[cost,ms])))
  for(const r of rows){
    const read=r.reads[1][1],committed=read>r.replaceLeadMs
    assert.equal(read,r.costMs?383:32)
    assert.deepEqual(r.reads.map(([note])=>note),[36,committed?41:43,43])
    const bar=committed?'03':'02',detail=committed?'B already scheduled for bar 02':'Replaced B'
    const captions=['Queued','Scheduled','Reached'].map(s=>'Scene C · Bar '+bar+' · '+s+' · '+detail)
    assert.deepEqual(r.clicks[1].after,['Next launch · Bar '+bar,captions[0]])
    assert.deepEqual(r.changes.slice(-3),captions)
    assert.deepEqual([r.final[1],r.pressed,r.late,r.restarts],[captions[2],2,0,0])
  }
})

test('the timed-out Apple silicon clock remains partial alongside any later attempts',()=>{
  const rows=trace('incomplete-rehearsals')
  assert.equal(new Set(rows.map(r=>r.job)).size,rows.length)
  for(const r of rows)StudioLongRehearsal.reviewPartial(r.partial)
  const original=rows.find(r=>r.job===156381692463)
  assert.ok(original)
  const p=original.partial
  assert.deepEqual([p.reason,p.mode,p.workload,p.clocks.length],['timeout','live','reference',5])
  const blocks=[...p.clocks,p.tail]
  const total=key=>blocks.reduce((sum,c)=>sum+c[key],0).toFixed(3)
  assert.deepEqual([total('playbackMs'),total('audioClockMs')],['149806.800','37802.667'])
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
    }
  }
})

test('the first Intel series preserves fifteen cold clicks without a silent lead-in',()=>{
  const rows=trace('unconfirmed-starts').filter(r=>r.job===156381710357)
  assert.equal(rows.length,140)
  const observed=[0,0,0]
  for(const condition of ['cold','silent','preview']){
    const cold=condition==='cold',local=rows.filter(r=>r.condition===condition)
    assert.equal(local.map(r=>r.arm).join(''),(cold?'012210120021':'01101001').repeat(5))
    for(const {host,arm,measurement:t} of local){
      assert.equal(host,'Intel 15')
      assert.equal(t.edition,editions[Number(arm>0)])
      if(t.initialSilence===0){
        assert.ok(cold)
        assert.equal(t.status,'unverified-onset')
      }else{
        assert.ok(t.initialSilence>=128&&t.audioMs>=t.armMs&&t.armMs>=0)
        assert.equal(t.status,'observed')
        if(cold)observed[arm]++
      }
    }
  }
  assert.equal(rows.filter(r=>r.measurement.initialSilence===0).length,15)
  assert.deepEqual(observed,[17,16,12])
})

for(const source of ['mac-browser','mac-browser-repeat'])test(source+' retains matched launch order and distinguishes partial clocks from complete reports',()=>{
  const rows=trace(source)
  assert.equal(rows.length,12)
  for(const host of ['macos-15','macos-26','macos-15-intel']){
    const local=rows.filter(r=>r.host===host)
    const launches=['window','window','shell','shell']
    assert.deepEqual(local.map(r=>r.launch),host==='macos-15'?launches.reverse():launches)
    assert.deepEqual(local.map(r=>r.edition),['2.18','2.19','2.19','2.18'])
    for(const {arch,browser,progress,report,partial,state} of local){
      assert.equal(arch,host==='macos-15-intel'?'x64':'arm64')
      assert.match(browser,/^\d+\./)
      assert.ok(progress.length<=8)
      assert.deepEqual(progress.map(c=>c.bar),progress.map((_,i)=>4*i+1))
      if(report){
        assert.equal(state,undefined)
        assert.ok(!partial)
        assert.equal(progress.length,8)
        assert.equal(StudioLongRehearsal.review(report).clocks.length,8)
      }else{
        assert.ok(['timeout','stopped'].includes(state))
        if(partial||progress.length)assert.equal(StudioLongRehearsal.reviewPartial(partial).reason,state)
      }
      const take=report??partial
      if(take)assert.deepEqual([take.mode,take.workload,take.cycles],['live','dense',8])
    }
  }
})

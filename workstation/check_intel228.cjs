// node workstation/check_intel228.cjs [workstation/intel-2.28.json]
// Deterministic, offline study of the Intel Mac jobs in Studio run 2.28.
// Freeze the measured lookahead at each wake. No inference about earlier
// warnings, actual voice construction time or hardware latency is needed.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
for(const file of ['project','latency','benchmark','long_rehearsal'])require('./'+file)

const cases=[
  {runtime:'chromium',mode:'live',workload:'reference',step:11,
    window:75,trial:88,depth:[0,0,0,0],margins:[98.683,92.878,81.268,-98.687],
    gaps:[.9,9,8,182.4],due:1375,shift:110.687},
  {runtime:'Electron',mode:'balanced',workload:'dense',step:103,
    window:448,trial:512,depth:[3,3,3,0],margins:[573.198,555.783,494.831,-100.18],
    gaps:[15.8,19.8,67.5,876],due:13712.5,shift:135.18}
]
const round=ms=>Math.round(ms*1000)/1000
function captured(c){
  const events=[{step:c.step,gapMs:c.gaps[3],originalMs:c.due,dueMs:c.due,
    lateMs:-c.margins[3],shiftMs:c.shift,queuedMs:round(c.due+c.shift),recover:false}]
  const wakes=[c.margins.map((marginMs,i)=>({nextStep:c.step,depth:c.depth[i],
    windowMs:c.window,marginMs,gapMs:c.gaps[i]}))]
  return {events,wakes,endOffsetMs:c.shift}
}

// Reuse the real marker and backing timelines. Only the dense minute
// repeats eight times. Its backing contains both rolls and ordinary hits.
function score(c){
  const dense=c.workload==='dense'
  const repeat=s=>StudioLongRehearsal.session(c.mode,8).repeat(s)
  const song=dense?repeat(StudioBenchmark.fixture(true)):StudioBenchmark.fixture()
  const load=dense?repeat(StudioBenchmark.denseFixture(true)):null
  const grid=Score.timeline(song),band=load&&Score.timeline(load)
  const due=(step,ticks=0)=>grid.secondsAt(24*(step-1)+ticks)
  function hits(step){
    const notes=[]
    function collect(source,timeline,probe){
      const {position,scene}=timeline.steps[step-1]
      const remaining=probe?grid.steps.length-step+1:7-position
      for(const [track,lane] of source.scenes[scene].entries()){
        const at=Score.timeAt(source,track,position)
        if(at===null)continue
        for(const e of Score.events(lane,track,at,at+remaining,{linked:source.linked}))
          notes.push({probe,note:e.note,offset:e.offset,when:due(step,e.offset)})
      }
    }
    if(load)collect(load,band,false)
    collect(song,grid,true)
    return notes
  }
  return {due,hits}
}

function study(c,row){
  const {due,hits}=score(c),step=c.step
  const evidence=captured(c)
  if(row)assert.deepEqual(row.restartLog,evidence,'Source differs from embedded release readings')
  assert.equal(round(1000*due(step)),c.due)
  const voices=hits(step),following=hits(step+1)
  const onGrid=list=>list.filter(e=>e.offset===0).length
  assert.deepEqual([voices.length,onGrid(voices),following.length,onGrid(following)],
    step===11?[0,0,1,1]:[9,6,21,11])
  assert.deepEqual(following.filter(e=>e.probe).map(e=>e.note),step===11?[55]:[43])

  // Only the four observed callbacks are replayed. Seed previously scheduled
  // starts from the score. Anchor the wall clock independently from audio.
  function replay(windowMs,setupMs=0){
    class RecordedWindow extends StudioTiming{
      get horizon(){return windowMs/1000}
    }
    const t=new RecordedWindow()
    t.select(c.mode)
    const audio=c.margins.map(m=>due(step)-m/1000)
    for(let n=1;n<step;n++)t.observeStep(due(n),Math.min(due(n),audio[0]))
    let wall=0,unread=step,readAt=null
    t.previousWake=wall
    for(const [i,now] of audio.entries()){
      wall+=c.gaps[i]
      const when=due(unread)
      t.wake(wall,when,now)
      if(when>=now+t.horizon)continue
      if(t.observeStep(when,now)){
        t.restartAt(when,now)
        break
      }
      if(unread===step){
        readAt=i
        // Assume the previous callback finishes this step before the gap.
        // No simulated sound or setup cost is attributed to the recording.
        assert.ok(due(step+1)>=now+t.horizon)
      }else{
        assert.equal(i,3)
        // Sensitivity only. Move the whole following group to a common
        // readiness time, retaining each individual attack's real offset.
        for(const v of following)t.observeVoice(v.when,now+setupMs/1000)
      }
      unread++
    }
    return {log:t.restartLog(true),readAt,unread,late:t.lateVoices}
  }

  assert.deepEqual(replay(c.window).log,evidence)
  // The scheduler uses a strict inequality. Work from the displayed
  // microsecond readings and test both sides with whole-ms windows.
  const margin=c.margins[2],minimum=Math.floor(margin)+1
  assert.deepEqual(replay(minimum-1).log.events,evidence.events)
  const nextMargin=round((due(step+1)-due(step))*1000+c.margins[3])
  for(const n of [minimum,c.trial]){
    const result=replay(n,Math.floor(nextMargin))
    assert.deepEqual([result.readAt,result.unread,result.log.events.length,result.late],[2,step+2,0,0])
    assert.equal(replay(n,Math.ceil(nextMargin)).late,onGrid(following))
  }
  return {runtime:c.runtime,mode:c.mode,workload:c.workload,step,
    captured:evidence,wakeAudioAdvanceMs:round(margin-c.margins[3]),
    strictExtraMs:round(margin-c.window),minimumWholeMs:minimum,
    firstEligibleWholeMs:c.margins.slice(0,3).map(x=>Math.floor(x)+1),
    trialWindowMs:c.trial,trialSpareMs:round(c.trial-margin),
    voices:voices.length,onGrid:onGrid(voices),nextStep:step+1,
    followingVoices:following.length,followingMarginMs:nextMargin,
    followingSetup:[Math.floor(nextMargin),Math.ceil(nextMargin)].map(ms=>
      ({ms,lateVoices:replay(c.trial,ms).late}))}
}

const source=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):null
const rows=source?.restarts??source
if(process.argv[2])assert.ok(Array.isArray(rows)&&rows.length===cases.length)
for(const c of cases){
  const row=rows?.find(r=>r.runtime===c.runtime&&r.mode===c.mode&&r.workload===c.workload)
  if(rows)assert.ok(row,'Expected one matching row per restart')
  console.log(JSON.stringify(study(c,row)))
}

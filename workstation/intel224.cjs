// node workstation/intel224.cjs JOB_ID gh-run.log workstation/intel-probes-2.24.json
// node workstation/intel224.cjs --check workstation/intel-probes-2.24.json
'use strict'
const fs=require('node:fs')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
require('./benchmark')
require('./timing_compare')

const blocks=['223a','224a','224b','223b']
const edition=block=>'2.'+block.slice(1,3)
const titles=blocks.map(b=>'Volca Revival Studio '+edition(b))
const checks=[['reference','live'],['dense','stage'],['sustained','live']]
const clicks=[['Play','cold','sparse'],['Play','cold','dense'],['Play','warm','sparse'],
  ['Play','warm','dense'],['Record','cold','dense']]

function collect(job,log){
  const data={job,trials:[],balanced:[],live:[],delayed:[],models:[]}
  let block=-1
  for(const line of log.split(/\r?\n/)){
    const header=/Study block (22[34][ab])\s*$/.exec(line)
    if(header){
      eq(header[1],blocks[++block])
      eq(data.trials.length,block*checks.length*2)
      continue
    }
    // Ignore job environment and commands. Import only receipts emitted by
    // these four checked-in probes. A truncated receipt must fail validation.
    const start=line.search(/\{"(?:scenario|browser|fault)":/)
    if(start<0)continue
    const r=JSON.parse(line.slice(start))
    if(r.format==='studio-timing/1'){
      ok(block>=0)
      data.trials.push({...r,host:'Intel Mac',edition:'Studio '+edition(blocks[block]),job})
    }else if(r.format==='studio-action/1'){
      const mode=r.mode??'balanced'
      ok(['live','balanced'].includes(mode))
      data[mode].push(r)
    }else if(r.fault)data.delayed.push(r)
    else if(r.model===true)data.models.push(r)
  }
  eq(block,blocks.length-1)
  verify(data)
  return data
}

function verify(data){
  const {job,trials,balanced,live,delayed,models}=data
  ok(Number.isSafeInteger(job)&&job>0)
  eq([trials.length,balanced.length,live.length,delayed.length,models.length],[24,40,20,8,6])
  for(const [i,r] of trials.entries()){
    const [workload,mode]=checks[Math.floor(i/2)%checks.length]
    const label='Studio '+edition(blocks[Math.floor(i/6)])
    eq([r.job,r.edition,r.host,r.browser,r.platform,r.arch],[job,label,'Intel Mac','chromium','darwin','x64'])
    eq([r.workload,r.first,r.run],[workload,i%2?mode:'balanced',1+i%2])
    const [group]=StudioTimingCompare.review(r)
    eq(group.other,mode)
    for(const key of ['balanced',mode]){
      const t=r[key],v=group.pairs[0][key]
      eq(t.status,v.status)
      if(t.status==='unavailable'){ok(t.reason);continue}
      eq(t.traceCheck,v.trace)
      if(t.status==='ok')eq(t.attacks,group.expected)
      else ok(t.reason)
      if(v.attribution!=='aligned')ok(v.events.every(e=>e.deviation===null))
      if(t.restarts){
        const events=t.restartLog.events
        eq(events.length,t.restarts)
        let previous=0
        for(const e of events){
          ok(Number.isInteger(e.step)&&e.step>previous&&e.step<=t.steps)
          ok([e.originalMs,e.dueMs,e.queuedMs,e.shiftMs,e.lateMs].every(Number.isFinite))
          ok(e.dueMs>=e.originalMs&&e.queuedMs>e.dueMs&&e.lateMs>=60)
          ok(Math.abs(e.queuedMs-e.dueMs-e.shiftMs)<.002)
          previous=e.step
        }
      }
    }
  }
  for(const [group,order,mode] of [[balanced,[...titles,titles[1],titles[0],titles[0],titles[1]],'balanced'],[live,titles,'live']]){
    for(const [i,t] of group.entries()){
      eq([t.format,t.edition,t.mode??'balanced'],['studio-action/1',order[Math.floor(i/5)],mode])
      eq([t.button,t.context,t.chord],clicks[i%5])
      ok(Number.isInteger(t.initialSilence)&&t.initialSilence>=0)
      ok(Number.isFinite(t.audioMs)&&Number.isFinite(t.armMs)&&t.armMs>=0)
      if(mode==='live')eq(t.leadMs+t.clock.targetMs,84)
    }
  }
  for(const [i,t] of delayed.entries()){
    const floor=i%2?34.83:116.1
    eq(t.fault,i%2?'34.83 ms minimum Live first setup':'116.1 ms minimum cold first setup')
    if(i%2)eq(t.edition,titles[Math.floor(i/2)])
    eq([t.guard,t.attacks,t.leadMs],[true,6,i%2?44:128])
    ok(t.elapsedMs>=floor&&Number.isFinite(t.firstReadyMs)&&Number.isFinite(t.actualShiftMs))
    if(t.firstReadyMs>=0)eq(t.actualShiftMs,0)
    else ok(t.lateVoices>0)
  }
  for(const [i,r] of models.entries()){
    const n=i%3,long=n===2
    eq([r.scenario,r.model,r.edition,r.sourceJob,r.untouched],
      [['late setup','late entry','clock jump'][n],true,titles[Math.floor(i/3)],n===1?156497422347:156497422336,true])
    eq([r.rate,r.attacks,r.lateVoices,r.restarts,r.trace.state,r.trace.unmatched],
      [n===1?48000:44100,long?20:6,long?0:1,0,long?'offset':'aligned',long?20:0])
    ok(Math.abs(r.peakMs-[5.249,2.958,.295][n])<1)
    if(long)ok(Math.abs(r.trace.mappedGapMs+6.394)<1&&Math.abs(r.trace.dueMinusAttackMs-115.511)<1)
    if(i>=3)eq([r.opening.state,r.opening.priorDriftFrames,r.opening.equalDrift],['consistent',long?5376:0,r.attacks])
  }
}

function summary({trials}){
  return ['Studio 2.23','Studio 2.24'].map(edition=>{
    const takes=trials.filter(t=>t.edition===edition).flatMap(r=>[r.balanced,r.live??r.stage])
    const complete=takes.filter(t=>t.status==='ok')
    const aligned=complete.filter(t=>t.traceCheck.state==='aligned')
    const sum=key=>takes.reduce((s,r)=>s+(r[key]??0),0)
    const peak=(items,key)=>items.length?Math.max(...items.map(t=>t[key])):null
    return {edition,total:takes.length,complete:complete.length,aligned:aligned.length,
      attacks:sum('attacks'),late:sum('lateVoices'),voices:sum('voices'),restarts:sum('restarts'),
      peakAlignedMs:peak(aligned,'maxResidualMs'),maxGapMs:peak(complete,'maxGapMs')}
  })
}
module.exports={collect,verify,summary}
if(require.main===module){
  const [job,file,target]=process.argv.slice(2)
  const raw=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
  const data=job==='--check'?JSON.parse(raw):collect(Number(job),raw)
  if(job==='--check')verify(data)
  else fs.writeFileSync(target,JSON.stringify(data)+'\n',{flag:'wx'})
  console.table(summary(data))
}

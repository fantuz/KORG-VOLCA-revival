// From the project root: node workstation/timing_summary.cjs [file.jsonl] [reference|dense|sustained]
// Accept the archived JSON lines or a single CLI --json array.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
require('./benchmark.js')
const text=fs.readFileSync(process.argv[2]||path.join(__dirname,'results-1.7.jsonl'),'utf8').trim()
const rows=text.startsWith('[')?JSON.parse(text):text.split(/\r?\n/).map(line=>JSON.parse(line))
const workload=process.argv[3]
const workloads=['reference','dense','sustained']
if(workload)assert.ok(workloads.includes(workload),'Expected reference, dense or sustained')
const detailed=rows.some(row=>row.workload)
const groups=new Map()
for(const row of rows){
  assert.equal(row.format,'studio-timing/1')
  const fixture=row.workload??'reference'
  assert.ok(workloads.includes(fixture),'Unrecognized workload')
  if(workload&&fixture!==workload)continue
  const label=row.host||row.edition||[row.platform,row.arch].filter(Boolean).join(' ')||'Studio'
  const engine=row.browser==='electron'?'Desktop':row.browser||'Local'
  const id=[label,row.studio&&'v'+row.studio,row.gapMs&&row.gapMs+' ms gap'].filter(Boolean).join(' · ')+' | '+engine+(detailed?' | '+fixture:'')+(row.stage?' vs Stage':'')
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(row)
}
assert.ok(groups.size,'No matching measurements')
function metric(rows,key,reduce){
  const values=rows.map(row=>row[key]).filter(Number.isFinite).sort((a,b)=>a-b)
  if(!values.length)return '—'
  const mid=Math.floor(values.length/2)
  const median=values.length%2?values[mid]:(values[mid-1]+values[mid])/2
  const n=reduce==='min'?values[0]:reduce==='max'?values.at(-1):reduce==='sum'?values.reduce((a,b)=>a+b,0):median
  return +n.toFixed(3)
}
console.log('| Host | App | '+(detailed?'Workload | ':'')+'Mode | Complete | Attacks | Late steps | Arm | Offset | Worst residual | Timer p95 | Longest gap |'+
  (detailed?' Late setups | Min margin | Pressure guards |':''))
console.log('| '+'--- | '.repeat(detailed?4:3)+'---: | '.repeat(detailed?11:8).trimEnd())
for(const [label,pairs] of groups)for(const mode of ['balanced',pairs[0].stage?'stage':'live']){
  const all=pairs.map(r=>r[mode])
  const good=all.filter(t=>t.status==='ok')
  for(const t of good){
    const sustained=pairs[0].workload==='sustained'
    assert.equal(t.attacks,sustained?20:6)
    assert.equal(t.referenceAttacks,t.attacks)
    assert.equal(t.steps,sustained?56:14)
  }
  const expected=pairs[0].workload==='sustained'?20:6
  const warning=StudioBenchmark.traceWarning(all.map(t=>StudioBenchmark.traceReport(t,expected)))
  const values=[label,mode,good.length+'/'+pairs.length,
    metric(all,'attacks','sum')+warning,metric(all,'late','sum')+'/'+metric(all,'steps','sum'),
    metric(good,'startupMs'),metric(good,'medianOffsetMs'),metric(good,'maxResidualMs','max'),
    metric(good,'p95GapMs'),metric(good,'maxGapMs','max')]
  if(detailed)values.push(metric(all,'lateVoices','sum'),metric(good,'minMarginMs','min'),metric(all,'pressureGuards','sum'))
  console.log('| '+values.join(' | ')+' |')
}

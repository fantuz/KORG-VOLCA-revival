// From the project root: node workstation/timing_summary.cjs [file.jsonl]
// Accept the archived JSON lines or a single CLI --json array.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const text=fs.readFileSync(process.argv[2]||path.join(__dirname,'results-1.5.jsonl'),'utf8').trim()
const rows=text.startsWith('[')?JSON.parse(text):text.split(/\r?\n/).map(line=>JSON.parse(line))
const groups=new Map()
for(const row of rows){
  assert.equal(row.format,'studio-timing/1')
  const label=row.host||row.platform+' '+row.arch
  const engine=row.browser==='electron'?'Desktop':row.browser
  const id=label+' | '+engine
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(row)
}
function metric(rows,key,reduce){
  const values=rows.map(row=>row[key]).filter(Number.isFinite).sort((a,b)=>a-b)
  if(!values.length)return '—'
  const mid=Math.floor(values.length/2)
  const median=values.length%2?values[mid]:(values[mid-1]+values[mid])/2
  const n=reduce==='max'?values.at(-1):reduce==='sum'?values.reduce((a,b)=>a+b,0):median
  return +n.toFixed(3)
}
console.log('| Host | App | Mode | Complete | Attacks | Late steps | Arm | Offset | Worst residual | Timer p95 | Longest gap |')
console.log('| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
for(const [label,pairs] of groups)for(const mode of ['balanced','live']){
  const all=pairs.map(r=>r[mode])
  const good=all.filter(t=>t.status==='ok')
  for(const t of good){
    assert.equal(t.attacks,6)
    assert.equal(t.referenceAttacks,6)
    assert.equal(t.steps,14)
  }
  const values=[label,mode,good.length+'/'+pairs.length,
    metric(all,'attacks','sum'),metric(all,'late','sum')+'/'+metric(all,'steps','sum'),
    metric(good,'startupMs'),metric(good,'medianOffsetMs'),metric(good,'maxResidualMs','max'),
    metric(good,'p95GapMs'),metric(good,'maxGapMs','max')]
  console.log('| '+values.join(' | ')+' |')
}

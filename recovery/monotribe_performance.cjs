// Read-only comparison of two simulator saves and, optionally, two Studio SYNC sheets.
'use strict'
const {isDeepStrictEqual:same}=require('node:util')
const {readFileSync,statSync}=require('node:fs')
require('../workstation/project.js')
require('./rig.js')
require('../workstation/tribe_sync.js')
const panel=require('../monotribe/panel.js')
const performance=require('../monotribe/performance.js')

const changed=(a,b)=>Object.keys(a).filter(key=>!same(a[key],b[key])).sort()
const indices=(a,b)=>Array.from({length:Math.max(a.length,b.length)},(_,i)=>i)
  .filter(i=>!same(a[i],b[i]))
const sides=['a','b']

// Keep every event, even when Flux is off. Timing and gate changes can start
// earlier than the first different pitch. Report the earliest affected event.
function gestures(a,b){
  const first=indices(a.events,b.events)[0]
  return {enabledChanged:a.on!==b.on,counts:[a.events.length,b.events.length],
    firstChangedTick:first===undefined?null:Math.min(a.events[first]?.at??Infinity,b.events[first]?.at??Infinity)}
}

function unit(left,right,key){
  const a=left.panel[key],b=right.panel[key]
  const pads=[]
  for(const part of panel.parts){
    for(const i of indices(a[part],b[part])){
      const original=a[part][i],copy=b[part][i]
      pads.push({part,pad:i+1,skippedBoth:!original.active&&!copy.active,fields:changed(original,copy)})
    }
  }
  return {pads,tone:changed(a.tone,b.tone),analog:changed(left.analog[key],right.analog[key]),
    drumControls:panel.parts.filter(p=>p!=='synth').flatMap(part=>{
      const fields=changed(left.analog[key].drums[part],right.analog[key].drums[part])
      return fields.length?[{part,fields}]:[]
    }),
    changedControllers:performance.controllers.filter(cc=>!same(
      left.automation[key].filter(p=>p.cc===cc),right.automation[key].filter(p=>p.cc===cc))),
    flux:gestures(left.flux[key],right.flux[key])}
}

function patterns(a,b){
  return indices(a,b).map(i=>{
    const left=a[i],right=b[i],slot=i+1
    if(!left||!right)return {slot,state:left?'removed':'added'}
    const fields=changed(left.panel,right.panel).filter(field=>!sides.includes(field))
    if(left.start!==right.start)fields.push('start')
    return {slot,state:'changed',fields,A:unit(left,right,'a'),B:unit(left,right,'b')}
  })
}

function syncSummary(sheet){
  const {example,units}=sheet
  const {order,problem,directions}=TribeSync.review(sheet)
  return {example,hasReference:!!sheet.reference.trim(),order,problem,units,
    gaps:TribeSync.series(sheet).map(({key,valid,missing,reversed,total},i)=>({
      key,edge:directions[i].edge,valid,missing,reversed,total
    }))}
}

function worksheets(a,b){
  // Do not infer a missing measurement from its neighbor. Keep positional
  // indices, including later cycles when the first observations agree.
  const rows=w=>[w.transitions,...(w.cycles||[])]
  const first=rows(a),second=rows(b)
  return {sameWorksheet:same(a,b),referenceChanged:a.reference!==b.reference,
    changedCycles:indices(first,second).map(i=>i+1),
    before:syncSummary(a),after:syncSummary(b)}
}

function compare(before,after,sheetA,sheetB){
  const a=performance.modern(before),b=performance.modern(after)
  if((sheetA===undefined)!==(sheetB===undefined))throw Error('Supply both worksheets or neither.')
  return {formats:[before.format,after.format],sameProject:same(a,b),
    chainChanged:a.chain!==b.chain,selectionChanged:a.selected!==b.selected,
    changedOrderPositions:indices(a.order,b.order).map(i=>i+1),
    patterns:patterns(a.patterns,b.patterns),
    sync:sheetA===undefined?null:worksheets(sheetA,sheetB),
    physicalRecovery:'unverified'}
}

function load(path,worksheet=false){
  const limit=worksheet?24576:RecoveryRig.limit
  const info=statSync(path)
  if(!info.isFile()||info.size>limit)throw Error('Expected a bounded local file.')
  const data=readFileSync(path)
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(data)
  const parsed=worksheet?TribeSync.parse(raw):RecoveryRig.parse(raw)
  return {data,parsed}
}

function review(paths){
  if(![2,4].includes(paths.length))throw Error('Expected two projects and optionally two SYNC sheets.')
  const files=paths.map((path,i)=>load(path,i>=2))
  const result=compare(...files.map(f=>f.parsed))
  result.sameProjectBytes=files[0].data.equals(files[1].data)
  if(result.sync)result.sync.sameWorksheetBytes=files[2].data.equals(files[3].data)
  return result
}

module.exports={compare,review}
if(require.main===module){
  try{
    const result=review(process.argv.slice(2))
    console.log(JSON.stringify(result,null,2))
    if(!result.sameProject||result.sync?.sameWorksheet===false)process.exitCode=1
  }catch{
    // Keep local paths, music and the private worksheet reference out of errors.
    console.error('Cannot compare the files. Use valid UTF-8 simulator saves and optional paired SYNC sheets.')
    console.error('node recovery/monotribe_performance.cjs before.json after.json [before-sync.json after-sync.json]')
    process.exitCode=2
  }
}

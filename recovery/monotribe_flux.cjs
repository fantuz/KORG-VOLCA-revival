// Offline verification of one simulator save against one Studio project.
'use strict'
const {isDeepStrictEqual:same}=require('node:util')
const {readFileSync,statSync}=require('node:fs')
const model=require('../monotribe/performance.js')
const {fromStudio}=require('../monotribe/studio.js')
require('./rig.js')

function difference(expected,actual){
  if(!expected || !actual) return null
  for(let i=0;i<Math.max(expected.length,actual.length);i++){
    if(!expected[i]||!actual[i]) return {event:i+1,fields:['length']}
    const fields=['at','pitch','gate','tie'].filter(k=>expected[i][k]!==actual[i][k])
    if(fields.length) return {event:i+1,fields}
  }
  return null
}

function compare(original,studio){
  const set=model.read(original)
  const project=Score.upgrade(studio)
  const reopened=fromStudio(project).set
  const lanes=[]
  const counts={exact:0,missing:0,extra:0,changed:0,stale:0,flagChanged:0,reopenedFlagChanged:0}
  for(const [scene,rows] of project.scenes.entries())for(const unit of ['a','b']){
    const track=set.patterns[scene]?.flux[unit]
    const expected=track?.events.length?track:null
    const saved=project.monotribeFlux?.find(t=>t.scene===scene&&t.unit===unit)
    if(!expected&&!saved)continue
    const loaded=reopened.patterns[scene].flux[unit]
    const row=rows[unit==='a'?4:8]
    // Cross-check the saved projection against actual Studio data, including
    // hidden cells. Also catch inconsistent enabled takes refused at import.
    const stale=!!saved && (row.length!==saved.length || !same(row.steps,saved.steps) ||
      saved.on!==loaded.on)
    const firstChange=saved
      ?difference(expected?.events,saved.events)??difference(expected?.events,loaded.events):null
    const data=!saved?'missing':!expected?'extra':firstChange?'changed':'equal'
    const flagChanged=expected&&saved?expected.on!==saved.on:null
    const reopenedFlagChanged=expected&&saved?expected.on!==loaded.on:null
    if(data!=='equal')counts[data]++
    if(stale)counts.stale++
    if(flagChanged)counts.flagChanged++
    if(reopenedFlagChanged)counts.reopenedFlagChanged++
    if(data==='equal' && !stale && !flagChanged && !reopenedFlagChanged)counts.exact++
    lanes.push({scene:Score.letters[scene],unit:unit.toUpperCase(),data,firstChange,
      expectedEvents:expected?.events.length??0,storedEvents:saved?.events.length??0,
      stale,flagChanged,reopenedFlagChanged})
  }
  const status=!lanes.length?'no-takes':counts.exact===lanes.length?'verified':'differences'
  return {format:'monotribe-flux-report/1',status,counts,lanes,physicalRecovery:'unverified'}
}

function read(path){
  const info=statSync(path)
  if(!info.isFile()||info.size>RecoveryRig.limit)throw Error('Expected a bounded local file.')
  const bytes=readFileSync(path)
  if(bytes.length!==info.size)throw Error('Input changed while reading.')
  return RecoveryRig.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
}
function review(paths){
  if(paths.length!==2)throw Error('Expected two files.')
  return compare(read(paths[0]),read(paths[1]))
}
module.exports={compare,review}
if(require.main===module){
  try{
    const report=review(process.argv.slice(2))
    console.log(JSON.stringify(report,null,2))
    if(report.status!=='verified')process.exitCode=1
  }catch{
    console.error('Cannot verify Flux. Choose a valid simulator save and a Studio project, each up to 4 MiB.')
    console.error('node recovery/monotribe_flux.cjs original-set.json reopened.volca.json')
    process.exitCode=2
  }
}

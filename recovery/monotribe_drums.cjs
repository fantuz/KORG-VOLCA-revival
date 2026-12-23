// Compare existing musical files locally. Never connect to a device.
'use strict'
const {isDeepStrictEqual:same}=require('node:util')
const {readFileSync,statSync}=require('node:fs')
const model=require('../monotribe/performance.js')
const {fromStudio}=require('../monotribe/studio.js')
require('./rig.js')

function lane(pattern,unit,part){
  const pads=pattern.panel[unit][part]
  const active=pads.filter(s=>s.active)
  const rotation=pattern.start/(pattern.panel.mode==='link'?2:1)%active.length
  const detail=rotation!==0||pads.some((s,j)=>s.half||s.roll!==1||s.active!==(j<active.length))
  return {pads,active,rotation,detail}
}

// Derive one local turn directly from the original eight physical pads.
// Repetition makes a difference when one of the edited lengths is shorter.
function strikes({active,rotation},n){
  const s=active[(n+rotation)%active.length], hits=[]
  for(const [half,level] of [s.level,s.half].entries())if(level)
    for(let j=0;j<s.roll;j++)hits.push([12*half+j*12/s.roll,level])
  return hits
}

function compare(original,studio){
  const source=model.read(original), project=Score.upgrade(studio)
  const reopened=fromStudio(project).set
  const lanes=[]
  for(const [scene,rows] of project.scenes.entries())for(const i of [5,6,7,9,10,11]){
    const unit=i<8?'a':'b',part=Score.tracks[i].type
    const stored=project.monotribeDrums?.find(t=>t.scene===scene&&t.unit===unit&&t.part===part)
    const pattern=source.patterns[scene]
    const before=pattern&&lane(pattern,unit,part)
    if(!before?.detail&&!stored)continue
    const after=lane(reopened.patterns[scene],unit,part)
    const stale=!!stored && !Score.drumTake(project,scene,i)
    const state=!stored?'missing':!before?.detail?'extra':'present'
    const changedPads=[]
    if(before&&stored)for(const [j,pad] of before.pads.entries()){
      const fields=['active','level','half','roll'].filter(k=>pad[k]!==stored.pads[j][k])
      if(fields.length)changedPads.push({pad:j+1,fields})
    }
    const rotationChanged=before&&stored?stored.rotation!==before.rotation:null
    const layoutChanged=before?!same(before.pads,after.pads):null
    let studioStep=null,simulatorStep=null
    // The product bounds a full joint period even for coprime row lengths.
    if(before)for(let n=0;n<before.active.length*Math.max(rows[i].length,after.active.length);n++){
      const ref=strikes(before,n)
      const played=Score.playEvents(project,scene,i,n).map(h=>[h.offset,h.velocity])
      if(!same(ref,played))studioStep??=n+1
      if(!same(ref,strikes(after,n)))simulatorStep??=n+1
    }
    const exact=state==='present'&&!stale&&!rotationChanged&&!layoutChanged&&
      !changedPads.length&&!studioStep&&!simulatorStep
    lanes.push({scene:Score.letters[scene],unit:unit.toUpperCase(),part,state,exact,stale,
      changedPads,rotationChanged,layoutChanged,studioStep,simulatorStep})
  }
  const exact=lanes.filter(l=>l.exact).length
  const status=!lanes.length?'no-drum-details':exact===lanes.length?'verified':'differences'
  return {format:'monotribe-drums-report/1',status,exact,lanes,physicalRecovery:'unverified'}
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
    console.error('Cannot verify drum data. Choose a valid simulator save and Studio project up to 4 MiB each.')
    console.error('node recovery/monotribe_drums.cjs original-set.json reopened.volca.json')
    process.exitCode=2
  }
}

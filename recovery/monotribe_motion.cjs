// Read-only comparison of physical synth pads, controller events and playback.
'use strict'
const {isDeepStrictEqual:same}=require('node:util')
const {readFileSync,statSync}=require('node:fs')
const model=require('../monotribe/performance.js')
const {fromStudio}=require('../monotribe/studio.js')
require('./rig.js')

function lane(pattern,unit){
  const pads=pattern.panel[unit].synth, active=pads.filter(s=>s.active)
  const rotation=pattern.start/(pattern.panel.mode==='link'?2:1)%active.length
  const points=pattern.automation?.[unit]??[], flux=pattern.flux[unit]
  const detail=rotation!==0||points.length>0||pads.some((s,i)=>s.volume!==100||s.active!==(i<active.length))||
    (flux.on&&!Score.sameSynth({length:active.length,steps:pads},{length:8,steps:Score.fluxGrid(flux.events)}))
  return {pads,active,rotation,points,detail,flux:flux.on}
}

// Build the eight local controller steps directly from the supplied points.
// Tick zero inherits the previous turn's last value unless explicitly set.
function controls(points){
  const events=Array.from({length:8},()=>[])
  for(const cc of [1,7,11,74]){
    const lane=points.filter(e=>e.cc===cc)
    if(lane.length&&lane[0].at!==0)events[0].push({tick:0,cc,value:lane.at(-1).value})
    for(const {at,value} of lane)events[Math.floor(at/24)].push({tick:at%24,cc,value})
  }
  return events.map(list=>list.sort((a,b)=>a.tick-b.tick||a.cc-b.cc))
}

function inspect(before,take,playing,after){
  const state=!take?'missing':!before?.detail?'extra':'present'
  const stale=!!take&&!playing
  const changedPads=[], changedControllers=[]
  if(before&&take){
    for(const [i,pad] of before.pads.entries()){
      const fields=['active','volume','note','half','gate','tie'].filter(k=>pad[k]!==take.pads[i][k])
      if(fields.length)changedPads.push({pad:i+1,fields})
    }
    for(const cc of [1,7,11,74]){
      const a=before.points.filter(e=>e.cc===cc), b=take.points.filter(e=>e.cc===cc)
      if(!same(a,b))changedControllers.push(cc)
    }
  }
  const rotationChanged=before&&take?before.rotation!==take.rotation:null
  const fluxChanged=before&&take?before.flux!==take.flux:null
  const reopenedChanged=before?!same(before.pads,after.pads)||!same(before.points,after.points)||
    before.rotation!==after.rotation||before.flux!==after.flux:null
  let volumeStep=null,controllerStep=null
  if(before){
    const expected=controls(before.points)
    for(let n=0;n<8;n++)
      if(!same(expected[n],Score.motionEvents(playing,n)))controllerStep??=n+1
    const period=before.active.length*(playing?.pads.filter(s=>s.active).length??1)
    for(let n=0;n<period;n++){
      const pad=before.active[(n+before.rotation)%before.active.length]
      if(pad.volume!==Score.motionAt(playing,n).volume)volumeStep??=n+1
    }
  }
  const exact=state==='present' && !stale && !changedPads.length && !changedControllers.length &&
    !rotationChanged && !fluxChanged && !reopenedChanged && !volumeStep && !controllerStep
  return {state,exact,stale,changedPads,changedControllers,rotationChanged,fluxChanged,
    reopenedChanged,volumeStep,controllerStep}
}

function compare(original,studio){
  const source=model.read(original), project=Score.upgrade(studio)
  const reopened=fromStudio(project).set, lanes=[]
  for(const [scene,pattern] of reopened.patterns.entries())for(const unit of ['a','b']){
    const stored=project.monotribeMotion?.find(t=>t.scene===scene&&t.unit===unit)
    const before=source.patterns[scene]&&lane(source.patterns[scene],unit)
    if(!stored&&!before?.detail)continue
    const playing=Score.motionTake(project,scene,unit==='a'?4:8)
    const checks=inspect(before,stored,playing,lane(pattern,unit))
    lanes.push({scene:Score.letters[scene],unit:unit.toUpperCase(),...checks})
  }
  const exact=lanes.filter(l=>l.exact).length
  const status=!lanes.length?'no-motion':exact===lanes.length?'verified':'differences'
  return {format:'monotribe-motion-report/1',status,exact,lanes,physicalRecovery:'unverified'}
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
    console.error('Cannot verify synth motion. Choose a valid simulator save and Studio project up to 4 MiB each.')
    console.error('node recovery/monotribe_motion.cjs original-set.json reopened.volca.json')
    process.exitCode=2
  }
}

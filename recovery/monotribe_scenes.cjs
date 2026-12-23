// Scene take preservation. The trusted program comes from the checked-in
// simulator. A take can provide musical data, never executable instructions.
'use strict'
const {readFileSync,statSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')
const {isDeepStrictEqual:same}=require('node:util')
const model=require('../monotribe/performance.js')
const scenes=require('../monotribe/scenes.js')
require('../monotribe/cpu.js')
require('../workstation/project.js')
require('./rig.js')

function readTake(file){
  const info=statSync(file)
  if(!info.isFile()||info.size>RecoveryRig.limit)throw Error('Expected a local scene take')
  const bytes=readFileSync(file)
  if(info.size!==bytes.length)throw Error('Source changed while reading')
  return scenes.read(RecoveryRig.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
}

// Walk the saved order one step at a time. Live calculates each cursor from
// its phase. Independently checking both catches a wrap to the wrong repeat.
function trace(take,program){
  const {set,steps,launches}=take
  const sources=new Map(model.sourcePlan(set).plan.loops)
  const rows=new Map(), route=[],frames=[]
  for(const [n,pattern] of set.patterns.entries()){
    const checked=model.checked(pattern,program).frames
    if(!sources.has(n))continue
    if(!same(sources.get(n).frames,checked))throw Error('Inconsistent virtual sequencer trace')
    const step=Array.from({length:32},()=>[])
    // In Both mode each step contains two frames.
    for(const frame of checked)step[frame.index-checked[0].index].push(frame)
    rows.set(n,step)
  }
  let slot=0,offset=0,next=0
  for(let i=0;i<steps;i++){
    if(launches[next]?.at===i){
      slot=launches[next++].slot
      offset=0
    }
    if(scenes.cursor(take,i)!==slot*32+offset)throw Error('Inconsistent scene cursor')
    const pattern=set.order[slot]
    route.push([slot,pattern,offset])
    frames.push(rows.get(pattern)[offset])
    if(++offset===32){
      offset=0
      slot=(slot+1)%set.order.length
    }
  }
  return {route,frames}
}

function firstChange(a,b){
  for(let i=0;i<Math.max(a.length,b.length);i++)if(!same(a[i],b[i]))return i+1
  return null
}

function compare(before,after){
  const left=scenes.read(before),right=scenes.read(after)
  const html=readFileSync(join(__dirname,'../docs/monotribe.html'),'utf8')
  const program=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1])
  const a=trace(left,program),b=trace(right,program)
  const report={format:'monotribe-scenes-report/1',physicalRecovery:'unverified',
    status:'differences',steps:[left.steps,right.steps],
    sameSet:same(left.set,right.set),sameOrder:same(left.set.order,right.set.order),
    sameClock:left.clock===right.clock,sameEnding:left.end===right.end,
    sameLaunches:same(left.launches,right.launches),
    firstRouteChange:firstChange(a.route,b.route),firstFrameChange:firstChange(a.frames,b.frames)}
  if(same(left,right)&&!report.firstRouteChange&&!report.firstFrameChange)report.status='verified'
  return report
}

function review(args){
  if(args.length===3&&args[0]==='--extract-set'){
    const take=readTake(args[1])
    const result=compare(take,take)
    if(result.status!=='verified')throw Error('Inconsistent take')
    const bytes=JSON.stringify(take.set,null,2)+'\n'
    const output=Buffer.byteLength(bytes)>RecoveryRig.limit?JSON.stringify(take.set):bytes
    // Never overwrite a source or an earlier extraction.
    writeFileSync(args[2],output,{flag:'wx',mode:0o600})
    return {status:'extracted',physicalRecovery:'unverified'}
  }
  if(args.length!==2)throw Error('Expected two files')
  return compare(readTake(args[0]),readTake(args[1]))
}
module.exports={compare,review}
if(require.main===module){
  try{
    const report=review(process.argv.slice(2))
    console.log(JSON.stringify(report,null,2))
    if(report.status==='differences')process.exitCode=1
  }catch{
    console.error('Check the scene take files (4 MiB maximum), simulator and any new output path.')
    process.exitCode=2
  }
}

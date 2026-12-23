// Compare the complete source and replay the source and recovered voices locally.
'use strict'
const {isDeepStrictEqual:same}=require('node:util')
const {readFileSync,statSync}=require('node:fs')
const {join}=require('node:path')
const model=require('../monotribe/performance.js')
const audio=require('../monotribe/audio.js')
require('../monotribe/cpu.js')
require('../workstation/project.js')
require('../workstation/midi.js')
require('./rig.js')

function compare(original,studio){
  const s=model.read(original), t=Score.upgrade(studio).monotribeOriginal
  const report={format:'monotribe-original-report/1',physicalRecovery:'unverified',status:'missing',
    sameSet:false,samePlayback:null,chainChanged:null,patterns:[]}
  if(!t)return report
  const html=readFileSync(join(__dirname,'../docs/monotribe.html'),'utf8')
  const code=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1])
  report.sameSet=same(s,t)
  report.chainChanged=['order','selected','chain'].some(k=>!same(s[k],t[k]))
  const samples=new Map()
  for(let k=0;k<Math.max(s.patterns.length,t.patterns.length);k++){
    const a=s.patterns[k],b=t.patterns[k]
    if(!a||!b){report.patterns.push({pattern:k+1,state:a?'missing':'extra'});continue}
    const {frames}=model.checked(a,code)
    const patch=model.patch(a)
    samples.set(k,{frames,patch})
    const plan=model.sourcePlan(t,k)
    const before=audio.render(frames,a.panel.bpm,44100,patch)
    const after=audio.arrange(plan.plan,plan.bpm,plan.rate).samples
    const differences=[]
    for(const u of ['a','b']){
      if(!same(a.panel[u].tone,b.panel[u].tone))differences.push(u+'.tone')
      if(!same(a.analog[u],b.analog[u]))differences.push(u+'.modulation-or-kit')
      if(!same(a.flux[u],b.flux[u]))differences.push(u+'.flux')
      if(!same(a.automation?.[u],b.automation?.[u]))differences.push(u+'.controllers')
      for(const lane of TribePanel.parts)
        if(!same(a.panel[u][lane],b.panel[u][lane]))differences.push(u+'.'+lane)
    }
    if(a.panel.bpm!==b.panel.bpm||a.start!==b.start||a.panel.mode!==b.panel.mode)differences.push('timing-or-mode')
    report.patterns.push({pattern:k+1,state:same(a,b)?'exact':'changed',differences,
      samePcm:same(before,after),sameFrames:same(frames,plan.plan.loops[0][1].frames)})
  }
  const order=s.chain?s.order:[s.selected]
  if(order.every(k=>samples.has(k))){
    const reference=audio.arrange({loops:[...samples],length:32,order},s.patterns[0].panel.bpm,44100)
    const {plan,bpm,rate}=model.sourcePlan(t)
    report.samePlayback=same(reference.samples,audio.arrange(plan,bpm,rate).samples)
  }
  report.status=report.sameSet&&report.samePlayback&&report.patterns.every(p=>p.samePcm&&p.sameFrames)?
    'verified':'differences'
  return report
}

function read(path,studio){
  const stats=statSync(path)
  if(!stats.isFile()||stats.size>RecoveryRig.limit)throw Error('Expected a bounded local file')
  const b=readFileSync(path)
  if(b.length!==stats.size)throw Error('Changed while reading')
  if(studio&&b.subarray(0,4).toString('ascii')==='MThd'){
    const parsed=MidiFile.decode(b)
    if(!parsed.embedded)throw Error('Project MIDI required')
    return parsed.project
  }
  return RecoveryRig.parse(new TextDecoder('utf-8',{fatal:true}).decode(b))
}
function review(args){
  if(args.length!==2)throw Error('Expected two files')
  return compare(read(args[0],false),read(args[1],true))
}
module.exports={compare,review}
if(require.main===module){
  try{
    const r=review(process.argv.slice(2))
    console.log(JSON.stringify(r,null,2))
    if(r.status!=='verified')process.exitCode=1
  }catch{
    console.error('Choose a valid original Live set and a Studio JSON or Project MIDI copy up to 4 MiB each.')
    process.exitCode=2
  }
}

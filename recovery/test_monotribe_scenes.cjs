'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,throws,ok}=require('node:assert/strict')
const {mkdtempSync,readFileSync,writeFileSync,rmSync}=require('node:fs')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
const {compare,review}=require('./monotribe_scenes.cjs')
const {ribbonDemo}=require('../monotribe/studio.js')

function take(){
  return {format:'monotribe-scenes/1',set:ribbonDemo().monotribeOriginal,
    clock:'midi',steps:105,end:'loss',
    launches:[{at:8,slot:1,grid:8},{at:32,slot:2,grid:32},{at:40,slot:0,grid:8}]}
}

test('the slot can differ even when every played pattern and step is the same',()=>{
  const a=take(),b=structuredClone(a)
  b.launches[1].slot=0 // first occurrence instead of the third slot, also pattern 1
  const r=compare(a,b)
  eq([r.status,r.sameSet,r.sameLaunches,r.firstRouteChange,r.firstFrameChange],
    ['differences',true,false,33,null])
  eq(r.physicalRecovery,'unverified')
  ok(!/notes|cutoff|pitch|launches":\[/i.test(JSON.stringify(r)))
})

test('detect route, content, duration and transport changes independently',()=>{
  const a=take()
  eq(compare(a,structuredClone(a)).status,'verified')
  let b=take()
  b.launches.shift()
  eq(compare(a,b).firstRouteChange,9)
  b=take()
  b.launches[1].grid=8
  eq(compare(a,b).firstRouteChange,null)
  eq(compare(a,b).status,'differences')
  b=take()
  b.set.patterns[1].panel.mode='both'
  eq(compare(a,b).firstFrameChange,9)
  b=take()
  b.steps=104
  eq(compare(a,b).firstFrameChange,105)
  b=take()
  b.clock='internal'
  b.end='stop'
  const r=compare(a,b)
  eq([r.status,r.sameClock,r.sameEnding,r.firstFrameChange],['differences',false,false,null])
  b=take()
  b.set.patterns[0].analog.a.seed++
  const sound=compare(a,b)
  eq([sound.status,sound.sameSet,sound.firstFrameChange],['differences',false,null])
})

test('long scene captures check all 4096 steps including wrap and both units',()=>{
  const a=take()
  a.steps=4096
  a.end='limit'
  a.set.patterns[1].panel.mode='both'
  a.set.patterns[0].panel.a.synth[3].active=false
  a.set.patterns[0].start=32
  a.launches=Array.from({length:511},(_,i)=>({at:8*(i+1),grid:8,slot:i%3}))
  eq(compare(a,a).status,'verified')
  const b=structuredClone(a)
  b.launches.at(-1).slot=1
  eq(compare(a,b).firstRouteChange,4089)
  const c=take()
  c.steps=4096
  c.launches=[]
  eq(compare(c,c).status,'verified')
})

test('separate set extraction preserves silent data and never replaces an existing file',()=>{
  const dir=mkdtempSync(join(tmpdir(),'scenes-'))
  try{
    const a=take(),file=join(dir,'take'),out=join(dir,'output'),bad=join(dir,'invalid')
    a.set.patterns[0].panel.mode='a'
    const raw=JSON.stringify(a)
    writeFileSync(file,raw)
    eq(review([file,file]).status,'verified')
    eq(review(['--extract-set',file,out]).status,'extracted')
    eq(JSON.parse(readFileSync(out,'utf8')),a.set)
    throws(()=>review(['--extract-set',file,out]))
    throws(()=>review(['--extract-set',file,file]))
    eq(readFileSync(file,'utf8'),raw)
    for(const bytes of [raw.replace('"steps":105','"steps":99,"steps":105'),
        raw.replace('"slot":1','"slot":8'), raw.replace('"launches":[{"at":8','"launches":[{"at":9'),
        Buffer.from([255]), Buffer.alloc(4194305)]){
      writeFileSync(bad,bytes)
      throws(()=>review([file,bad]))
    }
  }finally{rmSync(dir,{recursive:true,force:true})}
})

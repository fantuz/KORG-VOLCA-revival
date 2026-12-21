'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const macs=['Apple silicon 15','Apple silicon 26']
const all=[...macs,'Intel 15','Windows']
const trials=name=>require('./'+name+'-2.24.json')
function group(rows,host,size){
  const batch=rows.filter(r=>r.host===host)
  eq(batch.length,size)
  eq(new Set(batch.map(r=>r.job)).size,1)
  const id=batch[0].job
  ok(host==='Windows'?id===null:Number.isSafeInteger(id)&&id>0)
  return batch
}
function inspect(m,version,record,warm=false){
  eq([m.format,m.edition,m.mode,m.button,m.context,m.chord],
    ['studio-action/1','Volca Revival Studio '+version,'live',record?'Record':'Play',warm?'warm':'cold','dense'])
  eq([m.opening.voices,m.leadMs,m.clock.targetMs],[12,44,40])
  eq(m.opening.minimumMs<0,m.opening.late>0)
  eq(m.margins.firstMs,+m.firstMarginMs.toFixed(3))
  ok(m.margins.lastMs>=m.opening.minimumMs)
  ok(m.polls.length>0&&m.clock.waitMs>=0)
  let last=[0,0]
  for(const sample of m.polls){
    eq(sample.length,2)
    ok(sample.every((v,k)=>Number.isFinite(v)&&v>=last[k]))
    last=sample
  }
  ok(last[0]<=m.armMs&&last[1]>=m.clock.clockAgeMs&&m.clock.clockAgeMs>=40)
  if(warm){
    eq(m.clock.policy,'warm')
    ok(Number.isSafeInteger(m.prepMs)&&m.prepMs>0)
    eq(m.cue,null)
  }else{
    eq(m.prepMs,undefined)
    if(m.preparation)eq(m.preparation.phase,'clock-wait')
  }
  if(version==='2.24'){
    const t=m.gateTrace
    eq(t.firstMs,m.clock.firstProgressMs)
    ok(t.firstMs>=0&&t.afterFirstMs>=0)
    ok(Math.abs(t.firstMs+t.afterFirstMs-m.clock.waitMs)<.002)
    ok(t.maxPollMs>=0&&t.maxPollMs<=m.clock.waitMs)
    ok(t.flatMs>=0&&t.flatMs<=t.afterFirstMs+.001)
  }
  let valid=m.initialSilence>=128&&m.audioMs>=m.armMs&&m.armMs>=0
  if(record){
    const {first,frames,deltaFrames,writer}=m.wav
    eq(writer.duringSetup,true)
    ok(writer.requestedMs>=0&&writer.readyMs>=writer.requestedMs)
    ok(Number.isSafeInteger(frames)&&Number.isSafeInteger(first)&&first>=0&&first<frames)
    ok(Number.isSafeInteger(deltaFrames))
    valid=valid&&first>=128&&deltaFrames===0
  }else eq(m.wav,undefined)
  eq(m.status,valid?'observed':'unverified-onset')
  if(m.cue!=null){
    eq([record,m.cue.targetMs],[true,40])
    ok(m.cue.endedMs===null||Number.isFinite(m.cue.endedMs)&&m.cue.endedMs>=0)
  }
}
test('four machines rotate both releases and buttons over four browser launches',()=>{
  const rows=trials('cold-order')
  eq(rows.length,1280)
  for(const host of all)for(let b=0;b<4;b++){
    const block=group(rows,host,320).filter(t=>t.rotation===String(b))
    eq(block.length,80)
    const pairs=new Set()
    for(const [i,{run,arm,edition,measurement:m}] of block.entries()){
      eq([run,arm],[i+1,(Number('0010203112132233'[i%16])+b)%4])
      if(i)pairs.add(block[i-1].arm*4+arm)
      eq(edition,['2.23','2.24'][arm%2])
      inspect(m,edition,arm>=2)
    }
    eq(pairs.size,16)
    for(let arm=0;arm<4;arm++)
      ok(block.filter(t=>t.arm===arm&&t.measurement.status==='observed').length>=15)
  }
})
test('prepared Record separates preparation and click costs, keeping the same dense lead and WAV checks',()=>{
  const rows=trials('prepared')
  eq(rows.length,160)
  for(const host of all){
    const batch=group(rows,host,40)
    for(const [i,{run,prepared,measurement:m}] of batch.entries()){
      eq([run,prepared],[i+1,Number('01101001'[i%8])])
      inspect(m,'2.24',true,!!prepared)
    }
  }
})

test('after reset, writer rejection or freeze the saved WAV begins at the reported frame',()=>{
  const rows=trials('record-resets')
  eq(rows.length,96)
  for(const host of all)for(const reason of ['device','writer','freeze']){
    const batch=group(rows,host,24).filter(r=>r.reason===reason)
    eq(batch.length,8)
    for(const [i,r] of batch.entries()){
      eq([r.run,r.prepared],[i+1,'01101001'[i]==='1'])
      if(r.prepared)ok(Number.isSafeInteger(r.prepMs)&&r.prepMs>0)
      else eq(r.prepMs,null)
      eq([r.label,r.unchanged,r.target,r.lead],[true,true,40,.044])
      eq(r.first,r.sample)
      ok(Number.isSafeInteger(r.first)&&r.first>=128&&r.onset>0)
      ok(r.trace.firstMs>=0&&r.trace.afterFirstMs>=0)
    }
  }
})

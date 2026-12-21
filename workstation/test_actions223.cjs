'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const macs=['Apple silicon 15','Apple silicon 26']
const all=[...macs,'Intel 15','Windows']
const trials=name=>require('./'+name+'-2.23.json')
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
test('320 same-editor Record clicks keep real timer deadlines, pending cue events and first progress',()=>{
  const rows=trials('cues')
  eq(rows.length,320)
  for(const host of macs)for(let b=0;b<4;b++){
    const block=group(rows,host,160).filter(t=>t.rotation===String(b))
    eq(block.length,40)
    for(const [i,{run,enabled,measurement:m}] of block.entries()){
      eq([run,enabled],[i+1,Number('01101001'[(i+b*2)%8])])
      inspect(m,'2.22',true)
      eq(m.schedule.length,m.polls.length-1)
      ok(m.firstProgressMs===null||m.firstProgressMs>=0)
      for(const [n,timer] of m.schedule.entries()){
        ok(timer.dueMs>=m.polls[n][0])
        if(timer.firedMs!==null)ok(timer.firedMs<=m.polls[n+1][0])
      }
      const missed=m.schedule.filter(t=>t.firedMs===null)
      eq(missed.length,Number(!!m.cue?.pending))
      if(!enabled)eq(m.cue,null)
      if(m.cue?.endedMs!=null){
        ok(m.cue.createdMs<=m.cue.endedMs+.1&&m.cue.audioMs>=0)
        if(m.cue.pending)eq(missed[0].dueMs,m.cue.timerDueMs)
      }
    }
  }
})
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
      eq(edition,['2.22','2.23'][arm%2])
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
      inspect(m,'2.23',true,!!prepared)
    }
  }
})

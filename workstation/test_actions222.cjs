'use strict'
// Recheck the complete sequence before computing any latency percentiles.
const test=require('node:test')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const macs=['Apple silicon 15','Apple silicon 26']
const trials=name=>require('./'+name+'-2.22.json')
const count=(rows,key)=>new Set(rows.map(x=>x[key])).size

function check(rows,hosts,factors){
  eq([rows.length,count(rows,'job')],[320*hosts.length,hosts.length])
  for(const host of hosts){
    const data=rows.filter(t=>t.host===host)
    eq([data.length,count(data,'job')],[320,1])
    for(let b=0;b<4;b++){
      const block=data.filter(t=>t.rotation===String(b))
      eq(block.length,80)
      const pairs=new Set()
      for(const [i,{job,run,arm,edition,measurement:m}] of block.entries()){
        ok(host==='Windows'?job===null:Number.isSafeInteger(job)&&job>0)
        eq([run,arm],[i+1,(Number('0010203112132233'[i%16])+b)%4])
        if(i)pairs.add(block[i-1].arm*4+arm)
        const record=factors||arm>=2,version=factors?'2.21':['2.21','2.22'][arm%2]
        if(!factors)eq(edition,version)
        eq([m.format,m.edition,m.mode,m.button,m.context,m.chord],
          ['studio-action/1','Volca Revival Studio '+version,'live',record?'Record':'Play','cold','dense'])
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
        const earlyVoices=factors&&!!(arm&2)
        if(earlyVoices||m.preparation)eq(m.preparation.phase,earlyVoices?'setup':'clock-wait')
        let valid=m.initialSilence>=128&&m.audioMs>=m.armMs&&m.armMs>=0
        if(record){
          const {first,frames,deltaFrames,writer}=m.wav
          eq(writer.duringSetup,factors?!!(arm&1):true)
          ok(writer.requestedMs>=0&&writer.readyMs>=writer.requestedMs)
          ok(Number.isSafeInteger(frames)&&Number.isSafeInteger(first)&&first>=0&&first<frames)
          ok(Number.isSafeInteger(deltaFrames))
          valid=valid&&first>=128&&deltaFrames===0
        }else eq(m.wav,undefined)
        eq(m.status,valid?'observed':'unverified-onset')
        if(m.cue!=null){
          eq([version,record,m.cue.targetMs],['2.22',true,40])
          ok(m.cue.endedMs===null||Number.isFinite(m.cue.endedMs)&&m.cue.endedMs>=0)
        }
      }
      eq(pairs.size,16)
      for(let arm=0;arm<4;arm++)
        ok(block.filter(t=>t.arm===arm&&t.measurement.status==='observed').length>=15)
    }
    if(!factors)ok(data.some(t=>t.measurement.cue),'missing 2.22 audio cue')
  }
}

test('two Apple silicon hosts rotate both cold recording factors independently',()=>{
  check(trials('record-factors'),macs,true)
})
test('four machines rotate both controls and releases, preserving WAVs, clock polls and unverified starts',()=>{
  check(trials('cold-order'),[...macs,'Intel 15','Windows'],false)
})

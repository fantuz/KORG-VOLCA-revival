// Replay identical timer traces against the release scheduler. No audio or MIDI.
// Run with node workstation/timing_sweep.cjs from a 1.5 checkout.
'use strict'
const assert=require('node:assert/strict')
require('./project.js')
require('./latency.js')
require('./benchmark.js')
const {steps,secondsAt}=Score.timeline(StudioBenchmark.fixture(),1,1)
const scheduled=steps.map((_,i)=>secondsAt(i*24)*1000)
assert.equal(scheduled.length,14)

function replay(gaps,start,adaptive){
  const timing=new StudioTiming()
  timing.select('live')
  const {lead,poll}=timing.settings
  let next=0,now=0,i=0,advance=0
  const due=scheduled.map(t=>t+lead*1000)
  while(next<due.length){
    // The previous policy widens only after a late step. Keep that behavior
    // in both passes. Only the preventive timer-gap check differs.
    if(adaptive)timing.wake(now)
    while(next<due.length && due[next]<now+timing.horizon*1000){
      const time=due[next++]
      advance+=Math.max(0,time-now)
      assert.equal(timing.observeStep(time/1000,now/1000),false,'Outside this test’s no-restart range')
    }
    now+=now>=start&&i<gaps.length?gaps[i++]:poll
  }
  return {late:timing.late,worst:timing.worstMs,advance:advance/due.length}
}

function sweep(gaps,adaptive){
  const results=[]
  // Move the first gap through all 201 wake positions, keeping both gaps in the phrase.
  for(let start=0;start<=1600;start+=8)results.push(replay(gaps,start,adaptive))
  const sum=fn=>results.reduce((acc,x)=>acc+fn(x),0)
  return {traces:results.length,affected:sum(x=>Number(x.late>0)),late:sum(x=>x.late),
    worstMs:+Math.max(...results.map(x=>x.worst)).toFixed(3),
    meanAdvanceMs:+(sum(x=>x.advance)/results.length).toFixed(3)}
}
for(const gaps of [[],[28],[56],[28,56],[56,56],[28,80]]){
  const previous=sweep(gaps,false),current=sweep(gaps,true)
  if(!gaps.length)assert.deepEqual(previous,current)
  if(gaps.length===1)assert.equal(previous.late,current.late)
  if(gaps.length===2)assert.ok(current.late<=previous.late)
  console.log(JSON.stringify({gaps,previous,current}))
}

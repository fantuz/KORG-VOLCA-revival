'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const fixture=require('./native_fixture.cjs')
require('./midi.js')
require('./mix.js')
const play=(p,n,options={},limit=Infinity)=>Score.playEvents(p,0,4,n,limit,options)

test('Ribbon Relay survives Live, Studio and embedded project MIDI',()=>{
  const song=Score.ribbonRelay(),bridge=require('../monotribe/studio.js')
  const {set}=bridge.fromStudio(song)
  eq(Score.timeline(song).seconds,12)
  eq(bridge.toStudio(set,song).project,song)
  eq(MidiFile.decode(MidiFile.encode(song)).project,song)
  const flux=require('../recovery/monotribe_flux.cjs').compare(set,song)
  const drums=require('../recovery/monotribe_drums.cjs').compare(set,song)
  eq([flux.status,drums.status],['verified','verified'])
  eq(flux.lanes.map(l=>l.playbackTicks),[192,192,192,192])
  eq(drums.exact,12)
})

test('one continuous audio gate keeps both retunes and off-grid attacks',()=>{
  const p=fixture()
  const expected={note:60.11,offset:3,velocity:96,gate:47,
    retune:[{tick:4,note:60.49},{tick:24,note:62.66}]}
  eq(play(p,0),[expected])
  eq(play(p,1),[])
  eq(play(p,2).map(e=>[e.offset,e.note,e.gate]),[[5,71.05,2],[7,72.01,5]])
  eq(play(p,7),[{note:0,offset:23,velocity:96,gate:1}])
  eq(play(p,8),[expected])
  eq(play(p,null),[])
  eq(play(p,0,{},1),[{...expected,gate:21,retune:expected.retune.slice(0,1)}])
  eq(play(p,1,{chase:true}),[{note:60.49,offset:0,velocity:96,gate:26,retune:[{tick:3,note:62.66}]}])
  eq(play(p,2,{chase:true})[0],{note:62.66,offset:0,velocity:96,gate:2})
  eq(Score.playEvents(p,0,8,0)[0].gate,192)
  eq(Score.playEvents(p,0,8,7,Infinity,{chase:true})[0].gate,24)
})

test('timed audio keeps a tempo change between pitch points inside one voice',()=>{
  const p=fixture(),map=Score.timeline(p),calls=[]
  StudioMix.prototype.hit.call({voices:{hit:(...args)=>calls.push(args)},parts:p.mix.map(()=>({}))},
    p,4,play(p,0)[0],2,p.mix[4],map.secondsAt)
  eq(calls.length,1)
  const [,t,seconds,note,,,options]=calls[0]
  eq([t,seconds,note],[2+map.secondsAt(3),map.secondsAt(50)-map.secondsAt(3),60.11])
  eq(options.retune,[{time:map.secondsAt(7)-map.secondsAt(3),note:60.49},
    {time:map.secondsAt(27)-map.secondsAt(3),note:62.66}])
})

test('only the edited grid row takes over and exact data survives',()=>{
  const p=fixture(),saved=Score.clone(p.monotribeFlux)
  const row=p.scenes[0][4]
  row.locks[0]={cutoff:89,color:51,decay:40}
  eq(play(p,0)[0].note,60.11)
  row.steps[0].note=51
  eq(play(p,0),Score.events(row,4,0))
  eq(Score.playEvents(p,0,8,0)[0].note,63.42)
  eq(Score.playEvents(p,0,7,0).map(e=>e.offset),[12,16,20])
  p.scenes[0][7].steps[0].velocity=104
  eq(Score.playEvents(p,0,7,0),[{note:42,velocity:104,offset:0,gate:12}])
  eq(p.monotribeFlux,saved)
  row.steps=Score.clone(saved[0].steps)
  eq(play(p,0)[0].note,60.11)
  p.monotribeFlux[0].on=false
  eq(play(p,0),Score.events(row,4,0))
})

test('MIDI projects retain source data and send semitone changes with original ticks',()=>{
  const p=fixture()
  eq(play(p,0,{midi:true}),[{offset:3,note:60,velocity:96,gate:24}])
  eq(play(p,1,{midi:true}),[{offset:3,note:63,velocity:96,gate:23}])
  const data=MidiFile.encode(p)
  eq(MidiFile.decode(data).project,p)
  // Twice through the linked pair. Five A notes, one B note, three hats and eight snares.
  eq(MidiFile.inspect(data).notes,34)
  for(const ppq of [96,480,960])for(const format of [0,1])
    eq(MidiFile.inspect(MidiFile.encode(p,{embed:false,format,ppq})).notes,34)
})

test('every pitch and attack in 24 generated gestures agrees tick for tick',()=>{
  const p=fixture()
  p.linked=false
  let seed=781
  const roll=n=>(seed=seed*16807%2147483647)%n
  for(let turn=0;turn<24;turn++){
    const events=[],reference=Array(192).fill(null)
    for(let at=0;at<192;){
      const gate=Math.min(1+roll(15),192-at),pitch=roll(12701)
      const tie=!!at&&reference[at-1]!==null&&!!roll(2)
      events.push({at,gate,pitch,tie})
      for(let n=0;n<gate;n++)reference[at+n]=[pitch,!n&&!tie]
      at+=gate+(roll(4)?0:roll(5))
    }
    const steps=Score.fluxGrid(events)
    p.scenes[0][4].steps=steps
    Object.assign(p.monotribeFlux[0],{events,steps:Score.clone(steps)})
    const actual=Array(192).fill(null)
    for(let n=0;n<8;n++)for(const hit of play(p,n)){
      let note=hit.note
      for(let t=0;t<hit.gate;t++){
        const at=n*24+hit.offset+t
        ok(at<192)
        eq(actual[at],null)
        note=hit.retune?.find(r=>r.tick===t)?.note??note
        actual[at]=[Math.round(note*100),t===0]
      }
    }
    eq(actual,reference)
  }
})

'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
require('./project.js')
require('./midi.js')
require('./automation.js')
const play=(p,i,n=0,options={})=>Score.playEvents(p,0,i,n,Infinity,options)
const channel=(midi,ch,cc)=>MidiFile.readAutomation(midi).lanes.find(l=>l.channel===ch&&l.cc===cc)

test('Ribbon Relay retunes a held note while A changes cutoff and B adds vibrato',()=>{
  const p=Score.validate(Score.ribbonRelay())
  eq(p.monotribeMotion.map(t=>[t.scene,t.unit,t.points.length,t.points[0].cc]),
    [[0,'a',24,74],[0,'b',24,1],[1,'a',24,74],[1,'b',24,1]])
  const [a]=play(p,4),[b]=play(p,8)
  eq(a.motion.map(e=>e.tick),[0,8,16,24])
  eq(a.motion.map(e=>e.level),[124,124,124,90].map(x=>x/127))
  eq(a.motion.map(e=>e.cutoff),[68,78,88,96].map(x=>100*100**(x/127)))
  eq(a.retune.map(e=>e.tick),[18,22])
  eq(b.motion.map(e=>e.tick),[0,5,13,21,29])
  eq(b.motion.map(e=>e.depth),[0,2,7,15,22].map(x=>x/127))
  eq(play(p,4,1).map(h=>h.offset),[12])
  const [resumed]=play(p,4,1,{chase:true})
  eq(resumed.motion,[{...a.motion[3],tick:0}])
  eq(resumed.gate,6)
})

test('held gates combine pad volume, CC7 and explicit CC11, retaining true zero and event order',()=>{
  const p=Score.ribbonRelay(),take=Score.motionTake(p,0,4)
  take.points=[{at:0,cc:7,value:127},{at:0,cc:11,value:64},{at:12,cc:7,value:0},
    {at:24,cc:7,value:100},{at:24,cc:11,value:127}]
  take.pads[1].volume=0
  const [a]=play(p,4)
  eq(a.motion.map(e=>e.tick),[0,12,24])
  eq(a.motion[0].level,124/127*(64/127))
  eq(a.motion.slice(1).map(e=>e.level),[0,0])
  eq(Score.motionMidi(take,1).filter(e=>e.cc===11),[{tick:0,cc:11,value:127}])
  eq(play(p,4,0,{midi:true})[0].velocity,Math.round(96*124/127))
  take.pads[0].volume=0
  eq(play(p,4,0,{midi:true}),[])
  eq(play(p,4,0,{midi:true,notesOnly:true}),[])
})

test('Project MIDI retains all curves, and standard files follow linked clock turns only once',()=>{
  const p=Score.ribbonRelay(),embedded=MidiFile.encode(p)
  eq(MidiFile.decode(embedded).project,p)
  for(const midi of [embedded,...[0,1].map(format=>MidiFile.encode(p,{embed:false,ppq:960,format}))]){
    for(const [ch,cc,start] of [[5,74,0],[9,1,192]]){
      const lane=channel(midi,ch,cc)
      eq([lane.events,lane.repeated],[144,0])
      const expected=[]
      for(const [bar,scene] of [0,1,0].entries()){
        const t=Score.motionTake(p,scene,ch-1)
        for(const turn of [0,384])for(const e of t.points)
          expected.push([(bar*768+start+turn+e.at)*1000,e.value])
      }
      eq(lane.points,expected)
      eq(channel(midi,ch,11).events,48)
    }
  }
})

test('arrangement CC takes priority on its channel in files and live output, including a remapped channel',()=>{
  const p=Score.ribbonRelay()
  p.automation=[{channel:5,cc:74,points:[[0,91],[11500,23]]}]
  const data=MidiFile.encode(p)
  eq(MidiFile.decode(data).project,p)
  // The embedded snapshot keeps the half-tick. Project MIDI's 96 PPQ
  // sequence rounds this point to tick 12, while 960 PPQ preserves it.
  eq(channel(data,5,74).points,[[0,91],[12000,23]])
  eq(channel(MidiFile.encode(p,{embed:false,ppq:960}),5,74).points,p.automation[0].points)
  eq(channel(data,9,1).events,144)
  const messages=[],playback=new CCAutomation.Playback()
  const channels=Array.from({length:14},(_,j)=>j+1)
  ;[channels[4],channels[13]]=[14,5]
  const ports={controls:true,output:true,channels,cc:new Map(),
    send(bytes,at){messages.push([...bytes,at]);return true}}
  const step=(tick,position)=>playback.step(p,ports,tick,100,t=>t/1000,2304,{scene:0,position})
  step(0,0)
  eq(messages.filter(e=>e[1]===74),[[0xbd,74,91,100],[0xbd,74,23,111.5]])
  ok(playback.owns(14,74))
  eq(messages.filter(e=>e[1]===11),[[0xbd,11,124,100]])
  messages.length=0
  step(192,8)
  eq(messages.filter(e=>e[1]===1),[[0xb8,1,0,100],[0xb8,1,2,108],[0xb8,1,7,116]])
  ok(playback.owns(9,1))
})

test('a grid edit disarms that scene only, with safe fallback and full undo',()=>{
  const p=Score.ribbonRelay(),before=Score.snapshot(p)
  p.scenes[0][4].steps[0].note=68
  eq(Score.motionTake(p,0,4),null)
  eq(play(p,4)[0].note,68)
  eq(play(p,4)[0].motion,undefined)
  ok(Score.motionTake(p,1,4))
  ok(Score.motionTake(p,0,8))
  eq(MidiFile.decode(MidiFile.encode(p)).project,p)
  p.scenes[0][4].steps=before.scenes[0][4].steps
  eq(play(p,4),play(before,4))
})

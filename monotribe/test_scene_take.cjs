'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const scene=require('./scenes.js')
const model=require('./performance.js')
const {player}=require('./ports.js')
const html=readFileSync(join(__dirname,'../docs/monotribe.html'),'utf8')
const panel=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1]).project
const set=()=>model.motionDemo(panel)
function demo(){
  const r=scene.recording('midi')
  r.land({at:8,slot:1,grid:8,locked:true,phase:24})
  r.land({at:32,slot:2,grid:32})
  r.land({at:40,slot:0,grid:8})
  return r.finish(set(),143.83,'loss')
}

test('a scene take preserves repeated slots, natural wrap and the complete final set',()=>{
  const s=demo(), recovered=scene.read(JSON.parse(JSON.stringify(s)))
  eq(recovered,s)
  eq(s.steps,144)
  eq(s.set.order,[0,1,0])
  eq(s.launches[0],{at:8,slot:1,grid:8})
  eq([0,7,8,31,32,39,40,71,72,135,136,143].map(i=>scene.cursor(s,i)),
    [0,7,32,55,64,71,0,31,32,95,0,7])
  for(const i of [-1,.5,144])throws(()=>scene.cursor(s,i))
  recovered.launches[0].slot=0
  recovered.set.patterns[1].analog.a.seed=197
  eq(s,demo())
})

test('the last touched step, including a one-step interrupted take, is retained',()=>{
  const recording=scene.recording('midi')
  for(const reason of ['disconnect','loss','stop']){
    const s=recording.finish(set(),0,reason)
    eq([s.steps,s.end,s.launches],[1,reason,[]])
  }
  const r=scene.recording('internal')
  for(let at=8;at<=4096;at+=8)r.land({at,slot:at/8%3,grid:8})
  eq(r.count,511)
  const source=set()
  const full=r.finish(source,4096,'stop')
  eq([full.steps,full.end,full.launches.length],[4096,'limit',511])
  eq(scene.cursor(full,4095),full.launches.at(-1).slot*32+7)
  eq(r.finish(source,4106.9,'stop'),full)
  eq(r.finish(source,4095.9,'stop').end,'stop')
  source.order[0]=1
  eq(full.set.order,[0,1,0])
})

test('reject unlanded, duplicate, reordered, unquantized or incomplete launches',()=>{
  for(const edit of [
    s=>s.format='monotribe-scenes/0',s=>s.clock='device',s=>s.clock='internal',s=>s.end='limit',
    s=>s.steps=4097,s=>s.steps=0,s=>s.steps=41.25,s=>s.steps=40,s=>s.set.chain=false,
    s=>s.set.order=[0],s=>s.set.patterns[0].panel.bpm=19,s=>s.extra='port',
    s=>s.launches[0].key='alias',s=>s.launches[0].at=0,s=>s.launches[0].at=9,
    s=>s.launches[0].grid=32,s=>s.launches[0].grid=16,s=>s.launches[0].slot=3,
    s=>s.launches[0].slot=-1,s=>s.launches[0].slot=.25,s=>s.launches.reverse(),
    s=>s.launches[2].at=32,s=>s.launches.push(null),s=>s.launches.splice(1,0,s.launches[0])
  ]){
    const s=demo()
    edit(s)
    throws(()=>scene.read(s))
  }
})

test('finite MIDI lookahead leaves the next turn silent even with early output trim',()=>{
  for(const bpm of [40,240])for(const offset of [-50,0,100]){
    const messages=[]
    let now=0
    const port={send:data=>messages.push(data),clear(){}}
    const events=Array.from({length:12},(_,i)=>({at:24*i,data:[144,48+i,100]}))
    const midi=player(port,{length:12*24,events},()=>now,{offset,clock:true})
    for(let i=0;i<48;i++){
      now=i*2500/bpm
      midi.advance(i/6,bpm,now+55,8)
    }
    eq(messages.filter(x=>x[0]===144).map(x=>x[1]),[48,49,50,51,52,53,54,55])
    eq(messages.filter(x=>x[0]===248).length,48)
    midi.stop()
    ok(messages.some(x=>x[0]===252))
  }
})

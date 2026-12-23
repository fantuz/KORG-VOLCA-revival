// Compare the browser's interpreter, Python model and independent Unicorn CPU.
'use strict'
const {test}=require('node:test')
const {ok,deepStrictEqual:eq,throws}=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const panel=require('./panel.js'), cpu=require('./cpu.js')
const root=join(__dirname,'..')
const html=readFileSync(join(root,'docs','monotribe.html'),'utf8')
const demo=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1])
const fresh=()=>structuredClone(demo.project)

test('the embedded program and demo match the reviewed Thumb image and full trace',()=>{
  const code=Buffer.alloc(demo.code.length*2)
  demo.code.forEach((word,i)=>code.writeUInt16LE(word,2*i))
  eq(code.length,demo.size)
  eq(createHash('sha256').update(code).digest('hex'),demo.digest)
  const result=cpu.run(demo.code,demo.project,32)
  eq(result.frames,demo.frames)
  eq(result.steps,16584)
  eq(result.frames,panel.render(demo.project,32))
  eq(result.frames[15].hits.filter(h=>h.part==='snare').map(h=>h.tick),[0,4,8,12,16,20])
  eq(result.frames[16].pads.synth,4)
  eq(result.frames[24].pads.hat,2)
})

test('the full phase, including skipped material, agrees at the 32-step window boundary',()=>{
  for (const [mode,n] of Object.entries({a:40,b:280,link:560,both:280})) {
    const p={...fresh(),mode}
    eq(panel.cycle(p),n)
    eq(panel.render(p,1,n).map(f=>f.pads),panel.render(p,1).map(f=>f.pads))
    for(let start=0;start<n;start+=32)
      eq(cpu.run(demo.code,p,32,start).frames,panel.render(p,32,start))
  }
})

test('edited projects give identical events in both CPU implementations and both reference models',()=>{
  let seed=779
  function random(max) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return Math.floor(seed*max/2**32)
  }
  const cases=[]
  for(let i=0;i<40;i++){
    const p=fresh()
    p.mode=['link','a','b','both'][i%4]
    p.bpm=40+random(201)
    for(const unit of [p.a,p.b]) for(const part of panel.parts){
      const mask=1+random(255)
      unit[part].forEach((s,k)=>{
        s.active=Boolean(mask&(1<<k))
        if(part==='synth'){
          s.note=random(3)?random(128):null
          s.half=random(2)?random(128):null
          s.gate=1+random(24)
          s.tie=Boolean(random(2))
          s.volume=random(128)
        }else{
          s.level=random(128)
          s.half=random(128)
          s.roll=random(4)+1
        }
      })
    }
    const count=i<4?32:1+random(32)
    cases.push([p,count,i<4?65536-count:random(65536-count)])
  }
  const expected=JSON.parse(execFileSync(process.env.PYTHON||'python',['-c',[
    'import sys,json',
    'from firmware.tribe import check',
    'print(json.dumps([check(*args) for args in json.load(sys.stdin)]))'
  ].join('\n')],{cwd:root,input:JSON.stringify(cases),encoding:'utf8',maxBuffer:4*1024*1024}))
  cases.forEach((args,i)=>{
    const {frames,steps}=cpu.run(demo.code,...args)
    ok(steps>0 && steps<=frames.length*2000)
    eq(frames,expected[i])
    eq(panel.render(...args),expected[i])
  })
})

test('bad project data and unsupported execution stop before playback',()=>{
  for(const mutate of [
    p=>p.a.hat.forEach(s=>s.active=false),
    p=>p.b.synth[6].note=128,p=>p.b.kick[3].roll=0,p=>p.a.snare.pop(),
    p=>p.code=demo.code,p=>p.a.tone.env='fast',p=>p.bpm=20,p=>p.a.synth[0].tie=1,
    p=>p.b.synth[2].half=false,p=>p.a.synth[0].gate=0,p=>p.b.synth[3].volume=80.1
  ]){
    const p=fresh()
    mutate(p)
    throws(()=>cpu.run(demo.code,p,1))
    throws(()=>panel.render(p,1))
  }
  for (const [n,start] of [[0,0],[33,0],[1,-1],[1,65536],[2,65535]])
    throws(()=>cpu.run(demo.code,fresh(),n,start))
  throws(()=>cpu.run([0],fresh(),1),/Unsupported/)
  throws(()=>cpu.run([0xe7fe],fresh(),1),/stop/)
})

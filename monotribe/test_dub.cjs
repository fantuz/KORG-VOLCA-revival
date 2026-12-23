'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,throws,ok}=require('node:assert/strict')
const fs=require('node:fs')
const program=JSON.parse(fs.readFileSync(require.resolve('../docs/monotribe.html'),'utf8')
  .split('<script id="reference" type="application/json">')[1].split('</script>')[0])
const model=require('./performance.js')
const cpu=require('./cpu.js')
const dub=require('./dub.js')
const {compare}=require('../recovery/monotribe_performance.cjs')
const at=(at,gate,pitch,tie=false)=>({at,gate,pitch,tie})

test('a punched phrase keeps the untouched gate and attacks fresh on the return',()=>{
  const old=[at(0,80,5456),at(80,90,5830,true)]
  const played=[at(20,13,7012),at(33,1,6880,true),at(70,10,6200),at(191,1,0)]
  const merged=dub.merge(old,played)
  eq(merged,[at(0,20,5456),...played.slice(0,2),at(34,36,5456),played[2],at(80,90,5830),played[3]])
  eq(dub.merge(old,[]),old)
  eq(dub.merge(old,[at(0,192,4000)]),[at(0,192,4000)])
  eq(cpu.ribbon(program.ribbon,merged).ticks,model.expand(merged))
  eq(old[0].gate,80)
})

test('eight-step capture follows the selected slot across links, repeats, seeks and wraps',()=>{
  const s=model.liveDemo(program.project)
  eq(dub.next(s,'a',0),0)
  eq(dub.next(s,'a',.001),16)
  eq(dub.next(s,'b',2),8)
  eq(dub.next(s,'b',25),72)
  eq(dub.next(s,'a',93),96)
  s.selected=1
  eq(dub.next(s,'b',0),32)
  eq(dub.next(s,'a',32.5),40)
  s.patterns[1].panel.mode='a'
  eq(dub.next(s,'b',0),null)
  s.order=[0,0]
  eq(dub.next(s,'a',15),null)
  s.chain=false
  eq(dub.next(s,'a',31.9),32)
})

test('an empty Flux lane borrows the exact audible eight pads and keeps stored pad settings',()=>{
  const pat=model.read(program.project).patterns[0]
  pat.start=32
  const original=structuredClone(pat.panel)
  const {frames}=model.checked(pat,program)
  for(const [unit,turn] of [['a',16],['b',24]]){
    const base=dub.phrase(pat,frames,unit,turn)
    ok(base.every(e=>e.at<192))
    eq(cpu.ribbon(program.ribbon,base).ticks,model.expand(base))
    const merged=dub.merge(base,[at(18,6,6400)])
    pat.flux[unit]={on:true,events:merged}
    eq(dub.phrase(pat,frames,unit,turn+32),merged)
    model.checked(pat,program)
  }
  eq(pat.panel,original)
})

test('v2 defaults compare equal but a hidden tuning change survives even on the classic kit',()=>{
  const old=model.demo(program.project), s=model.upgrade(old)
  eq(s.format,'monotribe-set/2')
  eq(compare(old,s).sameProject,true)
  s.patterns[1].analog.b.drumTune=-3
  eq(compare(old,s).patterns[0].B.analog,['drumTune'])
  eq(model.read(model.save(s)),s)
  for(const fields of [{lfo:'invalid'},{drumModel:42},{drumTune:13},{drumDecay:24},{drumTune:true}]){
    const bad=structuredClone(s)
    Object.assign(bad.patterns[0].analog.a,fields)
    throws(()=>model.read(bad))
  }
  s.format='monotribe-set/1'
  throws(()=>model.read(s))
})

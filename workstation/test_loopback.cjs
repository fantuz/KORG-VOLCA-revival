'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./midi.js')
require('./ports.js')
require('./loopback.js')
test('probe uses a bounded set of quiet notes and no clock, CC or sysex',()=>{
  for(let ch=1;ch<=16;ch++){
    const events=MidiLoop.probe(ch)
    assert.equal(events.length,32)
    events.forEach(({data},i)=>{
      assert.equal(data[0],(i%2?128:144)+ch-1)
      assert.equal(data[1],48+(i>>1))
      assert.equal(data[2],i%2?0:30+(i>>1))
    })
  }
  for(const invalid of [0,17,'1',1.5])assert.throws(()=>MidiLoop.probe(invalid))
})
test('separate duplicate, reordered, missing and unrelated returns without reporting external messages',()=>{
  const events=MidiLoop.probe()
  const input=events.slice(0,-1)
  ;[input[0],input[1]]=[input[1],input[0]]
  const result=MidiLoop.analyze(events,[...input,input[1],{time:10,data:[248]}])
  assert.equal(result.complete,false)
  for(const k of ['reordered','missing','foreign','duplicate'])assert.equal(result[k],1)
  assert.equal(result.matched,31)
  assert.equal(JSON.stringify(result).includes('248'),false)
})
test('measure latency, note length and drift, including alternate releases',()=>{
  const events=MidiLoop.probe()
  const input=events.map(({time,data},i)=>({time:time+4+i*.25,
    data:i%2?[144,data[1],0]:data}))
  const result=MidiLoop.analyze(events,input)
  assert.equal(result.complete,true)
  assert.equal(result.delayMs.min,4)
  assert.equal(result.delayMs.median,7.875)
  assert.equal(result.gateErrorMs.mean,.25)
  assert.equal(result.firstToLastDeltaMs,7.75)
  assert.equal(MidiLoop.analyze(events,[]).delayMs,null)
})
function cables(){
  const queue=[],log=[]
  const port={state:'connected',open(){log.push('open')},close(){log.push('close')}}
  const input={...port,addEventListener(_,fn){input.listen=fn},removeEventListener(){delete input.listen}}
  const output={...port,clear(){queue.length=0},send(data,time){
    if(time===undefined){log.push(data);return}
    queue.push(data)
    input.listen({data,timeStamp:time+5})
  }}
  return {input,output,queue,log}
}
test('cable return verified separately from active project and routes',async()=>{
  const pair=cables()
  const r=await MidiLoop.run({...pair,timeout:5})
  assert.equal(r.complete,true);assert.equal(r.delayMs.median,5)
  assert.equal(pair.queue.length,32)
  assert.equal(pair.input.listen,undefined)
  assert.deepEqual(pair.log,['open','open','close','close'])
})
test('cancel releases only the probe notes and clears scheduled output',async()=>{
  const pair=cables(),abort=new AbortController()
  const task=MidiLoop.run({...pair,signal:abort.signal})
  setImmediate(()=>abort.abort())
  await assert.rejects(task,/cancelled/)
  assert.equal(pair.queue.length,0)
  assert.equal(pair.log.filter(a=>a[0]===128).length,16)
  assert.equal(pair.input.listen,undefined)
})
test('never take over a busy cable and never open one end alone',async()=>{
  const pair=cables()
  await assert.rejects(MidiLoop.run({input:pair.input}),/both/)
  pair.input.connection='open'
  await assert.rejects(MidiLoop.run(pair),/Close/)
  assert.deepEqual(pair.log,[])
})
test('local loop uses a private MessageChannel and never requests access',async()=>{
  const r=await MidiLoop.run({timeout:200})
  assert.equal(r.path,'local-message-channel')
  assert.equal(r.complete,true)
  assert.ok(Number.isFinite(r.delayMs.p95))
})
test('a stalled local sender still drains its 32 returns and reports the delay',async()=>{
  const task=MidiLoop.run({timeout:200})
  // Block only this isolated Node test thread past the original receive deadline.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1650)
  const r=await task
  assert.equal(r.complete,true)
  assert.equal(r.matched,32)
  assert.ok(r.delayMs.max>=1500)
})

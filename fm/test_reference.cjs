// Read the actual SMF bytes independently. No MIDI or audio library is required.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {spawnSync}=require('node:child_process')
const {mkdtempSync,readFileSync,unlinkSync,rmdirSync,existsSync}=require('node:fs')
const {join}=require('node:path')
const {reference}=require('./reference.cjs')

test('repeatable format 0, one complete track at 480 ticks per quarter',()=>{
  const data=reference()
  assert.deepEqual(reference(),data)
  assert.equal(createHash('sha256').update(data).digest('hex'),
    '23f5707075504f7897cd39086130786f64313bc12d1034d634ca0b09e77e6aa6')
  assert.equal(data.toString('ascii',0,4),'MThd')
  assert.equal(data.readUInt32BE(4),6)
  assert.equal(data.readUInt16BE(8),0)
  assert.equal(data.readUInt16BE(10),1)
  assert.equal(data.readUInt16BE(12),480)
  assert.equal(data.toString('ascii',14,18),'MTrk')
  assert.equal(data.readUInt32BE(18),data.length-22)
})

test('only channel 1 notes, tempo, meter and end, with matched releases and exact gaps',()=>{
  const data=reference(),held=new Map(),meta=[],notes=[]
  let i=22,tick=0
  while(i<data.length){
    let delta=0,b
    do{b=data.readUInt8(i++);delta=delta*128+(b&127)}while(b&128)
    tick+=delta
    const status=data.readUInt8(i++)
    if(status===255){
      const kind=data.readUInt8(i++),length=data.readUInt8(i++)
      meta.push([tick,kind,...data.subarray(i,i+length)])
      i+=length
      continue
    }
    assert.ok(status===0x90||status===0x80)
    const n=data.readUInt8(i++),v=data.readUInt8(i++)
    assert.ok(n<128&&v<128)
    if(status===0x90&&v>0){
      assert.ok(!held.has(n))
      held.set(n,[tick/480,n,v])
    }else{
      assert.equal(v,0)
      assert.ok(held.has(n))
      notes.push([...held.get(n),tick/480,status])
      held.delete(n)
    }
  }
  assert.equal(i,data.length)
  assert.equal(held.size,0)
  assert.deepEqual(meta,[[0,81,7,161,32],[0,88,4,2,24,8],[15360,47]])
  assert.deepEqual(notes.slice(0,4),[
    [0,60,32,1,128],[2,60,80,3,128],[4,60,120,5,128],[6,60,80,7,144]
  ])
  const controls=[[32,80,120],[120,80,32],[80,80,80],[80,80,80,80],[80,80,80,80,80,80]]
  assert.deepEqual(notes.slice(4),controls.flatMap((values,j)=>values.map((v,k)=>
    [8+4*j,[60,64,67,71,74,77][k],v,10+4*j,128])))
})

test('CLI dry run, create once, reject overwrites and other extensions',()=>{
  const dir=mkdtempSync(join(__dirname,'test-'))
  const file=join(dir,'test.mid')
  const call=(...args)=>spawnSync(process.execPath,[join(__dirname,'reference.cjs'),...args],{cwd:dir})
  try{
    assert.equal(call().status,0)
    assert.ok(!existsSync(file))
    assert.equal(call(file+'.txt').status,1)
    assert.equal(call(file).status,0)
    assert.equal(call(file).status,1)
    assert.deepEqual(readFileSync(file),reference())
  }finally{
    if(existsSync(file))unlinkSync(file)
    rmdirSync(dir)
  }
})

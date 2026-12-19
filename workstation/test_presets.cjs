'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
const P=CCAutomation.presets
const keys={name:'Keys sweep',channel:1,cc:74,profile:'keys',target:44}
const bass={name:'Bass drive',channel:4,cc:71,profile:'bass',target:48}

test('preview presets store only logical selectors and chart destinations',()=>{
  let data=null
  const storage={getItem:k=>{assert.equal(k,P.key);return data},setItem:(k,v)=>{assert.equal(k,P.key);data=v}}
  assert.deepEqual(P.decode(data),[])
  const old=P.update(storage,null,[keys])
  assert.deepEqual(JSON.parse(data),{format:'studio-cc-previews/1',presets:[keys]})
  const {rows,added,skipped}=P.merge(P.decode(old),[{...keys,target:53},bass])
  assert.deepEqual([rows,added,skipped],[[keys,bass],1,1])
  const fresh=P.update(storage,old,rows)
  assert.throws(()=>P.update(storage,old,[]),/another tab/)
  assert.equal(data,fresh)
  assert.deepEqual(P.decode(data),[keys,bass])
  assert.throws(()=>P.update({...storage,setItem:()=>{throw Error('denied')}},fresh,[]),/denied/)
  assert.deepEqual(P.decode(data),[keys,bass])
})

test('untrusted preset files reject extra data, reserved numbers, bad names and oversized lists',()=>{
  const decode=(presets,extra={})=>P.decode(JSON.stringify({format:P.format,presets,...extra}))
  for(const field of [{name:' '},{name:'a\nb'},{name:'a'.repeat(41)},{name:' hi '},
    {profile:'kick'},{profile:'__proto__'},{profile:['keys']},{cc:64},{cc:0},{target:74},
    {target:'44'},{target:50,profile:'bass'},{channel:1.5},{channel:0},{channel:15},
    {channel:'1'},{armed:true},{port:'out'},{wire:3},{range:[]}])assert.throws(()=>decode([{...keys,...field}]))
  assert.throws(()=>decode([keys],{portId:'out'}))
  assert.throws(()=>decode([keys,keys]))
  assert.throws(()=>decode(null))
  assert.throws(()=>P.decode('{}'))
  assert.throws(()=>P.decode(' '.repeat(32769)))
  const full=Array.from({length:32},(_,i)=>({...keys,name:'Map '+i}))
  assert.deepEqual(decode(full),full)
  assert.throws(()=>decode([...full,bass]))
  assert.throws(()=>P.merge(full,[bass]),/No presets/)
  assert.equal(full.length,32)
})

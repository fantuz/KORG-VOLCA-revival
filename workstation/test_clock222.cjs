'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
require('./long_rehearsal')
const source=fs.readFileSync(require.resolve('./long_rehearsal.js'),'utf8')

function harness(){
  let now=1000
  const pending=new Map()
  const document={hidden:false},userActivation={isActive:true}
  const env={
    performance:{now:()=>now},document,navigator:{userActivation},
    setTimeout(fn,ms){pending.set(fn,ms);return fn},
    clearTimeout(fn){pending.delete(fn)}
  }
  vm.runInNewContext(source,env)
  return {document,userActivation,pending,wait:env.StudioLongRehearsal.waitForRetry,
    wake(stamp){
      now=stamp
      const [fn]=pending.keys()
      pending.delete(fn)
      fn()
    }}
}

test('the release interval is limited to private Mac retries',()=>{
  for(const platform of ['MacIntel','macOS','MacARM'])
    assert.equal(StudioLongRehearsal.retryDelay(platform),1500)
  for(const platform of ['Win32','Linux x86_64','iPhone',''])
    assert.equal(StudioLongRehearsal.retryDelay(platform),0)
})

test('wait only for the unspent release interval, even if the timer fires early',async()=>{
  const {pending,wait,wake}=harness(),updates=[]
  const retry=wait(1500,null,ms=>updates.push(ms))
  assert.deepEqual([...pending.values()],[500])
  wake(1498.2)
  assert.deepEqual([...pending.values()],[2])
  wake(1500.2)
  await retry
  assert.equal(pending.size,0)
  assert.deepEqual(updates,[500,0])
  await wait(1500,null,()=>assert.fail('manual delay already elapsed'))
})

test('cancelling a pending retry releases its timer and never starts a second clock',async()=>{
  for(const when of ['before','onWait','during','afterTimer']){
    const {pending,wait,wake}=harness(),controller=new AbortController()
    if(when==='before')controller.abort()
    const retry=wait(2000,controller.signal,ms=>{
      assert.equal(ms,1000)
      if(when==='onWait')controller.abort()
    })
    if(when==='afterTimer')wake(2000)
    if(!controller.signal.aborted)controller.abort()
    await assert.rejects(retry,/cancelled/)
    assert.equal(pending.size,0)
  }
})

test('a backgrounded page or expired activation asks for a fresh gesture',async()=>{
  for(const lost of ['foreground','activation']){
    const {pending,wait,wake,userActivation,document}=harness()
    const retry=wait(1500)
    if(lost==='activation')userActivation.isActive=false
    else document.hidden=true
    wake(1510)
    await assert.rejects(retry,/press Run 60 s again/)
    assert.equal(pending.size,0)
  }
})

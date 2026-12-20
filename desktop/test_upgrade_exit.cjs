'use strict'
// Synthetic exit events only. This test has no Playwright or app dependency.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {closeAndWait}=require('./upgrade.cjs')

for(const first of ['close','exit']){
  test('independent close and child exit timestamps with '+first+' first',async t=>{
    const child=Object.assign(new EventEmitter(),{exitCode:null,signalCode:null})
    let finish,exited,now=101
    t.mock.method(Date,'now',()=>now)
    const app={process:()=>child,close:()=>new Promise(resolve=>{finish=resolve})}
    const result=closeAndWait(app,1000,at=>{exited=at})
    const notify=()=>child.emit('exit',0,null)
    if(first==='exit')notify()
    else finish()
    await Promise.resolve()
    now=139
    if(first==='exit')finish()
    else notify()
    const closed=await result
    assert.equal(closed-exited,first==='exit'?38:-38)
  })
}

test('an abnormal exit cannot publish a successful stamp',async()=>{
  const child={exitCode:7,signalCode:null}
  const app={process:()=>child,close:async()=>{}}
  let stamped=false
  await assert.rejects(closeAndWait(app,1000,()=>{stamped=true}),/Unexpected Electron exit/)
  assert.equal(stamped,false)
})

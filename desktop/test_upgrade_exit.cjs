'use strict'
// Synthetic exit events only. This test has no Playwright or app dependency.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const vm=require('node:vm')
const {exercise,closeAndWait}=require('./upgrade.cjs')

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

for(const stage of ['launch-only','reopen-only','reopen-repeat','launch-repeat']){
  test(stage+' verifies the draft independently of Project MIDI import',async t=>{
    const work=fs.mkdtempSync(path.join(os.tmpdir(),'studio-exit-'))
    const file=name=>path.join(work,name)
    t.after(()=>{
      for(const name of fs.readdirSync(work))fs.unlinkSync(file(name))
      fs.rmdirSync(work)
    })
    const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
    const bytes=Buffer.from('synthetic song')
    const draft={name:'Earlier rehearsal',samples:3,mix:[1,2,3].map(sample=>({sample}))}
    const previous={draft:digest(JSON.stringify(draft)),checkpoint:'saved',project:digest(bytes),sampleDigest:digest('[1,2,3]')}
    fs.writeFileSync(file('earlier.json'),JSON.stringify(previous))
    fs.writeFileSync(file(stage+'-finished'),'')
    // No Project MIDI exists on disk for either launch. Any attempted read fails.
    const launch=stage.startsWith('launch-')
    if(!launch)fs.writeFileSync(file('Performance.mid'),bytes)
    let imported=0,exported=0,checks=0
    const context=vm.createContext({
      StudioPreservation:{},ports:{},playing:false,draftPaused:false,unsavedProject:false,
      navigator:{},window:{},document:{getElementById:()=>({hasAttribute:()=>false})},
      p:draft,storageKey:'draft',localStorage:{getItem:()=>JSON.stringify(context.p)},
      StudioCheckpoints:{inspect:()=>{
        checks++
        return {points:[{copy:{pin:previous.checkpoint},name:draft.name}]}
      }},
      Score:{sampleCount:song=>song.samples},
      MidiFile:{encode:()=>{exported++;return bytes}}
    })
    const page={
      setDefaultTimeout(){},textContent(){return 'Desktop 1.2'},
      evaluate:callback=>vm.runInContext('('+callback+')',context)(),
      waitForFunction:(callback,arg)=>assert.ok(vm.runInContext('('+callback+')',context)(arg)),
      setInputFiles(selector,source){
        assert.equal(selector,'#file')
        assert.equal(source,file('Performance.mid'))
        imported++
        context.p={...draft,name:'Saved performance'}
      }
    }
    const result=await exercise(page,work,stage,'1.2.0')
    assert.ok(fs.existsSync(file(stage+'-ready')))
    if(launch){
      assert.deepEqual([imported,exported,checks],[0,0,3])
      assert.deepEqual(result,{draft:previous.draft,checkpoint:previous.checkpoint,samples:3,sampleDigest:previous.sampleDigest})
    }else{
      assert.deepEqual([imported,exported,checks],[1,1,4])
      assert.deepEqual(result,{...previous,samples:3})
    }
  })
}

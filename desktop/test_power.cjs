'use strict'
// Run the real main process entry point with fake Electron events and no OS changes.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const {EventEmitter}=require('node:events')
const source=fs.readFileSync(require.resolve('./main.cjs'),'utf8')

async function launch(platform='darwin',mode='normal'){
  const web=new EventEmitter(),powerMonitor=new EventEmitter(),held=new Set(),history=[]
  let page
  const calls=[]
  Object.assign(web,{
    setWindowOpenHandler(){}, isDestroyed:()=>false, getURL:()=>page,
    async executeJavaScript(expression){
      calls.push(expression)
      if(expression.startsWith('StudioBenchmark.'))history.push(['probe',held.size])
      const buffer=expression.match(/^StudioOutput\.apply\("(interactive|playback)"\); StudioBenchmark\.rehearse\(/)
      if(buffer)history.push(['probe',held.size,buffer[1]])
      return false
    }
  })
  const electron={
    powerMonitor,session:{defaultSession:{setPermissionCheckHandler(){},setPermissionRequestHandler(){},
      webRequest:{onBeforeRequest(){}}}},
    powerSaveBlocker:{
      start(type){history.push(type);const id=history.length-1;held.add(id);return id},
      stop(id){history.push('stop');assert.ok(held.delete(id))}
    },
    app:{on(){},enableSandbox(){},setName(){},setPath(){},whenReady:()=>Promise.resolve(),
      commandLine:{appendSwitch(){}},exit(status){assert.equal(status,0)}},
    BrowserWindow:class extends EventEmitter{
      constructor(){super();this.webContents=web}
      loadURL(url){page=url}
    }
  }
  const env=mode==='install'?{STUDIO_INSTALL_CHECK:'1'}:{STUDIO_LONG_MODE:'balanced'}
  if(['before','after'].includes(mode))env.STUDIO_BUFFER_CONTROL=mode
  const modules={electron,'node:fs':{mkdtempSync:()=>''},'node:path':require('node:path'),
    'node:url':require('node:url'),'node:os':require('node:os')}
  vm.runInNewContext(source,{require:key=>modules[key],__dirname,
    process:{platform,arch:'arm64',argv:mode==='normal'?[]:['--studio-smoke'],env,versions:{}}})
  await new Promise(resolve=>setImmediate(resolve))
  return {web,powerMonitor,history,held,calls}
}

test('desktop sleep, missed suspend and repeated resume disarm only the Studio page',async()=>{
  for(const platform of ['win32','darwin','linux']){
    const {web,powerMonitor,calls}=await launch(platform)
    const resume="suspendStudio('System resumed. Check audio and MIDI.')"
    const sleep="suspendStudio('System sleep interrupted Studio.')"
    const expected=[]
    for(let cycle=0;cycle<4;cycle++){
      for(const event of ['resume','suspend','resume','resume']){
        assert.equal(powerMonitor.listenerCount(event),1)
        powerMonitor.emit(event)
        expected.push(event==='suspend'?sleep:resume)
      }
    }
    assert.deepEqual(calls,expected)
    const active=web.getURL
    web.getURL=()=>'about:blank'
    powerMonitor.emit('resume')
    web.getURL=active
    web.isDestroyed=()=>true
    powerMonitor.emit('suspend')
    assert.deepEqual(calls,expected)
  }
})

test('Mac audio holds only one application assertion and releases on interruption or loss',async()=>{
  const {web,powerMonitor,history,held}=await launch()
  const change=audible=>web.emit('audio-state-changed',{audible})
  assert.equal(held.size,0)
  for(const clear of [()=>change(false),()=>powerMonitor.emit('suspend'),
    ()=>powerMonitor.emit('resume'),()=>web.emit('render-process-gone'),()=>web.emit('destroyed')]){
    change(true);change(true)
    assert.equal(held.size,1)
    assert.equal(history.at(-1),'prevent-app-suspension')
    clear()
    assert.equal(held.size,0)
    change(false)
  }
  assert.equal(history.length,10)
})

test('Windows and Linux never request a Mac assertion',async()=>{
  for(const platform of ['win32','linux']){
    const {web,history}=await launch(platform)
    web.emit('audio-state-changed',{audible:true})
    assert.deepEqual(history,[])
  }
})

test('Mac packaging checks hold during muted measurements and skip installation-only checks',async()=>{
  const {history,held}=await launch('darwin','smoke')
  assert.equal(history[0],'prevent-app-suspension')
  assert.equal(history.at(-1),'stop')
  assert.equal(held.size,0)
  assert.equal(history.filter(x=>x[0]==='probe'&&x[1]===1).length,10)
  assert.deepEqual((await launch('darwin','install')).history,[])
  for(const order of ['before','after']){
    const paired=await launch('darwin',order)
    const long=paired.history.filter(x=>x[0]==='probe'&&x[2])
    assert.deepEqual(long.map(r=>r[2]),order==='before'?['playback','interactive']:['interactive','playback'])
    assert.ok(long.every(r=>r[1]===1))
    assert.equal(paired.held.size,0)
  }
})

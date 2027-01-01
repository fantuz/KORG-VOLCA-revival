'use strict'
// Run the real main process entry point with fake Electron events and no OS changes.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const {EventEmitter}=require('node:events')
require('../workstation/benchmark.js')
const source=fs.readFileSync(require.resolve('./main.cjs'),'utf8')
const metadata=fs.readFileSync(require.resolve('./package.json'),'utf8')
const editor=fs.readFileSync(require.resolve('../studio.html'),'utf8')

async function launch(platform='darwin',mode='normal',files={}){
  const web=new EventEmitter(),powerMonitor=new EventEmitter(),held=new Set(),history=[]
  let page
  const calls=[],dialogs=[],exits=[],reads=[]
  Object.assign(web,{
    setWindowOpenHandler(){}, isDestroyed:()=>false, getURL:()=>page,
    async executeJavaScript(expression){
      calls.push(expression)
      if(expression.startsWith('StudioBenchmark.matchedPlan('))
        return StudioBenchmark.matchedPlan(platform,'arm64')
      if(expression==='StudioBenchmark.liveWindow'){history.push(['trace',held.size]);return []}
      const rehearsal=expression.match(/^StudioBenchmark\.rehearse\((.+)\)$/)
      if(rehearsal)history.push(['probe',held.size,JSON.parse(rehearsal[1]).buffer,JSON.parse(rehearsal[1]).cycles])
      else if(expression.startsWith('StudioBenchmark.'))history.push(['probe',held.size])
      return false
    }
  })
  const electron={
    dialog:{showErrorBox:(title,message)=>dialogs.push([title,message])},
    powerMonitor,session:{defaultSession:{setPermissionCheckHandler(){},setPermissionRequestHandler(){},
      webRequest:{onBeforeRequest(){}}}},
    powerSaveBlocker:{
      start(type){history.push(type);const id=history.length-1;held.add(id);return id},
      stop(id){history.push('stop');assert.ok(held.delete(id))}
    },
    app:{on(){},enableSandbox(){},setName(){},setPath(){},whenReady:()=>Promise.resolve(),
      commandLine:{appendSwitch(){}},exit(status){exits.push(status)}},
    BrowserWindow:class extends EventEmitter{
      constructor(){super();this.webContents=web}
      loadURL(url){page=url}
    }
  }
  const env=mode==='install'?{STUDIO_INSTALL_CHECK:'1'}:{STUDIO_LONG_MODE:'balanced'}
  if(['before','after'].includes(mode))env.STUDIO_BUFFER_CONTROL=mode
  if(mode==='intel')env.STUDIO_INTEL_REPEAT='1'
  if(mode==='short'){env.STUDIO_BUFFER_CONTROL='after';env.STUDIO_SHORT_PAIR='1'}
  const readFileSync=(path,encoding)=>{
    assert.equal(encoding,'utf8')
    const file=require('node:path').basename(path)
    reads.push(file)
    const content=({'package.json':metadata,'studio.html':editor,...files})[file]
    if(content==null)throw new Error('Private folder name')
    return content
  }
  const modules={electron,'node:fs':{mkdtempSync:()=>'',readFileSync},'node:path':require('node:path'),
    'node:url':require('node:url'),'node:os':require('node:os')}
  vm.runInNewContext(source,{require:key=>modules[key],__dirname,
    process:{platform,arch:'arm64',argv:mode==='normal'?[]:['--studio-smoke'],env,versions:{}}})
  await new Promise(resolve=>setImmediate(resolve))
  if (!Object.keys(files).length)assert.deepEqual(exits,mode==='normal'?[]:[0])
  return {web,powerMonitor,history,held,calls,exits,dialogs,reads,page}
}

test('Windows checks the editor and package before loading a project or arming power handlers',async()=>{
  const valid=await launch('win32')
  assert.deepEqual(valid.reads,['package.json','studio.html'])
  assert.match(valid.page,/studio\.html\?desktop$/)
  assert.deepEqual([valid.dialogs,valid.exits],[[],[]])
  assert.deepEqual((await launch('win32','install')).dialogs,[])
  const version=JSON.parse(metadata).version.replace(/\.0$/,'')
  const badTitle=editor.replace('Studio '+version+'</title>','Studio 0.0</title>')
  for(const files of [
    {'package.json':null},{'package.json':'{'},{'package.json':'{"version":"0.0.0"}'},
    {'studio.html':null},{'studio.html':editor.slice(0,-20)},{'studio.html':badTitle},
    {'studio.html':editor.replace('Desktop '+version,"Desktop 0.0")},
    {'studio.html':editor.replace('<title>','<title>Old</title><title>')}
  ]){
    for(const mode of ['normal','smoke']){
      const {page,exits,dialogs,powerMonitor,calls}=await launch('win32',mode,files)
      assert.equal(page,undefined)
      assert.deepEqual(exits,[1])
      assert.deepEqual(calls,[])
      assert.equal(powerMonitor.listenerCount('suspend'),0)
      assert.equal(dialogs.length,mode==='smoke'?0:1)
      if(dialogs.length){
        assert.match(dialogs[0][1],/reinstall from a verified download/)
        assert.doesNotMatch(dialogs[0].join(' '),/Private folder name|studio\.html|package\.json/)
      }
    }
  }
  for(const other of ['darwin','linux'])assert.deepEqual((await launch(other)).reads,[])
})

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
  assert.deepEqual(history.filter(x=>x[0]==='trace'),[['trace',1]])
  assert.deepEqual((await launch('darwin','install')).history,[])
  const both=await launch('darwin','short')
  assert.deepEqual(both.history.filter(x=>x[0]==='probe'&&x[2]).map(x=>x.slice(2)),
    [['playback',1],['interactive',1],['interactive',8],['playback',8]])
  const intel=await launch('darwin','intel')
  assert.deepEqual(intel.history.filter(x=>x[0]==='probe'&&x[2]).map(x=>x.slice(2)),[['interactive',8],['interactive',8]])
  assert.equal(intel.held.size,0)
  for(const order of ['before','after']){
    const paired=await launch('darwin',order)
    const long=paired.history.filter(x=>x[0]==='probe'&&x[2])
    assert.deepEqual(long.map(r=>r[2]),order==='before'?['playback','interactive']:['interactive','playback'])
    assert.ok(long.every(r=>r[1]===1))
    assert.equal(paired.held.size,0)
  }
})

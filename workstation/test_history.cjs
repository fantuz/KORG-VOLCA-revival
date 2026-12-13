// Full Git clone only. Run node --test workstation/test_history.cjs from the repo.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const vm=require('node:vm')
require('./project.js')
require('./import.js')
require('./midi.js')

// Revisions touching project.js, library.js or midi.js through 1.1 beta 1.
// Pin the writers, including the parallel rhythm editor, and use today's readers.
const writers=[
  '5b90aa4227b0f4cf51c9071c81d74dc55b61941a', // 0.6 project and scene
  '2a3c7c4b99837a6835cd8708e6cee21c4deeb057', // 0.7 adds MIDI
  'd60af8a70efcfcf2a20f71f9f01d5f7f37135e19', // 0.8 adds full libraries
  '3f28486d9d5953fc280f588b54133f0a85c3a307',
  '9d01fc88d70af3f379357c350edaa33e429243e2',
  '3da5c40bd3c6415320b6c09a38f303627054b41a',
  '41007d4ab83663e1af38cf57f0515baaa2ce2ca7',
  '1be028af04454febe799f73c549176544b9e241c',
  'a4f0f0878f34eafcbf292ec66c158e69878a2d3a',
  'f69de0cd8eaf106a8602a69bd29b5a862c20b3e6'
]
const file=(rev,path)=>execFileSync('git',['show',rev+':'+path],{cwd:__dirname,encoding:'utf8'})
const json=data=>JSON.parse(JSON.stringify(data))

test('0.5 librarian export keeps both Monotribe hat lengths',()=>{
  const page=file('4df2d86d8312e7a2096a95cb688b224f787ea31b','librarian/studio.html')
  const {library}=JSON.parse(page.match(/id="session">(.*?)<\/script>/s)[1])
  const {project}=importLibrary(library)
  assert.deepEqual([7,11].map(i=>project.scenes[0][i].length),[8,7])
})

for(const [i,rev] of writers.entries())test('Reopen Night Transit from '+rev.slice(0,7),()=>{
  const old=vm.createContext({TextEncoder,TextDecoder,structuredClone})
  for(const name of i===0?['project','library']:['project','library','midi']){
    const path='workstation/'+name+'.js'
    vm.runInContext(file(rev,path),old,{filename:rev+':'+path})
  }
  const song=old.Score.make(true)
  const project=Score.upgrade(json(song))
  assert.equal(project.name,'Night Transit')
  assert.equal(project.chain,song.chain)
  // 0.6 gains additional tracks and scenes. Every original step should survive.
  for(const [index,scene] of json(song.scenes).entries()){
    for(const [part,row] of scene.entries())
      assert.deepEqual(project.scenes[index][part].steps,row.steps)
  }
  // A scene is a four-pattern sketch, not a lossless project.
  const sketch=importLibrary(json(old.exportScene(song,0))).project
  assert.equal(sketch.name,project.name)
  assert.equal(sketch.chain,'A')
  if(i>=1){
    const midi=bytes=>MidiFile.decode(Uint8Array.from(bytes))
    const restored=midi(old.MidiFile.encode(song))
    assert.equal(restored.embedded,true)
    assert.deepEqual(restored.project,project)
    const plain=midi(old.MidiFile.encode(song,{embed:false}))
    assert.equal(plain.embedded,false)
    assert.ok(plain.report.importedNotes>0)
  }
  if(i>=2)assert.deepEqual(importLibrary(json(old.exportLibrary(song))).project,project)
})

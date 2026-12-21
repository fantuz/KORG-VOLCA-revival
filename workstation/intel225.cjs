'use strict'
// Assemble the Intel experiment without filling or dropping missing trials.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare
const sequence=['224a','225a','225b','224b']
function load(dir){
  const rows=[]
  for(const block of sequence){
    for(const load of block.endsWith('a')?['reference','dense']:['dense','reference']){
      const data=JSON.parse(fs.readFileSync(path.join(dir,block+'-'+load+'.json'),'utf8'))
      assert.equal(data.length,4)
      for(const r of data)rows.push({block,...r})
    }
  }
  return rows
}

function check(rows){
  assert.equal(rows.length,32)
  const result=[]
  assert.equal(new Set(rows.map(r=>r.version)).size,1)
  for(const [i,block] of sequence.entries()){
    const takes=rows.slice(i*8,i*8+8)
    const current=block.startsWith('225')
    for(const [j,pair] of takes.entries()){
      const load=(j<4)===(i<2)?'reference':'dense'
      assert.deepEqual([pair.block,pair.browser,pair.platform,pair.arch,pair.run,pair.first,pair.workload],
        [block,'chromium','darwin','x64',j%4+1,j%2?'live':'balanced',load])
      assert.ok(pair.live&&pair.balanced)
      for(const entry of C.starts(C.review(pair))){
        const {mode,take:t,replay}=entry
        const raw=pair[mode]
        if(t.status==='unavailable'){
          assert.equal(raw.attacks,undefined)
          if(current&&raw.reason?.startsWith('Audio timed out'))assert.ok(t.progress)
        }else{
          const lead=mode==='live'?(load==='dense'?44:24):(load==='dense'?128:35)
          assert.equal(raw.leadMs,lead)
          if(mode==='live'&&load==='reference'&&current){
            assert.equal(typeof raw.preparedBass,'boolean')
            if(raw.startup.policy==='warm')assert.equal(raw.preparedBass,false)
          }
          if(replay)assert.equal(replay[load],entry.ready)
        }
        result.push({edition:current?'2.25':'2.24',block,load,mode,run:pair.run,
          status:t.status,aligned:t.attribution==='aligned',late:t.lateVoices,restarts:t.restarts,
          margin:entry.ready,reserve:raw.preparedBass,progress:t.progress})
      }
    }
  }
  return result
}
module.exports={check}
if(require.main===module){
  const file=process.argv[2]
  const rows=file.endsWith('.json')?JSON.parse(fs.readFileSync(file,'utf8')):load(file)
  const results=check(rows)
  for(const edition of ['2.24','2.25'])for(const load of ['reference','dense'])for(const mode of ['balanced','live']){
    const d=results.filter(t=>t.edition===edition&&t.load===load&&t.mode===mode)
    const margins=d.filter(t=>t.margin!==null).map(t=>t.margin).sort((a,b)=>a-b)
    const attempts=d.filter(t=>t.status!=='unavailable')
    console.log('Intel summary '+JSON.stringify({edition,load,mode,total:d.length,
      aligned:d.filter(t=>t.aligned).length,prepared:d.filter(t=>t.reserve).length,
      unavailable:d.length-attempts.length,late:attempts.reduce((n,r)=>n+r.late,0),
      restarts:attempts.reduce((n,r)=>n+r.restarts,0),minimum:margins[0]??null}))
  }
  if(!file.endsWith('.json'))fs.writeFileSync(path.join(file,'intel-2.25.json'),JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
}

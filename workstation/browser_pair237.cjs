'use strict'
// Compare chord order and Live scheduling in a local, muted Chromium browser.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const {observe}=require('../desktop/order236.cjs')
// Two replicates per combination in both version orders. The hook and
// fixed lead are confined to the browser study, never the shipped editor.
const trials=['late','early','early','late'].flatMap((drum,i)=>[false,true].map(warm=>({drum,warm,reverse:!!(i%2)!==warm})))
const next=process.argv.includes('--studio238')
if(next)trials.push({drum:null,warm:true,reverse:false},{drum:null,warm:true,reverse:true})
const versions=next?['2.37','2.38']:['2.36','2.37']
const hashes=['b3d40f44af7bff846a5c13807a2ee7a4fe657e52148c3cf939ead4f2236e73ac', '47a8723982b5b639462979f69dfb792f18561f27c247b346a9a8604e749e6c20']
if(next)hashes.splice(0,2,hashes[1],'58f6f505b2db66b01aca07e19f80b0b21da86cfbf512bb2f7b86e67f38a505e9')
async function one(){
  const {start,launch,record}=require('../desktop/mac231.cjs').probes(versions[1],true,true,true,true)
  const [file,version,kind,n,index]=process.argv.slice(3)
  const pass=Number(n)
  assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hashes[versions.indexOf(version)])
  if(kind==='start')return start('chromium',pass,Number(index),trials[pass].warm,true,version,true,false,trials[pass].drum)
  await launch('chromium',async(page,host)=>{
    assert.ok((await page.title()).includes('Studio '+version))
    await page.evaluate(observe,true)
    const report=await page.evaluate(async workload=>{
      const before=JSON.stringify(p)
      const r=await StudioBenchmark.rehearse({mode:'live',cycles:8,workload})
      StudioLongRehearsal.parse(JSON.stringify(r))
      if(ctx||playing||ports.access||JSON.stringify(p)!==before)throw Error('Unexpected editor state')
      return r
    },kind)
    record({format:'studio-browser-pair/1',pass,version,workload:kind,platform:process.platform,...host,report,polls:await page.evaluate(()=>pollTrace)})
  },version)
}
function main(){
  const [oldPage,newPage]=process.argv.slice(2)
  if(!oldPage||!newPage)throw Error('Provide '+versions.join(' and ')+' studio.html paths, in that order')
  fs.mkdirSync('build',{recursive:true})
  const dest=path.resolve('build/mac-'+versions[1].replace('.','')+'-local-pair.jsonl')
  assert.ok(!fs.existsSync(dest),'Keep the previous report and move it before repeating')
  const pair=(kind,n,reverse)=>{
    const order=reverse?[1,0]:[0,1]
    for(const [index,i] of order.entries())execFileSync(process.execPath,
      [__filename,'local-pair',i?newPage:oldPage,versions[i],kind,String(n),String(index),
        ...(next?['--studio238']:[])],{stdio:'inherit'})
  }
  for(let i=0;i<trials.length;i++)pair('start',i,trials[i].reverse)
  for(const pass of [0,1])pair('dense',pass,pass)
}
if(process.argv[2]==='local-pair')one().catch(e=>{console.error(e);process.exitCode=1})
else main()

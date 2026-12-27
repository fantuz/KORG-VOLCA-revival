'use strict'
// Repeat the 2.35 paired Mac protocol in a local, muted Chromium browser.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const {trials,observe}=require('../desktop/order235.cjs')
const versions=['2.34','2.35']
const hashes=['4776acd9bffc19b8854dd518bf649028dc15540a35fbf77671ddaed916284c47', '3f2e91dbe3b108aa1da9398680805002155897f8689152539e7e9c0d628c0302']
async function one(){
  const {start,launch,record}=require('../desktop/mac231.cjs').probes('2.35',true,true,true)
  const [file,version,kind,n,index]=process.argv.slice(3)
  const pass=Number(n)
  assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hashes[versions.indexOf(version)])
  if(kind==='start')return start('chromium',pass,Number(index),trials[pass].warm,trials[pass].dense,version,true,trials[pass].control)
  await launch('chromium',async(page,host)=>{
    assert.ok((await page.title()).includes('Studio '+version))
    await page.evaluate(observe)
    const report=await page.evaluate(async workload=>{
      const before=JSON.stringify(p)
      const r=await StudioBenchmark.rehearse({mode:'balanced',cycles:8,workload})
      StudioLongRehearsal.parse(JSON.stringify(r))
      if(ctx||playing||ports.access||JSON.stringify(p)!==before)throw Error('Unexpected editor state')
      return r
    },kind)
    record({format:'studio-browser-pair/1',pass,version,workload:kind,platform:process.platform,...host,report,polls:await page.evaluate(()=>pollTrace)})
  },version)
}
function main(){
  const [oldPage,newPage]=process.argv.slice(2)
  if(!oldPage||!newPage)throw Error('Provide 2.34 and 2.35 studio.html paths, in that order')
  fs.mkdirSync('build',{recursive:true})
  const dest=path.resolve('build/mac-235-local-pair.jsonl')
  assert.ok(!fs.existsSync(dest),'Keep the previous report and move it before repeating')
  const pair=(kind,n,reverse)=>{
    const order=reverse?[1,0]:[0,1]
    for(const [index,i] of order.entries())execFileSync(process.execPath,
      [__filename,'local-pair',i?newPage:oldPage,versions[i],kind,String(n),String(index)],{stdio:'inherit'})
  }
  for(let i=0;i<trials.length;i++)pair('start',i,i%2)
  for(const pass of [0,1]){
    pair('reference',pass,pass)
    pair('dense',pass,!pass)
  }
}
if(process.argv[2]==='local-pair')one().catch(e=>{console.error(e);process.exitCode=1})
else main()

'use strict'
// Repeat the 2.32 paired Mac protocol in a local, muted Chromium browser.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const versions=['2.31','2.32']
const hashes=['a9e07cafb63d8e12624ef3a89536f0de4f5f36e9f36a67aee07055313097e126',
  'f7e470bc0bf4e2d214abc4ccbbcf17957e2a00cc1e43451a445511f29a78bdb7']
async function one(){
  const {start,launch,record}=require('../desktop/mac231.cjs')
  const [file,version,kind,n,index]=process.argv.slice(3)
  const pass=Number(n)
  assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hashes[versions.indexOf(version)])
  if(kind==='start')return start('chromium',pass,Number(index),pass!==5,pass!==4,version,true)
  await launch('chromium',async(page,host)=>{
    assert.ok((await page.title()).includes('Studio '+version))
    const report=await page.evaluate(async workload=>{
      const before=JSON.stringify(p)
      const r=await StudioBenchmark.rehearse({mode:'balanced',cycles:8,workload})
      StudioLongRehearsal.parse(JSON.stringify(r))
      if(ctx||playing||ports.access||JSON.stringify(p)!==before)throw Error('Unexpected editor state')
      return r
    },kind)
    record({format:'studio-browser-pair/1',pass,version,workload:kind,platform:process.platform,...host,report})
  },version)
}
function main(){
  const [oldPage,newPage]=process.argv.slice(2)
  if(!oldPage||!newPage)throw Error('Provide 2.31 and 2.32 studio.html paths, in that order')
  fs.mkdirSync('build',{recursive:true})
  const dest=path.resolve('build/mac-232-local-pair.jsonl')
  assert.ok(!fs.existsSync(dest),'Keep the previous report and move it before repeating')
  const pair=(kind,n,reverse)=>{
    const order=reverse?[1,0]:[0,1]
    for(const [index,i] of order.entries())execFileSync(process.execPath,
      [__filename,'local-pair',i?newPage:oldPage,versions[i],kind,String(n),String(index)],{stdio:'inherit'})
  }
  for(let i=0;i<6;i++)pair('start',i,i%2)
  for(const pass of [0,1]){
    pair('reference',pass,pass)
    pair('dense',pass,!pass)
  }
}
if(process.argv[2]==='local-pair')one().catch(e=>{console.error(e);process.exitCode=1})
else main()

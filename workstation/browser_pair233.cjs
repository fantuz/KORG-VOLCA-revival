'use strict'
// Repeat the 2.33 paired Mac protocol in a local, muted Chromium browser.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const versions=['2.32','2.33']
const hashes=['f7e470bc0bf4e2d214abc4ccbbcf17957e2a00cc1e43451a445511f29a78bdb7',
  '19f4961f7138697df77920b9884613db803b693c7fdd7bdaf2525ce94599c211']
async function one(){
  const {start,launch,record}=require('../desktop/mac231.cjs').probes('2.33',true)
  const [file,version,kind,n,index]=process.argv.slice(3)
  const pass=Number(n)
  assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hashes[versions.indexOf(version)])
  if(kind==='start')return start('chromium',pass,Number(index),pass<6,pass<4||pass>=6,version,true)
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
  if(!oldPage||!newPage)throw Error('Provide 2.32 and 2.33 studio.html paths, in that order')
  fs.mkdirSync('build',{recursive:true})
  const dest=path.resolve('build/mac-233-local-pair.jsonl')
  assert.ok(!fs.existsSync(dest),'Keep the previous report and move it before repeating')
  const pair=(kind,n,reverse)=>{
    const order=reverse?[1,0]:[0,1]
    for(const [index,i] of order.entries())execFileSync(process.execPath,
      [__filename,'local-pair',i?newPage:oldPage,versions[i],kind,String(n),String(index)],{stdio:'inherit'})
  }
  for(let i=0;i<8;i++)pair('start',i,i%2)
  for(const pass of [0,1]){
    pair('reference',pass,pass)
    pair('dense',pass,!pass)
  }
}
if(process.argv[2]==='local-pair')one().catch(e=>{console.error(e);process.exitCode=1})
else main()

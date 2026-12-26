'use strict'
// Compare the exact installed pages and desktops. Results include failed probes.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {launch,start,record,destination}=require('./mac231.cjs').probes('2.34',true,true)
const [study,local]=process.argv.slice(2)
const engines=n=>local?['chromium']:n%2?['chromium','desktop']:['desktop','chromium']
const order=n=>local?['2.34']:n%2?['2.34','2.33']:['2.33','2.34']

async function minute(engine,version,pass,workload){
  await launch(engine,async(page,host)=>{
    assert.ok((await page.title()).includes('Studio '+version))
    const {report,error,partial}=await page.evaluate(async workload=>{
      const before=JSON.stringify(p)
      let partial
      try{
        const report=await StudioBenchmark.rehearse({
          mode:'balanced',cycles:8,workload,onPartial:r=>{partial=r}
        })
        StudioLongRehearsal.parse(JSON.stringify(report))
        if(ctx||playing||ports.access||JSON.stringify(p)!==before)throw Error('Editor changed')
        return {report}
      }catch(e){return {error:e.message,partial}}
    },workload)
    record({format:'studio-mac-234/1',pass,version,workload,...host,report,error,partial})
    assert.ok(!error,error)
    assert.equal(report.workload,workload)
    assert.equal(report.referenceAttacks,160)
  },version)
}
async function main(){
  assert.ok(['starts','repeat','clocks'].includes(study))
  if(!local){
    assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
    assert.equal(process.platform+'-'+process.arch,study!=='clocks'?'darwin-x64':'darwin-arm64')
  }
  fs.mkdirSync('build',{recursive:true})
  fs.writeFileSync(destination,'')
  if(study!=='clocks'){
    // Four prepared chords, two sparse controls, four cold starts,
    // then two prepared controls without the extra compressor or meter taps.
    for(let pair=0;pair<12;pair++){
      const sequence=study==='repeat'?pair+1:pair
      for(const engine of engines(sequence)){
        for(const [ordinal,version] of order(sequence).entries()){
          await start(engine,pair,ordinal,pair<6||pair>=10,pair<4||pair>=6,version,true,pair>=10)
        }
      }
    }
    if(local||study==='repeat')return
  }
  // Every engine and workload gets adjacent versions in both orders.
  for(const pass of [0,1]){
    for(const [i,workload] of ['reference','dense'].entries()){
      for(const engine of engines(pass+i)){
        for(const version of order(pass+i))await minute(engine,version,pass,workload)
      }
    }
    if(local)return
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})

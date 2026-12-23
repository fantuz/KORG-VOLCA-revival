// Run in the read-only Intel comparison workflow with verified disk images.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,_electron}=require('playwright')
const root=path.resolve('build/start')
const round=v=>+v.toFixed(3)

async function measure(pass,version,ordinal,engine){
  const dir=path.join(root,version,'Volca Revival Studio.app/Contents')
  const editor=path.join(dir,'Resources/app/studio.html')
  const app=engine==='desktop'
  const profile=fs.mkdtempSync(path.join(root,'profile-'))
  const errors=[]
  // Each attempt launches a new process and a new renderer. Process time
  // includes automation overhead. The audio probe uses its own clock.
  const start=performance.now()
  const client=app?await _electron.launch({executablePath:path.join(dir,'MacOS/Electron'),
    args:['--mute-audio','--user-data-dir='+profile],chromiumSandbox:true,timeout:60000}):
    await chromium.launch({args:['--mute-audio']})
  try{
    const page=app?await client.firstWindow():await client.newPage({serviceWorkers:'block'})
    page.on('pageerror',e=>errors.push(e.message))
    const url=pathToFileURL(editor).href+(app?'?desktop':'')
    if(!app)await page.goto(url)
    await page.waitForURL(url)
    await page.waitForFunction(()=>typeof StudioBenchmark==='object'&&typeof ports==='object'&&document.readyState==='complete')
    const readyMs=round(performance.now()-start)
    if(app)assert.equal(await client.evaluate(({app})=>app.getVersion()),version+'.0')
    const engineVersion=app?await client.evaluate(()=>process.versions.electron):client.version()
    const dense=ordinal%2===1
    const r=await page.evaluate(async dense=>{
      const before=JSON.stringify(p)
      if(playing||ctx||ports.access)throw Error('Not a cold start')
      const report=await StudioBenchmark.run({first:'live',alternate:'live',dense})
      if(before!==JSON.stringify(p)||playing||ctx||ports.access)throw Error('Project changed')
      return report.live
    },dense)
    assert.deepEqual(errors,[])
    const {status,rate,attacks,referenceAttacks,firstSignal,actionToAudioMs,firstAttackMs,
      maxResidualMs,lateVoices,restarts,startup,reason}=r
    const item={format:'studio-intel-start/1',pass,version,ordinal,engine,engineVersion,dense,readyMs,
      status,rate,attacks,referenceAttacks,firstSignal,actionToAudioMs,firstAttackMs,
      maxResidualMs,lateVoices,restarts,startup,reason}
    console.log(JSON.stringify(item))
    fs.appendFileSync(path.join(root,'results.jsonl'),JSON.stringify(item)+'\n')
    if(status!=='ok')return false
    assert.ok(Number.isFinite(actionToAudioMs)&&Number.isFinite(readyMs))
    assert.equal(firstSignal.sample,Math.round(firstAttackMs*rate/1000))
    assert.ok(Math.abs(actionToAudioMs-firstSignal.armMs-(firstSignal.frame-firstSignal.armFrame)*1000/rate)<.002)
    assert.deepEqual([attacks,referenceAttacks],[6,6])
    return true
  }finally{await client.close()}
}

async function run(){
  assert.equal(process.platform+'-'+process.arch,'darwin-x64')
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  const pair=process.env.PAIR||'2.28 2.29'
  assert.ok(['2.28 2.29','2.29 2.30'].includes(pair))
  const [a,b]=pair.split(' ')
  const versions=process.env.NEWER_FIRST==='yes'?[b,a,a,b]:[a,b,b,a]
  let complete=0
  for(const [pass,v] of versions.entries()){
    for(let i=0;i<4;i++){
      const order=(pass+i)%2?['chromium','desktop']:['desktop','chromium']
      for(const engine of order)if(await measure(pass,v,i,engine))complete++
    }
  }
  assert.equal(complete,32,'Retain incomplete trials for review')
}
run().catch(e=>{console.error(e);process.exitCode=1})

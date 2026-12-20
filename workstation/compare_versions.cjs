// Measure the actual released pages sequentially in one local browser process.
// Node 22+ with Playwright. Only run trusted bundles from this repository.
'use strict'
const {chromium,firefox}=require('playwright')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

const root=path.resolve(__dirname,'..')
const archive=new Map([
  ['1.5','3edeaa4bfcc89db37f27c79514206e2155ee4a2f'],
  ['1.6','49488c0136e7e75165d0a9035b513e9c1db9d955'],
  ['1.7','70b3a0870461c8bd50f41e1f654f47bbfbd0164d'],
  ['1.8','5489d1de684ffa132bf5e29a9f44f48878e9abe5']
])
const digest=data=>createHash('sha256').update(data).digest('hex')
function collect(folder){
  fs.mkdirSync(folder,{recursive:true})
  const versions=new Map(archive)
  const read=spec=>execFileSync('git',['show',spec],{cwd:root,maxBuffer:4*1024*1024})
  for(const [label,sha] of versions){
    const source=read(sha+':studio.html')
    assert.deepEqual(source,read(sha+':docs/index.html'))
    assert.ok(source.includes('Web '+label),'Incorrect edition '+label)
    const file=path.join(folder,label+'.html')
    if(fs.existsSync(file))assert.equal(digest(fs.readFileSync(file)),digest(source),'Choose an empty output folder for a different build')
    else fs.writeFileSync(file,source,{flag:'wx'})
    versions.set(label,{url:pathToFileURL(file).href,sha256:digest(source)})
  }
  return versions
}

async function trial(page,spec,fixture){
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,route=>route.abort())
  await page.addInitScript(()=>{
    window.midiRequests=0
    Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{midiRequests++;throw Error('Unexpected MIDI access')}})
  })
  await page.goto(spec.url)
  const result=await page.evaluate(async ({first,dense,alternate,gapMs})=>{
    const before=JSON.stringify(p)
    const score=StudioBenchmark.fixture()
    const {steps,secondsAt}=Score.timeline(score,1,1)
    const markers=steps.map((_,i)=>[secondsAt(i*24),score.scenes[0][0].steps[i].note])
    const gaps=[]
    // Skip only the probe scheduler's timer callbacks for one interval.
    // No busy loop, CPU saturation or modification of the audio clock.
    if(gapMs){
      const interval=window.setInterval.bind(window)
      window.setInterval=(cb,period,...args)=>{
        if(cb.name!=='pump')return interval(cb,period,...args)
        const start=performance.now()
        let paused=null,done=false
        return interval((...params)=>{
          const now=performance.now()
          if(!done&&paused!==null){
            if(now-paused<gapMs)return
            gaps.push(+(now-paused).toFixed(3));done=true
          }else if(!done&&now-start>=190)paused=now
          return cb(...params)
        },period,...args)
      }
    }
    const report=await StudioBenchmark.run({first,dense,alternate})
    return {report,gaps,markers,liveOpening:typeof StudioTiming.prototype.openingLead==='function',protectedOpening:typeof StudioTiming.prototype.opening==='function',clean:before===JSON.stringify(p)&&!midiRequests&&!ports.access&&!playing&&!ctx}
  },spec)
  assert.ok(result.clean)
  assert.deepEqual(errors,[])
  assert.equal(result.markers.length,14)
  if(fixture)assert.deepEqual(result.markers,fixture)
  assert.equal(result.gaps.length,spec.gapMs?2:0)
  const {report}=result
  assert.equal(report.first,spec.first)
  assert.equal(report.workload??'reference',spec.dense?'dense':'reference')
  for(const mode of ['balanced',spec.alternate]){
    const r=report[mode]
    assert.ok(['ok','incomplete','unavailable'].includes(r.status))
    if(r.status!=='ok')continue
    assert.equal(r.steps,14)
    assert.equal(r.attacks,6)
    assert.equal(r.referenceAttacks,6)
    assert.equal(r.leadMs,mode==='balanced'?(spec.dense&&result.protectedOpening?128:35):mode==='stage'?100:spec.studio==='1.5'?12:spec.dense&&result.liveOpening?44:24)
    if(spec.dense)assert.ok(r.loadPeak>0&&r.loadVoices===167&&r.voices===173)
  }
  return result
}

async function main(){
  const opt=(key,fallback)=>process.argv.slice(2).find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3)??fallback
  const runs=Number(opt('runs','4')),name=opt('browser','chromium')
  assert.ok(Number.isInteger(runs)&&runs>=2&&runs<=20&&runs%2===0,'Use an even number from 2 to 20')
  assert.ok(['msedge','chrome','chromium','firefox'].includes(name))
  const folder=path.resolve(opt('out','build/versions18'))
  const versions=collect(folder)
  if(process.argv.includes('--extract'))return
  const dest=path.join(folder,name+'.jsonl')
  fs.writeFileSync(dest,'',{flag:'wx'})
  const browser=await (name==='firefox'?firefox:chromium).launch(name==='firefox'?{}:{
    channel:name==='chromium'?undefined:name,args:['--mute-audio']
  })
  const groups=[
    [['1.5','1.6','1.7','1.8'],false,'live',0],
    [['1.7','1.8'],true,'live',0],
    [['1.8'],true,'stage',0],
    [['1.8'],true,'stage',326.8]
  ]
  let fixture
  try{
    for(const [labels,dense,alternate,gapMs] of groups){
      for(let run=1;run<=runs;run++){
        const order=run%2===1?labels:[...labels].reverse()
        for(const studio of order){
          const first=run%2===1?'balanced':alternate
          const {url,sha256}=versions.get(studio)
          const page=await browser.newPage({serviceWorkers:'block'})
          const {report,markers,gaps}=await trial(page,{studio,url,first,dense,alternate,gapMs},fixture)
          fixture??=markers
          await page.close()
          const row={studio,sha256,browser:name,version:browser.version(),platform:process.platform,
            arch:process.arch,run,workload:'reference',...report}
          if(gapMs)Object.assign(row,{gapMs,observedGapsMs:gaps})
          fs.appendFileSync(dest,JSON.stringify(row)+'\n')
          console.log(studio,row.workload,run,alternate,gapMs,
            ...[report.balanced,report[alternate]].map(x=>x.status==='ok'?x.maxResidualMs:x.status))
        }
      }
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

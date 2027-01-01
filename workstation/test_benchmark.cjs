// node workstation/test_benchmark.cjs studio.html --browser=msedge --runs=3 [--dense|--sustained] [--stage]
// node workstation/test_benchmark.cjs studio.html --browser=chromium --matched-mac --observe
// The same silent probe runs in the packaged desktop renderer.
'use strict'
const assert=require('node:assert/strict')
const {chromium,firefox,webkit}=require('playwright')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
require('./benchmark.js')

async function main(){
  const args=process.argv.slice(2)
  const sustained=args.includes('--sustained'),dense=args.includes('--dense')||sustained
  const alternate=args.includes('--stage')?'stage':'live'
  const flag=key=>args.find(arg=>arg.startsWith('--'+key+'='))?.slice(key.length+3)
  const choice=flag('browser')||process.env.STUDIO_BROWSER||'msedge'
  const runs=Number(flag('runs')||1)
  if(!Number.isInteger(runs)||runs<1||runs>20)throw Error('Use --runs=1 through --runs=20.')
  const matched=args.includes('--matched-mac')
  if(matched&&(dense||alternate==='stage'||flag('runs')))
    throw Error('--matched-mac selects the workload, order and number of runs.')
  const plan=matched?StudioBenchmark.matchedPlan(process.platform,process.arch):
    Array.from({length:runs},(_,i)=>({first:i%2?alternate:'balanced',dense,sustained,alternate}))
  const engine={chromium,chrome:chromium,msedge:chromium,firefox,webkit}[choice]
  if(typeof engine?.launch!=='function')
    throw Error('Use --browser=msedge, chrome, chromium, firefox or webkit.')
  const target=args.find(arg=>!arg.startsWith('--'))||path.join(__dirname,'../studio.html')
  const web=target.startsWith('https://')
  const url=web?target:pathToFileURL(path.resolve(target)).href
  const browser=await engine.launch(engine===chromium?{
    channel:choice==='chromium'?undefined:choice,args:['--mute-audio']
  }:{})
  const reports=[]
  async function open(){
    const page=await browser.newPage({serviceWorkers:'block'})
    // WebKit's offline flag also prevents file navigation on Windows.
    if(!web)await page.route(/^https?:\/\//,route=>route.abort())
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{
        window.midiRequests++
        throw Error('Unexpected device request')
      }})
    })
    const response=await page.goto(url)
    if(web)assert.ok(response.ok(),'Studio page unavailable')
    return {page,errors}
  }
  try{
    // The packaged smoke test runs consecutive pairs in one renderer too.
    const shared=matched?await open():null
    let run=0,previous=''
    for(const {first,dense,sustained,alternate} of plan){
      const {page,errors}=shared??await open()
      const workload=sustained?'sustained':dense?'dense':'reference'
      const key=workload+alternate
      run=key===previous?run+1:1
      previous=key
      const {report,unchanged,protectedOpening,liveOpening,tail}=await page.evaluate(async ({first,dense,sustained,alternate})=>{
        const before=JSON.stringify(p)
        const report=await StudioBenchmark.run({first,dense,sustained,alternate})
        return {report,tail:sustained?StudioBenchmark.liveWindow:null,liveOpening:typeof StudioTiming.prototype.openingLead==='function',protectedOpening:typeof StudioTiming.prototype.opening==='function',unchanged:before===JSON.stringify(p)&&!window.midiRequests&&!ports.access&&!playing&&!ctx}
      },{first,dense,sustained,alternate})
      if(!matched)await page.close()
      assert.deepEqual(errors,[])
      assert.ok(unchanged,'Probe touched the project, main audio context or MIDI')
      const receipt={browser:choice,version:browser.version(),platform:process.platform,arch:process.arch,run,...report}
      if(tail)console.log(JSON.stringify({format:'live-window/1',browser:choice,first,run,tail}))
      reports.push(receipt)
      console.log(JSON.stringify(receipt))
      assert.equal(report.format,'studio-timing/1')
      assert.equal(report.first,first)
      assert.equal(report.workload,sustained?'sustained':dense?'dense':'reference')
      for(const result of [report.balanced,report[alternate]]){
        assert.ok(['ok','unavailable','incomplete'].includes(result.status),'Unknown benchmark status')
        if(result.status!=='ok'){
          assert.ok(result.reason,'Incomplete measurements must explain why')
          if(args.includes('--observe')||result.status==='unavailable'&&!args.includes('--require-audio'))continue
        }
        assert.equal(result.status,'ok',result.reason)
        if(result.firstSignal){
          assert.equal(result.firstSignal.sample,Math.round(result.firstAttackMs*result.rate/1000))
          assert.ok(result.actionToNoticeMs>=result.firstSignal.armMs)
          if(result.actionToAudioMs!=null)assert.ok(result.actionToAudioMs>=result.firstSignal.armMs)
        }
        assert.equal(result.steps,sustained?56:14)
        assert.equal(result.attacks,sustained?20:6)
        assert.equal(result.referenceAttacks,result.attacks)
        assert.equal(result.loadVoices,sustained?668:dense?167:0)
        assert.equal(result.voices,result.attacks+result.loadVoices)
        assert.equal(result.leadMs,result===report.balanced?(dense&&protectedOpening?128:35):alternate==='stage'?100:dense&&liveOpening?44:24)
        assert.equal(result.loadPeak>0,dense)
        if(result.denseGuards!==undefined){
          // Two rolls can share one extension if several steps in between run late.
          if(dense&&result!==report.stage)assert.ok(result.denseGuards>=1&&result.denseGuards<=(sustained?8:2))
          else assert.equal(result.denseGuards,0)
          const ms=result.longestWake.windowMs
          if(ms===288)assert.ok(dense&&result===report.live,'Only local Live paired rolls use 288 ms')
          else if(ms===432)assert.ok(dense&&result===report.live,'Only repeated local Live rolls use 432 ms')
          else if(ms===512)assert.ok(dense&&result===report.balanced,'Only dense Balanced can extend after a pair')
          else if(ms===448)assert.equal(result,report.balanced,'Only Balanced covers recurring severe delays')
          else assert.ok([36,75,112,208,400].includes(ms))
        }
        for(const key of ['rate','startupMs','medianOffsetMs','maxResidualMs','maxLevelDifferenceDb',
          'late','worstMs','restarts','pressureGuards','firstMarginMs','minMarginMs','lateVoices'])
          assert.ok(Number.isFinite(result[key]),'Invalid timing field '+key)
      }
    }
    if(shared){
      await shared.page.close()
      assert.deepEqual(shared.errors,[])
    }
    if(flag('json'))fs.writeFileSync(flag('json'),JSON.stringify(reports,null,2)+'\n',{flag:'wx'})
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})

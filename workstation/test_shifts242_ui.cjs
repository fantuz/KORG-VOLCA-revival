// Repeat the 2.41 problem passages on a private, muted show. No ports.
'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const engine=process.argv[2]||'chromium',headed=process.argv.includes('--headed')
const varied=process.argv.includes('--varied')
async function trial(prepare){
  const browser=engine==='firefox'?await firefox.launch():await chromium.launch({
    channel:engine==='msedge'?'msedge':undefined,headless:!headed,args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected hardware request')}})
    })
    await page.goto(pathToFileURL('studio.html').href)
    const result=await page.evaluate(async ([prepare,varied])=>{
      const set=[...StudioShow.fixture(),...StudioShow.fixture().reverse(),...StudioShow.fixture()]
      const lengths=[3,3,3],score=StudioShow.plan(set,1,lengths),before=JSON.stringify(set)
      const waits=new Map([[23,300],[139,293],...(varied?[[61,370],[106,415]]:[])]),stalls=[]
      const session=StudioShow.session(set,{prepare,lengths,exercise:'edits',progress:e=>{
        if(!waits.has(e.id+1))return
        const marker=e.id+1,duration=waits.get(marker),leadMs=marker===61?300:marker===106?360:270
        const interval=score.markers[e.id].seconds*1000-e.intendedMs
        const until=interval-(e.audioMs-e.renderedMs)
        setTimeout(()=>{
          const start=performance.now()
          while(performance.now()-start<duration){ /* controlled main-thread interruption */ }
          stalls.push({marker,duration,leadMs,elapsed:Math.round(performance.now()-start)})
        },Math.max(0,until-leadMs))
      }})
      const r=await session.run()
      if(ports.access||playing||before!==JSON.stringify(set))throw Error('Unexpected side effect')
      return {stalls,visible:!document.hidden,...r}
    },[prepare,varied])
    console.log(JSON.stringify({engine,headed,browser:browser.version(),...result}))
    assert.equal(result.expected,144)
    assert.ok(result.ordered&&result.signal&&result.markers.length===144)
    assert.deepEqual(result.stalls.map(r=>r.marker),varied?[23,61,106,139]:[23,139])
    assert.equal(result.boundaryEdits,99)
    for(const [i,m] of result.markers.entries()){
      assert.ok([m.wallMs,m.audioMs,m.renderedMs,m.shiftMs].every(Number.isFinite))
      if(i)assert.ok(result.markers[i-1].wallMs<=m.wallMs)
    }
  }finally{await browser.close()}
}
;(async()=>{
  for(const prepare of (engine==='firefox'?[false,true]:[true,false]))await trial(prepare)
})().catch(e=>{console.error(e);process.exitCode=1})

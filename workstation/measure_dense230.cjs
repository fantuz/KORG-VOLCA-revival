// node workstation/measure_dense230.cjs
// Diagnostic only. The loop keeps the real context clock reads and the
// full score's call counts. It intentionally creates no sources or ports.
'use strict'
const {chromium}=require('playwright')
const path=require('node:path')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage()
    await page.addScriptTag({path:path.join(__dirname,'long_rehearsal.js')})
    const result=await page.evaluate(async()=>{
      const ctx=new AudioContext()
      try{
        await ctx.resume()
        const order=[12,3,7,9,9,20,23,12,3,7,10,9,20,23]
        const markers=[0,2,5,8,11]
        const timing={lateHistory:[],fillSteps:0,tailSteps:0}
        const batch=64
        let sink=0
        function run(track){
          const start=performance.now()
          for(let rep=0;rep<batch;rep++){
            const trace=track&&StudioLongRehearsal.setupTrace()
            for(let i=0;i<448;i++){
              const now=ctx.currentTime
              if(trace)trace.begin(i,now,110)
              for(let v=0;v<order[i%14];v++){
                const ready=ctx.currentTime
                sink+=ready-now
                if(trace)trace.voice(i,null,ready)
              }
              if(trace){
                trace.meterIn(i,ctx.currentTime)
                trace.meterOut(i,ctx.currentTime)
              }
              if(markers.includes(i%14)){
                const entry=ctx.currentTime,ready=ctx.currentTime
                sink+=ready-entry
                if(trace)trace.voice(i,entry,ready)
              }
              if(trace)trace.end(i)
            }
            if(trace)sink+=trace.finish(timing).peakStep
          }
          return (performance.now()-start)/batch
        }
        for(let i=0;i<4;i++)run(i%2)
        const pairs=[]
        for(let i=0;i<20;i++){
          const first=run(i%2),last=run(!(i%2))
          pairs.push(i%2?[last,first]:[first,last])
        }
        const median=a=>{
          a.sort((x,y)=>x-y)
          return +((a[9]+a[10])/2).toFixed(4)
        }
        return {batch,pairs:pairs.length,sampleRate:ctx.sampleRate,clockChecksPerTake:896,
          baselineMs:median(pairs.map(x=>x[0])),tracedMs:median(pairs.map(x=>x[1])),
          pairedDifferenceMs:median(pairs.map(([a,b])=>b-a)),complete:sink>0}
      }finally{await ctx.close()}
    })
    console.log(JSON.stringify({browser:browser.version(),...result}))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

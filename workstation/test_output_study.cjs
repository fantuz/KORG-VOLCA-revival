// Run the same short muted score with four output requests, then reverse order.
// Only this isolated test page overrides the AudioContext constructor.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')

async function study(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.route(/^https?:/,r=>r.abort())
    await page.goto(pathToFileURL(resolve(process.argv[2]||'studio.html')).href)
    const order=['interactive','balanced','playback','silent']
    for(const request of [...order,...order.reverse()]){
      const row=await page.evaluate(async request=>{
        const Original=window.AudioContext,detail={}
        window.AudioContext=class extends Original{
          constructor(options){
            super(request==='silent'?{...options,sinkId:{type:'none'}}:{...options,latencyHint:request})
            Object.assign(detail,{rate:this.sampleRate,base:this.baseLatency,output:this.outputLatency,
              silent:this.sinkId?.type==='none'})
          }
        }
        try{
          const report=await StudioBenchmark.rehearse({mode:'live',cycles:1})
          return {request,...detail,report}
        }finally{window.AudioContext=Original}
      },request)
      assert.equal(row.report.probes,20)
      assert.equal(row.report.clocks.length,1)
      console.log(JSON.stringify({format:'studio-output-study/1',arch:process.arch,version:browser.version(),...row}))
    }
  }finally{await browser.close()}
}
study().catch(e=>{console.error(e);process.exitCode=1})

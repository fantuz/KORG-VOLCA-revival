// Two launch configurations on one host. The same two editors are tested
// under each configuration. Preserve clock timeouts as measured outcomes.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
// A capture with a late marker needs the score when validating its trace.
require('./project')
require('./benchmark')
require('./long_rehearsal')
const [oldFile,newFile]=process.argv.slice(2)
const old=process.argv[4]||'2.13',current=process.argv[5]||'2.14'
async function compare(headless,order){
  const browser=await chromium.launch({headless,args:['--mute-audio']})
  try{
    for(const edition of order){
      const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
      try{
        const page=await ctx.newPage(),errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.goto(pathToFileURL(edition===old?oldFile:newFile).href)
        assert.equal(await page.title(),'Volca Revival Studio '+edition)
        await page.bringToFront()
        page.setDefaultTimeout(190000)
        const data=await page.evaluate(async()=>{
          const progress=[]
          let partial=null
          const start=performance.now()
          const record=()=>({time:Math.round(performance.now()-start),visible:!document.hidden,focused:document.hasFocus()})
          const onProgress=bar=>{if((bar-1)%4===0)progress.push({bar,...record()})}
          const onPartial=r=>{partial=r}
          try{
            const report=await StudioBenchmark.rehearse({mode:'live',workload:'dense',cycles:8,onProgress,onPartial})
            return {report,progress,end:record()}
          }catch(e){
            const state=e.message.startsWith('Audio timed out')?'timeout':
              e.message.startsWith('Audio clock stopped')?'stopped':null
            if(!state)throw e
            return {state,partial,progress,end:record()}
          }
        })
        const row={edition,host:process.env.RUNNER_IMAGE||process.platform,arch:process.arch,
          browser:browser.version(),launch:headless?'shell':'window',...data}
        console.log('Browser clock '+JSON.stringify(row))
        if(data.report){
          const r=StudioLongRehearsal.review(data.report)
          assert.equal(r.mode,'live')
          assert.equal(r.workload,'dense')
          assert.equal(r.clocks.length,8)
        }else if(edition===current&&data.progress.length){
          assert.equal(StudioLongRehearsal.reviewPartial(data.partial).reason,data.state)
        }
        assert.deepEqual(errors,[])
      }finally{await ctx.close()}
    }
  }finally{await browser.close()}
}
async function main(){
  assert.ok(oldFile&&newFile&&fs.existsSync(oldFile)&&fs.existsSync(newFile))
  const first=process.env.REVERSE_ORDER==='yes'
  await compare(first,[old,current])
  await compare(!first,[current,old])
}
main().catch(err=>{console.error(err);process.exitCode=1})

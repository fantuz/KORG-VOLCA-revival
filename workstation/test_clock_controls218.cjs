// Compare workload and cancellation separately on the same host. Reports are
// measurements. Release gates stay in test_long_ui.cjs with the original limit.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./project')
require('./benchmark')
require('./long_rehearsal')
const smoke=process.argv.includes('--smoke')
const restart=process.argv.includes('--restart')
// Two fresh browsers per condition in opposite orders on the two hosts.
// The normal control suite retains its original four conditions.
const cases=restart?[0,2000,2000,0].map(delay=>['reference',true,delay]):[['reference',true],['dense',true],['dense',false],['reference',false]]
const order=process.env.CONTROL_ORDER||'forward'
assert.ok(['forward','reverse'].includes(order))
if(order==='reverse'){
  if(restart)for(const c of cases)c[2]=2000-c[2]
  else cases.reverse()
}

async function run(workload,cancel,delay){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    if(restart)await page.addInitScript(()=>{
      const stamp=()=>Math.round(performance.now()*1000)/1000
      const history=window.tcHistory={contexts:[],starts:[]}
      document.addEventListener('click',e=>{
        const button=e.target.closest('button')
        if(button?.id==='tcLongCancel')history.cancel=stamp()
        if(button?.id==='tcLongRun')history.starts.push(stamp())
      },true)
      const close=AudioContext.prototype.close
      window.AudioContext=class extends AudioContext{
        constructor(...args){
          const at=stamp()
          super(...args)
          const row={at,created:stamp(),rate:this.sampleRate}
          history.contexts.push(row)
          const probe=setInterval(()=>{
            if(this.currentTime>0||this.state==='closed'){
              clearInterval(probe)
              if(this.currentTime>0){row.progress=stamp();row.seconds=this.currentTime}
            }
          },10)
          this.close=(...a)=>{
            row.closing=stamp()
            const done=close.apply(this,a)
            done.then(()=>{row.closed=stamp()},()=>{row.failed=stamp()})
            return done
          }
        }
      }
    })
    await page.goto(pathToFileURL(path.resolve('studio.html')).href)
    assert.equal(await page.title(),'Volca Revival Studio 2.18')
    await page.click('#midi')
    await page.click('#toTest')
    await page.click('#tcLong summary')
    await page.selectOption('#tcLongMode','live')
    if(workload==='reference')await page.selectOption('#tcLongLoad','reference')
    if(cancel){
      await page.click('#tcLongRun')
      await page.waitForFunction(()=>$('tcLongProgress').value>0&&!$('tcLongProgress').hidden)
      await page.click('#tcLongCancel')
      await page.waitForSelector('#tcLongCancel',{state:'hidden'})
      assert.match(await page.textContent('#tcLongStatus'),/cancelled/)
    }
    if(delay)await new Promise(resolve=>setTimeout(resolve,delay))
    if(smoke)await page.evaluate(()=>{
      const original=StudioBenchmark
      window.StudioBenchmark={...original,rehearse:args=>original.rehearse({...args,cycles:1})}
    })
    await page.click('#tcLongRun')
    await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})
    const interrupted=await page.isVisible('#tcLongPartialSave')
    const [file]=await Promise.all([page.waitForEvent('download'),
      page.click(interrupted?'#tcLongPartialSave':'#tcLongSave')])
    const raw=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    const r=interrupted?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
    assert.deepEqual([r.mode,r.workload,r.cycles],['live',workload,smoke?1:8])
    if(interrupted)assert.ok(['timeout','stopped'].includes(r.reason))
    assert.deepEqual(errors,[])
    let extra={}
    if(restart){
      const history=await page.evaluate(()=>window.tcHistory)
      assert.equal(history.starts.length,2)
      assert.equal(history.contexts.length,2)
      assert.ok(history.starts[0]<=history.cancel&&history.cancel<history.starts[1])
      extra={history,delay}
    }
    console.log('Mac control '+JSON.stringify({order,workload,cancel,arch:process.arch,...extra,
      browser:browser.version(),[interrupted?'partial':'report']:r}))
  }finally{await browser.close()}
}

async function main(){
  for(const item of cases)await run(...item)
}
main().catch(e=>{console.error(e);process.exitCode=1})

// Six muted shows on the same host. Never enumerate device ports.
'use strict'
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const {setTimeout:wait}=require('node:timers/promises')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const run=promisify(execFile)
async function main(){
  const path=process.argv[2]||'studio.html'
  const file=process.argv[3]
  if(file)fs.writeFileSync(file,'',{flag:'wx'})
  for(const order of [['chromium'],['chromium','firefox'],['firefox','chromium'],['firefox']]){
    const start=performance.now()
    const rows=await Promise.all(order.map(async(engine,i)=>{
      if(i)await wait(2500)
      const launchMs=Math.round(performance.now()-start)
      const {stdout}=await run(process.execPath,[require.resolve('./test_show239_ui.cjs'),path,'--browser='+engine],
        {windowsHide:true,timeout:360000})
      const report=JSON.parse(stdout)
      assert.equal(report.engine,engine)
      assert.ok(report.audioElapsedMs>=172500&&report.expected===144&&report.ordered)
      return {order,launchMs,finishMs:Math.round(performance.now()-start),...report}
    }))
    if(rows.length===2)assert.ok(rows[1].launchMs<rows[0].finishMs-160000)
    for(const row of rows){
      if(file)fs.appendFileSync(file,JSON.stringify(row)+'\n')
      const {markers,...summary}=row
      console.log(JSON.stringify(summary))
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})

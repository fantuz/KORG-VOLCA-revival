// Real browser audio for cross-DAW checks. No user project, permissions or ports.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright-core')

async function fixture(root){
  fs.mkdirSync(path.dirname(root),{recursive:true})
  fs.mkdirSync(root)
  const channel=process.env.STUDIO_BROWSER||(process.platform==='win32'?'msedge':'chrome')
  const bundled=channel==='bundled'
  const browser=await chromium.launch({headless:true,channel:bundled?undefined:channel,args:['--mute-audio']})
  try{
    console.log('Browser',channel,browser.version())
    const page=await browser.newPage()
    for(const name of ['solo_parts','project','midi','sound','mix','lmms','session','stems'])
      await page.addScriptTag({path:path.join(__dirname,name+'.js')})
    await page.evaluate(async()=>{
      const p=Score.make(true)
      p.chaining=true
      p.chain='AABC'
      // Inherit an earlier tempo, switch again halfway through a beat.
      p.timing=[
        {bar:1,tick:36,us:600000},
        {bar:2,tick:0,meter:'3/4'},
        {bar:2,tick:48,us:400000},
        {bar:3,tick:0,meter:'7/8'},
        {bar:4,tick:0,meter:'4/4',us:500000}
      ]
      // Leave headroom for a unity-gain sum, with asymmetric stereo and a mute.
      for(const mix of p.mix)mix.level=Math.ceil(mix.level/4)
      p.mix[0].pan=-100
      p.mix[1].mute=true
      p.mix[3].pan=100
      const zip=await StudioStems.render(p,'parts',2,4)
      const link=document.createElement('a')
      link.href=URL.createObjectURL(zip)
      link.download='session.zip'
      link.textContent='Download'
      document.body.append(link)
    })
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('a')])
    await download.saveAs(path.join(root,'session.zip'))
    if(bundled)fs.writeFileSync(path.join(root,'chromium.txt'),browser.version()+'\n',{flag:'wx'})
  }finally{
    await browser.close()
  }
}

if(process.argv.length!==3)throw Error('Usage: node workstation/host.cjs <new directory>')
fixture(path.resolve(process.argv[2])).catch(e=>{console.error(e);process.exitCode=1})

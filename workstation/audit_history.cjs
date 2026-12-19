// Run with "node workstation/audit_history.cjs". No sockets, ports or persistent profiles.
'use strict'
const {chromium}=require('playwright')
const fs=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {createHash}=require('node:crypto')
const base=join(__dirname,'../build/history28')
const tags=fs.readdirSync(base).filter(t=>/^studio-v[\d.]+(?:-(?:rc|beta)\.\d+)?$/.test(t)&&fs.existsSync(join(base,t,'studio.html'))).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
async function probe(){
  const report={}
  const check=(yes,msg)=>{if(!yes)throw Error(msg)}
  try{
    check(['play','save','midi','saveMidi','plainMidi','loadMidi','bounce'].every(id=>document.getElementById(id)), 'Missing Studio control')
    report.boot=true
    const project=Score.make(true)
    project.chaining=true
    project.name='Rehearsal check'
    project.meta.artist='Studio'
    project.meta.notes='Synthetic round trip'
    project.scenes[0][0].steps[0].note=42
    Score.validate(project)
    report.tracks=project.mix.length
    const initial=JSON.stringify(project)
    const data=MidiFile.encode(project,{embed:true})
    const info=MidiFile.inspect(data),restored=MidiFile.decode(data)
    check(info.embedded&&restored.embedded&&info.notes>0&&info.bars===4,'Project MIDI missing sequence or metadata')
    check(initial===JSON.stringify(restored.project),'Embedded project differs')
    Score.validate(restored.project)
    report.projectMidi=true
    report.midiBytes=data.length
    report.notes=info.notes
    report.bars=info.bars
    const seq=MidiFile.encode(restored.project,{embed:false})
    const scan=MidiFile.inspect(seq)
    check(!scan.embedded&&scan.notes===info.notes&&scan.bars===4,'Plain MIDI notes or length differ')
    const imported=MidiFile.decode(seq)
    check(!imported.embedded,'Plain MIDI contains project')
    Score.validate(imported.project)
    report.plainMidi=true
    report.plainBytes=seq.length
    report.ppq=scan.ppq
    const wav=await StudioMix.render(restored.project,-1,1,1)
    const bytes=new Uint8Array(await wav.arrayBuffer()),view=new DataView(bytes.buffer)
    const field=i=>String.fromCharCode(...bytes.slice(i,i+4))
    check(field(0)==='RIFF'&&field(8)==='WAVE'&&field(36)==='data'&&view.getUint32(4,true)+8===bytes.length&&view.getUint32(40,true)+44===bytes.length,'Invalid WAV')
    check(view.getUint16(20,true)===1&&view.getUint16(22,true)===2&&view.getUint16(34,true)===16,'Expected stereo 16-bit PCM')
    const peak=[0,0]
    for(let i=44;i<bytes.length;i+=4)for(let c=0;c<2;c++)peak[c]=Math.max(peak[c],Math.abs(view.getInt16(i+2*c,true)))
    check(peak.every(x=>x>32),'Silent channel')
    report.stereoWav=true
    report.wavBytes=bytes.length
    report.frames=(bytes.length-44)/4
    report.hz=view.getUint32(24,true)
    report.peaks=peak
    check(JSON.stringify(project)===initial&&JSON.stringify(restored.project)===initial,'Source changed')
    report.unchanged=true
  }catch(e){report.failed=e.message}
  report.midiRequests=window.midiRequests
  return report
}
async function run(){
  const results={}
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const tag of tags){
      const file=join(base,tag,'studio.html')
      const url=pathToFileURL(file).href
      const ctx=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false})
      const page=await ctx.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      const out=results[tag]={chromium:browser.version(),htmlSha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),errors}
      try{
        await ctx.route('**/*',r=>{
          if(r.request().url()===url)return r.continue()
          errors.push('Blocked request')
          return r.abort()
        })
        await page.addInitScript(()=>{
          window.midiRequests=0
          Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>{window.midiRequests++;throw Error('MIDI disabled')}})
        })
        await page.goto(url,{timeout:15000})
        Object.assign(out,await page.evaluate(probe))
      }catch(e){out.failed=e.message.slice(0,250)}
      finally{await ctx.close()}
      out.ok=!out.failed&&!errors.length&&out.midiRequests===0&&!!out.unchanged
      console.log(tag,out.ok?'PASS':'FAIL',out.midiBytes,out.notes,out.frames,out.failed||'',errors)
      fs.writeFileSync(join(base,'checked.json'),JSON.stringify(results,null,2)+'\n')
    }
  }finally{await browser.close()}
  const good=Object.values(results).filter(x=>x.ok).length
  console.log(good+'/'+tags.length+' historical browser releases')
  if(good!==tags.length||!tags.length)process.exitCode=1
}
run().catch(e=>{console.error(e);process.exitCode=1})

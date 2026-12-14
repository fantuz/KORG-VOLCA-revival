// Compare unmodified local bundles. No active editor, clock, audio output or MIDI.
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const hash=data=>createHash('sha256').update(data).digest('hex')
const rate=44100

function pcm(wav){
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.toString('ascii',8,16),'WAVEfmt ')
  assert.equal(wav.toString('ascii',36,40),'data')
  assert.deepEqual([wav.readUInt16LE(20),wav.readUInt16LE(22),wav.readUInt32LE(24),
    wav.readUInt16LE(34),wav.readUInt32LE(40),wav.length%4],[1,2,rate,16,wav.length-44,0])
  return wav.subarray(44)
}

function attacks(audio){
  const frames=[]
  let last=-Infinity
  for(let i=0;i<audio.length;i+=4){
    if(Math.max(Math.abs(audio.readInt16LE(i)),Math.abs(audio.readInt16LE(i+2)))<.002*32768)continue
    if(i/4-last>=rate*.1)frames.push(i/4)
    last=i/4
  }
  assert.equal(frames.length,6,'Expected six Bass attacks')
  return frames
}

// Both channels, at their original frame positions. Never realign or rescale.
function compare(a,b){
  assert.equal(a.length,b.length,'Duration changed')
  let changed=0,peak=0,squares=0
  if(!a.equals(b))for(let i=0;i<a.length;i+=2){
    const d=Math.abs(a.readInt16LE(i)-b.readInt16LE(i))
    if(d)changed++
    peak=Math.max(peak,d)
    squares+=d*d
  }
  return {changed,peak,rms:+Math.sqrt(squares/(a.length/2)).toFixed(8)}
}

// Read the exported session through Python's standard ZIP reader. No unpacked files.
function readStems(file){
  const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3')
  const data=execFileSync(python,['-c',`
import sys,zipfile,json
with zipfile.ZipFile(sys.argv[1]) as z:
    m=json.loads(z.read('manifest.json'))
    names=[s['file'] for s in m['stems']]
    assert len(names)==len(set(names))==23 and m['frames']==251370
    for i,name in enumerate(names):
        assert m['stems'][i]['tracks']==[i]
        assert z.getinfo(name).file_size==44+4*251370
        sys.stdout.buffer.write(z.read(name))
`,file],{maxBuffer:25*1024*1024})
  const size=44+4*251370
  const parts=Array.from({length:23},(_,i)=>pcm(data.subarray(i*size,(i+1)*size)))
  assert.equal(parts.filter(p=>p.some(Boolean)).length,20,'Expected twenty audible stems')
  return parts
}

function difference(a,b){
  const result={...compare(a.bass,b.bass),maxAttackShiftFrames:
    Math.max(...a.attacks.map((n,i)=>Math.abs(n-b.attacks[i])))}
  if(a.parts){
    result.changedStems=[]
    for(const [index,part] of a.parts.entries()){
      const other=b.parts[index],delta=compare(part,other)
      if(!delta.changed)continue
      const onset=p=>Math.floor(p.findIndex(x=>x!==0)/4)
      result.changedStems.push({part:index+1,...delta,firstNonzeroFrames:[onset(part),onset(other)]})
    }
  }
  return result
}

async function trial(browser,url,stems){
  const page=await browser.newPage({serviceWorkers:'block'})
  try{
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(/^https?:\/\//,route=>route.abort())
    await page.addInitScript(()=>{
      globalThis.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{
        globalThis.midiRequests++
        throw Error('Unexpected MIDI request')
      }})
    })
    await page.goto(url)
    const score=await page.evaluate(async stems=>{
      if(typeof OfflineAudioContext==='undefined')throw Error('No offline Web Audio in this engine')
      const bass=StudioBenchmark.fixture()
      async function offer(blob,name){
        const a=document.createElement('a')
        a.href=URL.createObjectURL(await blob)
        a.id='render-'+name
        a.download=name
        a.textContent=name
        document.body.prepend(a)
      }
      await offer(StudioMix.render(bass,-1,1,1),'bass.wav')
      if(!stems)return JSON.stringify([bass])
      // Keep this fixture identical to workstation/host.cjs.
      const song=Score.make(true)
      song.chaining=true
      song.chain='AABC'
      song.timing=[{bar:1,tick:36,us:600000},{bar:2,tick:0,meter:'3/4'},
        {bar:2,tick:48,us:400000},{bar:3,tick:0,meter:'7/8'},{bar:4,tick:0,meter:'4/4',us:500000}]
      for(const m of song.mix)m.level=Math.ceil(m.level/4)
      song.mix[0].pan=-100
      song.mix[1].mute=true
      song.mix[3].pan=100
      await offer(StudioStems.render(song,'parts',2,4),'parts.zip')
      return JSON.stringify([bass,song])
    },stems)
    async function download(name){
      const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[id="render-'+name+'"]').click()])
      return file.path()
    }
    const bass=pcm(fs.readFileSync(await download('bass.wav')))
    const parts=stems?readStems(await download('parts.zip')):null
    assert.equal(await page.evaluate(()=>globalThis.midiRequests),0)
    assert.deepEqual(errors,[])
    return {scoreHash:hash(score),bass,attacks:attacks(bass),parts}
  }finally{await page.close()}
}

async function main(args){
  const flag=k=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
  const browserName=flag('browser')||'chromium',runs=Number(flag('runs')||3),stems=args.includes('--stems')
  assert.ok(Number.isInteger(runs)&&runs>=2&&runs<=20,'Use --runs=2 through 20')
  const inputs=args.filter(s=>!s.startsWith('--'))
  const sources=new Map()
  for(const arg of inputs.length?inputs:['current=studio.html']){
    const m=/^([a-zA-Z0-9._-]+)=(.+)$/.exec(arg)
    assert.ok(m&&!sources.has(m[1]),'Use a unique edition=path for each local bundle')
    sources.set(m[1],{url:pathToFileURL(m[2]).href,htmlHash:hash(fs.readFileSync(m[2]))})
  }
  const {chromium,firefox,webkit}=require('playwright')
  const engine={chromium,chrome:chromium,msedge:chromium,firefox,webkit}[browserName]
  assert.ok(engine?.launch,'Choose chromium, firefox, webkit, chrome or msedge')
  const browser=await engine.launch(engine===chromium?{args:['--mute-audio'],
    channel:browserName==='chromium'?undefined:browserName}:{})
  const report={format:'studio-render/1',browser:browserName,version:browser.version(),
    platform:process.platform,arch:process.arch,rate,runs,editions:[]}
  let baseline
  try{
    for(const [name,source] of sources){
      let first
      const entry={name,htmlHash:source.htmlHash,trials:[]}
      for(let run=1;run<=runs;run++){
        const sample=await trial(browser,source.url,stems)
        baseline??=sample
        first??=sample
        assert.equal(sample.scoreHash,baseline.scoreHash,'Fixture changed across renders')
        const row={run,pcmHash:hash(sample.bass),attackFrames:sample.attacks}
        if(stems)row.stemsHash=hash(Buffer.concat(sample.parts))
        if(run===1&&report.editions.length)row.vsBaseline=difference(baseline,sample)
        if(run>1)row.vsFirst=difference(first,sample)
        entry.trials.push(row)
      }
      report.editions.push(entry)
      console.log(JSON.stringify(entry))
    }
    report.scoreHash=baseline.scoreHash
    report.frames=baseline.bass.length/4
    if(stems)report.framesPerStem=baseline.parts[0].length/4
    if(flag('json'))fs.writeFileSync(flag('json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  }finally{await browser.close()}
}

if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
module.exports={pcm,attacks,compare,difference,readStems}

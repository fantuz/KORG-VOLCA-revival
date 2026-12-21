// Offline parity test for the released browser bundles. Node 22.2+,
// Playwright and its Chromium. Supply extracted studio.html files in order:
// node workstation/test_rc_continuity.cjs <1.0-rc.1> <1.0-rc.2> <2.7.0> [2.8.0] [2.9.0] [2.10.0] [2.11.0] [2.12.0] [2.13.0] [2.14.0] [2.15.0] [2.16.0] [2.17.0] [2.18.0] [2.19.0] [2.20.0] [2.21.0] [2.22.0] [2.23.0] [2.24.0] [2.25.0]
// By default use build/history28/studio-v<tag>/studio.html for the first
// three editors, build/editor28, build/editor29, build/editor210, build/editor211 and build/editor212, build/editor213 through build/editor224 for earlier versions, and studio.html for 2.25.0.
'use strict'
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {createHash}=require('node:crypto')
const {crc32}=require('node:zlib')
const {chromium}=require('playwright')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const releases=[
  ['1.0.0-rc.1','e493a9a8d9e8cd2e6e1d1d8222cf7190c7fb8e7994b8883b9f3104d9a1103b32'],
  ['1.0.0-rc.2','9bc43447a117ed1fe534180a8684ac715a68301d83af4adc15a2a9c4b4174a29'],
  ['2.7.0','d76c4e724e5f71e79e5832fe742e4127e7fab01fbe2b7dd88a4997f5e7b3e1f9']
]

// Read the emitted SMF independently of Studio's own import and inspector.
// The host fixture is Night Transit, bars 2–4 of AABC (workstation/host.cjs).
function inspectMidi(bytes,format,ppq){
  assert.equal(bytes.toString('ascii',0,4),'MThd')
  assert.equal(bytes.readUInt32BE(4),6)
  assert.equal(bytes.readUInt16BE(8),format)
  assert.equal(bytes.readUInt16BE(12),ppq)
  const tracks=bytes.readUInt16BE(10)
  assert.ok(format===0?tracks===1:tracks>1)
  const tempos=[],meters=[],notes=[]
  let i=14
  function vlq(){
    let value=0
    for(let j=0;j<4;j++){
      const b=bytes.readUInt8(i++)
      value=128*value+(b&127)
      if(b<128)return value
    }
    throw Error('Bad MIDI variable length')
  }
  for(let track=0;track<tracks;track++){
    assert.equal(bytes.toString('ascii',i,i+4),'MTrk')
    const end=i+8+bytes.readUInt32BE(i+4)
    i+=8
    let tick=0,status
    while(i<end){
      tick+=vlq()
      if(bytes[i]>=128)status=bytes[i++]
      if(status===255){
        const kind=bytes[i++],size=vlq()
        if(kind===81)tempos.push([tick,bytes.readUIntBE(i,3)])
        if(kind===88)meters.push([tick,bytes[i],2**bytes[i+1]])
        i+=size
      }else{
        assert.ok(status>=128&&status<240)
        const a=bytes[i++],b=[12,13,14,15].includes(status>>4)?null:bytes[i++]
        if(status>>4===9&&b)notes.push([tick*96/ppq,status&15,a,b])
      }
    }
    assert.equal(i,end)
  }
  assert.equal(i,bytes.length)
  assert.deepEqual(tempos,[[0,600000],[ppq/2,400000],[ppq*6.5,500000]])
  assert.deepEqual(meters,[[0,3,4],[ppq*3,7,8],[ppq*6.5,4,4]])
  assert.equal(notes.length,251)
  return notes.sort()
}

// Small Studio session ZIPs use stored entries with a central directory.
// Read in memory and check every entry's CRC. No extraction to disk.
function entries(bytes){
  const end=bytes.length-22
  assert.equal(bytes.readUInt32LE(end),0x06054b50)
  const count=bytes.readUInt16LE(end+10),files=new Map()
  let i=bytes.readUInt32LE(end+16)
  for(let j=0;j<count;j++){
    assert.equal(bytes.readUInt32LE(i),0x02014b50)
    assert.equal(bytes.readUInt16LE(i+10),0)
    const size=bytes.readUInt32LE(i+24),length=bytes.readUInt16LE(i+28)
    const name=bytes.toString('utf8',i+46,i+46+length)
    const offset=bytes.readUInt32LE(i+42)
    assert.equal(bytes.readUInt32LE(offset),0x04034b50)
    const start=offset+30+bytes.readUInt16LE(offset+26)+bytes.readUInt16LE(offset+28)
    const content=bytes.subarray(start,start+size)
    assert.equal(crc32(content),bytes.readUInt32LE(i+16))
    files.set(name,content)
    i+=46+length+bytes.readUInt16LE(i+30)+bytes.readUInt16LE(i+32)
  }
  assert.equal(files.size,count)
  assert.equal(i,end)
  return files
}
function inspectSession(bytes,mode,notes,previous){
  const files=entries(bytes)
  const m=JSON.parse(files.get('manifest.json'))
  const count=mode==='parts'?23:6,frames=251370
  assert.deepEqual([m.mode,m.from,m.to,m.frames,m.tailFrames,m.stems.length],[mode,2,4,frames,44100,count])
  const rpp=files.get('session.rpp').toString(),lmms=files.get('session.mmp').toString()
  const markers=[...rpp.matchAll(/^\s*MARKER \d+ ([\d.]+) "Scene (.)"/gm)].map(m=>[+m[1],m[2]])
  assert.deepEqual(markers,[[0,'A'],[1.3,'B'],[2.7,'C']])
  const timing=[...rpp.matchAll(/^\s*PT ([\d.]+) (\d+) 1(?: (\d+))?/gm)].map(m=>[+m[1],+m[2],Number(m[3]||0)])
  assert.deepEqual(timing,[[0,100,4*65536+3],[.3,150,0],[1.3,150,8*65536+7],[2.7,120,4*65536+4]])
  const cues=files.get('cues.csv').toString().trim().split('\n').slice(1)
    .map(row=>row.split(',').map((s,i)=>i===1?s:+s))
  assert.deepEqual(cues,[[2,'A',0,0],[3,'B',1.3,57330],[4,'C',2.7,119070]])
  assert.deepEqual(inspectMidi(files.get('sequence.mid'),1,960),notes)
  const digest=createHash('sha256')
  const current=new Map()
  const comparisons=previous.map(()=>({samples:frames*count*2,different:0,maxDelta:0}))
  let audible=0
  for(const {file} of m.stems){
    assert.ok(rpp.includes('FILE "'+file+'"')&&lmms.includes('src="'+file+'"'))
    const wav=files.get(file)
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.equal(wav.toString('ascii',8,12),'WAVE')
    assert.deepEqual([wav.readUInt16LE(20),wav.readUInt16LE(22),wav.readUInt32LE(24),wav.readUInt16LE(34)],[1,2,44100,16])
    assert.equal(wav.length,44+frames*4)
    assert.equal(wav.readUInt32LE(40),frames*4)
    const pcm=wav.subarray(44)
    digest.update(pcm)
    if(pcm.some(Boolean))audible++
    current.set(file,pcm)
    for(const [n,baseline] of previous.entries()){
      const reference=baseline.get(file),stats=comparisons[n]
      assert.ok(reference,'Missing prior stem '+file)
      if(pcm.equals(reference))continue
      for(let i=0;i<pcm.length;i+=2){
        const delta=Math.abs(reference.readInt16LE(i)-pcm.readInt16LE(i))
        if(delta)stats.different++
        stats.maxDelta=Math.max(stats.maxDelta,delta)
      }
    }
  }
  assert.equal(audible,mode==='parts'?20:6)
  // Offline Web Audio rounding can vary between renders of the same build.
  // Report actual sample differences separately from structural checks.
  const versus=Object.fromEntries(comparisons.map((stats,i)=>[releases[i][0],stats]))
  previous.push(current)
  return {count,frames,audible,pcmSha256:digest.digest('hex'),versus,sequenceSha256:sha(files.get('sequence.mid')),markers,timing}
}

async function exercise({rc2,projectMidi,current,sweep}){
  const verify=(ok,message)=>{if(!ok)throw Error(message)}
  function encode(bytes){
    let s=''
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(s)
  }
  const song=Score.make(true)
  song.chaining=true
  song.chain='AABC'
  song.timing=[{bar:1,tick:36,us:600000},{bar:2,tick:0,meter:'3/4'},
    {bar:2,tick:48,us:400000},{bar:3,tick:0,meter:'7/8'},{bar:4,tick:0,meter:'4/4',us:500000}]
  for(const mix of song.mix)mix.level=Math.ceil(mix.level/4)
  song.mix[0].pan=-100
  song.mix[1].mute=true
  song.mix[3].pan=100
  const source=JSON.stringify(song)
  for(const id of ['putPoint','cuePlay','saveMidi','plainMidi','bounce'])
    verify(document.getElementById(id),id)
  const project=MidiFile.encode(song,{embed:true})
  const same=bytes=>{
    const copy=MidiFile.decode(bytes)
    verify(copy.embedded&&JSON.stringify(copy.project)===source,'Embedded project differs')
  }
  same(project)
  for(const previous of projectMidi)same(Uint8Array.from(atob(previous),c=>c.charCodeAt(0)))
  const sequences=[]
  for(const format of [0,1])for(const ppq of [96,480,960]){
    const data=MidiFile.encode(song,{embed:false,from:2,to:4,format,ppq})
    const imported=MidiFile.decode(data)
    verify(!imported.embedded&&imported.project.bpm===100,'Initial tempo')
    const timing=[{bar:1,tick:0,meter:'3/4'},{bar:1,tick:48,us:400000},
      {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4',us:500000}]
    verify(JSON.stringify(imported.project.timing)===JSON.stringify(timing),'Reimported timing differs')
    sequences.push({format,ppq,data:encode(data)})
  }
  const loop=await MidiLoop.run()
  verify(loop.complete&&loop.matched===32,'Internal loopback failed')
  if(rc2){
    for(const id of ['tapTempo','cuePanel','saveBeatgrid'])verify(document.getElementById(id),id)
    const cue=Score.cue(Score.timeline(song),2,3)
    verify(cue.scene===1&&cue.step===3&&cue.position===3,'Wrong cue')
    verify(Score.attacks(song,cue.scene,cue.position).length===6,'Six group levels')
    verify(Score.tapTempo([0,600],1200).bpm===100,'Tap tempo')
    const grid=StudioBeatgrid.exportGrid(song,4,4)
    verify(JSON.stringify(grid.beats)===JSON.stringify([[0,1],[.5,2],[1,3],[1.5,4]])&&grid.duration===4,'4/4 beat positions')
    let rejected=false
    try{StudioBeatgrid.exportGrid(song,2,4)}catch(e){rejected=/3\/4/.test(e.message)}
    verify(rejected,'Mixed meters silently flattened')
  }
  // Use the same controller-only file as the 2.7 walkthrough. The old
  // note importer remains available, with the same warning in all versions.
  const bytes=Uint8Array.from(atob(sweep),c=>c.charCodeAt(0))
  const warnings=MidiFile.decode(bytes).warnings
  verify(warnings.includes('17 controller events were omitted or combined.'),'Note import warning')
  const controller={warnings,dedicatedImport:!!document.getElementById('ccImport')}
  verify(controller.dedicatedImport===current,'Unexpected controller import controls')
  if(current){
    const [{channel,cc,points}]=MidiFile.readAutomation(bytes).lanes
    verify(channel===1&&cc===74&&points.length===33,'Missed controller data')
    const fresh=Score.make()
    fresh.automation=[{channel,cc,points}]
    function checkCC(){
      const project=MidiFile.decode(MidiFile.encode(fresh,{embed:true})).project
      verify(JSON.stringify(project)===JSON.stringify(fresh),'CC project recall')
      const file=MidiFile.encode(project,{embed:false,format:1,ppq:960})
      const exported=MidiFile.readAutomation(file).lanes.find(l=>l.channel===channel&&l.cc===cc)
      verify(JSON.stringify(exported.points)===JSON.stringify(project.automation[0].points),'CC sequence recall')
      return exported.points.length
    }
    controller.unedited=checkCC()
    const thin=new CCAutomation.TakePair(fresh,channel,cc).thin(fresh,Score.timeline(fresh),0,384,6)
    verify(thin.after===18&&thin.peak===6,'Guide thinning result')
    fresh.automation=thin.automation
    controller.thinned=checkCC()
    controller.peak=thin.peak
    // Newer versions can add, export and thin a CC lane on this older song.
    const edited=Score.clone(song)
    for(const [t,v] of [[0,50],[24,51],[48,52],[72,70]])CCAutomation.put(edited,1,74,t*1000,v)
    const plan=new CCAutomation.TakePair(edited,1,74).thin(edited,Score.timeline(edited),0,96,1)
    verify(plan.before===4&&plan.after===3&&plan.peak===1,'Controller thinning')
    edited.automation=plan.automation
    const next=MidiFile.decode(MidiFile.encode(edited,{embed:true})).project
    verify(JSON.stringify(next)===JSON.stringify(edited),'Automation did not survive Project MIDI')
    const exportedCC=MidiFile.readAutomation(MidiFile.encode(edited,{embed:false,format:1,ppq:960}))
    verify(exportedCC.lanes.some(l=>l.channel===1&&l.cc===74&&l.points.some(([t,v])=>t===72000&&v===70)),'Missing exported CC')
  }
  verify(JSON.stringify(song)===source,'Source changed')
  window.renderRC=async mode=>{
    const blob=await StudioStems.render(song,mode,2,4)
    verify(JSON.stringify(song)===source,'Render changed source')
    const link=document.createElement('a')
    link.download=mode+'.zip'
    link.href=URL.createObjectURL(blob)
    link.click()
  }
  return {project:encode(project),sequences,loopback:loop.matched,controller}
}

async function main(){
  const paths=process.argv.slice(2)
  assert.ok([0,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21].includes(paths.length),'Supply both RC pages, Studio 2.7.0 then optionally 2.8.0, 2.9.0, 2.10.0, 2.11.0, 2.12.0, 2.13.0, 2.14.0, 2.15.0, 2.16.0, 2.17.0, 2.18.0, 2.19.0, 2.20.0, 2.21.0, 2.22.0, 2.23.0, 2.24.0 and 2.25.0')
  if(paths.length!==3)releases.push(['2.8.0','b3e07fe4591c05f79a11e59c36a8c3bc0503e5739344d93e10271b6844e7d6d6'])
  if(!paths.length||paths.length>=5)releases.push(['2.9.0','cba1d70d156cf65b84fce90823ff7f237fe2bcad2d8672008a2f0f0bbfb093d7'])
  if(!paths.length||paths.length>=6)releases.push(['2.10.0','b4dbcdfa4384bca9ec7f3d277e45968a7c288f66a9c38c7313e3bd43306eedc3'])
  if(!paths.length||paths.length>=7)releases.push(['2.11.0','d80ae3c8147017f18a6be7c73d05f0f3a6bb12328f8bab1d5539675410d77f24'])
  if(!paths.length||paths.length>=8)releases.push(['2.12.0','9c8b7199e698b5c484bdaeeb9667ff44acc647d34b44b890afe929659759c052'])
  if(!paths.length||paths.length>=9)releases.push(['2.13.0','81f074ac4288f6e52934dafc871381dde80e17ff530d2ad98ca8539971385660'])
  if(!paths.length||paths.length>=10)releases.push(['2.14.0','fd71c6490e390189b33954f141131cc792ca78320ce0aa857a1f2cc6e3599392'])
  if(!paths.length||paths.length>=11)releases.push(['2.15.0','26bc851c2177d1dba3305f417aebdf4575ab3df4ae7fce16a1c9508bb077b42f'])
  if(!paths.length||paths.length>=12)releases.push(['2.16.0','ca863ffa2109bb6096c2529998e9dc530f03cb2a0d867e44760f286d5c40be1a'])
  if(!paths.length||paths.length>=13)releases.push(['2.17.0','891c353ec01c3b06101a85ff7da4864b99bcbbc0ac67a6d906e769a8aee4841d'])
  if(!paths.length||paths.length>=14)releases.push(['2.18.0','8e7e8d12ac47f4c9bcdbd47bc414968e49777945edad79fcf35912ca959b3b92'])
  if(!paths.length||paths.length>=15)releases.push(['2.19.0','a640209cf7befd234e6afe5eee69a83eeafb8690ceba8fe0730d0c9c328add75'])
  if(!paths.length||paths.length>=16)releases.push(['2.20.0','20d4cc4587bc9b02ad86e5dc773b2203a1369e80dee8df644fdc2b3beb32fc9f'])
  if(!paths.length||paths.length>=17)releases.push(['2.21.0','ef629e9152e8816180ef1fa791804604acbeb5a7e9beedb681b63cc015282ad6'])
  if(!paths.length||paths.length>=18)releases.push(['2.22.0','4c50b13c52b9af23386e85f9dedcb66dd76565ebddf616ad723adec29b1a4e66'])
  if(!paths.length||paths.length>=19)releases.push(['2.23.0','10415f976154df870608a107ed86183860333a5b81b1aaa7556b53ece860702a'])
  if(!paths.length||paths.length>=20)releases.push(['2.24.0','1352def649e180d57949fa90dc1ca09d4c3b957f16bcf56ff7996bacdc137067'])
  if(!paths.length||paths.length>=21)releases.push(['2.25.0','f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466'])
  const browser=await chromium.launch({args:['--mute-audio']})
  const guide=readFileSync(require('node:path').join(__dirname,'../docs/studio-2.7/index.html'),'utf8')
  const sweep=guide.match(/data:audio\/midi;base64,([^"]+)/)[1]
  const report={chromium:browser.version(),releases:{}},previous=[]
  const baseline={groups:[],parts:[]}
  let notes,midiHashes
  try{
    for(const [i,[tag,expected]] of releases.entries()){
      const path=paths[i]??(i===20?'studio.html':i===19?'build/editor224/studio.html':i===18?'build/editor223/studio.html':i===17?'build/editor222/studio.html':i===16?'build/editor221/studio.html':i===15?'build/editor220/studio.html':i===14?'build/editor219/studio.html':i===13?'build/editor218/studio.html':i===12?'build/editor217/studio.html':i===11?'build/editor216/studio.html':i===10?'build/editor215/studio.html':i===9?'build/editor214/studio.html':i===8?'build/editor213/studio.html':i===7?'build/editor212/studio.html':i===6?'build/editor211/studio.html':i===5?'build/editor210/studio.html':i===4?'build/editor29/studio.html':i===3?'build/editor28/studio.html':'build/history28/studio-v'+tag+'/studio.html')
      assert.equal(sha(readFileSync(path)),expected,'Use the extracted '+tag+' browser file')
      const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
      const page=await ctx.newPage(),url=pathToFileURL(path).href,errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await ctx.route('**/*',r=>{
        if(r.request().url()===url)return r.continue()
        errors.push('Unexpected request')
        return r.abort()
      })
      await page.addInitScript(()=>{
        window.midiRequests=0
        Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{window.midiRequests++;throw Error('Blocked MIDI')}})
      })
      await page.goto(url)
      const result=await page.evaluate(exercise,{rc2:i>0,current:i>=2,projectMidi:previous,sweep})
      const hashes={}
      for(const {format,ppq,data} of result.sequences){
        const bytes=Buffer.from(data,'base64')
        const events=inspectMidi(bytes,format,ppq)
        notes??=events
        assert.deepEqual(events,notes)
        hashes[format+'/'+ppq]=sha(bytes)
      }
      midiHashes??=hashes
      assert.deepEqual(hashes,midiHashes)
      const summary=report.releases[tag]={htmlSha256:expected,projectMidiSha256:sha(Buffer.from(result.project,'base64')),
        priorProjects:previous.length,sequenceSha256:hashes,attacks:notes.length,loopback:result.loopback,
        stepTapAndBeatgrid:i>0,ccThinning:i>=2,controller:result.controller}
      if(i)assert.equal(result.project,previous[0])
      previous.push(result.project)
      for(const mode of ['groups','parts']){
        const [download]=await Promise.all([page.waitForEvent('download',{timeout:120000}),page.evaluate(m=>window.renderRC(m),mode)])
        const chunks=[]
        for await(const chunk of await download.createReadStream())chunks.push(chunk)
        summary[mode]=inspectSession(Buffer.concat(chunks),mode,notes,baseline[mode])
      }
      assert.equal(await page.evaluate(()=>window.midiRequests),0)
      assert.deepEqual(errors,[])
      console.error('PASS studio-v'+tag)
      await ctx.close()
    }
  }finally{await browser.close()}
  console.log(JSON.stringify(report,null,2))
  for(const r of Object.values(report.releases)){
    for(const mode of ['groups','parts'])for(const cmp of Object.values(r[mode].versus)){
      assert.ok(cmp.maxDelta<=1,'Inspect PCM differences above one 16-bit unit')
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})

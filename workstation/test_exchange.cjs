// Synthetic song, mock Web MIDI endpoints, actual browser WAVs. No live port enumeration.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')

function checkZip(data,count,from,to,expectedTracks=null){
  return execFileSync(process.env.PYTHON||'python', ['-c',`
import io,json,re,sys,wave,zipfile,xml.etree.ElementTree as et
from workstation.daw import parse
data=sys.stdin.buffer.read()
assert b"Personal session" not in data and b"Private note" not in data
with zipfile.ZipFile(io.BytesIO(data)) as z:
    assert z.testzip() is None
    m=json.loads(z.read('manifest.json'))
    assert m['from']==${from} and m['to']==${to}
    assert m['frames']==44100*(2*(m['to']-m['from']+1)+1)
    assert len(z.namelist())==${count}+6
    files=[s['file'] for s in m['stems']]
    assert len(files)==${count} and len(set(files))==len(files)
    assert set(files+m['extras']+['manifest.json'])==set(z.namelist())
    midi=parse(z.read('sequence.mid'))
    assert midi.ppq==960 and midi.format==1 and not midi.snapshots and midi.notes
    assert midi.end==(${to}-${from}+1)*3840
    cues=z.read('cues.csv').decode().splitlines()[1:]
    assert len(cues)==${to}-${from}+1
    assert cues[0].startswith('${from},') and cues[0].endswith(',0')
    lmms=et.fromstring(z.read('session.mmp'))
    assert files==[n.attrib['src'] for n in lmms.iter('sampletco')]
    rpp=z.read('session.rpp').decode()
    assert files==re.findall(r'FILE "([^"]+)"',rpp)
    assert rpp.count('POSITION 0')==len(files)
    audible=[]
    for i,file in enumerate(files):
        with wave.open(io.BytesIO(z.read(file))) as wav:
            assert wav.getnchannels()==2 and wav.getsampwidth()==2
            assert wav.getframerate()==44100 and wav.getnframes()==m['frames']
            if any(wav.readframes(m['frames'])): audible.append(i)
    expected=${expectedTracks?JSON.stringify(expectedTracks):'None'}
    if expected is None:
        assert len(audible)>=6
    else:
        assert audible==expected, audible
        assert all(b'"pcm"' not in z.read(name) for name in m['extras']+['manifest.json'])
    print(len(files),'stems,',len(audible),'audible,',len(midi.notes),'MIDI attacks')`],
    {input:data,cwd:path.join(__dirname,'..')}).toString().trim()
}

async function test(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',
    headless:true,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1250,height:950}})
    page.setDefaultTimeout(20000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('dialog',d=>d.accept())
    await page.addInitScript(()=>{
      const port={state:'connected',connection:'closed',open(){this.connection='open'},close(){this.connection='closed'}}
      const input={...port,id:'a',name:'Fake receive',addEventListener(_,fn){this.handler=fn},
        removeEventListener(){this.handler=null}}
      const output={...port,id:'b',name:'Fake transmit',clear(){},send(data,time){
        testWire.messages++;if(time)input.handler({data,timeStamp:time+7})
      }}
      window.testWire={messages:0,permissions:0}
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async ({sysex})=>{
        if(sysex!==false)throw Error('Unexpected SysEx')
        testWire.permissions++
        return {inputs:new Map([['a',input]]),outputs:new Map([['b',output]])}
      }})
    })
    const click=s=>page.click(s),ev=fn=>page.evaluate(fn)
    const download=async selector=>{
      const task=page.waitForEvent('download')
      await click(selector)
      return fs.readFileSync(await (await task).path())
    }
    const location=process.argv[2]||path.resolve(__dirname,'../studio.html')
    await page.goto(location.startsWith('https://')?location:pathToFileURL(path.resolve(location)).href)
    await ev(()=>{
      p=Score.make(true);p.chaining=true;p.chain='AABCAABC';p.name='Personal session'
      p.meta.notes='Private note';render()
    })
    const original=await ev(()=>p)
    await click('#midi')
    await click('#sequenceOptions summary')
    await page.selectOption('#smf','0');await page.selectOption('#ppq','960')
    await page.fill('#midiFirst','2');await page.fill('#midiLast','4')
    const seq=await download('#saveDaw')
    assert.equal(seq.readUInt16BE(8),0)
    assert.equal(seq.readUInt16BE(12),960)
    assert.equal(seq.includes('Private note'),false)
    await click('#diagnostic summary');await click('#probe')
    const local=JSON.parse(await download('#saveProbe'))
    assert.equal(local.path,'local-message-channel')
    assert.equal(local.matched,32)
    assert.deepEqual(await ev(()=>testWire),{messages:0,permissions:0})
    await click('#grant')
    await page.selectOption('#testPath','cable')
    await page.selectOption('#midiIn','a');await page.selectOption('#midiOut','b')
    await click('#probe')
    assert.equal(await ev(()=>testWire.messages),0)
    await click('#isolated');await click('#probe')
    const cable=JSON.parse(await download('#saveProbe'))
    assert.equal(cable.delayMs.median,7);assert.equal(cable.complete,true)
    assert.equal(await ev(()=>testWire.messages),32)
    assert.equal(JSON.stringify(cable).includes('Fake'),false)
    await click('#io .close')
    await click('#bounce')
    await page.selectOption('#source','groups')
    await page.fill('#firstBar','2');await page.fill('#lastBar','6')
    await click('#renderAudio')
    await click('#cancelAudio')
    await page.waitForFunction(()=>!document.getElementById('renderAudio').disabled)
    assert.equal(await page.locator('#files a').count(),0)
    for(const [mode,count,from,to] of [['groups',6,2,6],['parts',23,2,2]]){
      await page.selectOption('#source',mode)
      await page.fill('#firstBar',String(from));await page.fill('#lastBar',String(to))
      await click('#renderAudio')
      await page.waitForSelector('#files a',{timeout:60000})
      console.log(checkZip(await download('#files a'),count,from,to))
    }
    await click('#outputs .close')
    assert.deepEqual(await ev(()=>p),original)
    // Keep a sampled snare in the note sequence but turn its clip gain down to
    // zero. The snare stem must stay silent even though the notes are present.
    for(const gain of [88,0]){
      await page.evaluate(gain=>{
        p=Score.prism()
        p.bpm=120
        p.mix[13].sample.gain=gain
        render()
      },gain)
      await click('#bounce')
      await page.selectOption('#source','parts')
      await page.fill('#firstBar','1');await page.fill('#lastBar','1')
      await click('#renderAudio')
      await page.waitForSelector('#files a',{timeout:60000})
      const zip=await download('#files a')
      assert.ok(!zip.includes(await ev(()=>p.mix[12].sample.pcm)))
      console.log('Prism Circuit',gain,checkZip(zip,23,1,1,gain?[0,1,3,12,13,16]:[0,1,3,12,16]))
      await click('#outputs .close')
    }
    assert.deepEqual(errors,[])
    console.log('DAW range, software loopback, isolated cable mock, cancel and private field checks passed')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})

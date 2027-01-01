// The only input is an in-memory Web MIDI stand-in. Never enumerate real ports.
'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs/promises')
const assert=require('node:assert/strict')
const url=process.argv[2]||'docs/solo.html'
async function main(){
  const engine=process.argv.includes('--firefox')?firefox:chromium
  const bass=url.includes('bass.html'),keys=url.includes('keys-solo.html')
  const browser=await engine.launch({args:engine===chromium?['--mute-audio']:[]})
  try{
    const page=await browser.newPage({viewport:{width:1210,height:930},serviceWorkers:'block'})
    page.setDefaultTimeout(9000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,140))})
    await page.addInitScript(()=>{
      const access=new EventTarget()
      access.inputs=new Map()
      window.connect=id=>{
        const port=Object.assign(new EventTarget(),{id,name:'Test input',state:'connected',connection:'closed',
          async open(){this.connection='open'},async close(){this.connection='closed'}})
        access.inputs.set(id,port)
        access.dispatchEvent(new Event('statechange'))
        window.receive=(...data)=>port.dispatchEvent(Object.assign(new Event('midimessage'),{data}))
      }
      const old=[]
      window.stale=()=>old.forEach(send=>send(144,72,125))
      window.disconnect=()=>{old.push(receive);access.inputs.clear();access.dispatchEvent(new Event('statechange'))}
      connect('a')
      window.grants=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async opts=>{
        if(opts.sysex!==false)throw Error('Unexpected request')
        grants++;return access
      }})
      // Measure actual worklet output before the muted destination.
      window.peak=0
      const read=AnalyserNode.prototype.getFloatTimeDomainData
      AnalyserNode.prototype.getFloatTimeDomainData=function(data){
        read.call(this,data)
        window.peak=Math.max(peak,...data.map(Math.abs))
      }
      const connectNode=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(dest,...args){
        if(dest===this.context.destination){
          window.testContext=this.context
          const mute=this.context.createGain()
          mute.gain.value=0
          connectNode.call(mute,dest)
          return connectNode.call(this,mute,...args)
        }
        return connectNode.call(this,dest,...args)
      }
    })
    await page.goto(url.startsWith('https://')?url:pathToFileURL(url).href)
    const note=async name=>page.waitForFunction(n=>document.getElementById('pitch').textContent===n,name)
    const send=(...bytes)=>page.evaluate(b=>receive(...b),bytes)
    try{
      assert.equal(await page.locator('#keys button').count(),18)
      await page.keyboard.down('a');await note('A2')
      await page.waitForFunction(()=>peak>.01)
      if(keys){
        await page.keyboard.down('e');await page.keyboard.down('g');await note('A2 C3 E3')
        assert.equal(await page.locator('#keys .lit').count(),3)
        await page.keyboard.down('y');await note('C3 E3 F3')
        await page.keyboard.up('y');await note('A2 C3 E3')
      }
      if(process.env.SOLO_SCREENSHOT)await page.screenshot({path:process.env.SOLO_SCREENSHOT})
      if(keys){
        await page.keyboard.press('Digit2');await note('E3')
        await page.keyboard.press('Digit1');await note('A2 C3 E3')
        await page.keyboard.up('e');await page.keyboard.up('g')
      }
      await page.keyboard.down('s');await note(keys?'A2 B2':'B2')
      await page.keyboard.up('s');await note('A2');await page.keyboard.up('a');await note('—')
      const strip=await page.locator('#keys').boundingBox()
      await page.selectOption('#ribbon','wide')
      await page.mouse.move(strip.x+40,strip.y+40);await page.mouse.down()
      const low=await page.textContent('#pitch')
      await page.mouse.move(strip.x+strip.width-40,strip.y+40)
      assert.notEqual(await page.textContent('#pitch'),low)
      await page.mouse.up();await note('—')
      assert.equal(await page.evaluate(()=>grants),0)
      await page.click('#enable')
      await page.selectOption('#input','a')
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('MIDI ready'))
      await send(145,60,88);await note('—')
      await send(144,60,100);await note('C4')
      await send(224,127,127);await note('D4')
      await send(176,64,127);await send(144,60,0);await note('D4')
      await send(176,64,0);await note('—');await send(224,0,64)
      await send(176,74,127);assert.equal(await page.inputValue('#cutoff'),'100')
      await send(176,64,127);await send(144,50,90);await send(128,50,0);await note('D3')
      await page.selectOption('#channel','2');await note('—')
      await send(176,64,0);await send(144,50,90);await note('—')
      await send(145,52,90);await note('E3')
      await page.evaluate(()=>testContext.suspend())
      await page.waitForSelector('#resumeAudio:visible');await note('—')
      await send(145,55,90);await send(129,55,0);await note('—')
      await page.click('#resumeAudio');await page.waitForSelector('#resumeAudio',{state:'hidden'})
      await note('—');await send(145,60,90);await note('C4')
      await send(129,60,0);await note('—')
      await page.selectOption('#channel','1')
      if(keys){
        await send(176,40,127);assert.equal(await page.inputValue('#voice'),'poly ring')
        await send(176,40,0);await send(176,44,80);assert.equal(await page.inputValue('#cutoff'),'63')
        await send(144,60,90);await send(144,60,95);await send(128,60,0);await note('C4')
        await send(128,60,0);await note('—')
      }else if(bass){
        await send(153,36,110);await note('—')
        await send(176,43,64);await send(176,44,0);await send(176,45,127)
        for(const [i,v] of [[1,0],[2,-1200],[3,1200]])assert.equal(await page.inputValue('#pitch'+i),String(v))
        await page.keyboard.press('Digit1')
        assert.equal(await page.inputValue('#wave1'),'off')
        await page.click('#mute1')
        assert.equal(await page.inputValue('#wave1'),'saw')
      }else{
        await page.click('#dryMatch');assert.equal(await page.getAttribute('#dryMatch','aria-pressed'),'true')
        await page.click('#dryMatch');await send(153,36,110);await page.waitForSelector('#kick.lit')
      }
      await send(176,64,127);await send(144,57,95);await send(144,69,100)
      await send(128,69,0);await note(keys?'A3 A4':'A4')
      await page.evaluate(()=>disconnect());await note('—')
      await page.evaluate(()=>{connect('b');receive(144,69,80)})
      assert.equal(await page.inputValue('#input'),'')
      await note('—');await page.selectOption('#input','b')
      await send(144,69,80);await note('A4')
      await send(176,64,127);await send(144,72,80);await send(144,72,0);await note(keys?'A4 C5':'C5')
      await page.evaluate(()=>{disconnect();connect('c');stale()});await note('—')
      assert.equal(await page.inputValue('#input'),'')
      await page.selectOption('#input','c');await page.evaluate(()=>stale());await note('—')
      await send(144,69,90);await send(128,69,0);await note('—')
      await send(144,69,90);await page.click('#panic');await note('—')
      await page.selectOption('#preset',keys?'Silver bells':bass?'Open fifth':'Glass pluck')
      const [saved]=await Promise.all([page.waitForEvent('download'),page.click('#savePatch')])
      const bytes=await fs.readFile(await saved.path())
      assert.ok(!bytes.toString().includes('Test input'))
      await page.selectOption('#preset',keys?'Sunlit brass':bass?'Acid slide':'Rubber lead')
      const upload=buffer=>page.setInputFiles('#file',{name:'voice.json',mimeType:'application/json',buffer})
      await upload(bytes)
      if(keys)await page.waitForFunction(()=>document.getElementById('voice').value==='poly ring')
      else await page.waitForFunction(b=>b?document.getElementById('pitch2').value==='702':
        document.getElementById('mode').value==='1shot',bass)
      const other=require(bass?'./voice':'../bass/voice')
      await upload(Buffer.from(JSON.stringify(other.patchFile(other.defaults))))
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Invalid patch'))
      if(keys)assert.equal(await page.inputValue('#voice'),'poly ring')
      else assert.equal(await page.inputValue(bass?'#pitch2':'#wave'),bass?'702':'triangle')
      if(!bass&&!keys){
        const old=JSON.parse(bytes);old.format='monotribe-voice/1';delete old.patch.warmth
        await upload(Buffer.from(JSON.stringify(old)))
        await page.waitForFunction(()=>document.getElementById('warmth').value==='0')
        // Generate only isolated calibration signals in memory.
        const compare=require('./comparison')
        const wav=kind=>{
          const signal=compare.reference(kind),data=Buffer.alloc(44+2*signal.length)
          data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8)
          data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22)
          data.writeUInt32LE(48000,24);data.writeUInt32LE(96000,28);data.writeUInt16LE(2,32)
          data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(data.length-44,40)
          signal.forEach((sample,i)=>data.writeInt16LE(Math.round(32767*sample),44+2*i))
          return {name:'reference.wav',mimeType:'audio/wav',buffer:data}
        }
        await page.click('#compareUnits summary')
        for(const mode of ['rise','slide','peak']){
          await page.selectOption('#compareMode',mode)
          const fixture=wav(mode)
          await page.setInputFiles('#unitA',fixture);await page.setInputFiles('#unitB',fixture)
          await page.click('#compareTakes')
          await page.waitForFunction(()=>document.getElementById('compareResult').textContent.includes('B minus A  0'))
        }
        await page.click('#forgetTakes')
        assert.equal(await page.inputValue('#unitA'),'')
        assert.equal(await page.textContent('#compareResult'),'')
        await page.click('#compareUnits summary')
      }
      await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
      assert.ok(await page.isDisabled('#input'))
      for(const width of [320,390,740,980,1160]){
        await page.setViewportSize({width,height:950})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width)
        if(width===390&&process.env.SOLO_MOBILE)await page.screenshot({path:process.env.SOLO_MOBILE,fullPage:true})
      }
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({engine:engine.name(),version:browser.version(),peak:await page.evaluate(()=>peak),
        grants:await page.evaluate(()=>grants),wake:true,channelSwitch:true,instrument:keys?'keys':bass?'bass':'monotribe',synthetic:true,replacements:2,changedId:true,patchRoundTrip:true,viewports:5}))
    }catch(e){console.error(errors,await page.locator('#power,#pitch,#status').allTextContents());throw e}
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

// One-shot sample kits for the ten Beats lanes. File conversion stays on this device.
'use strict'
globalThis.StudioSamples=(()=>{
  const rate=22050,minimum=110,maxFile=8*1024*1024,maxKit=640*1024
  const format='volca-revival/kit-1'
  const cache=new WeakMap()
  const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&
    Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
  const gainOK=n=>Number.isInteger(n)&&n>=0&&n<=200
  function check(ok,message){if(!ok)throw Error(message)}
  const clamp=v=>Math.max(-1,Math.min(1,v))

  // Decode linear PCM or 32-bit floating point only. Bound channels, rate and
  // duration before allocating a waveform. Ignore all text and metadata chunks.
  function fromWave(raw){
    check(raw instanceof ArrayBuffer&&raw.byteLength<=maxFile,'Choose a WAV up to 8 MiB.')
    const v=new DataView(raw),size=v.byteLength
    const u32=i=>v.getUint32(i,true),u16=i=>v.getUint16(i,true)
    const id=i=>String.fromCharCode(...new Uint8Array(raw,i,4))
    check(size>=44&&id(0)==='RIFF'&&id(8)==='WAVE'&&u32(4)+8===size,'Expected a complete RIFF WAV file.')
    let fmt=0,pos=0,bytes=0
    for(let i=12;i<size;){
      check(i+8<=size,'Incomplete WAV header.')
      const tag=id(i),length=u32(i+4)
      i+=8
      check(i+length<=size,'Incomplete WAV chunk.')
      if(tag==='fmt '){
        check(!fmt&&length>=16,'Invalid WAV format.')
        fmt=i
      }else if(tag==='data'){
        check(!pos&&length>0,'Expected one audio data chunk.')
        pos=i;bytes=length
      }
      i+=length
      if(i<size)i+=length%2
    }
    check(fmt&&pos,'WAV format or audio missing.')
    const code=u16(fmt),channels=u16(fmt+2),hz=u32(fmt+4),step=u16(fmt+12),bits=u16(fmt+14)
    check((code===1&&[8,16,24,32].includes(bits))||(code===3&&bits===32),
      'Use PCM WAV (8, 16, 24 or 32 bits) or 32-bit float WAV.')
    check((channels===1||channels===2)&&hz>=8000&&hz<=96000,
      'Choose mono or stereo WAV at 8–96 kHz.')
    check(step===channels*bits/8&&bytes%step===0&&u32(fmt+8)===step*hz,'Inconsistent WAV frame size.')
    const frames=bytes/step,count=Math.round(frames*rate/hz)
    check(frames<=hz*10&&count>=minimum,'Choose a WAV between 5 ms and 10 seconds.')
    function read(i){
      if(code===3){
        const f=v.getFloat32(i,true)
        check(Number.isFinite(f),'Invalid floating point sample.')
        return clamp(f)
      }
      if(bits===8)return (v.getUint8(i)-128)/128
      if(bits===16)return v.getInt16(i,true)/32768
      if(bits===24)return (v.getInt8(i+2)*65536+u16(i))/8388608
      return v.getInt32(i,true)/2147483648
    }
    const mono=new Float32Array(frames)
    for(let i=0;i<frames;i++,pos+=step)
      mono[i]=channels===1?read(pos):(read(pos)+read(pos+bits/8))/2
    if(hz===rate)return mono

    // Windowed sinc resampling with a low-pass cutoff below the lower Nyquist.
    // Reuse kernels at 128 fractional phases to keep decoding short clips cheap.
    const samples=new Float32Array(count),cutoff=.93*Math.min(1,rate/hz)
    const radius=Math.ceil(10/cutoff),weights=[]
    for(let phase=0;phase<=128;phase++){
      const taps=[]
      for(let j=1-radius;j<=radius;j++){
        const x=j-phase/128,a=Math.PI*x*cutoff
        taps.push((a?Math.sin(a)/a:1)*(.5+.5*Math.cos(Math.PI*x/radius)))
      }
      weights.push(taps)
    }
    for(let i=0;i<count;i++){
      const at=i*hz/rate,base=Math.floor(at),taps=weights[Math.round((at-base)*128)]
      let sum=0,power=0
      for(let k=0;k<taps.length;k++){
        const index=base+1-radius+k
        if(index<0||index>=mono.length)continue
        sum+=taps[k]*mono[index];power+=taps[k]
      }
      samples[i]=clamp(sum/power)
    }
    return samples
  }

  // Crop before encoding. No original filename, paths, tags or unselected frames.
  function slice(samples,start,end,gain=100){
    check(samples instanceof Float32Array&&Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&
      end<=samples.length&&end-start>=minimum&&end-start<=rate,'Trim to 5–1,000 ms.')
    check(gainOK(gain),'Gain must be between 0 and 200%.')
    let binary=''
    for(let i=start;i<end;i++){
      const x=samples[i]
      check(Number.isFinite(x),'Invalid audio data.')
      const n=Math.min(32767,Math.round(clamp(x)*32768))
      binary+=String.fromCharCode(n&255,(n>>8)&255)
    }
    return {pcm:btoa(binary),gain}
  }
  function decode(sample){
    check(shape(sample,['gain','pcm'])&&gainOK(sample.gain)&&typeof sample.pcm==='string'&&
      sample.pcm.length<=rate*8/3,'Invalid sample.')
    const entry=cache.get(sample)
    if(entry?.pcm===sample.pcm)return entry
    const raw=atob(sample.pcm)
    check(raw.length%2===0&&raw.length>=minimum*2&&raw.length<=rate*2&&btoa(raw)===sample.pcm,
      'Invalid mono sample.')
    const data=new Float32Array(raw.length/2)
    for(let i=0;i<data.length;i++){
      const val=raw.charCodeAt(2*i)+raw.charCodeAt(2*i+1)*256
      data[i]=(val>=32768?val-65536:val)/32768
    }
    const item={pcm:sample.pcm,data}
    cache.set(sample,item)
    return item
  }
  function validate(sample){
    try{decode(sample);return true}catch{return false}
  }
  function duration(sample){return decode(sample).data.length/rate}
  function prepare(ctx,sample){
    const entry=decode(sample)
    if(!entry.buffer){
      const buffer=ctx.createBuffer(1,entry.data.length,rate)
      buffer.getChannelData(0).set(entry.data)
      entry.buffer=buffer
    }
    return entry.buffer
  }
  function play(ctx,destination,when,velocity,sample){
    check(Number.isFinite(when)&&when>=0&&Number.isFinite(velocity)&&velocity>=0&&velocity<=127,'Invalid hit.')
    const buffer=prepare(ctx,sample)
    const node=ctx.createBufferSource(),amp=ctx.createGain()
    node.buffer=buffer
    const length=buffer.length/rate,end=when+length
    const peak=.38*sample.gain/100*velocity/127
    amp.gain.setValueAtTime(0,when)
    amp.gain.linearRampToValueAtTime(peak,when+.0004)
    amp.gain.setValueAtTime(peak,end-Math.min(.003,length/3))
    amp.gain.linearRampToValueAtTime(0,end)
    node.connect(amp);amp.connect(destination)
    node.start(when);node.stop(end)
    return {node,end}
  }
  function copy(sample){
    if(sample===null)return null
    check(validate(sample),'Invalid sample in kit. Current sounds unchanged.')
    return {pcm:sample.pcm,gain:sample.gain}
  }
  function pack(score){
    const slots=Array.from({length:10},(_,n)=>copy(score.mix[12+n].sample??null))
    check(slots.some(Boolean),'Apply a sample before saving a kit.')
    return {format,slots}
  }
  function unpack(kit){
    check(shape(kit,['format','slots'])&&kit.format===format&&Array.isArray(kit.slots)&&
      kit.slots.length===10&&kit.slots.some(Boolean),'Expected a Studio kit with ten slots.')
    return Array.from(kit.slots,copy)
  }
  const waveform=sample=>decode(sample).data.slice()
  return Object.freeze({rate,maxFile,maxKit,fromWave,slice,validate,duration,prepare,play,pack,unpack,waveform})
})()

// Wire the editor after the main score, player and draft have initialized.
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
  const samples=StudioSamples,dialog=$('kitDialog')
  dialog.setAttribute('aria-labelledby','kitHeading')
  dialog.innerHTML=`
    <button id="kitClose" class="close">Close</button>
    <h2 id="kitHeading">Sample kit</h2>
    <p>Choose a Beats part. Load a WAV and keep up to one second for each hit.</p>
    <div id="kitSlots" role="group" aria-label="Beats parts"></div>
    <div class="kitTools">
      <strong id="kitName"></strong>
      <button id="kitLoad">Load WAV…</button>
      <button id="kitRemove">Remove</button>
      <input hidden id="kitWaveFile" type="file" accept=".wav,audio/wav">
    </div>
    <div class="kitScope">
      <canvas id="kitPreview" width="1280" height="180" aria-hidden="true"></canvas>
      <span id="kitEmpty">No sample · uses the lane’s synth</span>
    </div>
    <div class="kitKnobs">
      <label>Start <output id="kitIn" for="kitStart"></output><input type="range" id="kitStart" min="0" step="1" aria-label="Start in milliseconds"></label>
      <label>End <output id="kitOut" for="kitEnd"></output><input type="range" id="kitEnd" min="5" step="1" aria-label="End in milliseconds"></label>
      <label>Gain <output id="kitLevel" for="kitGain"></output><input type="range" id="kitGain" min="0" max="200" step="1" aria-label="Sample gain in percent"></label>
    </div>
    <div class="kitTools">
      <button id="kitListen">Audition</button><span id="kitDuration"></span>
      <button id="kitApply" class="light">Apply kit</button>
    </div>
    <p id="kitStatus" role="status"></p>
    <div class="kitTools kitFiles">
      <button id="kitImport">Open kit…</button>
      <button id="kitExport">Save kit with audio</button>
      <input hidden id="kitFile" type="file" accept=".json">
      <span id="kitSummary"></span>
    </div>
    <p>Apply stores only the selected audio in the song and local draft. Save kit includes the applied sounds and gain, without filenames or patterns. WAV input · mono or stereo · up to 8 MiB and 10 seconds.</p>`
  const buttons=[],status=text=>$('kitStatus').textContent=text
  const busy=()=>playing||recordPending||recorder?.active||$('play').disabled
  const controls=['kitStart','kitEnd','kitGain']
  let index=0,slots=[],pending=false,reading=false,generation=0,preview=null
  const count=()=>slots.filter(Boolean).length
  function stop(){
    generation++
    if(preview){
      preview.stop()
      preview.disconnect()
      preview=null
    }
    $('kitListen').textContent='Audition'
  }
  function edit(sample){
    if(!sample)return null
    const data=samples.waveform(sample)
    return {data,start:0,end:Math.ceil(data.length*1000/samples.rate),gain:sample.gain}
  }
  function bounds(slot){
    const start=Math.min(slot.data.length-110,Math.round(slot.start*samples.rate/1000))
    return [start,Math.min(start+samples.rate,slot.data.length,Math.round(slot.end*samples.rate/1000))]
  }
  const cropped=slot=>samples.slice(slot.data,...bounds(slot),slot.gain)
  function scope(slot){
    const canvas=$('kitPreview'),g=canvas.getContext('2d')
    const w=canvas.width,h=canvas.height
    g.clearRect(0,0,w,h)
    $('kitEmpty').hidden=!!slot
    if(!slot)return
    const [begin,end]=bounds(slot),data=slot.data
    const x=begin*w/data.length,y=end*w/data.length
    g.fillStyle='#203b36';g.fillRect(x,0,y-x,h)
    for(let j=0;j<w;j++){
      const a=Math.floor(j*data.length/w),b=Math.ceil((j+1)*data.length/w)
      let low=0,high=0
      for(let n=a;n<b;n++){low=Math.min(low,data[n]);high=Math.max(high,data[n])}
      g.fillStyle=j>=x&&j<y?'#79dec3':'#626b78'
      g.fillRect(j,h*(.5-.47*high),1,Math.max(2,h*.47*(high-low)))
    }
    g.fillStyle='#ff9568'
    g.fillRect(x,0,3,h);g.fillRect(y-3,0,3,h)
  }
  function draw(){
    const slot=slots[index]
    buttons.forEach((button,n)=>{
      pressed(button,n===index)
      button.disabled=reading
      button.querySelector('small').textContent=slots[n]?'Sample':'Synth'
    })
    $('kitName').textContent=fmt(index+1)+' · '+S.tracks[12+index].label
    $('kitSummary').textContent=count()+' / 10 samples'
    $('kitApply').disabled=reading||!pending
    $('kitExport').disabled=reading||pending||!count()
    $('kitImport').disabled=$('kitLoad').disabled=reading
    for(const id of [...controls,'kitRemove','kitListen'])$(id).disabled=reading||!slot
    scope(slot)
    $('kitIn').textContent=slot?slot.start+' ms':'—'
    $('kitOut').textContent=slot?slot.end+' ms':'—'
    $('kitLevel').textContent=slot?slot.gain+'%':'—'
    $('kitDuration').textContent=slot?(slot.end-slot.start)+' ms':''
    const total=slot?Math.ceil(slot.data.length*1000/samples.rate):1000
    $('kitStart').max=total-5;$('kitEnd').max=total
    $('kitStart').value=slot?.start??0;$('kitEnd').value=slot?.end??total
    $('kitGain').value=slot?.gain??100
  }
  function discard(){
    return !pending||confirm('Discard the unapplied kit edits?')
  }
  function reset(){
    stop();slots=[];pending=false;reading=false
    scope(null)
  }
  function select(n){
    stop()
    index=n
    status(pending?'Preview the new sounds, then apply to all scenes.':'Audition uses the master level and sends no MIDI.')
    draw()
  }
  for(let n=0;n<10;n++){
    const b=add($('kitSlots'),'button',null,S.tracks[12+n].label)
    add(b,'small')
    b.dataset.slot=n
    b.onclick=()=>select(n)
    buttons.push(b)
  }
  $('kit').onclick=()=>{
    if(busy())return message('Stop playback and recording before editing samples.')
    reset()
    slots=p.mix.slice(12,22).map(m=>edit(m.sample))
    select(part>=12&&part<22?part-12:0)
    dialog.showModal()
  }
  $('kitClose').onclick=()=>{if(discard())dialog.close()}
  dialog.addEventListener('cancel',e=>{if(!discard())e.preventDefault()})
  dialog.addEventListener('close',reset)
  $('kitLoad').onclick=()=>$('kitWaveFile').click()
  $('kitImport').onclick=()=>$('kitFile').click()
  async function read(input,kit){
    const file=input.files[0]
    input.value=''
    if(!file||reading||!dialog.open)return
    if(kit&&!discard())return
    stop()
    const token=generation
    reading=true
    draw();status('Reading file…')
    try{
      if(file.size>(kit?samples.maxKit:samples.maxFile))
        throw Error(kit?'Kit exceeds 640 KiB.':'Choose a WAV up to 8 MiB.')
      const fileData=kit?await file.text():await file.arrayBuffer()
      if(token!==generation||!dialog.open)return
      if(kit){
        slots=samples.unpack(JSON.parse(fileData)).map(edit)
        index=slots.findIndex(Boolean)
        status('Apply to replace the kit. Empty slots remove previous samples.')
      }else{
        const data=samples.fromWave(fileData)
        slots[index]={data,start:0,end:Math.min(1000,Math.ceil(data.length*1000/samples.rate)),gain:100}
        status('Source · '+Math.ceil(data.length*1000/samples.rate)+' ms. Adjust the range, audition and apply.')
      }
      pending=true
    }catch(e){
      if(token===generation)status(e instanceof SyntaxError?'Invalid kit JSON. Keep the current sounds.':e.message)
    }finally{
      if(token===generation){reading=false;draw()}
    }
  }
  $('kitWaveFile').onchange=e=>read(e.target,false)
  $('kitFile').onchange=e=>read(e.target,true)
  for(const id of controls)$(id).oninput=()=>{
    const slot=slots[index]
    if(!slot||reading)return
    stop()
    const v=+$(id).value
    if(id==='kitStart'){
      slot.start=v
      slot.end=Math.max(v+5,Math.min(v+1000,slot.end))
    }else if(id==='kitEnd'){
      slot.end=v
      slot.start=Math.max(v-1000,Math.min(v-5,slot.start))
    }else slot.gain=v
    pending=true
    status('Apply keeps just the highlighted audio in the project.')
    draw()
  }
  $('kitListen').onclick=async()=>{
    if(preview)return stop()
    if(busy())return status('Stop playback and recording before auditioning.')
    if(!p.master)return status('Raise the master level before auditioning.')
    const slot=slots[index],token=++generation
    if(!slot||reading)return
    try{
      await audio()
      if(token!==generation||busy()||!dialog.open)return
      const master=ctx.createGain()
      master.gain.value=p.master/100
      master.connect(ctx.destination)
      preview=samples.play(ctx,master,ctx.currentTime+.024,100,cropped(slot)).node
      $('kitListen').textContent='Stop'
      preview.onended=()=>{
        master.disconnect()
        if(token===generation){preview=null;$('kitListen').textContent='Audition'}
      }
      status('Local preview · no MIDI or recording.')
    }catch(e){if(token===generation)status(e.message)}
  }
  $('kitRemove').onclick=()=>{
    stop()
    slots[index]=null;pending=true
    status('Apply to restore the lane’s built-in sound.')
    draw()
  }
  $('kitApply').onclick=()=>{
    if(!pending||reading)return
    if(busy())return status('Stop playback and recording before applying.')
    stop()
    try{
      const kit=slots.map(slot=>slot?cropped(slot):null)
      if(ctx)for(const sample of kit)if(sample)samples.prepare(ctx,sample)
      change(()=>kit.forEach((sample,n)=>{
        const mix=p.mix[12+n]
        if(sample){
          mix.sample=sample
          delete mix.voice
          delete mix.patch
        }else delete mix.sample
      }))
      slots=kit.map(edit)
      pending=false
      status('Applied to all scenes. Close the kit to use Undo.')
      draw()
    }catch(e){status(e.message)}
  }
  $('kitExport').onclick=()=>{
    if(!count()||pending||reading)return
    download('Studio.kit.json',samples.pack(p))
    status('Saved the applied clips and gain settings.')
  }
})

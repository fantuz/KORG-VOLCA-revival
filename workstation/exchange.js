'use strict'
// Additional DAW controls live in the existing two dialogs.
let testController=null,lastReport=null,exportController=null
for(let i=1;i<=16;i++)option('testChannel',i,i)
function resetCable(){
  const cable=$('testPath').value==='cable'
  $('isolated').checked=false
  $('cableSetup').hidden=!cable
  $('probe').textContent=cable?'Test selected cable':'Run local test'
}
for(const name of ['testPath','testChannel','midiIn','midiOut'])$(name).addEventListener('change',resetCable)
$('io').addEventListener('close',()=>{
  testController?.abort()
  $('testPath').value='local';resetCable()
})
$('cancelProbe').onclick=()=>testController?.abort()
$('saveProbe').onclick=()=>{if(lastReport)download('Studio-loopback.json',lastReport)}
$('probe').onclick=async()=>{
  const out=$('loopResult'), cable=$('testPath').value==='cable'
  if(testController)return
  $('saveProbe').hidden=true;lastReport=null
  if(playing||recorder?.active||recordPending||ports.input||ports.output){
    out.textContent='Stop the transport and disconnect live routing first.'
    return
  }
  const input=ports.access?.inputs.get($('midiIn').value)
  const output=ports.access?.outputs.get($('midiOut').value)
  if(cable&&(!input||!output||!$('isolated').checked)){
    out.textContent='Select both endpoints and confirm that the cable is isolated.'
    return
  }
  const args=cable?{input,output,channel:+$('testChannel').value}:{}
  const controls=['grant','connect','off','midiIn','midiOut','probe','testPath','testChannel','isolated','loadMidi']
  controls.forEach(id=>$(id).disabled=true)
  testController=new AbortController()
  $('cancelProbe').hidden=false
  out.textContent='Listening for 32 messages…'
  try{
    const r=await MidiLoop.run({...args,signal:testController.signal})
    const stats=r.delayMs
    out.textContent=(cable?'Selected ports':'Local software')+' · '+r.matched+'/'+r.sent+' returned · '+
      r.missing+' missing · '+r.duplicate+' duplicate · '+r.reordered+' reordered · '+r.foreign+' other. '+
      (stats?'Median '+stats.median+' ms · p95 '+stats.p95+' ms · jitter '+stats.jitter+' ms. ':'')+
      (r.gateErrorMs?'Mean gate error '+r.gateErrorMs.mean+' ms. ':'')+
      (cable?'Measured relative to scheduled sends.':'No MIDI device involved.')
    lastReport=r;$('saveProbe').hidden=false
  }catch(error){out.textContent=error.message}
  finally{
    testController=null
    controls.forEach(id=>$(id).disabled=false)
    $('cancelProbe').hidden=true
    $('isolated').checked=false
  }
}
const stemMode=()=>['groups','parts'].includes($('source').value)
const directAvailable=typeof window.showSaveFilePicker==='function'
$('saveBeatgrid').onclick=()=>{
  const out=$('gridResult')
  out.hidden=false
  try{
    const from=+$('firstBar').value,to=+$('lastBar').value,stems=stemMode()
    const data=StudioBeatgrid.exportGrid(p,from,to,stems)
    download('Studio-'+(stems?'stems':'mix')+'-'+from+'-'+to+'-beatgrid.json',data)
    out.textContent=data.count+' beats · bars '+from+'–'+to+
      '. In Beatgrid Studio open the matching WAV, then choose Import JSON.'
  }catch(error){out.textContent=error.message}
}
function renderLead(){return $('leadIn').value==='all'?'all':+$('leadIn').value}
function updateStemInfo(){
  const from=+$('firstBar').value,start=StudioMix.leadStart(from,renderLead())
  $('leadInfo').textContent=from>start?'Process from bar '+start+'. Audio files still start at bar '+from+'.':
    'Include earlier notes and effect tails without adding bars to the export.'
  $('gridResult').hidden=true
  const dry=stemMode()
  $('stemInfo').hidden=!dry;$('quickInfo').hidden=dry
  $('renderAudio').textContent=dry?'Create DAW ZIP':'Render audio'
  if(!dry)return
  $('diskChoice').hidden=!directAvailable
  try{
    const s=StudioStems.estimate(p,$('source').value,+$('firstBar').value,+$('lastBar').value)
    $('estimate').textContent=s.count+' tracks · '+s.seconds.toFixed(1)+' s each · '+
      (s.bytes/1048576).toFixed(1)+' MiB of audio'+(s.requiresStream?
        (directAvailable?' · direct saving required':' · choose fewer bars or use a browser with direct saving'):'')+
        (44+4*s.frames>300*1048576?' · LMMS session omitted above 300 MiB per WAV':'')
    if(s.requiresStream)$('directSave').checked=true
    $('directSave').disabled=s.requiresStream
  }catch(error){$('estimate').textContent=error.message}
}
for(const id of ['source','firstBar','lastBar','leadIn'])$(id).addEventListener('input',updateStemInfo)
$('cancelAudio').onclick=()=>exportController?.abort()
$('outputs').addEventListener('close',()=>exportController?.abort())
window.addEventListener('pagehide',()=>{testController?.abort();exportController?.abort()})
async function renderStems(){
  const progress=$('progress'),bar=$('renderProgress')
  if(exportController)return
  if(playing||ports.mode==='follow'){
    progress.textContent='Stop playback and disconnect external clock before a multitrack export.'
    return
  }
  const [from,to]=[+$('firstBar').value,+$('lastBar').value]
  const mode=$('source').value,snapshot=S.clone(p)
  const filename='Studio-'+mode+'-'+from+'-'+to+'.zip'
  const controls=['source','firstBar','lastBar','leadIn','renderAudio','directSave']
  exportController=new AbortController()
  const {signal}=exportController
  controls.forEach(id=>$(id).disabled=true)
  $('cancelAudio').hidden=false
  bar.hidden=false;bar.value=0
  try{
    const estimate=StudioStems.estimate(snapshot,mode,from,to)
    const direct=directAvailable&&($('directSave').checked||estimate.requiresStream)
    if(!direct&&estimate.requiresStream)throw Error('Choose a shorter range or a browser with direct saving.')
    progress.textContent=direct?'Choose where to save the ZIP.':'Preparing tracks…'
    let writable
    if(direct){
      const handle=await window.showSaveFilePicker({suggestedName:filename,
        types:[{description:'Studio DAW session',accept:{'application/zip':['.zip']}}]})
      signal.throwIfAborted()
      writable=await handle.createWritable()
    }
    while(renders.length)URL.revokeObjectURL(renders.pop())
    $('files').replaceChildren()
    const result=await StudioStems.render(snapshot,mode,from,to,{signal,writable,leadIn:renderLead(),
      onProgress({done,total,index,count,name}){
        bar.max=total;bar.value=done
        progress.textContent=index+' / '+count+' · '+name+' · '+Math.round(done*100/total)+'%'
      }})
    if(result){
      const link=add($('files'),'a',null,'Save DAW ZIP ↓')
      link.download=filename;link.href=URL.createObjectURL(result);renders.push(link.href)
    }
    progress.textContent=(result?'Ready. Save the ZIP below.':'ZIP saved to disk.')+' Extract it before opening a session.'
  }catch(e){progress.textContent=e.name==='AbortError'?'Export cancelled.':e.message}
  finally{
    exportController=null;bar.hidden=true
    $('cancelAudio').hidden=true
    controls.forEach(id=>$(id).disabled=false)
    updateStemInfo()
  }
}

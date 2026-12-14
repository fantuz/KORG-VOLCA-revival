// Offline comparison fixture for the original Volca FM and FM2. No device API.
'use strict'
const {writeFileSync}=require('node:fs')
const {createHash}=require('node:crypto')

const ppq=480
function delta(ticks){
  const bytes=[ticks&127]
  for(ticks>>=7;ticks;ticks>>=7)bytes.unshift(128|(ticks&127))
  return bytes
}

function reference(){
  // Format 0, 120 bpm, 4/4. The eighth bar is a silent release tail.
  const track=[0,0xff,0x51,3,0x07,0xa1,0x20,0,0xff,0x58,4,4,2,24,8]
  let tick=0
  function emit(beat,...bytes){
    track.push(...delta(beat*ppq-tick),...bytes)
    tick=beat*ppq
  }
  function play(beat,length,notes,velocities,zeroRelease=false){
    notes.forEach((n,i)=>emit(beat,0x90,n,velocities[i]))
    for(const n of notes)emit(beat+length,zeroRelease?0x90:0x80,n,0)
  }
  // Two 80-velocity control notes differ only in release encoding.
  play(0,1,[60],[32])
  play(2,1,[60],[80])
  play(4,1,[60],[120])
  play(6,1,[60],[80],true)
  const chord=[60,64,67,71,74,77]
  play(8,2,chord.slice(0,3),[32,80,120])
  play(12,2,chord.slice(0,3),[120,80,32])
  for(const [i,count] of [3,4,6].entries())
    play(16+i*4,2,chord.slice(0,count),Array(count).fill(80))
  emit(32,0xff,0x2f,0)
  const header=Buffer.alloc(22)
  header.write('MThd')
  header.writeUInt32BE(6,4)
  header.writeUInt16BE(1,10)
  header.writeUInt16BE(ppq,12)
  header.write('MTrk',14)
  header.writeUInt32BE(track.length,18)
  return Buffer.concat([header,Buffer.from(track)])
}

if(require.main===module){
  const args=process.argv.slice(2)
  try{
    if(args.length>1||args.length===1&&!/\.mid$/i.test(args[0]))
      throw Error('Usage: node fm/reference.cjs [new-path.mid]')
    const data=reference()
    if(args.length)writeFileSync(args[0],data,{flag:'wx'})
    console.log(args.length?'Created '+args[0]:'Dry run. Supply a new .mid path to save the file.')
    console.log(data.length+' bytes · SHA-256 '+createHash('sha256').update(data).digest('hex'))
  }catch(e){
    console.error(e.code==='EEXIST'?'File already exists. Choose a new path.':e.message)
    process.exitCode=1
  }
}
module.exports={reference}

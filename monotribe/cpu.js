// Small Thumb interpreter for firmware/tribe.s only. Its input comes from
// validated pad records. Project files can never supply instructions.
'use strict'
globalThis.TribeCPU = (() => {
  const codeBase=0x1000, end=0x1ffe, score=0x3000, stack=0x6000, trace=0x7000
  const parts=['synth','kick','snare','hat']
  const frameSize=88

  function scoreBytes(p,count,start) {
    const bytes=[['a','b','link','both'].indexOf(p.mode),count,start&255,start>>8]
    for (const unit of [p.a,p.b]) for (const part of parts) {
      for (const pad of unit[part]) {
        if (part==='synth')
          bytes.push(+pad.active,pad.note??255,pad.half??255,pad.gate,+pad.tie,pad.volume,0,0)
        else bytes.push(+pad.active,pad.level,pad.half,pad.roll,0,0,0,0)
      }
    }
    return bytes
  }

  // Only the instructions, operand forms and conditions the little program
  // uses. No peripherals, privilege levels or hardware cycle timing.
  function execute(words,input,n,width=frameSize) {
    const r=new Uint32Array(16), mem=new Uint8Array(trace+8192), view=new DataView(mem.buffer)
    mem.fill(0xa5,0x5000)
    mem.set(input,score)
    r[13]=stack
    let pc=codeBase, zero=false, carry=false, steps=0
    function sub(x,y){
      zero=x===y
      carry=x>=y
      return x-y
    }
    function write(addr,value,width){
      if (!(addr>=0x5000 && addr+width<=0x5002 || addr>=stack-8 && addr+width<=stack ||
            addr>=trace && addr+width<=limit))
        throw Error('Unexpected virtual memory write')
      if(width===4) view.setUint32(addr,value,true)
      else if(width===2) view.setUint16(addr,value,true)
      else mem[addr]=value
    }
    const limit=trace+n*width
    while(pc!==end) {
      if (++steps>2000*n || pc<codeBase || pc>=codeBase+words.length*2)
        throw Error('Virtual sequencer did not stop')
      const offset=(pc-codeBase)/2, h=words[offset], next=pc+4
      pc+=2
      const d=h&7, a=(h>>3)&7, b=(h>>6)&7, t=(h>>8)&7, imm=h&255
      if(h>=0xe800){
        const w=words[offset+1], rn=h&15, rm=w&15, rd=(w>>8)&15, rt=w>>12
        const shift=((w>>10)&28)|((w>>6)&3)
        pc+=2
        if ((h&0xfbf0)===0xf240) // MOVW
          r[rd]=(rn<<12)|((h&0x400)<<1)|((w&0x7000)>>4)|(w&255)
        else if((h&0xfff0)===0xf890) r[rt]=mem[r[rn]+(w&4095)]
        else if((h&0xfff0)===0xf810) r[rt]=mem[r[rn]+r[rm]]
        else if((h&0xfff0)===0xf800) write(r[rn]+r[rm],r[rt],1)
        else if((h&0xfff0)===0xf880) write(r[rn]+(w&4095),r[rt],1)
        else if((h&0xfff0)===0xf8a0) write(r[rn]+(w&4095),r[rt],2)
        else if((h&0xfff0)===0xf3c0) r[rd]=(r[rn]>>>shift)&(2**((w&31)+1)-1) // UBFX
        else if(h===0xea4f && (w&48)===16) r[rd]=r[rm]>>>shift
        else if((h&0xfff0)===0xea40) r[rd]=r[rn]|(r[rm]<<shift)
        else if((h&0xfff0)===0xf000) r[rd]=r[rn]&(w&255)
        else if((h&0xfff0)===0xf100) r[rd]=r[rn]+(w&255)
        else if((h&0xfff0)===0xeb00) r[rd]=r[rn]+(r[rm]<<shift)
        else if((h&0xfff0)===0xf1b0){
          const v=sub(r[rn],w&255)
          if(rd!==15) r[rd]=v
        }
        else if((h&0xfff0)===0xfbb0) r[rd]=Math.floor(r[rn]/r[rm])
        else if((h&0xfff0)===0xfb00) {
          const product=Math.imul(r[rn],r[rm])
          r[rd]=(w&16)?r[rt]-product:product
        }
        else if(h===0xf47f && (w&0xf800)===0xa800) { // BNE.W within previous 4 KiB
          if(!zero) pc=next+(w&2047)*2-4096
        }
        else throw Error('Unsupported wide Thumb instruction at '+(next-4).toString(16))
      } else if((h&0xf800)===0x0800) r[d]=r[a]>>>(h>>6&31)
      else if((h&0xfe00)===0x1800) r[d]=r[a]+r[b]
      else if((h&0xfe00)===0x1a00) r[d]=sub(r[a],r[b])
      else if((h&0xfe00)===0x1c00) r[d]=r[a]+b
      else if((h&0xf800)===0x2000) r[t]=imm
      else if((h&0xf800)===0x2800) sub(r[t],imm)
      else if((h&0xf800)===0x3000) r[t]+=imm
      else if((h&0xf800)===0x3800) r[t]=sub(r[t],imm)
      else if((h&0xffc0)===0x4280) sub(r[d],r[a])
      else if((h&0xff00)===0x4400) r[d|((h>>4)&8)]+=r[(h>>3)&15]
      else if((h&0xff00)===0x4600) r[d|((h>>4)&8)]=r[(h>>3)&15]
      else if(h===0x4700) pc=r[0]&~1
      else if((h&0xfe00)===0x5000) write(r[a]+r[b],r[d],4)
      else if((h&0xfe00)===0x5400) write(r[a]+r[b],r[d],1)
      else if((h&0xf800)===0x7000) write(r[a]+((h>>6)&31),r[d],1)
      else if((h&0xf800)===0x7800) r[d]=mem[r[a]+((h>>6)&31)]
      else if((h&0xf800)===0x8000) write(r[a]+((h>>6)&31)*2,r[d],2)
      else if((h&0xf800)===0x8800) r[d]=view.getUint16(r[a]+((h>>6)&31)*2,true)
      else if(h===0xb430){ // PUSH {r4,r5}
        r[13]-=8
        write(r[13],r[4],4)
        write(r[13]+4,r[5],4)
      } else if(h===0xbc30){
        r[4]=view.getUint32(r[13],true)
        r[5]=view.getUint32(r[13]+4,true)
        r[13]+=8
      } else if((h&0xf000)===0xd000) {
        const cond=(h>>8)&15
        if(cond!==0 && cond!==1 && cond!==3) throw Error('Unknown branch condition')
        if(cond===0?zero:cond===1?!zero:!carry) pc=next+((imm<<24)>>23)
      } else if((h&0xf800)===0xe000) pc=next+((h<<21)>>20)
      else throw Error('Unsupported Thumb instruction at '+(next-4).toString(16))
    }
    if(r[13]!==stack || r[6]!==limit || r[7]!==input[2]+256*input[3]+input[1])
      throw Error('Unexpected virtual stop state')
    return {mem,steps}
  }

  function decode(mem,i,index) {
    const row=mem.subarray(trace+frameSize*i,trace+frameSize*(i+1))
    const pads={}, notes=[], hits=[]
    for (let k=0;k<4;k++) pads[parts[k]]=row[4+k]
    for (let k=0;k<2;k++){
      const pitch=row[8+k]
      if(pitch!==255) notes.push({tick:k*12,pitch,gate:row[10],tie:k===0&&!!row[11]})
    }
    for(let tick=0;tick<24;tick++) for(let k=1;k<=3;k++){
      const level=row[16+24*(k-1)+tick]
      if(level) hits.push({tick,part:parts[k],level})
    }
    return {index,unit:'ab'[row[0]],local:row[2]+256*row[3],pads,volume:row[1],notes,hits}
  }

  function run(words,project,count,start=0) {
    TribePanel.validate(project)
    if(!Number.isInteger(count)||count<1||count>32||!Number.isInteger(start)||start<0||start+count>65536)
      throw RangeError('Invalid virtual take')
    const stride=project.mode==='both'?2:1
    const {mem,steps}=execute(words,scoreBytes(project,count,start),count*stride)
    const frames=Array.from({length:count*stride},(_,i)=>decode(mem,i,start+Math.floor(i/stride)))
    return {frames,steps}
  }
  // Each 4-byte input cell starts a fresh note, changes pitch, or stays
  // empty. The program expands the gate and returns one state per tick.
  function ribbon(words,events) {
    const input=new Uint8Array(4+192*4)
    input[1]=192
    for(const {at,pitch,gate,tie} of events)
      input.set([pitch&255,pitch>>8,gate,tie?2:1],4+4*at)
    const {mem,steps}=execute(words,input,192,4)
    const ticks=Array.from({length:192},(_,i)=>{
      const at=trace+4*i
      return [mem[at]+256*mem[at+1],mem[at+2],mem[at+3]]
    })
    return {ticks,steps}
  }
  return {run,ribbon}
})()
if (typeof module==='object' && module.exports) module.exports=globalThis.TribeCPU

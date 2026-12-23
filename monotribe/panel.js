// Deterministic browser counterpart to panel.py. No clock or device access.
'use strict'
globalThis.TribePanel = (() => {
  const drums = ['kick','snare','hat']
  const parts = ['synth',...drums]
  const int = (n,min,max) => Number.isInteger(n) && n>=min && n<=max
  const pitch = n => n===null || int(n,0,127)
  function keys(obj, names) {
    return obj !== null && typeof obj==='object' && !Array.isArray(obj) &&
      Object.keys(obj).length===names.length && names.every(k=>Object.hasOwn(obj,k))
  }
  function validate(p) {
    if (!keys(p,['format','mode','bpm','a','b']) || p.format!=='monotribe-panel/1' ||
        !int(p.bpm,40,240) || !['a','b','link','both'].includes(p.mode))
      throw Error('Choose a Monotribe panel JSON file.')
    for (const u of [p.a,p.b]) {
      if (!keys(u,['tone',...parts]) || !keys(u.tone,['wave','env','cutoff']) ||
          !['saw','square','triangle'].includes(u.tone.wave) ||
          !['decay','attack','gate'].includes(u.tone.env) || !int(u.tone.cutoff,100,10000))
        throw Error('Invalid unit or tone settings.')
      for (const part of parts) {
        const row = u[part]
        if (!Array.isArray(row) || row.length!==8) throw Error('Expected eight pads per part.')
        for (const pad of row) {
          const valid = part==='synth' ?
            keys(pad,['active','note','half','tie','gate','volume']) && pitch(pad.note) &&
            pitch(pad.half) && typeof pad.tie==='boolean' && int(pad.gate,1,24) && int(pad.volume,0,127) :
            keys(pad,['active','level','half','roll']) && int(pad.level,0,127) &&
            int(pad.half,0,127) && int(pad.roll,1,4)
          if (!valid || typeof pad.active!=='boolean') throw Error('Invalid '+part+' pad.')
        }
        if (!row.some(x=>x.active)) throw Error('Keep at least one active pad in each part.')
      }
    }
    return p
  }

  function cycle(p) {
    validate(p)
    const gcd=(a,b)=>b ? gcd(b,a%b) : a
    let n=p.mode==='link'?8:1
    for (const key of ['a','b']) {
      if (key!==p.mode && ['a','b'].includes(p.mode)) continue
      for (const part of parts) {
        const length=p[key][part].filter(s=>s.active).length
        n=n/gcd(n,length)*length
      }
    }
    return p.mode==='link'?2*n:n
  }

  function render(p,count,start=0) {
    validate(p)
    if (!int(count,0,65536) || !int(start,0,Number.MAX_SAFE_INTEGER-count))
      throw RangeError('Invalid position range')
    const frames=[], held={a:null,b:null}
    for (let index=start;index<start+count;index++) {
      const link=p.mode==='link'
      const local=link?Math.floor(index/16)*8+index%8:index
      const who=link?(index%16<8?'a':'b'):p.mode
      if (link && index%8===0) held[who]=null
      for (const unit of who==='both'?['a','b']:[who]) {
        const u=p[unit], pads={}, notes=[], hits=[]
        for (const part of parts) {
          const active=u[part].map((pad,i)=>pad.active?i+1:0).filter(Boolean)
          pads[part]=active[local%active.length]
        }
        const s=u.synth[pads.synth-1]
        const gate=s.half===null?s.gate:Math.min(s.gate,12)
        if (s.note!==null) notes.push({tick:0,pitch:s.note,gate,tie:s.tie&&held[unit]===s.note})
        if (s.half!==null) notes.push({tick:12,pitch:s.half,gate,tie:false})
        const last=notes.at(-1)
        held[unit]=last && last.tick+gate===24?last.pitch:null
        for (let tick=0;tick<24;tick++) {
          for (const part of drums) {
            const pad=u[part][pads[part]-1], level=tick<12?pad.level:pad.half
            if (level && tick%(12/pad.roll)===0) hits.push({tick,part,level})
          }
        }
        frames.push({index,unit,local,pads,volume:s.volume,notes,hits})
      }
    }
    return frames
  }
  return {parts,validate,cycle,render}
})()
if (typeof module==='object' && module.exports) module.exports=globalThis.TribePanel

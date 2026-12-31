// Reconstruct the virtual destination separately from the archive decoder.
// Only verified values cross the boundary back into the editor.
'use strict'
globalThis.RecoveryTransaction=(()=>{
  const R=RecoveryRig
  const boundaries=[...R.profiles.map(([id])=>id),'song','records','activation']
  class Interrupted extends Error {
    constructor(step){
      super('Virtual restore interrupted after '+step+'.')
      this.step=step
    }
  }
  function check(ok,what){
    if(!ok)throw Error('Virtual readback mismatch · '+what+'.')
  }
  function same(a,b){
    if(a===b)return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
    if(Array.isArray(a)&&a.length!==b.length)return false
    const keys=Object.keys(a)
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
  }
  // A project is parsed when it enters the editor. Compare values there, including
  // shortened lanes, sample bytes and the private records retained by a v1 import.
  function assertWorkspace({song,units,records},expected,priorRecords){
    check(same(song,R.project(expected.studio)),'Studio song')
    check(same(units,expected.units),'instrument set')
    check(same(records,expected.preservation??priorRecords),'private records')
  }
  async function readback(state,expected,pin){
    // Re-read the actual destination, including the original spelling of the song.
    // Do not calculate the digest from the input buffer or the decoded source.
    const raw=JSON.stringify(state)
    check(typeof raw==='string','missing set')
    const data=R.bytes(raw)
    check(data.length<=R.limit,'size')
    const copy=JSON.parse(raw)
    for(const [id,label] of R.profiles)check(same(copy.units?.[id],expected.units[id]),label)
    check(copy.studio===expected.studio,'Studio file')
    check(same(copy.preservation,expected.preservation),'private records')
    const digest=await R.hash(data)
    check(digest===pin.toLowerCase(),'destination SHA-256')
    check(same(state,expected),'destination changed')
    return copy
  }
  // A separate read-only entry point for checking a destination again later.
  async function verify(state,{data,pin},refs){
    const expected=await R.open(data,pin,refs)
    await readback(state,expected,pin)
    return true
  }
  async function write(slot,expected,pin,interrupt){
    const barrier=step=>{if(interrupt===step)throw new Interrupted(step)}
    // Preserve archive field order for byte-exact readback even when unit order
    // differs from the fixed write order. No source objects enter the destination.
    const blank=obj=>Object.fromEntries(Object.keys(obj).map(k=>[k,null]))
    const next=slot.pending=blank(expected)
    next.format=expected.format
    next.units=blank(expected.units)
    for(const [id] of R.profiles){
      next.units[id]=Score.clone(expected.units[id])
      barrier(id)
    }
    next.studio=expected.studio
    barrier('song')
    if(expected.preservation)next.preservation=Score.clone(expected.preservation)
    barrier('records')
    slot.active=await readback(next,expected,pin)
    slot.pending=null
    barrier('activation')
    return readback(slot.active,expected,pin)
  }
  async function stage({data,pin},refs,interrupt=''){
    if(interrupt!==''&&!boundaries.includes(interrupt))throw Error('Unknown interruption point.')
    const expected=await R.open(data,pin,refs)
    return write({},expected,pin,interrupt)
  }
  async function rehearse({data,pin},refs,baseline=null){
    const expected=await R.open(data,pin,refs)
    // A selection rehearsal starts from a checked, disposable copy of the
    // current workspace. The existing full-file drill uses a synthetic set.
    let original=baseline
    if(!original){
      const prior=R.fixture(refs)
      prior.format='revival-virtual-rig/2'
      prior.preservation=Preservation.empty()
      prior.preservation.manual.bass.note='Before rehearsal'
      prior.units.bass.config.clock=expected.units.bass.config.clock==='internal'?'external':'internal'
      original=await R.backup(prior,refs)
    }
    const previous=await R.open(original.data,original.pin,refs)
    const slot={active:await stage(original,refs),pending:null}
    let rollbacks=0
    for(const point of boundaries){
      try{
        await write(slot,expected,pin,point)
        throw Error('Missed interruption at '+point+'.')
      }catch(e){
        if(!(e instanceof Interrupted&&e.step===point))throw e
        if(point==='activation'){
          check(!slot.pending&&same(slot.active,expected),'activation')
        }else{
          check(slot.pending&&same(slot.active,previous),'partial write exposed')
        }
        // Discard the partial destination. Rebuild from a separately sealed
        // checkpoint even after activation, then verify the actual active slot.
        slot.pending=null
        slot.active=await stage(original,refs)
        await verify(slot.active,original,refs)
        rollbacks++
      }
    }
    const retry=await write(slot,expected,pin,'')
    check(same(retry,expected),'clean retry')
    return {interruptions:boundaries.length,rollbacks}
  }
  return Object.freeze({stage,verify,assertWorkspace,rehearse})
})()

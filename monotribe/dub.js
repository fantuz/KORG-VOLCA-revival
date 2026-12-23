// Overdub one complete eight-position turn of the selected pattern and unit.
// External and internal clocks supply absolute, unwrapped sixteenth positions.
'use strict'
globalThis.TribeDub=(()=>{
  const model=globalThis.TribePerformance??require('./performance.js')

  function next(set,unit,position){
    const order=set.chain?set.order:[set.selected]
    const mode=set.patterns[set.selected].panel.mode
    const begin=Math.ceil(position/8)
    for(let i=begin;i<begin+4*order.length;i++){
      const played=mode==='link'?(i%2?'b':'a'):mode
      if(order[Math.floor(i/4)%order.length]===set.selected && (played===unit||played==='both'))
        return i*8
    }
    return null
  }

  // If no gesture exists, take the eight pad positions actually heard as
  // the backing phrase. On a window boundary there is no incoming gate.
  function phrase(pattern,frames,unit,position){
    const track=pattern.flux[unit]
    if(track.events.length)return track.events
    const start=pattern.start+position%32
    const events=[]
    for(const f of frames){
      if(f.unit!==unit||f.index<start||f.index>=start+8)continue
      for(const n of f.notes){
        const at=24*(f.index-start)+n.tick
        events.push({at,pitch:Math.round(n.pitch*100),gate:n.gate,tie:at>0&&n.tie})
      }
    }
    return events
  }

  // Replace only covered ticks. Splitting an existing gate must cause a new
  // attack when the original phrase returns, even at an identical pitch.
  function merge(before,take){
    if(!take.length)return before
    const old=model.expand(before), punch=model.expand(take), result=[]
    let source=null
    for(let at=0;at<192;at++){
      const lane=punch[at][2]?punch:old
      const [pitch,,kind]=lane[at]
      if(!kind){source=null;continue}
      if(source===lane&&kind===3)result.at(-1).gate++
      else result.push({at,pitch,gate:1,tie:source===lane&&kind>=2})
      source=lane
    }
    return result
  }
  return {next,phrase,merge}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribeDub

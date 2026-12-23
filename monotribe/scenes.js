// A scene take stores the destination at each landed jump. Preserve the
// original slots, including repeated patterns, and advance naturally between.
'use strict'
globalThis.TribeScenes=(()=>{
  const model=globalThis.TribePerformance??require('./performance.js')
  const format='monotribe-scenes/1', limit=4096
  function check(ok){
    if(!ok)throw Error('Invalid scene take.')
  }
  function fields(row,names){
    check(row&&typeof row==='object'&&!Array.isArray(row)&&
      Object.keys(row).length===names.length&&names.every(k=>Object.hasOwn(row,k)))
  }
  function read(data){
    fields(data,['format','set','clock','steps','end','launches'])
    check(data.format===format)
    const {set,clock,steps,end,launches}=data
    check(['internal','midi'].includes(clock)&&Number.isInteger(steps)&&steps>0&&steps<=limit)
    check(end==='stop'||end==='limit'&&steps===limit||
      clock==='midi'&&['loss','disconnect'].includes(end))
    check(set?.chain===true&&set.order?.length>=2)
    model.validate(set)
    check(Array.isArray(launches)&&launches.length<=Math.floor((steps-1)/8))
    let last=0
    for(const event of launches){
      fields(event,['at','slot','grid'])
      const {at,slot,grid}=event
      check([8,32].includes(grid)&&Number.isInteger(at)&&at>last&&at<steps&&at%grid===0&&
        Number.isInteger(slot)&&slot>=0&&slot<set.order.length)
      last=at
    }
    return {format,set:model.read(set),clock,steps,end,launches:launches.map(e=>({...e}))}
  }
  function cursor(take,step){
    check(Number.isInteger(step)&&step>=0&&step<take.steps)
    let phase=0
    for(const cue of take.launches){
      if(cue.at>step)break
      phase=32*cue.slot-cue.at
    }
    return (step+phase)%(32*take.set.order.length)
  }
  function recording(clock){
    const launches=[]
    return {
      clock,
      get count(){return launches.length},
      land({at,slot,grid}){
        if(at<limit)launches.push({at,slot,grid})
      },
      finish(set,position,reason){
        const steps=Math.min(limit,Math.floor(position)+1)
        const end=position>=limit?'limit':reason
        return read({format,set,clock,steps,end,launches})
      }
    }
  }
  return {format,limit,read,cursor,recording}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribeScenes

// Timings are integer microseconds relative to the first accepted note.
// The resulting gates include pedal holds and voice stealing. Keep the
// physical release, raw velocity and CC log separately for comparison.
'use strict'
globalThis.FMCapture=(()=>{
  const format='studio-fm-take/1',cache=new WeakMap()
  const length=t=>Math.round(t.bars*240000000/t.bpm)
  const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
  const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
    Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k))
  function check(ok){if(!ok)throw Error('Invalid FM Solo take.')}
  function validate(t){
    check(shape(t,['format','bpm','bars','patch','follow','notes','controls','reason'])&&t.format===format)
    check(int(t.bpm,40,240)&&int(t.bars,1,8)&&typeof t.follow==='boolean'&&
      ['stop','limit','input','audio','capacity'].includes(t.reason))
    check(StudioSynth.validate('fm',t.patch)&&t.patch.operators.length===6)
    check(Array.isArray(t.notes)&&int(t.notes.length,1,1024)&&Array.isArray(t.controls)&&t.controls.length<=2048)
    const max=length(t)
    let last=0
    const active=[]
    for(const n of t.notes){
      check(shape(n,['at','up','end','note','raw','velocity','channel'])&&int(n.at,last,max-1)&&
        int(n.end,n.at+1,max)&&(n.up===null||int(n.up,n.at,n.end))&&int(n.note,0,127)&&
        int(n.raw,1,127)&&int(n.velocity,1,127)&&int(n.channel,0,16))
      while(active.length&&active[0]<=n.at)active.shift()
      check(active.length<3)
      active.push(n.end);active.sort((a,b)=>a-b);last=n.at
    }
    check(t.notes[0].at===0)
    last=0
    for(const c of t.controls){
      check(shape(c,['at','channel','cc','value'])&&int(c.at,last,max-1)&&int(c.channel,0,16)&&
        [41,64].includes(c.cc)&&int(c.value,0,127))
      last=c.at
    }
    return t
  }
  function recorder(save,now=()=>performance.now()){
    let t,start,last=0,grid
    // With scene backing convert the bar's tempo segments to the portable
    // sixteen-step FM format. Each backing loop occupies one take bar.
    const time=()=>{
      const ms=now()-start
      const us=grid?grid.tickAt(ms/1000)/grid.ticks*240000000/t.bpm:ms*1000
      return Math.max(last,Math.round(us))
    }
    function arm(bpm,bars,patch,follow,map=null){
      grid=map
      check(!t&&int(bpm,40,240)&&int(bars,1,8)&&StudioSynth.validate('fm',patch)&&patch.operators.length===6)
      start=null;last=0
      t={format,bpm,bars,patch:structuredClone(patch),follow,notes:[],controls:[],reason:'stop'}
    }
    function stop(reason='stop'){
      if(!t)return
      const done=t,end=start===null?0:Math.min(length(t),time())
      t=null;start=null
      if(!done.notes.length){save(null);return}
      for(const n of done.notes)if(n.end===null)n.end=Math.max(n.at+1,end)
      done.reason=end===length(done)?'limit':reason
      save(validate(done))
    }
    function down(note,raw,velocity,channel){
      if(!t)return null
      // A new strike can immediately follow a stolen voice on a coarse clock.
      const at=start===null?0:time()
      if(start===null)start=now()
      if(at>=length(t)||t.notes.length>=1024){stop('capacity');return null}
      const n={at,up:null,end:null,note,raw,velocity,channel}
      t.notes.push(n);last=at
      return n
    }
    function up(n){
      if(t&&n&&n.end===null&&n.up===null)n.up=Math.min(length(t),time())
    }
    function end(n){
      if(t&&n&&n.end===null)last=n.end=Math.min(length(t),Math.max(time(),n.at+1))
    }
    function control(channel,cc,value){
      if(!t)return
      const at=start===null?0:time()
      if(at>=length(t)||t.controls.length>=2048){stop('capacity');return}
      t.controls.push({at,channel,cc,value});last=at
    }
    function poll(){
      if(!t||start===null)return null
      const at=time()
      if(at>=length(t)){stop('limit');return null}
      return {count:t.notes.length,beat:1+Math.floor(at*4*t.bars/length(t))}
    }
    return {arm,stop,down,up,end,control,poll,get armed(){return !!t}}
  }
  function validateBank(p){
    check(Array.isArray(p.fmTakes)&&int(p.fmTakes.length,1,8))
    const used=new Set()
    for(const slot of p.fmTakes){
      check(shape(slot,['take','track','at'])&&int(slot.track,0,2))
      const t=validate(slot.take)
      check(int(slot.at,0,8-t.bars))
      for(let j=0;j<t.bars;j++){
        const key=slot.track*8+slot.at+j
        check(!used.has(key));used.add(key)
      }
    }
  }
  function slot(p,scene,i){
    return p.fmTakes?.find(e=>e.track===i&&e.at<=scene&&scene<e.at+e.take.bars)
  }
  function prepare(t){
    if(cache.has(t))return cache.get(t)
    const scale=t.bpm*96/60000000,parts=Array.from({length:t.bars},()=>({row:Score.empty(0),hits:[]}))
    for(const n of t.notes){
      const begin=Math.min(384*t.bars-1,Math.round(n.at*scale)),end=Math.max(begin+1,Math.round(n.end*scale))
      for(let bar=Math.floor(begin/384);bar<t.bars&&bar*384<end;bar++){
        const {row,hits}=parts[bar],at=Math.max(0,begin-384*bar),gate=Math.min(end-384*bar,384)-at
        hits.push({at,gate,note:n.note,velocity:n.velocity})
        const cell=row.steps[Math.floor(at/24)]
        if(cell.note===null)Object.assign(cell,{note:n.note,velocity:n.velocity,gate:Math.max(1,Math.min(6,Math.round(gate/4)))})
      }
    }
    cache.set(t,parts)
    return parts
  }
  function matches(row,reference){
    return row.length===16&&reference.steps.every((s,j)=>['note','velocity','gate','slide'].every(k=>s[k]===row.steps[j][k]))
  }
  function events(p,scene,i,n,limit,chase){
    const source=slot(p,scene,i)
    if(!source)return null
    const {row,hits}=prepare(source.take)[scene-source.at]
    if(!matches(p.scenes[scene][i],row))return null
    const result=[],tick=n%16*24
    for(const h of hits){
      if(h.at>=tick+24||h.at<tick&&(!chase||h.at+h.gate<=tick))continue
      const offset=Math.max(0,h.at-tick),gate=Math.min(h.at+h.gate-tick,(limit-n)*24)-offset
      if(gate>0)result.push({offset,gate,note:h.note,velocity:h.velocity})
    }
    return result
  }
  function place(song,t,track,at,extend=true,index=-1){
    validate(t)
    if(!int(track,0,2)||!int(at,0,8-t.bars))throw Error('Choose a Bass VCO and a scene range ending by H.')
    const p=Score.snapshot(song),list=p.fmTakes??=[]
    if(index!==-1&&!int(index,0,list.length-1))throw Error('Choose a stored take.')
    if(index===-1&&list.length>=8)throw Error('Eight FM takes stored. Remove one first.')
    if(list.some((s,j)=>j!==index&&s.track===track&&s.at<at+t.bars&&s.at+s.take.bars>at))
      throw Error('Another FM take occupies these scenes. Choose another VCO or start scene.')
    if(index!==-1)clearRows(p,list[index])
    list[index===-1?list.length:index]={take:Score.clone(t),track,at}
    const rows=prepare(t)
    for(let i=0;i<t.bars;i++)p.scenes[at+i][track]=Score.clone(rows[i].row)
    if(extend){
      const chain=p.chaining?p.chain:Score.letters[p.scene]
      const extra=Score.letters.slice(at,at+t.bars).split('').filter(s=>!chain.includes(s)).join('')
      if(extra){p.chain=chain+extra;p.chaining=true}
    }
    return Score.validate(p)
  }
  function clearRows(p,s){
    for(const [i,part] of prepare(s.take).entries()){
      const rows=p.scenes[s.at+i],row=rows[s.track]
      if(matches(row,part.row)&&row.locks.every(x=>x===null))rows[s.track]=Score.empty(s.track)
    }
  }
  function remove(song,index){
    const p=Score.snapshot(song)
    check(int(index,0,(p.fmTakes?.length??0)-1))
    clearRows(p,p.fmTakes[index])
    p.fmTakes.splice(index,1)
    if(!p.fmTakes.length)delete p.fmTakes
    return Score.validate(p)
  }
  return {format,validate,validateBank,length,recorder,slot,events,place,remove}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.FMCapture

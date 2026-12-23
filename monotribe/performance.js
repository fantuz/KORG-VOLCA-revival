// Project storage, deterministic gesture sampling and musical timelines.
// Saved sets contain musical data only. Instrument or browser IDs are never saved.
'use strict'
globalThis.TribePerformance=(()=>{
  const panel=globalThis.TribePanel ?? require('./panel.js')
  const ticks=192, format='monotribe-set/1'
  const copy=x=>JSON.parse(JSON.stringify(x))
  const defaults={resonance:0,drive:0,depth:0,hold:24,target:'filter',seed:1}
  const colors={lfo:'hold',drumModel:'classic',drumTune:0,drumDecay:100}
  const extended='monotribe-set/2'
  const current='monotribe-set/3', controllers=[1,7,11,74]
  const kitParts=['kick','snare','hat']
  const kit=()=>Object.fromEntries(kitParts.map(k=>[k,{level:100,tune:0,decay:100}]))
  function pattern(p) {
    return {panel:copy(p),start:0,analog:{a:{...defaults},b:{...defaults}},
            flux:{a:{on:false,events:[]},b:{on:false,events:[]}}}
  }
  function expect(test,label) {
    if(!test) throw Error('Invalid '+label+'.')
  }
  const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
  function fields(x,keys){
    expect(x && typeof x==='object' && !Array.isArray(x) &&
        Object.keys(x).length===keys.length && keys.every(k=>Object.hasOwn(x,k)),'project fields')
  }
  function ribbon(track){
    fields(track,['on','events'])
    expect(typeof track.on==='boolean' && Array.isArray(track.events) &&
      track.events.length<=ticks && (!track.on||track.events.length>0),'ribbon')
    let end=-1
    for (const e of track.events) {
      fields(e,['at','pitch','gate','tie'])
      expect(int(e.at,0,ticks-1) && e.at>=end && int(e.pitch,0,12700) &&
        int(e.gate,1,ticks-e.at) && typeof e.tie==='boolean' &&
        (!e.tie||e.at===end),'ribbon event')
      end=e.at+e.gate
    }
  }
  function validateControls(events){
    expect(Array.isArray(events)&&events.length<=ticks*controllers.length,'automation length')
    let key=-1
    for(const e of events){
      fields(e,['at','cc','value'])
      expect(int(e.at,0,ticks-1) && controllers.includes(e.cc) && int(e.value,0,127) &&
        e.at*128+e.cc>key,'controller point')
      key=e.at*128+e.cc
    }
  }
  function validate(s) {
    fields(s,['format','patterns','selected','chain','order'])
    const v3=s.format===current
    expect([format,extended,current].includes(s.format) && Array.isArray(s.patterns) && int(s.patterns.length,1,8) &&
      int(s.selected,0,s.patterns.length-1) && typeof s.chain==='boolean','set')
    expect(Array.isArray(s.order) && int(s.order.length,1,16) &&
      s.order.every(i=>int(i,0,s.patterns.length-1)),'chain order')
    for(const pat of s.patterns) {
      fields(pat,['panel','start','analog','flux',...(v3?['automation']:[])])
      if(v3)fields(pat.automation,['a','b'])
      panel.validate(pat.panel)
      expect(pat.panel.bpm===s.patterns[0].panel.bpm,'shared tempo')
      expect(int(pat.start,0,panel.cycle(pat.panel)-1) && pat.start%32===0,'loop position')
      fields(pat.flux,['a','b'])
      fields(pat.analog,['a','b'])
      for(const u of ['a','b']) {
        ribbon(pat.flux[u])
        const a=pat.analog[u]
        fields(a,[...Object.keys(defaults),...(s.format===format?[]:Object.keys(colors)),...(v3?['drums']:[])])
        if(v3){
          validateControls(pat.automation[u])
          fields(a.drums,kitParts)
          for(const key of kitParts){
            const drum=a.drums[key]
            fields(drum,['level','tune','decay'])
            expect(int(drum.level,0,150)&&int(drum.tune,-12,12)&&int(drum.decay,25,200),'drum voice')
          }
        }
        if(s.format!==format)expect(['hold','triangle','saw','square','sine'].includes(a.lfo) &&
          ['classic','analog'].includes(a.drumModel) && int(a.drumTune,-12,12) &&
          int(a.drumDecay,25,200),'LFO or drum controls')
        expect(['filter','pitch','both'].includes(a.target) && int(a.seed,1,65535) &&
          [1,2,3,4,6,8,12,24,48,96].includes(a.hold) &&
          ['resonance','drive','depth'].every(k=>int(a[k],0,100)),'analog controls')
      }
    }
    return s
  }
  function read(data) {
    if(data?.format==='monotribe-panel/1')
      return {format,selected:0,patterns:[pattern(panel.validate(data))],order:[0],chain:false}
    return copy(validate(data))
  }
  function save(set) {
    validate(set)
    const p=set.patterns[0].panel
    // Keep plain single-panel saves readable by the original simulator.
    return JSON.stringify(set)===JSON.stringify(read(p)) ? copy(p):copy(set)
  }
  function upgrade(s){
    const next=read(s)
    if(next.format!==format)return next
    next.format=extended
    for(const pattern of next.patterns)for(const u of ['a','b'])
      Object.assign(pattern.analog[u],colors)
    return validate(next)
  }
  function modern(s){
    const next=upgrade(s)
    if(next.format===current)return next
    next.format=current
    for(const pattern of next.patterns){
      pattern.automation={a:[],b:[]}
      for(const u of ['a','b'])pattern.analog[u].drums=kit()
    }
    return validate(next)
  }
  // At each turn the last value wraps to tick zero until a new point arrives.
  // The implied points are derived on playback and never written to a save.
  function automation(frames,pattern){
    if(!pattern.automation)return frames
    for(const unit of ['a','b']){
      const events=pattern.automation[unit]
      validateControls(events)
      if(!events.length)continue
      const turns=Array.from({length:8},()=>[])
      const initial=new Map()
      for(const {at,cc,value} of events){
        turns[Math.floor(at/24)].push({tick:at%24,cc,value})
        initial.set(cc,value)
      }
      for(const [cc,value] of initial)
        if(!turns[0].some(e=>!e.tick&&e.cc===cc))turns[0].push({tick:0,cc,value})
      turns[0].sort((a,b)=>a.tick-b.tick||a.cc-b.cc)
      for(const f of frames)if(f.unit===unit&&turns[f.local%8].length)
        f.controls=turns[f.local%8]
    }
    return frames
  }
  function lane(pattern,unit,cc,points){
    const merged=pattern.automation[unit].filter(p=>p.cc!==cc)
    for(const [at,value] of points)merged.push({at,cc,value})
    merged.sort((a,b)=>a.at-b.at||a.cc-b.cc)
    validateControls(merged)
    pattern.automation[unit]=merged
  }

  function record() {
    // A tap lasts at least one tick. Multiple moves within one tick coalesce.
    const events=[]
    let held=false, last=0
    function write(at,cents) {
      expect(int(at,last,ticks) && (cents===null || int(cents,0,12700)),'capture point')
      last=at
      const e=events.at(-1)
      if(held) e.gate=Math.max(1,at-e.at)
      if(cents===null || at===ticks) {held=false;return}
      if(e?.at===at){
        e.pitch=cents
        if(!held) e.tie=false
      }else if(!held || e.pitch!==cents) {
        events.push({at,gate:1,pitch:cents,tie:held})
      }
      held=true
    }
    return {write,finish(at){write(at,null);return copy(events)}}
  }

  // Independent gate expansion checks every tick, including silent ones.
  function expand(events) {
    const states=Array.from({length:ticks},()=>[0,0,0])
    for(const {at,pitch,gate,tie} of events)
      for(let i=0;i<gate;i++) states[at+i]=[pitch,gate-i,i?3:tie?2:1]
    return states
  }
  function overlay(frames,bank,states) {
    let previous=null
    for(const f of frames){
      if(f.unit!==bank) continue
      const base=f.local%8*24
      f.notes=[]
      for(let tick=0;tick<24;tick++){
        const [pitch,remaining,kind]=states[base+tick]
        if(!kind || tick && kind===3) continue
        const tie=kind!==1 && (tick>0 || previous===f.index-1)
        f.notes.push({tick,pitch:pitch/100,gate:Math.min(remaining,24-tick),tie,flux:true})
      }
      previous=f.index
    }
  }
  function checked(pattern,program) {
    const {panel:p,start,flux}=pattern
    const cpu=globalThis.TribeCPU
    const res=cpu.run(program.code,p,32,start)
    expect(JSON.stringify(res.frames)===JSON.stringify(panel.render(p,32,start)),'panel CPU trace')
    for(const bank of ['a','b']){
      const track=flux[bank]
      ribbon(track)
      if(!track.on)continue
      const run=cpu.ribbon(program.ribbon,track.events)
      expect(JSON.stringify(run.ticks)===JSON.stringify(expand(track.events)),'Flux CPU trace')
      res.steps+=run.steps
      overlay(res.frames,bank,run.ticks)
    }
    automation(res.frames,pattern)
    return res
  }
  // Independent, data-only version of Live's 32-position playback plan.
  // Only the selected pattern or the saved chain is rendered at a time.
  function sourcePlan(set,selection=null){
    validate(set)
    const order=selection===null?(set.chain?[...set.order]:[set.selected]):[selection]
    const loops=[]
    for(const key of new Set(order)){
      expect(int(key,0,set.patterns.length-1),'source pattern')
      const p=set.patterns[key]
      const frames=panel.render(p.panel,32,p.start)
      for(const unit of ['a','b'])if(p.flux[unit].on)
        overlay(frames,unit,expand(p.flux[unit].events))
      loops.push([key,{frames:automation(frames,p),patch:patch(p)}])
    }
    return {plan:{length:32,loops,order},bpm:set.patterns[0].panel.bpm,rate:44100}
  }
  function cycleLength(pattern){
    const p=pattern.panel, n=panel.cycle(p)
    if(p.mode==='link' || !['a','b'].some(u=>(pattern.flux[u].on||pattern.automation?.[u].length) && (p.mode==='both'||p.mode===u)))return n
    let length=n
    while(length%8)length+=n
    return length
  }
  function full(pattern){
    const frames=panel.render(pattern.panel,cycleLength(pattern))
    for(const u of ['a','b']) if(pattern.flux[u].on)
      overlay(frames,u,expand(pattern.flux[u].events))
    return automation(frames,pattern)
  }
  function chain(set,program) {
    validate(set)
    const loops=new Map()
    for(const i of set.order) if(!loops.has(i)) loops.set(i,checked(set.patterns[i],program))
    const frames=set.order.flatMap((i,n)=>loops.get(i).frames.map(f=>({...f,
      index:f.index-set.patterns[i].start+32*n})))
    return {loops,frames}
  }
  function patch(pattern) {
    const tone=u=>({...pattern.panel[u].tone,...pattern.analog[u]})
    return {a:tone('a'),b:tone('b')}
  }
  function order(text,n){
    const labels=text.trim().split(/[ ,]+/)
    if(labels.length>16 || !labels.every(k=>/^[1-8]$/.test(k) && +k<=n))
      throw Error('Enter up to 16 pattern numbers from 1 to '+n+'.')
    return labels.map(x=>Number(x)-1)
  }
  function demo(factory){
    const s=read(factory), first=s.patterns[0]
    first.analog.a={...defaults,drive:32,resonance:41,depth:42,hold:12,seed:309}
    first.flux.a={on:true,events:[
      {at:0,pitch:6000,gate:18,tie:false},{at:18,pitch:6055,gate:7,tie:true},
      {at:25,pitch:6275,gate:6,tie:true},{at:31,pitch:6300,gate:14,tie:true},
      {at:56,pitch:6700,gate:30,tie:false},{at:86,pitch:7032,gate:5,tie:true},
      {at:91,pitch:7100,gate:17,tie:true},{at:125,pitch:7200,gate:15,tie:false},
      {at:151,pitch:6700,gate:13,tie:false},{at:169,pitch:6300,gate:16,tie:false}
    ]}
    const next=copy(first)
    next.panel.mode='both'
    next.analog.a.target='both'
    next.analog.a.depth=12
    next.analog.b={...defaults,drive:41,resonance:31,depth:52,hold:8,seed:206}
    next.panel.b.snare[7].roll=4
    next.panel.a.hat[2].active=false
    next.panel.a.tone.wave='triangle'
    next.panel.b.tone.cutoff=750
    s.patterns.push(next)
    s.order=[0,1,0]
    s.chain=true
    return validate(s)
  }
  function liveDemo(factory){
    const s=upgrade(demo(factory))
    for(const [i,pat] of s.patterns.entries()){
      Object.assign(pat.analog.a,{lfo:i?'sine':'triangle',hold:i?24:12,drumModel:'analog',drumTune:-3,drumDecay:116})
      Object.assign(pat.analog.b,{drumModel:'analog',drumTune:3,drumDecay:75})
    }
    return s
  }
  function motionDemo(factory){
    const s=modern(liveDemo(factory))
    for(const [i,pat] of s.patterns.entries()){
      lane(pat,'a',74,Array.from({length:32},(_,n)=>[n*6,Math.round(76-39*Math.cos(n*Math.PI/16))]))
      lane(pat,'b',1,[[0,7],[24,21],[48,32],[96,16],[120,46],[144,63],[180,10]])
      Object.assign(pat.analog.a.drums.kick,{tune:i?2:-2,decay:115})
      Object.assign(pat.analog.a.drums.hat,{level:68,decay:60})
      Object.assign(pat.analog.b.drums.snare,{tune:-4,level:118})
    }
    return s
  }
  return {validate,read,save,upgrade,modern,colors,kit,controllers,lane,record,expand,checked,sourcePlan,chain,patch,order,cycleLength,full,demo,liveDemo,motionDemo}
})()
if(typeof module==='object' && module.exports) module.exports=globalThis.TribePerformance

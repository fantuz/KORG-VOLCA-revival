// Absolute seven-bit controller bindings. Shared by the Solo pages and each
// Rack strip. No device access, MIDI output, storage or network in this core.
'use strict'
globalThis.MidiDesk=(()=>{
  const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)
  const shape=(o,keys)=>plain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
  const seven=x=>Number.isInteger(x)&&x>=0&&x<=127
  const usable=k=>seven(k)&&k<120&&k!==64
  const short=x=>typeof x==='string'&&x.length<=120
  const fmLevels=Array.from({length:6},(_,i)=>'op'+(i+1))
  function spec(model,V){
    const beats=model==='beats',fm=model==='fm'
    const mapping=fm?{41:'velocity'}:beats?Object.fromEntries(V.controls.map((id,i)=>[40+i,id])):V.mapping
    const targets=fm?['velocity',...fmLevels]:Object.keys(V.defaults).filter(k=>k!=='ribbon'&&k!=='drums')
    const names={glide:'Portamento',rate:'LFO rate',depth:'LFO depth',filterLfo:'LFO cutoff',vcoEG:'VCO EG',
      amount:'VCF EG',pitch1:'Pitch 1',pitch2:'Pitch 2',pitch3:'Pitch 3',...V?.labels}
    if(beats){
      names.time='Stutter time';names.depth='Stutter depth'
      V.levels.forEach((id,i)=>names[id]=V.names[i]+' level')
    }
    if(fm)fmLevels.forEach((id,i)=>names[id]='Operator '+(i+1))
    const name=k=>names[k]||k[0].toUpperCase()+k.slice(1)
    const convert=(k,x)=>{
      if(k==='velocity')return Math.max(1,x)
      const items=V?.menus?.[k]
      if(items)return items[Math.floor(items.length*x/128)]
      return V?.convert?V.convert(k,x):Math.round(x*100/127)
    }
    // Map the actual patch value back to the nearest physical position.
    // Pitch is nonlinear on Bass. Switches use the whole selected interval.
    function position(k,value){
      const menu=V?.menus?.[k]
      if(menu)return Math.round((menu.indexOf(value)+.5)*128/menu.length-.5)
      let best=0,diff=Infinity
      for(let i=0;i<=127;i++){
        const d=Math.abs(convert(k,i)-value)
        if(d<diff){diff=d;best=i}
      }
      return best
    }
    function validate(p){
      if(!shape(p,['format','model','name','channel','port','pickup','bindings','unit','firmware','kit'])||
        p.format!=='studio-controller/1'||p.model!==model||![p.name,p.port,p.unit,p.firmware,p.kit].every(short)||
        typeof p.pickup!=='boolean'||!Number.isInteger(p.channel)||p.channel<(fm?0:1)||p.channel>16||
        (model==='monotribe'&&p.channel===10)||!plain(p.bindings)||
        Object.entries(p.bindings).some(([k,v])=>!usable(+k)||String(+k)!==k||!targets.includes(v)))
        throw Error('Invalid profile for '+model+'.')
      return {...p,bindings:{...p.bindings}}
    }
    return {mapping,targets,convert,position,name,validate}
  }
  function create(spec,read,write){
    let bindings={},pickup=false,armed=''
    const gates=new Map()
    function reset(){armed='';gates.clear()}
    function configure(next,soft){bindings={...next};pickup=soft;reset()}
    function arm(id){armed=spec.targets.includes(id)?id:''}
    function process(data,channel,ready=true){
      const [status,k,v]=data,ch=(status&15)+1
      if(data.length!==3||status>>4!==11||!seven(v)||(channel&&ch!==channel)||!ready)return
      if(k===121||k===120||k>=123){reset();return}
      if(!usable(k))return
      if(armed){
        const id=armed
        bindings[k]=id;reset()
        return {learned:k,label:'Learned '+spec.name(id)+' · move again'}
      }
      const id=bindings[k]||spec.mapping[k]
      if(!id)return
      const value=spec.convert(id,v)
      if(pickup){
        const key=ch*128+k,current=read(id)
        let gate=gates.get(key)
        if(!gate||current!==gate.value){
          gate={value:current,target:spec.position(id,current),open:false}
          gates.set(key,gate)
        }
        if(!gate.open){
          const delta=v-gate.target
          gate.open=value===current||Math.abs(delta)<=1||gate.last*delta<=0
          gate.last=delta
          if(!gate.open)return {label:spec.name(id)+' · pickup '+(delta<0?'↑ ':'↓ ')+gate.target}
        }
        gate.value=value
      }
      return {label:write(id,value,ch,v)===false?'Locked during recording':spec.name(id)}
    }
    return {reset,process,configure,arm,get armed(){return armed},get bindings(){return {...bindings}},get pickup(){return pickup}}
  }
  // Aggregate observations only. Never retain SysEx, MIDI IDs, event order,
  // wall-clock timestamps or a performance that could be replayed.
  function fingerprint(meta){
    const report={format:'studio-midi-observation/1',...meta,channels:{},clock:0,start:0,stop:0,continue:0,position:{count:0}}
    function add(data){
      const [s,k,v]=data
      if(data.length===1){
        const key={248:'clock',250:'start',251:'continue',252:'stop'}[s]
        if(key)report[key]++
        return
      }
      if(data.length===3&&s===242&&seven(k)&&seven(v)){
        const x=k+128*v,p=report.position
        p.count++;p.min=Math.min(p.min??x,x);p.max=Math.max(p.max??x,x)
        return
      }
      if(data.length!==3||!Number.isInteger(s)||![8,9,11,14].includes(s>>4)||!seven(k)||!seven(v))return
      const ch=(s&15)+1,row=report.channels[ch]??={notes:0,releases:0,bends:0,cc:{}}
      if(s>>4===11){
        const range=row.cc[k]??={count:0,min:v,max:v}
        range.count++;range.min=Math.min(range.min,v);range.max=Math.max(range.max,v)
      }else if(s>>4===14)row.bends++
      else if(s>>4===8||!v)row.releases++
      else{
        row.notes++;row.low=Math.min(row.low??127,k);row.high=Math.max(row.high??0,k)
      }
    }
    return {report,add}
  }
  return {spec,create,fingerprint,shape}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.MidiDesk
if(typeof document!=='undefined'){
  MidiDesk.save=(name,data)=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}))
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
  }
  MidiDesk.mount=(watch,{model,V,port,channel,read,write,change,locked=()=>false})=>{
    const spec=MidiDesk.spec(model,V),core=MidiDesk.create(spec,read,write)
    const ui=document.createElement('details')
    ui.className='controlDesk'
    ui.innerHTML=`<summary>MIDI Learn · Profiles · Hardware fingerprint</summary>
      <div class="deskLine">
        <label>Target <select data-target></select></label>
        <button data-learn>Learn CC</button>
        <label><input type="checkbox" data-pickup> Soft takeover</label>
        <select data-list aria-label="Learned controllers"></select>
        <button data-remove>Forget CC</button>
      </div>
      <div data-hint role="status">Choose a target, press Learn CC and turn one knob. Pickup waits until the knob reaches the current value.</div>
      <div class="deskLine">
        <label>Name <input data-name maxlength="60" placeholder="My instrument"></label>
        <button data-store>Save locally</button><select data-local aria-label="Local profiles"></select>
        <button data-recall>Recall</button><button data-delete>Delete</button>
        <button data-export>Export profile</button><button data-import>Import profile</button>
        <input data-file hidden type="file" accept=".json">
      </div>
      <details class="deskEvidence"><summary>Hardware fingerprint · Observe this input</summary>
        <p>Optional labels go in your files. Listen to all channels on this port before mapping. No notes are replayed. A silent knob may send no MIDI.</p>
        <div class="deskLine">
          <label>Unit <input data-unit maxlength="60" placeholder="Unit A"></label>
          <label>Firmware <input data-firmware maxlength="60" placeholder="Unknown"></label>
          <label>OUT kit <input data-kit maxlength="60" placeholder="Unknown"></label>
          <button data-scan>Start observation</button><button data-report disabled>Export observations</button>
        </div>
        <div data-observed>No observations yet.</div>
      </details>`
    watch.after(ui)
    const el=k=>ui.querySelector('[data-'+k+']'),hint=s=>el('hint').textContent=s
    const fields=['name','unit','firmware','kit']
    const meta=()=>Object.fromEntries(fields.map(k=>[k,el(k).value.trim()]))
    let lastPort='',observation,active=false,frame=0,ticket=0
    const selected=()=>port.value?port.selectedOptions[0]?.textContent.slice(0,120)||'':''
    const profile=()=>({format:'studio-controller/1',model,...meta(),channel:+channel.value,port:selected()||lastPort,
      pickup:core.pickup,bindings:core.bindings})
    function render(){
      el('learn').textContent=core.armed?'Cancel Learn':'Learn CC'
      el('learn').setAttribute('aria-pressed',String(!!core.armed))
      el('pickup').checked=core.pickup
      const list=Object.entries(core.bindings)
      el('list').replaceChildren(...(list.length?list.map(([k,id])=>new Option('CC '+k+' → '+spec.name(id),k)):[new Option('No overrides','')]))
      el('remove').disabled=!list.length
    }
    function report(){
      frame=0
      const r=observation.report,lines=[]
      for(const [ch,row] of Object.entries(r.channels)){
        const counts=Object.entries(row.cc).map(([k,v])=>'CC '+k+' ['+v.min+'–'+v.max+'] ×'+v.count)
        lines.push('Ch '+ch+' · '+row.notes+' on / '+row.releases+' off · '+row.bends+' bends'+(counts.length?' · '+counts.join(' · '):''))
      }
      if(r.clock||r.start||r.stop||r.continue)lines.push('Clock '+r.clock+' · Start '+r.start+' · Continue '+r.continue+' · Stop '+r.stop)
      if(r.position.count)lines.push('Song position ['+r.position.min+'–'+r.position.max+'] ×'+r.position.count)
      el('observed').textContent=r.port+' · '+(active?'Listening':'Stopped')+'\n'+(lines.join('\n')||'No supported messages observed.')
    }
    function stop(){
      if(!active)return
      active=false;el('scan').textContent='Start observation';el('report').disabled=false
      cancelAnimationFrame(frame);report()
    }
    function reset(){
      stop();core.reset();render();ticket++
      hint('Choose a target and turn one knob after pressing Learn CC.')
    }
    function process(data,ready=true){
      if(active){
        observation.add(data)
        if(!frame)frame=requestAnimationFrame(report)
      }
      const before=core.armed,result=core.process(data,+channel.value,ready)
      if(before&&!core.armed){
        render()
        if(result?.learned!==undefined){
          el('list').value=String(result.learned)
          hint('CC '+result.learned+' → '+spec.name(before)+'. Save your profile to keep this assignment.')
        }else hint('Learn cancelled.')
      }
      return result
    }
    function apply(raw,group=false){
      const p=spec.validate(raw)
      if(!group){
        if(locked())throw Error('Finish recording first.')
        if(port.value&&p.port&&selected()!==p.port)throw Error('Choose '+p.port+' or disconnect this input before recall.')
        if(+channel.value!==p.channel)change(p.channel)
      }
      reset()
      for(const k of fields)el(k).value=p[k]
      lastPort=p.port
      core.configure(p.bindings,p.pickup);render()
      hint('Profile loaded. Channel '+(p.channel||'All')+(p.port?' · '+p.port:'')+(port.value?'':' · Select an input to play.'))
    }
    for(const k of spec.targets)el('target').add(new Option(spec.name(k),k))
    if(spec.targets.includes('cutoff'))el('target').value='cutoff'
    el('target').onchange=()=>{core.arm('');render();hint('Press Learn CC, then move a knob.')}
    el('learn').onclick=()=>{
      if(!port.value){hint('Enable MIDI and select an input first.');return}
      core.arm(core.armed?'':el('target').value);render()
      hint(core.armed?'Move one absolute knob on the selected channel. Sustain and channel commands are reserved.':'Learn cancelled.')
    }
    el('pickup').onchange=()=>{core.configure(core.bindings,el('pickup').checked);render();hint(core.pickup?'Pickup enabled. Follow the arrow in the monitor.':'Knobs now apply immediately.')}
    el('remove').onclick=()=>{
      const map=core.bindings
      delete map[el('list').value];core.configure(map,core.pickup);render();hint('Factory assignment restored for that CC.')
    }
    const key='studio.controller.1.'+model
    function stored(){
      const bank=JSON.parse(localStorage.getItem(key)||'[]')
      if(!Array.isArray(bank))throw Error('Invalid local profiles.')
      return bank.map(spec.validate)
    }
    function refresh(bank,name){
      el('local').replaceChildren(...(bank.length?bank.map(p=>new Option(p.name,p.name)):[new Option('No profiles','')]))
      if(name)el('local').value=name
      el('recall').disabled=el('delete').disabled=!bank.length
    }
    function loadBank(){try{refresh(stored())}catch{refresh([]);hint('Local storage unavailable. Use profile files.')}}
    el('local').onpointerdown=()=>{
      const name=el('local').value
      try{const rows=stored();refresh(rows,rows.some(p=>p.name===name)?name:'')}catch{}
    }
    for(const action of ['store','recall','delete'])el(action).onclick=()=>{
      try{
        const bank=stored(),saving=action==='store',name=saving?meta().name:el('local').value
        if(!name)return hint('Enter a profile name first.')
        if(action==='recall')return apply(bank.find(p=>p.name===name))
        const rows=bank.filter(p=>p.name!==name)
        if(rows.length<bank.length&&!confirm((saving?'Replace ':'Delete ')+name+'?'))return
        if(saving)rows.push(spec.validate(profile()))
        localStorage.setItem(key,JSON.stringify(rows));refresh(rows,saving?name:'')
        hint(saving?'Saved on this device.':'Local profile deleted.')
      }catch(e){hint(e.message||'Use profile files instead.')}
    }
    el('export').onclick=()=>MidiDesk.save(model+'-controller.json',profile())
    el('import').onclick=()=>el('file').click()
    el('file').onchange=async e=>{
      const file=e.target.files[0],id=++ticket;e.target.value=''
      if(!file)return
      try{
        if(file.size>32768)throw Error('Profile too large.')
        const p=JSON.parse(await file.text())
        if(id===ticket)apply(p)
      }catch(err){if(id===ticket)hint(err.message)}
    }
    el('scan').onclick=()=>{
      if(active)return stop()
      if(!port.value)return hint('Select an input before observing it.')
      const {unit,firmware,kit}=meta()
      observation=MidiDesk.fingerprint({unit,firmware,kit,model,port:selected()})
      active=true;el('scan').textContent='Stop observation';el('report').disabled=true;report()
    }
    el('report').onclick=()=>MidiDesk.save(model+'-observed-midi.json',observation.report)
    render();loadBank()
    return {process,reset,profile,apply,spec,ui,rearm:()=>{core.reset();render()},forgetPort:()=>{lastPort=''},get armed(){return core.armed}}
  }
}

// Software sound patches. No device discovery, MIDI messages or vendor programs.
'use strict'
globalThis.StudioSynth=(()=>{
  const six=Object.freeze({
    cascade6:Object.freeze([-1,0,1,2,3,4]),trios6:Object.freeze([-1,0,1,-1,3,4]),
    pairs6:Object.freeze([-1,0,-1,2,-1,4]),fan6:Object.freeze([-1,0,0,0,0,0])
  })
  const sixNames=Object.freeze({cascade6:'Cascade',trios6:'Two stacks',pairs6:'Three pairs',fan6:'Fan'})
  const algorithms=Object.freeze({
    ...six,
    chain:Object.freeze([-1,0,1,2]), pairs:Object.freeze([-1,0,-1,2]),
    fan:Object.freeze([-1,0,0,0]), parallel:Object.freeze([-1,-1,-1,-1])
  })
  const waves=['triangle','sine','sawtooth','square']
  const sources=['lfo','envelope']
  const targets=['filter','pitch','fold','amplitude']
  const routing=key=>algorithms[key]
  const foldCurve=Float32Array.from({length:513},(_,i)=>Math.sin((i/256-1)*Math.PI*2.5))
  const operator=(ratio,level,attack,decay)=>({ratio,level,attack,decay})
  const fm=[
    ['Silver bell','fan',[1,88,2,490],[3.51,49,1,69],[2,24,1,310],[5,9,2,159]],
    ['Copper tine','pairs',[1,80,3,601],[1,45,1,168],[2.01,44,5,305],[2,24,4,96]],
    ['Hollow reed','chain',[1,87,19,652],[2,32,8,350],[1,18,4,710],[3,27,2,140]],
    ['Soft organ','parallel',[1,78,14,860],[2,57,9,804],[3,38,18,580],[4,24,6,340]]
  ]
  const modular=[
    ['Tidal glass','triangle',1,11,.9,680,'fold',46,'filter',73],
    ['Wire tremolo','sine',1,31,5.6,280,'amplitude',78,'fold',69],
    ['Sub sweep','sawtooth',.5,4,2.3,175,'filter',41,'pitch',48],
    ['Uneven orbit','triangle',1.5,37,3.1,536,'pitch',-18,'filter',-64]
  ]
  const family=v=>v==='fm'||v==='fm2'?'fm':v==='modular'?v:null
  const bank=v=>v==='modular'?modular:v==='fm2'?[fm[1],fm[0],fm[2],fm[3]]:fm
  function presets(voice){
    return family(voice)?bank(voice).map(item=>item[0]):[]
  }
  function make(voice,index=0){
    if(!family(voice)||!Number.isInteger(index)||!bank(voice)[index])throw RangeError('Unknown Studio preset.')
    const row=bank(voice)[index]
    if(voice==='modular'){
      const [,wave,ratio,fold,rate,contour,target1,depth1,target2,depth2]=row
      return {wave,ratio,fold,rate,contour,routes:[
        {source:'lfo',target:target1,depth:depth1},{source:'envelope',target:target2,depth:depth2}]}
    }
    return {algorithm:row[1],operators:row.slice(2).map(args=>operator(...args))}
  }
  function shape(x,keys){
    return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&
      keys.every(k=>Object.hasOwn(x,k))
  }
  const range=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
  const integer=(x,min,max)=>Number.isInteger(x)&&range(x,min,max)
  const ratio=x=>range(x,.25,12)&&Math.round(x*100)/100===x
  const array=(x,n,fn)=>Array.isArray(x)&&x.length===n&&Array.from(x).every(fn)
  function validate(voice,patch){
    if(family(voice)==='fm')return shape(patch,['algorithm','operators'])&&
      typeof patch.algorithm==='string'&&Object.hasOwn(algorithms,patch.algorithm)&&
      array(patch.operators,algorithms[patch.algorithm].length,op=>shape(op,['ratio','level','attack','decay'])&&
        ratio(op.ratio)&&integer(op.level,0,100)&&integer(op.attack,1,250)&&integer(op.decay,20,2000))
    return voice==='modular'&&shape(patch,['wave','ratio','fold','rate','contour','routes'])&&
      waves.includes(patch.wave)&&ratio(patch.ratio)&&integer(patch.fold,0,100)&&
      range(patch.rate,.1,16)&&Math.round(patch.rate*10)/10===patch.rate&&integer(patch.contour,20,2000)&&
      array(patch.routes,2,r=>shape(r,['source','target','depth'])&&
        sources.includes(r.source)&&targets.includes(r.target)&&integer(r.depth,-100,100))
  }

  // Only explicitly named presets go in the local bank. Projects contain
  // the numeric patch, so moving a song never requires the bank or its names.
  function storageKey(voice){
    if(!family(voice))throw Error('Choose an FM or Modular sound.')
    return 'volca-revival-patches-v1-'+family(voice)
  }
  function checkName(s){
    if(typeof s!=='string'||s.trim()!==s||!s.length||s.length>40||/[\x00-\x1f\x7f]/.test(s))
      throw Error('Enter a preset name of 1–40 characters.')
  }
  function library(voice,raw){
    const list=raw===null?[]:JSON.parse(raw)
    if(!Array.isArray(list)||list.length>64)throw Error('Invalid preset library.')
    const entries=new Map()
    for(const item of list){
      if(!shape(item,['name','patch'])||!validate(voice,item.patch))throw Error('Invalid saved preset.')
      checkName(item.name)
      if(entries.has(item.name))throw Error('Duplicate preset name.')
      entries.set(item.name,item.patch)
    }
    return entries
  }
  function save(storage,voice,name,patch,ask){
    checkName(name)
    const key=storageKey(voice),before=storage.getItem(key)
    const presets=library(voice,before)
    if(patch===null&&!presets.has(name))throw Error('Select a saved preset first.')
    if(patch!==null&&!validate(voice,patch))throw Error('Check the patch values.')
    if(presets.has(name)&&!ask((patch===null?'Delete':'Replace')+' “'+name+'” in your local presets?'))return false
    if(patch===null)presets.delete(name)
    else presets.set(name,patch)
    if(presets.size>64)throw Error('The local bank has 64 presets. Delete one to make room.')
    if(storage.getItem(key)!==before)throw Error('Another tab changed these presets. Reopen the editor.')
    storage.setItem(key,JSON.stringify([...presets].map(([name,patch])=>({name,patch}))))
    return true
  }
  const api=Object.freeze({sixNames,validate,make,presets,graph:routing,foldCurve,storageKey,library,save})
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true})
    else setup()
  }
  return api

  function setup(){
    const dialog=$('synthDialog')
    if(!dialog||!$('editSynth'))return
    // The editor holds a private working copy until Apply.
    let voice,owner,laneIndex,draft,preview,requested=0
    const notify=text=>{status.textContent=text}
    function stop(){
      requested++
      preview?.stop()
      preview=null
    }
    function action(root,id,label,handler){
      const el=add(root,'button',null,label)
      el.type='button'
      el.id=id
      el.onclick=handler
      return el
    }
    dialog.setAttribute('aria-labelledby','synthTitle')
    action(dialog,'synthClose','Cancel',()=>dialog.close()).className='close'
    const title=add(dialog,'h2')
    title.id='synthTitle'
    const hint=add(dialog,'p','synthHint')
    const bankRow=add(dialog,'div','synthBank')
    const picker=add(add(bankRow,'label',null,'Preset'),'select')
    picker.id='synthPreset'
    const name=add(add(bankRow,'label',null,'Name'),'input')
    Object.assign(name,{id:'synthName',maxLength:40,placeholder:'My preset',autocomplete:'off'})
    const tools=add(bankRow,'div','actions')
    action(tools,'synthSave','Save locally',()=>store(false))
    const remove=action(tools,'synthDelete','Delete',()=>store(true))
    const panel=add(dialog,'div','synthPanels')
    const status=add(dialog,'p',null,'')
    status.id='synthStatus'
    status.setAttribute('role','status')
    const bar=add(dialog,'div','actions')
    action(bar,'synthAudition','Audition',audition)
    action(bar,'synthReset','Use original',()=>apply(null))
    action(bar,'synthApply','Apply patch',()=>apply(draft))
    dialog.addEventListener('close',stop)
    function ready(){
      return dialog.open&&owner===p&&laneIndex===part&&p.mix[part].voice===voice
    }
    function apply(patch){
      if(!ready())return notify('Part changed. Reopen the patch editor.')
      if(patch!==null&&!valid())return
      stop()
      change(()=>{
        if(patch===null)delete p.mix[part].patch
        else p.mix[part].patch=S.clone(patch)
      })
      dialog.close()
      message((patch===null?'Original sound restored':'Patch applied')+' · '+nameOf(part)+' in all scenes.')
    }
    async function audition(){
      if(!ready()||!valid())return
      if(playing||recorder?.active||recordPending||$('play').disabled)return notify('Stop playback and recording before auditioning.')
      if(!S.audible(p,part)||!p.mix[part].level||!p.master)return notify('Check mute, solo, track and master levels first.')
      stop()
      const token=requested
      try{
        await audio()
        if(token!==requested||!ready()||playing||recorder?.active||recordPending)return
        const t=S.tracks[part],step=p.scenes[scene][part].steps[selected]
        preview=new Voices(ctx,null,voices.noise)
        const note=step.note??t.pitch
        preview.hit(graph.parts[part].input,ctx.currentTime+.024,1.15,note,96,t.type,
          {...S.params(p,scene,part,selected),patch:draft})
        notify('Local audition · '+S.note(note)+' · MIDI output stays silent.')
      }catch(e){notify(e.message)}
    }
    function valid(){
      const field=panel.querySelector(':invalid')
      if(field||!validate(voice,draft)){
        notify('Check the patch values before continuing.')
        field?.focus()
        return false
      }
      return true
    }
    function refresh(selectedName){
      picker.replaceChildren(new Option('Edited patch',''))
      picker.firstChild.disabled=true
      const builtIn=add(picker,'optgroup')
      builtIn.label='Studio'
      presets(voice).forEach((label,i)=>builtIn.append(new Option(label,'builtin:'+i)))
      remove.disabled=true
      try{
        const map=library(voice,localStorage.getItem(storageKey(voice)))
        if(!map.size)return
        const group=add(picker,'optgroup')
        group.label='On this device'
        for(const label of map.keys())group.append(new Option(label,'local:'+label))
        if(map.has(selectedName)){
          picker.value='local:'+selectedName
          remove.disabled=false
        }
      }catch(e){notify('Local presets unavailable. Apply a patch and save the project to keep it.')}
    }
    function store(deleting){
      const label=deleting?picker.value.slice(6):name.value.trim()
      if(!deleting&&!valid())return
      try{
        if(!save(localStorage,voice,label,deleting?null:draft,q=>confirm(q)))return
        refresh(deleting?null:label)
        name.value=deleting?'':label
        if(deleting)picker.value=''
        notify(deleting?'Deleted the saved preset. Your current patch is unchanged.':'Preset saved on this device. Use Apply patch to change the song.')
      }catch(e){notify(e.message)}
    }
    picker.onchange=()=>{
      try{
        if(picker.value.startsWith('local:')){
          const label=picker.value.slice(6)
          const patch=library(voice,localStorage.getItem(storageKey(voice))).get(label)
          if(!patch)throw Error('Preset no longer available. Reopen the editor.')
          draft=patch
          name.value=label
          remove.disabled=false
        }else{
          draft=make(voice,Number(picker.value.slice(8)))
          name.value=''
          remove.disabled=true
        }
        draw()
        notify('Preset loaded for preview. Apply patch to change the song.')
      }catch(e){notify(e.message)}
    }
    function edit(){
      picker.value=''
      remove.disabled=true
      notify('Editing a preview. Apply patch to change the song.')
    }
    function choose(el,id,label,obj,key,values,updated){
      const field=add(add(el,'label',null,label),'select')
      field.id=id
      for(const [value,text] of Object.entries(values))field.add(new Option(text,value))
      field.value=obj[key]
      field.onchange=()=>{obj[key]=field.value;edit();updated?.()}
    }
    function dial(el,id,label,obj,key,min,max,step=1,unit=''){
      const wrap=add(el,'label')
      add(wrap,'span',null,label)
      const n=add(wrap,'input')
      Object.assign(n,{type:step===.01?'number':'range',id,min,max,step,value:obj[key],required:true})
      const view=n.type==='range'?add(wrap,'output'):null
      const show=()=>{
        if(view)view.textContent=n.value+unit
        n.setAttribute('aria-valuetext',n.value+unit)
      }
      n.oninput=()=>{obj[key]=n.valueAsNumber;show();edit()}
      show()
    }
    function draw(){
      stop()
      panel.replaceChildren()
      if(voice==='modular'){
        const osc=add(panel,'div','synthRow synthSource')
        choose(osc,'synthWave','Oscillator',draft,'wave',{triangle:'Triangle',sine:'Sine',sawtooth:'Saw',square:'Square'})
        dial(osc,'synthRatio','Ratio',draft,'ratio',.25,12,.01)
        dial(osc,'synthFold','Fold',draft,'fold',0,100)
        const mods=add(panel,'div','synthRow synthMods')
        dial(mods,'synthRate','LFO rate',draft,'rate',.1,16,.1,' Hz')
        dial(mods,'synthContour','Envelope',draft,'contour',20,2000,1,' ms')
        for(const [i,route] of draft.routes.entries()){
          const cord=add(panel,'div','synthRow synthCord')
          choose(cord,'synthSource'+i,'Source '+(i+1),route,'source',{lfo:'LFO',envelope:'Envelope'})
          add(cord,'b',null,'→').setAttribute('aria-hidden','true')
          choose(cord,i?'synthRoute2':'synthRoute','Target '+(i+1),route,'target',
            {filter:'Filter',pitch:'Pitch',fold:'Fold',amplitude:'Level'})
          dial(cord,'synthDepth'+i,'Depth',route,'depth',-100,100,1,'%')
        }
      }else{
        const top=add(panel,'div','synthTopology')
        const diagram=add(top,'strong')
        const roles=[]
        const redraw=()=>{
          const feeds=routing(draft.algorithm)
          diagram.textContent=sixNames[draft.algorithm]||({chain:'4 → 3 → 2 → 1 → Out',pairs:'2 → 1 + 4 → 3',fan:'2 + 3 + 4 → 1 → Out',parallel:'1 + 2 + 3 + 4 → Out'}[draft.algorithm])
          roles.forEach((el,i)=>{el.textContent=feeds[i]<0?'Output':'→ Op '+(feeds[i]+1)})
        }
        choose(top,'synthAlgorithm','Algorithm',draft,'algorithm',draft.operators.length===6?sixNames:{chain:'Chain',pairs:'Two pairs',fan:'Three into one',parallel:'Parallel'},redraw)
        draft.operators.forEach((op,i)=>{
          const row=add(panel,'div','synthRow synthOp')
          const heading=add(row,'strong',null,'Op '+(i+1))
          roles.push(add(heading,'small'))
          const prefix='synthOp'+(i+1)
          dial(row,prefix+'Ratio','Ratio',op,'ratio',.25,12,.01)
          dial(row,prefix+'Level','Level',op,'level',0,100)
          dial(row,prefix+'Attack','Attack',op,'attack',1,250,1,' ms')
          dial(row,prefix+'Decay','Decay',op,'decay',20,2000,1,' ms')
          row.setAttribute('role','group')
          row.setAttribute('aria-label','Operator '+(i+1))
        })
        redraw()
      }
    }
    $('editSynth').onclick=()=>{
      voice=p.mix[part].voice
      if(!family(voice))return
      owner=p
      laneIndex=part
      const existing=p.mix[part].patch
      title.textContent=voice==='modular'?'Modular · Experimental':'FM patch'
      hint.textContent=nameOf(part)+' · '+(voice==='modular'?'Route a slow wave or falling envelope to two targets. Zero depth disconnects a cord.':'Set each operator’s ratio to the played pitch. Level controls loudness at Output or depth into another operator.')
      draft=existing?S.clone(existing):make(voice)
      name.value=''
      notify(existing?'Editing a copy of the current patch.':'Start from a preset. Cancel keeps the current sound.')
      refresh()
      picker.value=existing?'':'builtin:0'
      draw()
      dialog.showModal()
    }
  }
})()

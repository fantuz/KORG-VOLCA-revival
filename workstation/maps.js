// Local tone controls only. Saved maps do not contain port identities or enable MIDI.
'use strict'
globalThis.StudioMaps=(()=>{
  const key='volca-revival-controller-maps-v1'
  function checkName(name){
    if(typeof name!=='string'||!name.trim()||name.length>40||/[\x00-\x1f\x7f]/.test(name))
      throw Error('Use a map name of 1–40 characters.')
    return name.trim()
  }
  function decode(text){
    if(text===null)return new Map()
    const items=JSON.parse(text),saved=new Map()
    if(!Array.isArray(items))throw Error('Invalid controller map list.')
    for(const {name,bindings} of items){
      if(checkName(name)!==name||saved.has(name))throw Error('Invalid or duplicate map name.')
      saved.set(name,[...MidiPlayer.validateMap(bindings).values()])
    }
    return saved
  }
  function update(storage,name,rows,confirmChange){
    name=checkName(name)
    const raw=storage.getItem(key),saved=decode(raw)
    if(rows===null&&!saved.has(name))throw Error('Choose a saved map to delete.')
    if(saved.has(name)&&!confirmChange((rows===null?'Delete':'Replace')+' the saved map “'+name+'”?'))return false
    if(rows===null)saved.delete(name)
    else saved.set(name,[...MidiPlayer.validateMap(rows).values()])
    if(storage.getItem(key)!==raw)throw Error('Another tab changed the maps. Check the list and try again.')
    storage.setItem(key,JSON.stringify([...saved].map(([name,bindings])=>({name,bindings}))))
    return true
  }
  if(typeof document==='undefined')return {key,decode,update}

  const labels={direct:'Absolute',pickup:'Pickup',twos:'Relative 1 / 127',offset:'Relative 65 / 63'}
  const hints={
    direct:'Follow the knob position immediately.',
    pickup:'Move through the current step value before taking control. Each step has its own pickup point.',
    twos:'Two’s complement encoder. Value 1 adds one and 127 subtracts one.',
    offset:'Binary offset encoder. Value 65 adds one and 63 subtracts one.'
  }
  const notice=text=>$('mapNotice').textContent=text
  const announce=text=>$('assignment').textContent=text
  let prepared=null
  function refresh(){
    const current=ports.player
    $('mapRows').replaceChildren()
    for(const entry of prepared?.rows??current?.bindings.values()??[]){
      const item=add($('mapRows'),'li')
      add(item,'strong',null,entry.target)
      add(item,'span',null,'Ch '+(entry.wire+1)+' · CC'+entry.n)
      add(item,'span',null,labels[entry.kind])
    }
    const k=current?.knob
    announce(prepared?'Preview · “'+prepared.name+'” · Apply an input with tone CCs to activate.':
      k?'Channel '+(k.wire+1)+' · CC'+k.n+' → selected part '+k.target:'No assignment')
    notice('')
  }
  // Only a freshly applied keyboard route can consume a preview. Nothing in
  // this panel requests MIDI or stores the names or IDs of the chosen ports.
  function route(){
    const pending=prepared
    prepared=null
    refresh()
    if(!pending||!ports.player)return
    try{
      ready().useMap(pending.rows,ports.channels)
      refresh()
      notice('Loaded “'+pending.name+'” · '+pending.rows.length+' active.')
    }catch(e){
      notice(e.message)
      $('portInfo').textContent+=' Map not applied. '+e.message
    }
  }
  function ready(){
    if(!ports.player||!recordTone||ports.player.options.mode==='bridge')
      throw Error('Apply a MIDI input with Record tone CCs enabled first.')
    return ports.player
  }
  function readList(name=$('mapList').value){
    const list=$('mapList')
    list.replaceChildren()
    option('mapList','','Choose a map')
    try{
      const saved=decode(localStorage.getItem(key))
      for(const title of saved.keys())option('mapList',title,title)
      if(saved.has(name))list.value=name
    }catch{notice('Cannot read saved maps. Check local storage. You can still learn controls.')}
  }
  function action(fn){
    try{fn()}
    catch(error){
      if(error instanceof DOMException)notice('Cannot use local storage. Your active controls remain available.')
      else if(error instanceof SyntaxError||error instanceof TypeError)notice('Invalid map data. Saved maps were left untouched.')
      else notice(error.message)
    }
  }
  function cancel(){
    if(ports.player?.learning){ports.player.learning=null;refresh()}
  }
  $('learnTarget').onchange=cancel
  $('learnKind').onchange=()=>{cancel();$('mapHint').textContent=hints[$('learnKind').value]}
  $('learnKind').onchange()
  $('learn').onclick=()=>{
    try{
      ready().learn($('learnTarget').value,$('learnKind').value)
      notice('')
      announce('Move one knob now. CC64 and channel mode messages are reserved.')
    }catch(error){announce(error.message)}
  }
  $('forget').onclick=()=>{
    const target=$('learnTarget').value
    ports.player?.forget(target)
    if(prepared){
      prepared.rows=prepared.rows.filter(row=>row.target!==target)
      if(!prepared.rows.length)prepared=null
    }
    refresh()
  }
  $('forgetAll').onclick=()=>{
    if(ports.player?.bindings.size&&!confirm('Clear active controls? Saved maps will stay on this device.'))return
    prepared=null
    ports.player?.forget()
    refresh()
  }
  $('learnPanel').addEventListener('toggle',()=>{
    if($('learnPanel').open)readList()
    else cancel()
  })
  $('mapList').onchange=()=>{$('mapName').value=$('mapList').value;notice('')}
  $('mapSave').onclick=()=>action(()=>{
    const player=ready(),rows=[...player.bindings.values()]
    if(!rows.length)throw Error('Learn a control before saving your map.')
    const name=checkName($('mapName').value)
    if(!update(localStorage,name,rows,confirm))return
    readList(name)
    notice('Saved “'+name+'” on this device.')
  })
  $('mapLoad').onclick=()=>action(()=>{
    const name=$('mapList').value
    const rows=decode(localStorage.getItem(key)).get(name)
    if(!rows)throw Error('Choose a saved map to load.')
    if(!ports.player){
      prepared={name,rows}
      refresh()
      return
    }
    const player=ready()
    if(player.bindings.size&&!confirm('Replace the active controls with “'+name+'”?'))return
    player.useMap(rows,ports.channels)
    refresh()
    notice('Loaded “'+name+'” · '+rows.length+' active.')
  })
  $('mapDelete').onclick=()=>action(()=>{
    const name=$('mapList').value
    if(!name)throw Error('Choose a saved map to delete.')
    if(!update(localStorage,name,null,confirm))return
    if(prepared?.name===name){prepared=null;refresh()}
    readList('')
    $('mapName').value=''
    notice('Deleted “'+name+'”. Active controls are unchanged.')
  })
  window.addEventListener('storage',event=>{
    if((event.key===key||event.key===null)&&$('learnPanel').open){
      readList('')
      notice('Saved maps changed in another tab. Choose a map again.')
    }
  })
  return {route}
})()

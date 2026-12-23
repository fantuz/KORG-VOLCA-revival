'use strict'
;(() => {
  const $ = id=>document.getElementById(id)
  const {render,parts,cycle,validate}=TribePanel
  const {project:factory,frames:reference,size,digest,code}=JSON.parse($('reference').textContent)
  const names={synth:'Synth',kick:'Kick',snare:'Snare',hat:'Hat'}
  const pitches=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
  const pitch=n=>n===null?'–':pitches[n%12]+(Math.floor(n/12)-1)
  const pad2=n=>String(n).padStart(2,'0')
  const copy=obj=>JSON.parse(JSON.stringify(obj))
  const past=[], rate=44100, length=32
  let p=copy(factory), bank='a', lane='synth', slot=0, mask=false
  let start=0, cursor=0, take, original, editNumber=0
  let context, player, animation, ticket=0
  const selected=()=>p[bank][lane][slot]
  function notice(text){ $('status').textContent=text }
  function button(el,on){el.setAttribute('aria-pressed',String(on))}
  function fill(input){
    input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%')
  }

  // Check the unedited browser trace against all bytes decoded by the CPU runner.
  const agrees=JSON.stringify(render(factory,length))===JSON.stringify(reference)
  if (!agrees) {
    notice('The demo trace failed its CPU check. Please open a fresh copy of the simulator.')
    return
  }
  $('proof').textContent='A small interpreter runs the '+size+'-byte Thumb-2 sequencer for every displayed loop, including edits. The browser checks the result against a separate step model. The original demo also matches a saved run on a virtual Cortex-M3. Counts show instructions, not elapsed hardware cycles. To repeat the comparison in Unicorn, save the project and follow the instructions below. Program SHA-256 '+digest+'.'

  function stop(){
    ++ticket
    cancelAnimationFrame(animation)
    if (player) {
      player.stop()
      player.disconnect()
      player=null
    }
    $('play').classList.remove('running')
    $('play').querySelector('span').textContent='Play'
  }
  const sound=frames=>TribeAudio.render(frames,p.bpm,rate,{a:p.a.tone,b:p.b.tone})
  async function play(audition=false){
    stop()
    const id=ticket
    try {
      context ??=new AudioContext()
      if (context.state!=='running') await context.resume()
      if (id!==ticket) return
      let frames=take
      if (audition) {
        // Hear one isolated stored pad, even if it was skipped in the pattern.
        const single=copy(p)
        single.mode=bank
        single[bank][lane].forEach((pad,i)=>pad.active=i===slot)
        const frame=render(single,1)[0]
        if (lane!=='synth') frame.notes=[]
        frame.hits=frame.hits.filter(h=>h.part===lane)
        frames=[frame]
      }
      const pcm=sound(frames)
      const buffer=context.createBuffer(1,pcm.length,rate)
      buffer.copyToChannel(pcm,0)
      const source=context.createBufferSource()
      source.buffer=buffer
      source.loop=!audition
      source.connect(context.destination)
      const offset=audition?0:cursor*buffer.duration/length
      const when=context.currentTime+.015
      source.start(when,offset)
      player=source
      if (audition) {
        source.onended=()=>{source.disconnect();if(player===source)player=null}
        return
      }
      $('play').classList.add('running')
      $('play').querySelector('span').textContent='Stop'
      function follow(){
        if (player!==source) return
        const now=Math.max(0,context.currentTime-when)+offset
        const next=Math.floor(now*length/buffer.duration)%length
        if (cursor!==next) {cursor=next; readout()}
        animation=requestAnimationFrame(follow)
      }
      follow()
    } catch {
      if (id===ticket) {
        stop()
        notice('Audio unavailable. You can still step through the trace and export the loop.')
      }
    }
  }

  function status(){
    notice(original?'Demo loaded · Use Link to hear the two units alternate.':
                    'Edited locally · Save project to keep both units.')
  }
  function change(fn,refresh=true) {
    stop()
    const before=copy(p)
    fn()
    try {validate(p)} catch(e) {
      p=before
      notice(e.message)
      return
    }
    if (JSON.stringify(before)===JSON.stringify(p)) return
    if (past.length===48) past.shift()
    past.push(before)
    editNumber++
    draw(refresh)
    status()
  }
  function toggleActive(){
    change(()=>{selected().active=!selected().active})
  }
  function select(part,index){
    lane=part;slot=index
    if (mask) toggleActive()
    grid()
    inspector()
    readout()
  }
  // Keep pad buttons mounted so edits retain keyboard focus.
  $('grid').innerHTML='<div></div>'+Array.from({length:8},(_,i)=>'<div class="number">'+pad2(i+1)+'</div>').join('')
  for (const part of parts) {
    const label=document.createElement('div')
    label.className='rowLabel '+part
    label.id='label-'+part
    $('grid').append(label)
    for (let i=0;i<8;i++) {
      const el=document.createElement('button')
      el.id=part+i
      el.onclick=()=>select(part,i)
      $('grid').append(el)
    }
  }
  function grid(){
    for (const el of $('bank').children) button(el,el.dataset.bank===bank)
    for (const el of $('mode').children) button(el,el.dataset.mode===p.mode)
    $('grid').classList.toggle('mask',mask)
    button($('mask'),mask)
    $('hint').textContent=mask?'Active Step is on. Select a pad to skip or restore it. Each row needs one active pad.':
      'Select a pad to edit its two halves. Use Active Step to skip pads without erasing them.'
    for (const part of parts) {
      const row=p[bank][part], synth=part==='synth'
      $('label-'+part).innerHTML='<b>'+names[part]+'</b><small>'+row.filter(x=>x.active).length+' / 8</small>'
      row.forEach((pad,i)=>{
        const el=$(part+i)
        const data=[synth?pad.note:pad.level,pad.half]
        el.className='pad '+part+(pad.active?'':' skip')
        el.innerHTML=data.map(v=>{
          const rest=synth?v===null:v===0
          const text=synth?pitch(v):rest?'':pad.roll>1?'<em>×'+pad.roll+'</em>':
            '<i style="height:'+Math.ceil(v*21/127)+'px"></i>'
          return '<span class="'+(rest?'rest':'')+'">'+text+'</span>'
        }).join('')
        button(el,mask?pad.active:lane===part&&slot===i)
        const desc=names[part]+' '+(i+1)+(pad.active?', active':', skipped')+', '+
          data.map(v=>synth?pitch(v):v||'rest').join(' / ')+(synth?(pad.tie?', tied':''):', roll ×'+pad.roll)
        el.setAttribute('aria-label',desc)
        el.title=desc
      })
    }
    const tone=p[bank].tone
    $('wave').value=tone.wave
    $('env').value=tone.env
    $('cutoff').value=tone.cutoff
    toneLabel()
  }
  function toneLabel(){
    fill($('cutoff'))
    $('hz').textContent=$('cutoff').value+' Hz'
  }

  const options='<option value="">Rest</option>'+Array.from({length:128},(_,i)=>
    '<option value="'+i+'">'+pitch(i)+'</option>').join('')
  function inspector(){
    const pad=selected(), synth=lane==='synth'
    $('edit').className=lane
    $('selection').textContent=names[lane]+' · '+bank.toUpperCase()+pad2(slot+1)
    button($('active'),pad.active)
    $('active').textContent=pad.active?'Active':'Skipped'
    const choice=(title,key)=>'<label>'+title+'<select id="'+key+'">'+options+'</select></label>'
    const range=(title,key,min,max)=>'<label>'+title+'<output id="'+key+'Out" for="'+key+'"></output>'+
        '<input type="range" id="'+key+'" min="'+min+'" max="'+max+'"></label>'
    $('parameters').innerHTML=synth?
      '<div class="pitches">'+choice('On beat','note')+choice('Midpoint','half')+'</div>'+
      range('Gate','gate',1,24)+range('Volume','volume',0,127)+
      '<label class="tie"><input id="tie" type="checkbox"> Tie from previous pad</label>':
      range('On-beat level','level',0,127)+range('Midpoint level','half',0,127)+range('Roll per hit','roll',1,4)
    for (const el of $('parameters').querySelectorAll('input,select')){
      const k=el.id
      if (k==='tie') el.checked=pad.tie
      else el.value=pad[k]??''
      if (el.type==='range') {
        el.oninput=()=>{
          $(k+'Out').textContent=el.value+(k==='gate'?' ticks':k==='roll'?'×':'')
          fill(el)
        }
        el.oninput()
      }
      el.onchange=()=>{
        change(()=>{selected()[k]=k==='tie'?el.checked:el.value===''?null:Number(el.value)},false)
        padInfo()
      }
    }
    padInfo()
  }
  function padInfo(){
    const pad=selected()
    let title,text
    if (lane==='synth') {
      title=(pad.note===null?'Rest':pitch(pad.note))+'  /  '+(pad.half===null?'Rest':pitch(pad.half))
      text=pad.half!==null?'The midpoint starts at tick 12. Each gate is limited to 12 ticks.':
        pad.tie?'Joins the same pitch if its previous gate reaches this pad.':'One position lasts 24 ticks. Volume applies to both halves.'
    } else {
      const ticks=[]
      for(let t=0;t<24;t+=12/pad.roll) if(t<12?pad.level:pad.half) ticks.push(t)
      title=ticks.length?'Ticks '+ticks.join(' · '):'Rest'
      text='Each nonzero half plays '+pad.roll+(pad.roll===1?' hit.':' hits, '+12/pad.roll+' ticks apart.')
    }
    $('padDetail').innerHTML='<b>'+title+'</b>'+(pad.active?text:'Skipped in playback. Audition still plays this stored pad.')
  }

  const turns=[]
  for (let i=0;i<length;i++){
    if (i%8===0) $('turns').append(document.createElement('div'))
    const el=document.createElement('button')
    el.onclick=()=>seek(i)
    $('turns').lastChild.append(el)
    turns.push(el)
  }
  function readout(){
    for (const el of $('grid').querySelectorAll('.current')) el.classList.remove('current')
    for(const [i,el] of turns.entries()) el.setAttribute('aria-current',String(i===cursor))
    $('position').textContent='STEP '+pad2(start+cursor+1)
    $('values').textContent=''
    const events=[]
    for (const f of take.filter(f=>f.index===start+cursor)){
      if (f.unit===bank) for (const part of parts) $(part+(f.pads[part]-1)).classList.add('current')
      const row=document.createElement('span')
      const notes=f.notes.map(n=>(n.tie?'~':'')+pitch(n.pitch)+'@'+n.tick).join(' ')||'Rest'
      row.textContent=f.unit.toUpperCase()+' · Synth '+f.pads.synth+' '+notes+'   ·   Kick '+f.pads.kick+
        ' / Snare '+f.pads.snare+' / Hat '+f.pads.hat+'   ·   '+f.hits.length+' drum hit'+(f.hits.length===1?'':'s')
      $('values').append(row)
      events.push(f.unit.toUpperCase()+' · Local position '+(f.local+1)+' · Volume '+f.volume)
      const lines=[...f.notes.map(n=>pad2(n.tick)+'  Synth  '+pitch(n.pitch)+' · '+n.gate+' ticks'+(n.tie?' · tie':'')),
                   ...f.hits.map(h=>pad2(h.tick)+'  '+names[h.part].padEnd(7)+h.level)]
      events.push(lines.length?lines.sort().join('\n'):'Rest')
    }
    $('events').textContent=events.join('\n')
  }
  function seek(i){
    stop()
    cursor=i
    readout()
  }
  function draw(refresh=true){
    const period=cycle(p)
    if(start>=period){start=0;cursor=0}
    const result=TribeCPU.run(code,p,length,start)
    if (JSON.stringify(result.frames)!==JSON.stringify(render(p,length,start))){
      stop()
      $('cpu').textContent='Trace mismatch'
      document.querySelector('.machine').inert=true
      $('export').disabled=true
      notice('Virtual CPU mismatch. Playback is disabled. Save your project for review.')
      return
    }
    take=result.frames
    $('cpu').textContent='CPU matched '+take.length+' frames · '+result.steps.toLocaleString('en-US')+' instructions'
    original=JSON.stringify(p)===JSON.stringify(factory)
    $('undo').disabled=!past.length
    $('bpm').value=p.bpm
    $('period').textContent='Phase repeats every '+period+' step'+(period===1?'':'s')
    $('window').textContent=pad2(start+1)+' – '+pad2(start+length)
    $('prev').disabled=start===0
    $('next').disabled=start+length>=period
    for (const [i,el] of turns.entries()){
      const rows=take.filter(f=>f.index===start+i)
      const unit=rows.length===2?'both':rows[0].unit
      el.parentElement.className='bar '+unit
      const bins=[0,0,0,0]
      for (const row of rows){
        for (const e of [...row.notes,...row.hits]) bins[Math.floor(e.tick/6)]++
      }
      const label=(unit==='both'?'':unit.toUpperCase())+(i%8+1)
      el.innerHTML='<i>'+bins.map(n=>'<b style="height:'+Math.min(12,2+n*3)+'px;opacity:'+(n?1:.25)+'"></b>').join('')+'</i>'+label
      const title='Position '+(start+i+1)+' · '+rows.map(f=>f.unit.toUpperCase()+' local '+(f.local+1)).join(' + ')
      el.title=title
      el.setAttribute('aria-label',title)
    }
    grid()
    if(refresh) inspector()
    readout()
  }
  $('bank').onclick=e=>{
    if(!e.target.dataset.bank) return
    bank=e.target.dataset.bank
    draw()
  }
  $('mode').onclick=e=>{
    if(e.target.dataset.mode) change(()=>{p.mode=e.target.dataset.mode})
  }
  $('mask').onclick=()=>{mask=!mask;grid();readout()}
  $('active').onclick=toggleActive
  $('undo').onclick=()=>{
    if(!past.length) return
    stop()
    p=past.pop()
    editNumber++
    draw()
    status()
  }
  $('clear').onclick=()=>change(()=>{
    const pad=selected()
    if (lane==='synth') {pad.note=null;pad.tie=false;pad.half=null}
    else {pad.level=0;pad.half=0;pad.roll=1}
  })
  $('cutoff').oninput=toneLabel
  for (const key of ['wave','env','cutoff'])
    $(key).onchange=()=>change(()=>{p[bank].tone[key]=key==='cutoff'?Number($(key).value):$(key).value},false)
  $('bpm').onchange=()=>{
    if (!$('bpm').value || !$('bpm').validity.valid) {
      $('bpm').value=p.bpm
      notice('Choose a whole tempo from 40 to 240 BPM.')
    } else change(()=>{p.bpm=Number($('bpm').value)})
  }
  $('play').onclick=()=>player?.loop?stop():play()
  $('listen').onclick=()=>play(true)
  $('rewind').onclick=()=>seek(0)
  $('step').onclick=()=>seek((cursor+1)%length)
  for(const id of ['prev','next']) $(id).onclick=()=>{
    stop()
    start+=id==='prev'?-length:length
    cursor=0
    draw()
  }
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape') stop()
    if(event.code==='Space' && event.target===document.body && !event.repeat){
      event.preventDefault()
      $('play').click()
    }
  })
  window.addEventListener('pagehide',stop)

  function load(project){
    validate(project)
    stop()
    start=cursor=slot=0
    bank=project.mode==='b'?'b':'a'
    lane='synth'
    mask=false
    change(()=>{p=project})
    draw()
  }
  $('reset').onclick=()=>{load(copy(factory));status()}
  $('open').onclick=()=>$('file').click()
  $('file').onchange=async()=>{
    const file=$('file').files[0], version=editNumber
    if(!file) return
    $('file').value=''
    try {
      if(file.size>65536) throw Error()
      const incoming=JSON.parse(await file.text())
      if(version!==editNumber) {notice('Project edited during import. Please open the file again.');return}
      load(incoming)
      notice('Project opened. Both units and all pad settings are available.')
    } catch {
      notice('Cannot open this panel project. Your current project is unchanged.')
    }
  }
  function download(name,data,type){
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([data],{type}))
    link.download='Monotribe-'+name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    $('downloads').close()
  }
  $('save').onclick=()=>download('panel.json',JSON.stringify(p,null,2)+'\n','application/json')
  $('export').onclick=()=>{
    $('take').textContent='Loop '+(start+1)+'–'+(start+length)+' · '+p.bpm+' BPM · '+(length*15/p.bpm).toFixed(2)+' seconds'
    $('downloads').showModal()
  }
  $('close').onclick=()=>$('downloads').close()
  $('wav').onclick=()=>download('loop.wav',TribeAudio.wav(sound(take),rate),'audio/wav')
  $('mid').onclick=()=>download('loop.mid',TribeMidi.encode(take.map(f=>({...f,index:f.index-start})),p.bpm),'audio/midi')
  $('full').onclick=()=>download('cycle.mid',TribeMidi.encode(render(p,cycle(p)),p.bpm),'audio/midi')
  $('json').onclick=()=>download('trace.json',JSON.stringify(take,null,2)+'\n','application/json')
  draw()
  status()
})()

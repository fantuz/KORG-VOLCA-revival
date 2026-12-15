// Private, manually transcribed performance context for the original FM.
'use strict'
globalThis.FMTakes=(()=>{
  const P=Preservation
  function render(root,book,slot,mark,report){
    const wasOpen=root.firstElementChild?.open
    const wasVisible=root.querySelector('#prTimeline')?.hidden===false
    root.replaceChildren()
    const panel=add(root,'details')
    panel.open=!!wasOpen
    const summary=add(panel,'summary')
    const body=add(panel,'div','prBox')
    const line=()=>add(body,'div','prLine')
    function draw(index){
      const visible=body.querySelector('#prTimeline')?.hidden===false||(!body.firstChild&&wasVisible)
      body.replaceChildren()
      const takes=book.fmTakes||[]
      const here=takes.flatMap((t,i)=>t.slot===slot?[i]:[])
      if(!here.includes(index))index=here.at(-1)
      root.dataset.takeIndex=index??''
      const t=takes[index]
      summary.textContent='Performance takes · S'+fmt(slot)+' · '+here.length+' here · '+takes.length+' total'
      const head=line()
      let list
      const caption=i=>(takes[i].title.trim()||'Take '+(i+1))+' · '+takes[i].unit
      if(t){
        list=add(add(head,'label','prWide','Saved take'),'select')
        list.id='prTakeList'
        for(const i of here)list.add(new Option(caption(i),i))
        list.value=index
        list.onchange=()=>{draw(Number(list.value));$('prTakeList').focus()}
      }
      const create=button(head,'prPrimary','Add take','Add take for sequence '+slot,()=>{
        if(takes.length>=P.maxTakes)return report('Save your records before removing a take to make room.',true)
        takes.push(P.fmTake(book.manual.fm.alias,slot))
        book.fmTakes=takes
        P.setFormat(book)
        mark()
        draw(takes.length-1)
        $('prTakeTitle').focus()
      })
      create.id='prTakeAdd'
      if(t){
        const remove=button(head,'','Remove','Remove selected take',()=>{
          if(!confirm('Remove this take from the private records? Existing backups keep their copy.'))return
          takes.splice(index,1)
          if(!takes.length)delete book.fmTakes
          P.setFormat(book)
          mark()
          draw()
          $('prTakeAdd').focus()
        })
        remove.id='prTakeRemove'
      }
      const update=t&&FMTimeline.attach(body,head,takes,index,caption,visible)
      add(body,'p','','New takes use '+book.manual.fm.alias+' from My notes. Enter only observed settings. Save records or a private backup before closing this tab.')
      if(!t)return
      const id=key=>'prTake'+key[0].toUpperCase()+key.slice(1)
      function textField(row,key,label,placeholder='Unknown'){
        const control=add(add(row,'label','prWide',label),key==='notes'?'textarea':'input')
        control.id=id(key)
        control.autocomplete='off'
        control.maxLength=P.takeLimits[key]
        control.placeholder=placeholder
        control.value=t[key]
        control.oninput=()=>{
          t[key]=control.value
          if(key==='title'){
            list.selectedOptions[0].textContent=caption(index)
            update()
          }
          mark()
        }
      }
      function select(row,key,label,values=P.takeChoices[key]){
        const control=add(add(row,'label','',label),'select')
        control.id=id(key)
        control.add(new Option('Unknown',''))
        for(const v of values)control.add(new Option(v,v))
        control.value=t[key]??''
        control.onchange=()=>{
          t[key]=control.value?(key==='program'?Number(control.value):control.value):null
          mark()
          describe()
        }
      }
      const title=line()
      textField(title,'title','Take name','Date or rehearsal name')
      select(title,'program','Observed program',Array.from({length:32},(_,i)=>i+1))
      const source=line()
      textField(source,'evidence','Evidence reference','Recording, photo or log ID')
      textField(source,'firmware','Firmware','Version and modifications')
      const rhythm=line()
      select(rhythm,'clock','Clock source')
      select(rhythm,'ratio','Tempo ratio')
      select(rhythm,'warp','Warp')
      select(rhythm,'transport','Transport')
      const timing=line()
      textField(timing,'tempo','Tempo history','BPM and change points')
      textField(timing,'chain','Chain range','Sequence numbers in order')
      const steps=line()
      add(steps,'h3','','Active steps')
      function setAll(value){
        t.active.fill(value)
        mark()
        describe()
      }
      button(steps,'','All active','Mark all 16 steps active',()=>setAll(true)).id='prTakeAll'
      button(steps,'','Clear mask','Set all 16 steps to unknown',()=>setAll(null)).id='prTakeClear'
      const grid=add(body,'div','actions')
      grid.id='prTakeSteps'
      const toggles=t.active.map((_,i)=>button(grid,'','','',()=>{
        t.active[i]=t.active[i]===null?true:t.active[i]?false:null
        mark()
        describe()
      }))
      const hint=add(body,'p')
      hint.id='prTakeDuration'
      hint.setAttribute('aria-live','polite')
      function describe(){
        update()
        t.active.forEach((state,i)=>{
          const b=toggles[i]
          b.textContent=fmt(i+1)+' '+(state===null?'?':state?'On':'Off')
          b.dataset.state=state===null?'unknown':state?'recorded':'partial'
          const label='Step '+(i+1)+' · '+(state===null?'unknown':state?'active':'inactive')
          b.setAttribute('aria-label',label)
          b.title=label
        })
        const periods=P.periods(t)
        hint.textContent=t.active.filter(Boolean).length+' active · '+t.active.filter(v=>v===null).length+' unknown. '+
          (periods===null?'Loop duration unresolved.':'Nominal loop · '+periods+' full-speed step periods.')+
          ' Press each step to cycle through unknown, on and off.'
      }
      describe()
      const sliders=line()
      select(sliders,'motion','Motion playback')
      select(sliders,'smooth','Smoothing')
      select(sliders,'shortMessages','MIDI short messages')
      const cc=add(add(line(),'label','prWide','CC41 values in order · use commas, “none” or leave blank'),'input')
      cc.id='prTakeCC41'
      cc.autocomplete='off'
      cc.placeholder='Unknown'
      const ccText=()=>t.cc41===null?'':t.cc41.join(', ')||'none'
      cc.value=ccText()
      const error=add(body,'p')
      error.setAttribute('role','alert')
      cc.onchange=()=>{
        const raw=cc.value.trim()
        const values=raw.toLowerCase()==='none'?[]:raw.split(',').map(s=>s.trim())
        if(raw&&(values.length>128||values.some(s=>!/^\d{1,3}$/.test(s)||Number(s)>127))){
          cc.value=ccText()
          error.textContent='Previous CC41 list kept. Enter up to 128 values from 0 to 127.'
          return
        }
        error.textContent=''
        t.cc41=raw?values.map(Number):null
        cc.value=ccText()
        update()
        mark()
      }
      textField(line(),'notes','Listening notes','Downbeat, motion, CC41 timing or conflicting evidence')
      add(body,'p','','Keep recordings and complete logs separately. This record neither plays the take nor changes the virtual bank.')
    }
    draw(root.dataset.takeIndex?Number(root.dataset.takeIndex):undefined)
  }
  return {render}
})()

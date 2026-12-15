// FM observations have step positions and an ordered CC stream, but no event times.
'use strict'
globalThis.FMTimeline=(()=>{
  function compare(a,b){
    if(b&&b.slot!==a.slot)throw Error('Select takes for the same sequence.')
    const takes=b?[a,b]:[a]
    const steps=a.active.map((_,i)=>takes.map(t=>t.active[i]))
    const unknown=steps.filter(row=>row.includes(null)).length
    const different=row=>row.length===2&&!row.includes(null)&&row[0]!==row[1]
    const length=Math.max(...takes.map(t=>t.cc41?.length||0))
    // null means unobserved. undefined means the observed list ended.
    const events=Array.from({length},(_,i)=>takes.map(t=>t.cc41===null?null:t.cc41[i]))
    return {takes,steps,unknown,periods:takes.map(Preservation.periods),events,
      changedSteps:steps.flatMap((row,i)=>different(row)?[i+1]:[]),
      changedEvents:events.flatMap((row,i)=>different(row)?[i+1]:[])}
  }
  const letter=i=>i?'B':'A'
  const maskText=value=>value===null?'unknown':value?'on':'off'
  const eventText=value=>value===null?'unknown':value===undefined?'no entry':String(value)
  const count=t=>t.cc41===null?'unknown':t.cc41.length===0?'none':t.cc41.length+' event'+(t.cc41.length===1?'':'s')
  function masks(parent,view){
    const {steps,changedSteps,unknown,takes}=view
    add(parent,'h4','','Active steps')
    const grid=add(parent,'div','ftSteps')
    grid.id='prTimelineSteps'
    steps.forEach((row,i)=>{
      const cell=add(grid,'div')
      const label='Step '+(i+1)+' · '+row.map((v,n)=>letter(n)+' '+maskText(v)).join(' · ')
      cell.setAttribute('role','img')
      cell.setAttribute('aria-label',label)
      cell.title=label
      add(cell,'span','',fmt(i+1))
      cell.classList.toggle('ftChanged',changedSteps.includes(i+1))
      row.forEach((v,n)=>add(cell,'span','ft'+letter(n)+' ft-'+maskText(v),v===null?'?':v?'●':'–'))
    })
    const difference=takes.length===2?changedSteps.length+' different · ':''
    add(parent,'p','',difference+unknown+' unknown · ● on · – off · ? unknown')
    const scale=Math.max(1,...view.periods)
    takes.forEach((take,n)=>{
      const periods=view.periods[n]
      const row=add(parent,'div','ftPeriod ft'+letter(n))
      add(row,'b','',letter(n))
      const bar=add(row,'div')
      if(periods)add(bar,'i').style.width=100*periods/scale+'%'
      add(row,'span','',periods?periods+' periods':'unresolved')
    })
    add(parent,'p','','Bars compare nominal loop lengths in full-speed step periods at a common clock.')
  }
  function automation(parent,{takes,events,changedEvents}){
    add(parent,'h4','','CC41 in event order')
    const observed=takes.every(t=>t.cc41!==null)
    const totals=takes.map((t,n)=>letter(n)+' '+count(t))
    if(takes.length===2&&observed)totals.push(changedEvents.length+' different or unpaired')
    add(parent,'p','',totals.join(' · '))
    if(!events.length)return
    const graph=add(parent,'div','ftEvents')
    graph.id='prTimelineEvents'
    graph.setAttribute('aria-hidden','true')
    graph.style.setProperty('--ft-size',events.length)
    const bars=events.map((row,i)=>{
      const cell=add(graph,'div')
      cell.title='Event '+(i+1)+' · '+row.map((v,n)=>letter(n)+' '+eventText(v)).join(' · ')
      row.forEach((v,n)=>{
        const bar=add(cell,'i','ft'+letter(n))
        if(v!=null)bar.style.height='calc(2px + '+(v/127)+' * (100% - 2px))'
        else bar.classList.add('ftAbsent')
      })
      return cell
    })
    const tools=add(parent,'div','ftTools')
    const readout=add(tools,'output')
    readout.id='prTimelineValue'
    const cursor=add(parent,'input')
    cursor.type='range'
    cursor.min=1
    cursor.max=events.length
    cursor.id='prTimelineCursor'
    cursor.setAttribute('aria-label','Inspect CC41 by event number')
    readout.htmlFor=cursor.id
    let position=0
    function inspect(number){
      bars[position]?.classList.remove('ftCurrent')
      position=number-1
      bars[position].classList.add('ftCurrent')
      cursor.value=number
      const values=events[position].map((v,n)=>letter(n)+' '+eventText(v)).join(' · ')
      readout.textContent='Event '+number+' / '+events.length+' · '+values
      cursor.setAttribute('aria-valuetext',readout.textContent)
    }
    if(changedEvents.length)button(tools,'','Next difference','Next different or unpaired CC41 event',()=>{
      inspect(changedEvents.find(n=>n>position+1)??changedEvents[0])
    }).id='prTimelineNext'
    graph.onclick=e=>{
      const bounds=graph.getBoundingClientRect()
      const i=Math.floor((e.clientX-bounds.left)*events.length/bounds.width)
      inspect(1+Math.max(0,Math.min(i,events.length-1)))
    }
    cursor.oninput=()=>inspect(Number(cursor.value))
    inspect(1)
    add(parent,'p','','Compare raw values from 0 to 127. The horizontal axis counts messages. Their times and step positions are unknown.')
  }
  function attach(body,head,takes,index,caption,visible){
    const primary=takes[index]
    const peers=takes.flatMap((t,i)=>i!==index&&t.slot===primary.slot?[i]:[])
    const sameUnit=peers.filter(i=>takes[i].unit===primary.unit)
    const panel=add(body,'section','ftPanel')
    panel.id='prTimeline'
    panel.setAttribute('aria-label','FM take timelines')
    const toggle=button(head,'','Timelines','Show or hide FM take timelines',()=>show(panel.hidden))
    toggle.id='prTimelineToggle'
    toggle.setAttribute('aria-controls',panel.id)
    const picker=add(panel,'div','prLine')
    const choice=add(add(picker,'label','prWide','Compare with B'),'select')
    choice.id='prTimelinePeer'
    choice.add(new Option('A only',''))
    peers.forEach(i=>choice.add(new Option(fmt(i+1)+' · '+caption(i),i)))
    choice.value=sameUnit.filter(i=>i<index).at(-1)??sameUnit[0]??''
    picker.hidden=!peers.length
    const chart=add(panel,'div')
    function update(){
      if(panel.hidden)return
      const other=choice.value===''?undefined:Number(choice.value)
      const view=compare(primary,takes[other])
      chart.replaceChildren()
      view.takes.forEach((t,n)=>{
        const row=add(chart,'div','ftLegend ft'+letter(n))
        add(row,'b','',letter(n))
        const label=add(row,'div')
        add(label,'strong','',caption(n?other:index))
        add(label,'div','',[
          'Program '+(t.program??'?'),t.clock??'Clock unknown',t.ratio??'Ratio unknown',
          'Warp '+(t.warp??'?'),'Motion '+(t.motion??'?'),'Smooth '+(t.smooth??'?')
        ].join(' · '))
      })
      if(!peers.length)add(chart,'p','','Add another take for this sequence to compare two performances.')
      if(other!==undefined&&takes[other].unit!==primary.unit)add(chart,'p','ftNotice','These takes have different unit aliases.')
      masks(chart,view)
      automation(chart,view)
    }
    function show(visible){
      panel.hidden=!visible
      toggle.setAttribute('aria-expanded',String(visible))
      update()
    }
    choice.onchange=update
    show(visible)
    return update
  }
  return {compare,attach}
})()

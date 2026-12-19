// Read-only review of Studio timing files. Each side holds one source in memory.
'use strict'
globalThis.StudioTimingCompare=(()=>{
  const bytes=2*1024*1024,limit=256
  const title=s=>s[0].toUpperCase()+s.slice(1)
  const round=n=>Math.round(n*1000)/1000
  const number=n=>Number.isFinite(n)&&Math.abs(n)<=1e7
  const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const median=values=>{
    if(!values.length)return null
    const a=values.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2)
    return round((a[i]+a[a.length-1-i])/2)
  }
  function check(valid){
    if(!valid)throw Error('Expected Studio timing results. Check the file and try again.')
  }
  function label(text){
    if(text===undefined)return ''
    check(typeof text==='string'&&text.length<=160)
    return text.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim()
  }
  function take(s,expected){
    check(object(s)&&['ok','incomplete','unavailable'].includes(s.status))
    if(s.status==='unavailable')return {status:s.status,trace:{state:'unavailable'}}
    check(integer(s.rate)&&s.rate>=8000&&s.rate<=768000)
    for(const k of ['attacks','referenceAttacks','steps','late','restarts'])check(integer(s[k]))
    check(s.steps===(expected===20?56:14)&&s.late<=s.steps&&s.restarts<=s.steps)
    if(s.lateVoices!=null)check(integer(s.lateVoices))
    for(const k of ['leadMs','maxGapMs','startupMs'])check(number(s[k])&&s[k]>=0)
    for(const [samples,count] of [[s.attackMs,s.attacks],[s.referenceMs,s.referenceAttacks]]){
      check(Array.isArray(samples)&&count===samples.length&&count<=256)
      check(samples.every((n,i)=>number(n)&&n>=0&&(!i||n>samples[i-1])))
    }
    if(s.markerTrace){
      check(Array.isArray(s.markerTrace)&&s.markerTrace.length===expected&&
        s.markerTrace.every(m=>object(m)&&number(m.dueMs)&&number(m.shiftMs)))
      check(Array.isArray(s.unmatchedMarkers)&&s.unmatchedMarkers.length<=expected&&
        s.unmatchedMarkers.every((i,j,a)=>integer(i)&&i>0&&i<=expected&&(!j||i>a[j-1])))
    }
    const c=s.continuity
    if(c){
      check(object(c)&&integer(c.frames)&&integer(c.wavFrames)&&integer(c.jumps))
      if(c.frameChanges!==undefined){
        check(Array.isArray(c.frameChanges)&&c.frameChanges.length===Math.min(c.jumps,512))
        check(c.frameChanges.every((row,i,a)=>Array.isArray(row)&&row.length===2&&
          row.every(integer)&&row[0]<c.frames&&(!i||row[0]>a[i-1][0])))
      }
    }
    const trace=StudioBenchmark.traceReport(s,expected)
    const result={status:s.status,trace,rate:s.rate,attacks:s.attacks,lead:s.leadMs,arm:s.startupMs,
      first:s.attackMs[0],gap:s.maxGapMs,steps:s.steps,late:s.late,restarts:s.restarts,
      lateVoices:s.lateVoices,unmatched:s.unmatchedMarkers?.slice()}
    // Never pair detections by ordinal when either recording is incomplete.
    if(s.status==='ok'){
      check(s.attacks===expected&&s.referenceAttacks===expected&&(!c||c.wavFrames===c.frames))
      check(number(s.medianOffsetMs)&&number(s.maxResidualMs)&&s.maxResidualMs>=0)
      const offsets=s.attackMs.map((v,i)=>v-s.referenceMs[i])
      const residuals=offsets.map(x=>round(x-s.medianOffsetMs))
      const worst=Math.max(...residuals.map(Math.abs))
      // Reports round each timestamp and the original residual separately.
      check(Math.abs(median(offsets)-s.medianOffsetMs)<=.003&&Math.abs(worst-s.maxResidualMs)<=.003)
      result.offset=s.medianOffsetMs
      result.worst=s.maxResidualMs
      result.marker=residuals.findIndex(x=>Math.abs(x)===worst)+1
      result.deviation=residuals[result.marker-1]
    }
    return result
  }
  function review(data){
    const pairs=Array.isArray(data)?data:[data]
    check(pairs.length>0&&pairs.length<=limit)
    const groups=new Map()
    for(const r of pairs){
      check(object(r)&&r.format==='studio-timing/1'&&Object.hasOwn(r,'live')!==Object.hasOwn(r,'stage'))
      const other=Object.hasOwn(r,'stage')?'stage':'live'
      const workload=r.workload===undefined?'reference':r.workload
      check(['reference','dense','sustained'].includes(workload)&&['balanced',other].includes(r.first))
      const gap=r.gapMs??0
      check(number(gap)&&gap>=0)
      const edition=label(r.edition??r.studio).replace(/^VOLCA REVIVAL\s*\/\s*/i,'')
      const browser=label(r.browser),version=label(r.version),host=label(r.host)
      const platform=label(r.platform),arch=label(r.arch)
      const system=[platform,arch].filter(Boolean).join(' ')
      const source=[edition,browser,version,host||system].filter(Boolean).join(' · ')
      // Keep the fields separate. Display labels can contain the separator.
      const kind=/^(Web|Desktop)\b/i.exec(edition)?.[1].toLowerCase()??''
      const environment=JSON.stringify([kind,browser,version,host,platform,arch])
      const identified=!!(browser&&version&&(host||system))
      const sourceId=JSON.stringify([edition,environment])
      const key=JSON.stringify([sourceId,workload,other,gap])
      const expected=workload==='sustained'?20:6
      if(!groups.has(key))groups.set(key,{source,sourceId,environment,identified,edition,workload,other,gap,expected,pairs:[]})
      groups.get(key).pairs.push({first:r.first,balanced:take(r.balanced,expected),[other]:take(r[other],expected)})
    }
    return [...groups.values()]
  }
  function parse(text){
    check(typeof text==='string'&&text.length<=bytes)
    let data
    try{data=JSON.parse(text)}catch{
      const lines=text.trim().split(/\r?\n/)
      check(lines.length<=limit)
      try{data=lines.map(row=>JSON.parse(row))}catch{check(false)}
    }
    return review(data)
  }
  function summary(group,mode){
    if(!group||!group.pairs[0][mode])return null
    const all=group.pairs.map(p=>p[mode]),good=all.filter(s=>s.status==='ok')
    const values=k=>all.map(s=>s[k]).filter(Number.isFinite)
    const sum=k=>values(k).length?values(k).reduce((a,b)=>a+b,0):null
    const max=k=>values(k).length?Math.max(...values(k)):null
    const clocks=[...new Set(values('rate'))].sort((a,b)=>a-b)
    return {all,clocks,good:good.length,total:all.length,
      attacks:sum('attacks'),expected:all.length*group.expected,
      lead:median(values('lead')),arm:median(values('arm')),first:median(values('first')),
      offset:median(values('offset')),worst:max('worst'),gap:max('gap'),
      late:sum('late'),steps:sum('steps'),lateVoices:sum('lateVoices'),restarts:sum('restarts'),
      offsets:all.filter(s=>s.trace.state==='offset').length,
      loose:all.filter(s=>s.trace.state==='unmatched').length}
  }
  function compare(a,b){
    const modes={}
    for(const mode of new Set(['balanced',a?.other,b?.other])){
      if(!mode)continue
      const left=summary(a,mode),right=summary(b,mode)
      let reason=''
      if(a&&b){
        if(a.workload!==b.workload)reason='Different workloads'
        else if(a.other!==b.other)reason='Different mode pairs'
        else if(a.gap!==b.gap)reason='Different injected delays'
        else if(left.good!==left.total||right.good!==right.total)reason='Incomplete takes'
        else if(left.clocks.length!==1||right.clocks.length!==1||left.clocks[0]!==right.clocks[0])reason='Different sample rates'
      }
      const delta={}
      if(left&&right&&!reason){
        for(const key of ['lead','arm','first','offset','worst','gap'])
          delta[key]=round(right[key]-left[key])
      }
      modes[mode]={left,right,reason,delta}
    }
    return {modes}
  }
  // One observation per take. A slow marker must not count as a separate
  // repetition, and partial takes must not contribute invented zeroes.
  function byOrder(group){
    const bins=new Map()
    group.pairs.forEach((pair,i)=>{
      for(const mode of ['balanced',group.other]){
        const s=pair[mode],rate=s.rate??null
        const key=[mode,pair.first,rate].join('/')
        if(!bins.has(key))bins.set(key,{mode,first:pair.first,rate,samples:[]})
        bins.get(key).samples.push({pair:i+1,take:s})
      }
    })
    const out=[]
    for(const {mode,first,rate,samples} of bins.values()){
      const complete=samples.filter(x=>x.take.status==='ok')
      const values=(key,list=samples)=>list.map(x=>x.take[key]).filter(Number.isFinite)
      const sum=key=>{
        const v=values(key)
        return v.length?v.reduce((a,b)=>a+b):null
      }
      const trace=state=>samples.filter(x=>x.take.trace.state===state).length
      const errors=values('worst',complete).sort((x,y)=>x-y)
      const worst=errors.at(-1)??null
      const peak=complete.find(x=>x.take.worst===worst)
      const gaps=values('gap')
      out.push({
        mode,first,rate,total:samples.length,good:complete.length,
        attacks:sum('attacks'),expected:samples.length*group.expected,
        median:median(errors),p95:errors[Math.ceil(.95*errors.length)-1]??null,
        worst,peakPair:peak?.pair??null,marker:peak?.take.marker??null,
        start:median(values('first',complete)),gap:gaps.length?Math.max(...gaps):null,
        late:sum('late'),lateVoices:sum('lateVoices'),restarts:sum('restarts'),
        unavailable:trace('unavailable'),missing:trace('missing'),extra:trace('extra'),
        reference:trace('reference'),loss:trace('frame-loss'),unknown:trace('unknown'),
        offsets:trace('offset'),loose:trace('unmatched')
      })
    }
    return out
  }
  function formatCsv(rows){
    const cell=x=>'"'+String(x??'').replaceAll('"','""')+'"'
    return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
  }
  // A comparison spans all workloads for a pair of sources. Never select a
  // convenient subset of attempts or silently pair two candidate baselines.
  function matched(a,b){
    const bins=new Map(),rows=[]
    for(const [side,groups] of [['left',a],['right',b]])if(groups){
      for(const g of Array.isArray(groups)?groups:[groups]){
        for(const s of byOrder(g)){
          const key=JSON.stringify([g.environment,g.workload,g.other,g.gap,s.mode,s.first,s.rate])
          if(!bins.has(key))bins.set(key,{left:[],right:[]})
          bins.get(key)[side].push({...s,group:g})
        }
      }
    }
    function row(left,right,reason=''){
      const delta={}
      if(!reason){
        if(!left||!right)reason=left?'Only A':'Only B'
        else if(!left.rate)reason='Unknown sample rate'
        else if(left.good!==left.total||right.good!==right.total)reason='Incomplete takes'
        else if(left.total!==right.total)reason='Different trial counts'
        else for(const key of ['median','p95','worst','start','gap','late','lateVoices','restarts']){
          if(left[key]!=null&&right[key]!=null)delta[key]=round(right[key]-left[key])
        }
      }
      const warning=[left,right].some(s=>s&&(s.good<s.total||s.late||s.lateVoices||
        s.restarts||s.offsets||s.loose||s.unknown))
      rows.push({left,right,reason,delta,warning})
    }
    for(const {left,right} of bins.values()){
      if(left.length>1||right.length>1){
        for(const s of left)row(s,null,'Multiple sources')
        for(const s of right)row(null,s,'Multiple sources')
      }else row(left[0],right[0])
    }
    return rows
  }
  function matchedCsv(a,b){
    const times={median:'medianWorstMs',p95:'p95WorstMs',worst:'worstMs',start:'medianFirstMs',
      gap:'maxGapMs',late:'lateSteps',lateVoices:'lateVoices',restarts:'restarts'}
    const fields={good:'complete',total:'attempts',attacks:'detected',expected:'expected',
      ...times,peakPair:'worstPair',marker:'worstMarker',missing:'missing',extra:'extra',
      unavailable:'unavailable',reference:'badReference',loss:'frameLoss',
      unknown:'noTrace',offsets:'traceOffset',loose:'traceUnmatched'}
    const header=(side,metrics)=>Object.values(metrics).map(k=>side+'_'+k)
    const rows=[['sourceA','sourceB','workload','injectedGapMs','alternate','firstMode',
      'mode','rate','comparison','warning','runtimeReported',...header('A',fields),
      ...header('B',fields),...header('B_minus_A',times)]]
    const source=s=>s?.group.source?'Studio · '+s.group.source:''
    const values=(s,metrics)=>Object.keys(metrics).map(k=>s?.[k])
    for(const {left,right,reason,delta,warning} of matched(a,b)){
      const s=left||right,g=s.group
      rows.push([source(left),source(right),g.workload,g.gap,g.other,s.first,s.mode,s.rate,
        reason||'Matched',warning,g.identified,...values(left,fields),...values(right,fields),
        ...values(delta,times)])
    }
    return formatCsv(rows)
  }
  function orderCsv(a,b){
    const rows=[['source','edition','workload','injectedGapMs','alternate','firstMode','mode',
      'position','rate','complete','attempts','detected','expected','medianWorstMs','p95WorstMs',
      'worstMs','worstPair','worstMarker','medianFirstMs','maxGapMs','lateSteps','lateVoices',
      'restarts','unavailable','missing','extra','badReference','frameLoss','noTrace',
      'traceOffset','traceUnmatched']]
    for(const [side,groups] of [['A',a],['B',b]])if(groups){
      for(const g of Array.isArray(groups)?groups:[groups]){
        for(const s of byOrder(g)){
          rows.push([side,g.source?'Studio · '+g.source:'',g.workload,g.gap,g.other,s.first,s.mode,
            s.mode===s.first?1:2,s.rate,s.good,s.total,s.attacks,s.expected,s.median,s.p95,
            s.worst,s.peakPair,s.marker,s.start,s.gap,s.late,s.lateVoices,s.restarts,
            s.unavailable,s.missing,s.extra,s.reference,s.loss,s.unknown,s.offsets,s.loose])
        }
      }
    }
    return formatCsv(rows)
  }
  function csv(a,b){
    const rows=[['source','edition','workload','injectedGapMs','pair','firstMode','mode','status',
      'rate','detected','expected','armMs','leadMs','firstMs','offsetMs','worstMs','worstMarker',
      'signedDeviationMs','maxGapMs','lateSteps','steps','lateVoices','restarts','trace',
      'dueMinusAttackMs','mappedGapMs','unmatchedMarkers']]
    for(const [side,g] of [['A',a],['B',b]])if(g){
      g.pairs.forEach((p,i)=>{
        for(const mode of ['balanced',g.other]){
          const s=p[mode],t=s.trace
          // Prefix the untrusted source label so it cannot become a formula.
          rows.push([side,g.source?'Studio · '+g.source:'',g.workload,g.gap,i+1,p.first,mode,s.status,
            s.rate,s.attacks,g.expected,s.arm,s.lead,s.first,s.offset,s.worst,s.marker,s.deviation,
            s.gap,s.late,s.steps,s.lateVoices,s.restarts,t.state,t.dueMinusAttackMs,t.mappedGapMs,
            s.unmatched?.join(' ')])
        }
      })
    }
    return formatCsv(rows)
  }
  function mount(root){
    const sections=['A','B']
    root.innerHTML=`
      <details class="benchPanel" id="tcPanel">
        <summary>Compare saved timing</summary>
        <fieldset id="tcControls">
          <p>Choose timing JSON files, or use the last completed check. Open the same workload and mode pair to compare versions. Files stay in this tab.</p>
          <div class="tcSources"></div>
          <output id="tcStatus" role="status"></output>
          <div id="tcAnalysis" hidden>
            <details id="tcMatched">
              <summary>Match across releases</summary>
              <p>Compare every workload for the two selected sources. Groups must share the reported runtime, host, mode pair, order, sample rate and injected delay. Only equal counts of complete takes get a difference.</p>
              <button id="tcPairFile" hidden>Compare editions in A</button>
              <output id="tcMatchNote" role="status"></output>
              <div id="tcMatchControls" hidden>
                <div class="actions">
                  <label>Show <select id="tcMatchFilter">
                    <option value="all">All groups</option>
                    <option value="changed">Changed peaks</option>
                    <option value="warning">Warnings</option>
                    <option value="unmatched">No difference available</option>
                  </select></label>
                  <button id="tcMatchedCsv">Save matched CSV</button>
                </div>
                <select id="tcMatchGroup" aria-label="Timing comparison group"></select>
                <div id="tcMatchRow" aria-live="polite"></div>
              </div>
            </details>
            <details id="tcRepeats">
              <summary>Repeats by order</summary>
              <div class="actions">
                <label>Show <select id="tcOrderFilter">
                  <option value="all">Both orders</option>
                  <option value="balanced">Balanced first</option>
                  <option value="other">Live or Stage first</option>
                </select></label>
                <button id="tcOrderCsv">Save all groups CSV</button>
              </div>
              <p>OK / all counts complete takes against attempts. Each complete take contributes its worst timing error in ms. P95 is the 95th percentile. With fewer than 20 takes it equals the maximum.</p>
              <p id="tcOrderNote" aria-live="polite"></p>
              <div id="tcOrderRows"></div>
              <p>The tables use the groups selected above. The order CSV includes all groups and both orders from the loaded files.</p>
            </details>
            <div id="tcResults"></div>
            <p>Times in ms. Arm, start lead, first attack and offset are medians. Worst residual uses complete takes only. A single outlier can change the maximum.</p>
            <details id="tcDetails"><summary>Inspect every take</summary>
              <div class="tcEntries" id="tcEntries" tabindex="0"></div>
            </details>
            <div class="actions"><button id="tcCsv">Save comparison CSV</button><button id="tcClear">Clear comparison</button></div>
          </div>
        </fieldset>
      </details>`
    const el=id=>document.getElementById('tc'+id)
    const put=(parent,tag,text)=>{
      const node=document.createElement(tag)
      node.textContent=text
      parent.append(node)
      return node
    }
    const format=x=>x==null?'—':String(x)
    const signed=x=>x>0?'+'+x:format(x)
    const sides={},selected=id=>sides[id]?.[Number(el('Group'+id).value)]
    const revision={A:0,B:0}
    let latest
    const status=(msg='',warn=false)=>{
      el('Status').textContent=msg
      el('Status').classList.toggle('tcWarning',warn)
    }
    function describe(s,count){
      const parts=[s.status,s.attacks===undefined?'No measurement':s.attacks+'/'+count+' attacks']
      if(s.worst!=null)parts.push('Worst '+s.worst+' ms at #'+s.marker+' ('+signed(s.deviation)+' ms)')
      if(s.lateVoices)parts.push(s.lateVoices+' late voice setups')
      if(s.late)parts.push(s.late+' late steps')
      if(s.restarts)parts.push(s.restarts+' restarts')
      if(s.gap!=null)parts.push(s.gap+' ms longest gap')
      const t=s.trace
      const notes={missing:'Missing attacks',extra:'Extra attacks',reference:'Incomplete reference',
        'frame-loss':'WAV length mismatch',unknown:'No marker trace',offset:'Trace misaligned',
        unmatched:'Check marker alignment'}
      if(notes[t.state])parts.push(notes[t.state])
      if(t.state==='offset')parts.push('Scheduled time minus observed onset '+signed(t.dueMinusAttackMs)+' ms')
      if(t.state==='offset'&&t.mappedGapMs!=null)parts.push('Frame map gap '+signed(t.mappedGapMs)+' ms')
      if(s.unmatched?.length)parts.push('Unmatched rows '+s.unmatched.join(', '))
      return parts.join(' · ')
    }
    function renderOrders(){
      const target=el('OrderRows'),filter=el('OrderFilter').value
      target.replaceChildren()
      el('OrderNote').textContent=''
      if(!el('Repeats').open||el('Analysis').hidden)return
      const tables=new Map(),notes=[]
      for(const side of sections){
        const g=selected(side)
        if(!g)continue
        const n=g.pairs.filter(p=>p.first==='balanced').length
        if(!n||n===g.pairs.length)notes.push('Only one order recorded on '+side+'.')
        else if(2*n!==g.pairs.length)notes.push('Unequal order counts on '+side+'.')
        for(const s of byOrder(g)){
          if(filter!=='all'&&s.first!==(filter==='other'?g.other:'balanced'))continue
          const heading=[title(s.mode),title(g.workload),'Balanced + '+title(g.other),
            g.gap?'injected '+g.gap+' ms':'',s.rate?s.rate+' Hz':'rate unknown'].filter(Boolean).join(' · ')
          if(!tables.has(heading))tables.set(heading,[])
          tables.get(heading).push({side,s})
        }
      }
      if(!tables.size)notes.push('No takes in this order.')
      else if(notes.length)notes.push('Try four pairs for two runs per order.')
      el('OrderNote').textContent=notes.join(' ')
      for(const [heading,rows] of tables){
        const table=put(target,'table','')
        table.createCaption().textContent=heading
        const head=table.createTHead().insertRow()
        const metrics=['Median','P95','Worst']
        for(const name of ['Played first','OK / all',...metrics])put(head,'th',name).scope='col'
        const body=table.createTBody()
        rows.sort((a,b)=>a.s.first.localeCompare(b.s.first))
        for(const {side,s} of rows){
          const row=body.insertRow()
          put(row,'th',side+' · '+title(s.first)).scope='row'
          put(row,'td',s.good+'/'+s.total)
          const values=[s.median,s.p95,s.worst]
          metrics.forEach((label,i)=>{put(row,'td',format(values[i])).dataset.metric=label})
          const detail=body.insertRow().insertCell()
          detail.colSpan=5
          const info=[]
          if(s.peakPair)info.push('Peak in '+side+' '+s.peakPair+' at #'+s.marker)
          if(s.start!=null)info.push('median first attack '+s.start+' ms')
          if(s.gap!=null)info.push('longest gap '+s.gap+' ms')
          if(s.attacks!=null)info.push(s.attacks+'/'+s.expected+' attacks')
          detail.textContent=info.join(' · ')
          const warnings=[]
          if(s.good<s.total)warnings.push((s.total-s.good)+' incomplete or unavailable')
          for(const [key,name] of Object.entries({missing:'missing attacks',extra:'extra attacks',
            reference:'incomplete reference',loss:'WAV length mismatch',unknown:'no marker trace',
            offsets:'trace misaligned',loose:'check marker alignment'})){
            if(s[key])warnings.push(name+' in '+s[key]+'/'+s.total)
          }
          for(const [count,name] of [[s.late,'late step'],[s.lateVoices,'late voice setup'],[s.restarts,'restart']]){
            if(count)warnings.push(count+' '+name+(count===1?'':'s'))
          }
          if(warnings.length)put(detail,'div',warnings.join(' · ')).className='tcWarning'
        }
      }
    }
    const sourceGroups=id=>sides[id]?.filter(g=>g.sourceId===selected(id)?.sourceId)
    let matches=[]
    function renderMatch(){
      const target=el('MatchRow'),row=matches[el('MatchGroup').value]
      target.replaceChildren()
      if(!row)return
      const {left,right,reason,delta}=row
      const s=left||right,g=s.group
      const table=put(target,'table','')
      table.createCaption().textContent=[title(g.workload),title(s.mode),'Balanced + '+title(g.other),
        title(s.first)+' first',s.rate?s.rate+' Hz':'unknown rate',g.gap?'injected '+g.gap+' ms':''].filter(Boolean).join(' · ')
      const head=table.createTHead().insertRow()
      for(const name of ['Metric','A','B','B − A'])put(head,'th',name).scope='col'
      const body=table.createTBody()
      function line(label,key,value=s=>s[key]){
        const tr=body.insertRow()
        if(key==='worst')tr.className='tcKey'
        put(tr,'th',label).scope='row'
        for(const side of [left,right])put(tr,'td',side?format(value(side)):'—')
        put(tr,'td',signed(delta[key]))
      }
      line('OK / all',null,s=>s.good+'/'+s.total)
      line('Attacks',null,s=>s.attacks==null?null:s.attacks+'/'+s.expected)
      for(const [key,name] of [['median','Median peak'],['p95','P95 peak'],['worst','Worst peak'],
        ['start','First attack'],['gap','Longest gap'],['late','Late steps'],
        ['lateVoices','Late setups'],['restarts','Restarts']])line(name,key)
      if(reason)put(target,'p',reason+' · No difference calculated.').className='tcWarning'
      for(const [side,item] of [['A',left],['B',right]])if(item){
        const warnings=[]
        for(const [key,name] of Object.entries({unavailable:'unavailable',missing:'missing attacks',
          extra:'extra attacks',reference:'incomplete reference',loss:'WAV length mismatch',
          unknown:'no marker trace',offsets:'trace misaligned',loose:'check marker alignment',
          late:'late steps',lateVoices:'late setups',restarts:'restarts'})){
          if(item[key])warnings.push(item[key]+' '+name)
        }
        if(item.good!==item.total)warnings.unshift((item.total-item.good)+' incomplete or unavailable')
        if(warnings.length)put(target,'p',side+' · '+warnings.join(' · ')).className='tcWarning'
      }
      put(target,'p','Times in ms. Peaks use each complete take’s worst absolute deviation. Positive B − A means a larger value in B. The CSV includes all groups for both sources.')
    }
    function renderMatches(){
      const a=selected('A'),b=selected('B'),note=el('MatchNote')
      matches=[]
      el('MatchGroup').replaceChildren()
      el('MatchRow').replaceChildren()
      el('MatchControls').hidden=true
      el('PairFile').hidden=true
      note.textContent=''
      if(!el('Matched').open||el('Analysis').hidden)return
      if(!a||!b){
        el('PairFile').hidden=!a||!sides.A.some(g=>g.edition!==a.edition&&g.environment===a.environment)
        note.textContent=el('PairFile').hidden?'Load a second source to compare releases.':
          'Use the next edition from this file as B, or load another file.'
        return
      }
      const rows=matched(sourceGroups('A'),sourceGroups('B')),filter=el('MatchFilter').value
      const ready=rows.filter(r=>!r.reason).length
      const summary=[ready+'/'+rows.length+' groups matched',rows.filter(r=>r.warning).length+' with warnings']
      if(a.environment!==b.environment)summary.push('Runtime or host details differ')
      else if(!a.identified)summary.push('Runtime details limited. Verify the host and renderer')
      if(a.edition===b.edition)summary.push(a.edition?'Same edition label':'Edition labels unavailable')
      el('MatchControls').hidden=false
      matches=rows.filter(r=>filter==='all'||filter==='unmatched'&&r.reason||
        filter==='warning'&&r.warning||filter==='changed'&&r.delta.worst)
      const list=el('MatchGroup')
      for(const [i,row] of matches.entries()){
        const s=row.left||row.right,g=s.group
        const label=[(i+1)+'/'+matches.length,title(g.workload),title(s.mode),title(s.first)+' first',
          s.rate?s.rate+' Hz':'rate unknown',g.gap?'injected '+g.gap+' ms':'',
          row.reason||signed(row.delta.worst)+' ms',row.warning?'Warning':'']
        list.add(new Option(label.filter(Boolean).join(' · '),i))
      }
      list.hidden=!matches.length
      if(list.hidden)summary.push('No groups in this filter')
      note.textContent=summary.join(' · ')
      renderMatch()
    }
    function render(){
      const a=selected('A'),b=selected('B')
      const target=el('Results'),entries=el('Entries')
      target.replaceChildren()
      entries.replaceChildren()
      el('Analysis').hidden=!a&&!b
      renderOrders()
      renderMatches()
      if(!a&&!b)return
      if(a&&b&&a.pairs.length!==b.pairs.length)
        put(target,'p','Different trial counts. Compare the individual takes too.').className='tcWarning'
      const firstShare=g=>g.pairs.filter(p=>p.first==='balanced').length/g.pairs.length
      if(a&&b&&firstShare(a)!==firstShare(b))
        put(target,'p','Different proportions of Balanced-first pairs. Check Repeats by order before interpreting changes.').className='tcWarning'
      for(const [mode,{left,right,delta,reason}] of Object.entries(compare(a,b).modes)){
        const table=put(target,'table',''),head=table.createTHead().insertRow()
        for(const name of [title(mode),'A','B','B − A'])put(head,'th',name).scope='col'
        table.setAttribute('aria-label',title(mode)+' timing in milliseconds')
        const body=table.createTBody()
        const line=(name,value,key)=>{
          const row=body.insertRow()
          if(name==='Attacks'||key==='worst')row.className='tcKey'
          put(row,'th',name).scope='row'
          for(const group of [left,right])put(row,'td',group?format(value(group)):'—')
          put(row,'td',signed(delta[key]))
        }
        line('Rate (Hz)',s=>s.clocks.join(' / ')||null)
        line('Complete',s=>s.good+'/'+s.total)
        line('Attacks',s=>s.attacks===null?null:s.attacks+'/'+s.expected)
        for(const [name,k] of [['Arm','arm'],['Start lead','lead'],['First attack','first'],
          ['Offset','offset'],['Worst residual','worst'],['Longest gap','gap'],
          ['Late setups','lateVoices'],['Late steps','late'],['Restarts','restarts']])line(name,s=>s[k],k)
        if(reason)put(target,'p',reason+' · Time differences hidden.').className='tcWarning'
        for(const [side,s] of [['A',left],['B',right]])if(s){
          const warnings=[]
          if(s.total>s.good)warnings.push((s.total-s.good)+' incomplete or unavailable')
          if(s.all.some(t=>t.trace.state==='missing'))warnings.push('Missing attacks')
          if(s.offsets)warnings.push('Trace misaligned in '+s.offsets+' of '+s.total)
          if(s.loose)warnings.push('Check marker alignment in '+s.loose+' of '+s.total)
          if(warnings.length)put(target,'p',side+' · '+warnings.join(' · ')).className='tcWarning'
        }
      }
      for(const side of sections){
        const g=selected(side)
        if(g)g.pairs.forEach((p,i)=>{
          for(const mode of [p.first,p.first==='balanced'?g.other:'balanced']){
            const s=p[mode]
            const row=put(entries,'p',side+' '+(i+1)+' · '+title(mode)+' · '+describe(s,g.expected))
            if(s.status!=='ok'||s.trace.unmatched||s.late||s.restarts||s.lateVoices)row.className='tcWarning'
          }
        })
      }
      entries.scrollTop=0
    }
    function load(side,data,name,preferred){
      const list=el('Group'+side)
      sides[side]=data
      list.replaceChildren()
      data.forEach((g,i)=>{
        const titleText=[g.source,g.workload,'Balanced + '+title(g.other),
          g.gap?'injected '+g.gap+' ms':'',g.pairs.length+' pair'+(g.pairs.length===1?'':'s')].filter(Boolean).join(' · ')
        list.add(new Option(titleText,i))
      })
      const other=selected(side==='A'?'B':'A')
      const match=preferred??(other&&data.findIndex(g=>g.workload===other.workload&&g.other===other.other&&g.gap===other.gap))
      if(match>=0)list.selectedIndex=match
      el('Name'+side).textContent=name
      list.hidden=data.length===1
      list.onchange()
    }
    for(const side of sections){
      const source=put(root.querySelector('.tcSources'),'div','')
      source.innerHTML=`
        <div class="actions"><button id="tcOpen${side}">Open ${side}</button>
        <button id="tcUse${side}" disabled>Use latest as ${side}</button></div>
        <input type="file" id="tcFile${side}" accept=".json,.jsonl" hidden>
        <output id="tcName${side}">Empty</output>
        <select hidden id="tcGroup${side}" aria-label="Report group ${side}"></select>
        <output id="tcInfo${side}"></output>`
      const input=el('File'+side)
      el('Group'+side).onchange=()=>{
        const g=selected(side)
        el('Info'+side).textContent=el('Group'+side).selectedOptions[0].textContent+
          ' · Balanced first '+g.pairs.filter(p=>p.first==='balanced').length+'/'+g.pairs.length
        status()
        render()
      }
      el('Open'+side).onclick=()=>input.click()
      input.onchange=async()=>{
        const file=input.files[0]
        input.value=''
        if(!file)return
        const token=++revision[side]
        status('Checking '+side+'…')
        try{
          if(file.size>bytes)throw Error('Choose a timing file of at most 2 MiB.')
          const text=await file.text()
          if(token===revision[side])load(side,parse(text),file.name)
        }catch(error){if(token===revision[side])status(error.message+' Previous results kept.',true)}
      }
      el('Use'+side).onclick=()=>{
        revision[side]++
        try{load(side,review(latest),'Latest timing check')}
        catch(e){status(e.message,true)}
      }
    }
    el('Csv').onclick=()=>download('Studio-timing-comparison.csv',
      new Blob([csv(selected('A'),selected('B'))],{type:'text/csv;charset=utf-8'}))
    el('Repeats').ontoggle=renderOrders
    el('OrderFilter').onchange=renderOrders
    el('OrderCsv').onclick=()=>download('Studio-timing-orders.csv',
      new Blob([orderCsv(sides.A,sides.B)],{type:'text/csv;charset=utf-8'}))
    el('Matched').ontoggle=renderMatches
    el('MatchFilter').onchange=renderMatches
    el('MatchGroup').onchange=renderMatch
    el('MatchedCsv').onclick=()=>download('Studio-timing-matched.csv',
      new Blob([matchedCsv(sourceGroups('A'),sourceGroups('B'))],{type:'text/csv;charset=utf-8'}))
    el('PairFile').onclick=()=>{
      const a=selected('A')
      if(!a||selected('B'))return
      const index=sides.A.findIndex(g=>g.edition!==a.edition&&g.environment===a.environment)
      if(index<0)return
      revision.B++
      load('B',sides.A,el('NameA').textContent,index)
    }
    el('Clear').onclick=()=>{
      el('OrderFilter').value='all'
      el('MatchFilter').value='all'
      for(const side of sections){
        revision[side]++
        delete sides[side]
        el('Name'+side).textContent='Empty'
        el('Info'+side).textContent=''
        el('Group'+side).replaceChildren()
        el('Group'+side).hidden=true
      }
      render()
      status('Comparison cleared.')
    }
    return {offer(receipt){
      latest=receipt
      for(const side of sections)el('Use'+side).disabled=false
    },busy(value){
      el('Controls').disabled=value
      if(value){
        for(const side of sections)revision[side]++
        status()
      }
    }}
  }
  const root=globalThis.document?.getElementById('timingCompare')
  return Object.freeze({review,compare,parse,csv,byOrder,orderCsv,matched,matchedCsv,...(root?mount(root):{})})
})()

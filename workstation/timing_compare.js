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
  const armParts=['contextMs','graphMs','resumeMs','clockMs','recorderMs']
  const startupFields=['policy',...armParts,'targetMs','clockAgeMs','waitMs','firstProgressMs','checks','steady']
  function startup(s){
    const d=s.startup
    if(!object(d)||!['steady','warm','fixed','fallback'].includes(d.policy))return
    if(![...armParts,'targetMs','clockAgeMs','waitMs'].every(k=>number(d[k])&&d[k]>=0)||
      !integer(d.checks)||!integer(d.steady)||d.steady>d.checks||
      !(d.firstProgressMs===null||number(d.firstProgressMs)&&d.firstProgressMs>=0&&d.firstProgressMs<=d.waitMs)||
      d.waitMs>d.clockMs+.002||
      Math.abs(armParts.reduce((sum,k)=>sum+d[k],0)-s.startupMs)>.005)return
    if(d.policy==='steady'&&(d.steady<3||d.clockAgeMs<100||d.clockAgeMs>d.targetMs))return
    return Object.fromEntries(startupFields.map(k=>[k,d[k]]))
  }
  function take(s,expected,workload){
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
    // Rebuild the estimate from the two audio frames. A late port message
    // cannot tell us when the signal began. Older files lack that anchor.
    const phase=startup(s)
    if(phase)result.startup=phase
    const pulse=s.firstSignal
    if(s.sustainedGuards!=null&&integer(s.sustainedGuards))result.extensions=s.sustainedGuards
    if(s.status==='ok'&&object(pulse)&&integer(pulse.sample)&&
      pulse.sample===Math.round(result.first*s.rate/1000)&&pulse.sample<c?.wavFrames&&
      number(pulse.armMs)&&pulse.armMs>=0&&pulse.armMs<=s.startupMs+.01){
      if(number(pulse.deliveryMs)&&pulse.deliveryMs>=pulse.armMs&&pulse.deliveryMs===s.actionToNoticeMs)
        result.notice=pulse.deliveryMs
      if(integer(pulse.frame)&&integer(pulse.armFrame)&&pulse.frame>=pulse.armFrame&&
        number(s.actionToAudioMs)&&s.actionToAudioMs===round(pulse.armMs+(pulse.frame-pulse.armFrame)*1000/s.rate))
        result.audio=s.actionToAudioMs
    }
    // The longest timer gap may fall in the recording tail. Keep that
    // distinct from older files with no wake diagnostic.
    const wake=s.longestWake
    if(object(wake)){
      if(wake.nextStep===null&&wake.marginMs===null)result.wake={state:'tail'}
      else if(integer(wake.nextStep)&&wake.nextStep>0&&wake.nextStep<=s.steps&&number(wake.marginMs))
        result.wake={state:'pending',step:wake.nextStep,margin:wake.marginMs}
    }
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
      observeRolls(s,result,workload,residuals)
    }else observeRolls(s,result,workload)
    return result
  }
  // The two mixers share a clock. Only the probe mixer reaches the WAV.
  // Capture evidence from the archived score only, independent of user edits.
  function observeRolls(s,take,workload,residuals){
    const long=workload==='sustained',loaded=workload!=='reference'
    const markers=StudioBenchmark.markerSteps(long)
    const rollCount=loaded?(long?8:2):0
    const layer=new Map()
    if(s.rollTrace!==undefined){
      check(Array.isArray(s.rollTrace)&&s.rollTrace.length===2*rollCount)
      let late=0
      s.rollTrace.forEach((r,i)=>{
        const step=7*Math.floor(i/2)+6+i%2
        check(object(r)&&r.step===step&&r.voices===(i%2?23:20)&&
          integer(r.lateVoices)&&r.lateVoices<=r.voices&&number(r.minMarginMs)&&
          number(r.stepMs)&&typeof r.preview==='boolean'&&typeof r.restarted==='boolean')
        check((r.lateVoices?r.minMarginMs<=0:r.minMarginMs>=0))
        late+=r.lateVoices
        layer.set(step,{voices:r.voices,lateVoices:r.lateVoices,minMarginMs:r.minMarginMs,
          stepMs:r.stepMs,preview:r.preview,restarted:r.restarted})
      })
      check(!layer.size||s.lateVoices>=late)
    }
    const trace=s.markerTrace
    const scoreOK=!!trace&&trace.every((m,i)=>m.step===markers[i])
    const setupOK=scoreOK&&(s.loadVoices==null||s.loadVoices===(long?668:loaded?167:0))
    if(setupOK)take.evidence=StudioBenchmark.probeEvidence(s)
    const aligned=setupOK&&take.trace.state==='aligned'&&!!residuals&&
      trace.every((m,i)=>m.attackMs===s.attackMs[i])
    if(setupOK&&number(trace[0].entryMs))take.entry=trace[0].entryMs
    // Do not silently shift an unmatched attack onto the next step. The
    // overall peak and warnings remain available even with no attribution.
    take.attribution=aligned?'aligned':!trace?'no trace':!setupOK?'score mismatch':
      !residuals?'incomplete':'check alignment'
    take.rollTrace=layer.size>0
    take.events=[]
    for(let step=1;step<=s.steps;step++){
      const index=markers.indexOf(step)
      const phase=!loaded?'isolated':step%7===6?'first':step%7===0?'follow':
        step>1&&step%7===1?'after':'between'
      const onRoll=phase==='first'||phase==='follow'
      if(index<0&&!onRoll)continue
      const m=setupOK&&index>=0?trace[index]:null
      const setup=layer.get(step)
      take.events.push({
        step,phase,roll:onRoll?Math.ceil(step/7):phase==='after'?(step-1)/7:null,
        marker:index<0?null:index+1,
        deviation:aligned&&index>=0?residuals[index]:null,
        readyMs:number(m?.readyMs)?m.readyMs:null,
        stepMs:setup?.stepMs??(number(m?.stepMs)?m.stepMs:null),
        shiftMs:m?.shiftMs??null,setup
      })
    }
  }

  // A probe's setup and a delayed callback have separate clocks. Never
  // attribute a recorded onset to the first step when marker matching failed.
  const spacing=t=>StudioBenchmark.probeSpacing(t.evidence,t.events?.[0]?.shiftMs,t.trace.state)
  // A same-work replay for the first Live marker. The alternative margin
  // changes only the lead. It does not model a different chord or move audio.
  function leadReplay(t){
    const first=t.events?.[0],step=first?.stepMs,ready=first?.readyMs
    if(t.attribution!=='aligned'||t.restarts||![24,44].includes(t.lead)||
       ![step,t.entry,ready].every(number)||step>t.lead||step<t.entry||t.entry<ready)return
    const work=round(t.lead-ready)
    return {work,reference:round(24-work),dense:round(44-work)}
  }
  function starts(a,b){
    const rows=[]
    for(const [side,groups] of [['A',a],['B',b]])if(groups){
      for(const g of Array.isArray(groups)?groups:[groups])g.pairs.forEach((p,i)=>{
        for(const mode of ['balanced',g.other]){
          const t=p[mode],probe=t.events?.[0]
          const later=t.events?.slice(1).filter(e=>e.deviation!=null)
          const peak=later?.reduce((x,y)=>!x||Math.abs(y.deviation)>Math.abs(x.deviation)?y:x,null)
          rows.push({side,group:g,pair:i+1,first:p.first,mode,take:t,
            replay:mode==='live'?leadReplay(t):undefined,
            firstDeviation:probe?.deviation??null,laterPeak:peak?Math.abs(peak.deviation):null,
            laterStep:peak?.step??null,step:probe?.stepMs??null,entry:t.entry??null,
            ready:probe?.readyMs??null,shift:probe?.shiftMs??null,
            wake:t.wake?.state??'unknown',next:t.wake?.step??null,margin:t.wake?.margin??null})
        }
      })
    }
    return rows
  }
  function startsCsv(a,b){
    const probes=['beforeMs','setupMs','wavPeak','quietMs','meterPeak','meterAttack']
    const clocks=['state','armFrame','firstFrame','firstJumpSample','onsetFrame','wavSample','priorDriftFrames','graphMs','wavMs','equalDrift','count']
    const entries=starts(a,b)
    const timeouts=entries.some(r=>r.take.progress)?StudioBenchmark.timeoutFields:[]
    const rows=[['source','edition','workload','injectedGapMs','pair','firstMode','mode',
      'rate','takeStatus','attacks','expected','trace','attribution','firstDetectedMs',
      'takePeakMs','firstDeviationMs','laterPeakMs','laterPeakStep','armMs','startLeadMs',
      'firstStepMarginMs','firstEntryMarginMs','firstReadyMarginMs','firstShiftMs',
      'maxGapMs','nextState','nextStep','nextMarginMs','lateVoices','lateSteps','restarts',
      'dueMinusAttackMs','mappedGapMs','actionToAudioMs','actionToNoticeMs','sustainedGuards',...startupFields,
      'workletJumps','wavMinusRecorderFrames',...[1,2].flatMap(i=>probes.map(k=>'probe'+i+'_'+k)),'probeSpacing',
      'probe1_deadline','probe2_deadline',...clocks.map(k=>'opening_'+k),...timeouts.map(k=>'timeout_'+k)]]
    for(const r of entries){
      const {group:g,take:t}=r
      rows.push([r.side,g.source?'Studio · '+g.source:'',g.workload,g.gap,r.pair,r.first,r.mode,
        t.rate,t.status,t.attacks,g.expected,t.trace.state,t.attribution??'unavailable',t.first,
        t.worst,r.firstDeviation,r.laterPeak,r.laterStep,t.arm,t.lead,r.step,r.entry,r.ready,r.shift,
        t.gap,r.wake,r.next,r.margin,t.lateVoices,t.late,t.restarts,t.trace.dueMinusAttackMs,t.trace.mappedGapMs,t.audio,t.notice,t.extensions,...startupFields.map(k=>t.startup?.[k]),
        t.evidence?.jumps,t.evidence?.frameDelta,...[0,1].flatMap(i=>{
          const p=t.evidence?.probes[i]
          return [p?.beforeMs,p?.setupMs,p?.wavPeak,p?.quietMs,p?.monitor?.peak,p?.monitor?.attack]
        }),spacing(t),t.evidence?.deadlines?.[0],t.evidence?.deadlines?.[1],
        ...clocks.map(k=>t.evidence?.opening?.[k]),...timeouts.map(k=>t.progress?.[k])])
    }
    return formatCsv(rows)
  }

  const phaseNames={isolated:'Isolated',first:'Roll start',follow:'Roll end',after:'After roll',between:'Other steps'}
  function rolls(group){
    const rows=[]
    group.pairs.forEach((pair,i)=>{
      for(const mode of ['balanced',group.other]){
        const take=pair[mode],events=take.events??[]
        const phases=[]
        for(const [phase,name] of Object.entries(phaseNames)){
          const points=events.filter(e=>e.phase===phase)
          if(!points.length)continue
          const deviations=points.filter(e=>e.deviation!=null)
          const peak=deviations.reduce((x,y)=>!x||Math.abs(y.deviation)>Math.abs(x.deviation)?y:x,null)
          const setups=points.filter(e=>e.setup)
          const ready=points.map(e=>e.readyMs).filter(number)
          phases.push({phase,name,steps:points.length,measurements:deviations.length,
            markers:points.filter(e=>e.marker).length,
            worst:peak?Math.abs(peak.deviation):null,peakStep:peak?.step??null,
            minReadyMs:ready.length?Math.min(...ready):null,
            minMarginMs:setups.length?Math.min(...setups.map(e=>e.setup.minMarginMs)):null,
            lateVoices:setups.length?setups.reduce((n,e)=>n+e.setup.lateVoices,0):null,
            voices:setups.length?setups.reduce((n,e)=>n+e.setup.voices,0):null})
        }
        rows.push({pair:i+1,first:pair.first,mode,take,phases,events})
      }
    })
    return rows
  }
  function rollCsv(a,b){
    const rows=[['source','edition','workload','injectedGapMs','pair','firstMode','mode',
      'rate','takeStatus','attacks','expected','takePeakMs','trace','attribution',
      'step','phase','roll','marker','markerDeviationMs','markerReadyMs','markerShiftMs',
      'stepMarginMs','loadVoices','lateLoadVoices','minLoadMarginMs','earlyWindow','restarted']]
    for(const [side,g] of [['A',a],['B',b]])if(g){
      for(const {pair,first,mode,take:t,events} of rolls(g)){
        for(const e of events.length?events:[{}]){
          const x=e.setup
          rows.push([side,g.source?'Studio · '+g.source:'',g.workload,g.gap,pair,first,mode,
            t.rate,t.status,t.attacks,g.expected,t.worst,t.trace.state,t.attribution??'unavailable',
            e.step,e.phase,e.roll,e.marker,e.deviation,e.readyMs,e.shiftMs,e.stepMs,
            x?.voices,x?.lateVoices,x?.minMarginMs,x?.preview,x?.restarted])
        }
      }
    }
    return formatCsv(rows)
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
      groups.get(key).pairs.push({first:r.first,balanced:take(r.balanced,expected,workload),[other]:take(r[other],expected,workload)})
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
    return reviewWithProgress(data)
  }
  // Older offline worksheets use the same unextended validator above. Add
  // progress only to unavailable takes and keep them out of all summaries.
  function reviewWithProgress(data){
    const groups=review(data)
    const rows=Array.isArray(data)?data:[data]
    if(!rows.some(r=>r.balanced.progress||(r.live??r.stage).progress))return groups
    const pending=new Map()
    for(const g of groups)pending.set(g,g.pairs.filter(p=>
      p.balanced.status==='unavailable'||p[g.other].status==='unavailable'))
    for(const r of rows){
      if(r.balanced.status!=='unavailable'&&(r.live??r.stage).status!=='unavailable')continue
      const [key]=review(r)
      const g=groups.find(group=>group.sourceId===key.sourceId&&group.workload===key.workload&&
        group.other===key.other&&group.gap===key.gap)
      const pair=pending.get(g).shift()
      for(const mode of ['balanced',g.other]){
        const progress=StudioBenchmark.timeoutProgress(r[mode],g.workload)
        if(progress)pair[mode].progress=progress
      }
    }
    return groups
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
  // Match whole attempts first. A quiet position carries setup evidence but
  // cannot become a zero-error probe. A take contributes at most one peak.
  function startSummary(side,step,positions,probes){
    if(!side)return null
    const {group,mode,first,rate,total}=side
    const hits=[],setups=[],peaks=[]
    group.pairs.forEach((pair,i)=>{
      const t=pair[mode]
      if(pair.first!==first||(t.rate??null)!==rate)return
      let peak
      for(const e of t.events??[]){
        if(e.phase!=='first'||(step&&e.step!==step))continue
        if(e.setup)setups.push(e.setup)
        if(e.deviation==null)continue
        hits.push(e)
        const value=Math.abs(e.deviation)
        if(!peak||value>peak.value)peak={pair:i+1,step:e.step,value}
      }
      if(peak)peaks.push(peak)
    })
    const high=peaks.reduce((a,b)=>!a||b.value>a.value?b:a,null)
    const sum=k=>setups.length?setups.reduce((n,e)=>n+Number(e[k]),0):null
    const ready=hits.map(e=>e.readyMs).filter(number)
    const planned=(step?Number(probes.includes(step)):probes.length)*total
    const starts=(step?1:positions.length)*total
    return {group,mode,first,rate,total,good:side.good,late:side.late,lateVoices:side.lateVoices,
      restarts:side.restarts,offsets:side.offsets,unknown:side.unknown,loose:side.loose,
      probes:hits.length,planned,starts,tracked:setups.length,
      median:median(peaks.map(p=>p.value)),worst:high?.value??null,
      peakPair:high?.pair??null,peakStep:high?.step??null,
      minReadyMs:ready.length?Math.min(...ready):null,ready:ready.length,
      minMarginMs:setups.length?Math.min(...setups.map(e=>e.minMarginMs)):null,
      early:sum('preview'),voices:sum('voices'),lateLoads:sum('lateVoices')}
  }
  function rollMatches(a,b){
    const rows=[]
    for(const match of matched(a,b)){
      const {group:g}=match.left||match.right
      if(g.workload==='reference')continue
      const long=g.workload==='sustained'
      const positions=Array.from({length:long?8:2},(_,i)=>6+7*i)
      const probes=StudioBenchmark.markerSteps(long).filter(step=>positions.includes(step))
      function at(step){
        const left=startSummary(match.left,step,positions,probes)
        const right=startSummary(match.right,step,positions,probes)
        const sides=[left,right].filter(Boolean),delta={}
        const incomplete=sides.some(s=>s.probes!==s.planned)
        const tracked=sides.every(s=>s.tracked===s.starts)
        const reason=match.reason||(sides.some(s=>s.restarts)?'Restart in take':
          incomplete?'Incomplete probe evidence':!sides[0].planned&&!tracked?'Setup evidence unavailable':'')
        if(!reason){
          const keys=[]
          if(left.planned){
            keys.push('median','worst')
            if(sides.every(s=>s.ready===s.planned))keys.push('minReadyMs')
          }
          if(tracked)keys.push('minMarginMs','lateLoads','early')
          for(const key of keys)delta[key]=round(right[key]-left[key])
        }
        const warning=match.warning||incomplete||sides.some(s=>
          s.tracked>0&&s.tracked<s.starts||s.minReadyMs<0||s.lateLoads)
        return {step,left,right,reason,delta,warning}
      }
      rows.push({...at(null),positions:positions.map(at)})
    }
    return rows
  }
  function rollMatchesCsv(a,b){
    const times={median:'medianPeakMs',worst:'worstPeakMs',minReadyMs:'minProbeReadyMs',
      minMarginMs:'minLoadMarginMs',lateLoads:'lateStartVoices',early:'earlyStarts'}
    const fields={good:'complete',total:'attempts',probes:'measuredProbes',planned:'plannedProbes',
      ready:'probeMargins',tracked:'trackedStarts',starts:'plannedStarts',voices:'startVoices',...times,
      peakPair:'peakPair',peakStep:'peakStep',late:'takeLateSteps',lateVoices:'takeLateVoices',
      restarts:'takeRestarts',offsets:'traceOffset',loose:'traceUnmatched',unknown:'noTrace'}
    const header=(side,keys)=>Object.values(keys).map(k=>side+'_'+k)
    const values=(s,keys)=>Object.keys(keys).map(k=>s?.[k])
    const source=s=>s?.group.source?'Studio · '+s.group.source:''
    const rows=[['sourceA','sourceB','workload','injectedGapMs','alternate','firstMode','mode',
      'rate','step','comparison','warning','runtimeReported',...header('A',fields),
      ...header('B',fields),...header('B_minus_A',times)]]
    for(const group of rollMatches(a,b)){
      for(const {step,left,right,reason,delta,warning} of [group,...group.positions]){
        const s=left||right,g=s.group
        rows.push([source(left),source(right),g.workload,g.gap,g.other,s.first,s.mode,s.rate,
          step??'All starts',reason||'Matched',warning,g.identified,...values(left,fields),
          ...values(right,fields),...values(delta,times)])
      }
    }
    return formatCsv(rows)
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
            <details id="tcStarts">
              <summary>First attack &amp; timer gaps</summary>
              <div class="actions">
                <label>Show <select id="tcStartFilter">
                  <option value="all">Largest first deviations</option>
                  <option value="audio">Longest wait to first audio</option>
                  <option value="late">Late first setups</option>
                  <option value="deadlines">Late probe 1 or 2</option>
                  <option value="gaps">Longest timer gaps</option>
                  <option value="overdue">Overdue after gap</option>
                  <option value="uncertain">Unconfirmed starts</option>
                  <option value="timeouts">Timeouts with progress</option>
                </select></label>
                <button id="tcStartCsv">Save starts CSV</button>
              </div>
              <output id="tcStartCount" role="status"></output>
              <select id="tcStartTake" aria-label="First attack take"></select>
              <div id="tcStartDetail" aria-live="polite"></div>
              <p>All groups in both files. The CSV includes every take, even when filtered. Times in ms. A negative margin means the deadline had passed. First audio estimates the wait from starting each test to its first recorded signal. Notification includes message delivery. Neither measures device latency. Older results have no action clock.</p>
            </details>
            <details id="tcRolls">
              <summary>Dense roll timing</summary>
              <p>Only probes reach the recording. Each roll loads two steps, starting at step 6 and repeating every seven steps. The reference plays isolated probes.</p>
              <select id="tcRollTake" aria-label="Timing take"></select>
              <div id="tcRollSummary" aria-live="polite"></div>
              <p>The probe count shows measured attacks / planned probes. Peak is the largest absolute deviation. Ready is the smallest time left when a probe was ready. Negative means late. Dashes mean no measurement.</p>
              <select id="tcRollStep" aria-label="Roll or probe step"></select>
              <div id="tcRollDetail" aria-live="polite"></div>
              <button id="tcRollCsv">Save roll CSV</button>
            </details>
            <details id="tcMatched">
              <summary>Match across releases</summary>
              <p>Compare every workload for the two selected sources. Groups must share the reported runtime, host, mode pair, order, sample rate and injected delay. Only equal counts of complete takes get a difference.</p>
              <button id="tcPairFile" hidden>Compare editions in A</button>
              <output id="tcMatchNote" role="status"></output>
              <div id="tcMatchControls" hidden>
                <div class="actions">
                  <label>Measure <select id="tcMatchMetric">
                    <option value="take">Whole takes</option>
                    <option value="roll">Roll starts</option>
                  </select></label>
                  <label>Played first <select id="tcMatchOrder">
                    <option value="all">Both orders</option>
                    <option value="balanced">Balanced</option>
                    <option value="other">Live or Stage</option>
                  </select></label>
                  <label>Show <select id="tcMatchFilter">
                    <option value="all">All groups</option>
                    <option value="changed">Changed peaks</option>
                    <option value="warning">Warnings</option>
                    <option value="unmatched">No difference available</option>
                  </select></label>
                  <button id="tcMatchedCsv">Save matched CSV</button>
                </div>
                <select id="tcMatchGroup" aria-label="Timing comparison group"></select>
                <select id="tcRollPosition" aria-label="Compare roll start step" hidden></select>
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
      if(s.progress)return StudioBenchmark.timeoutText(s.progress)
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
      if(notes[t.state])parts.splice(2,0,notes[t.state])
      if(t.state==='offset')parts.push('Scheduled time minus observed onset '+signed(t.dueMinusAttackMs)+' ms')
      if(t.state==='offset'&&t.mappedGapMs!=null)parts.push('Frame map gap '+signed(t.mappedGapMs)+' ms')
      if(s.unmatched?.length)parts.push('Unmatched rows '+s.unmatched.join(', '))
      if(s.evidence&&t.state==='missing')
        parts.push(...[StudioBenchmark.probeSummary(s.evidence),spacing(s)].filter(Boolean))
      return parts.join(' · ')
    }
    let startTakes=[]
    function renderStartTake(){
      const row=startTakes[el('StartTake').value],detail=el('StartDetail')
      detail.replaceChildren()
      if(!row)return
      const {group:g,take:t}=row
      put(detail,'p',[g.source,title(g.workload),'Balanced + '+title(g.other),
        title(row.first)+' first',format(t.rate)+' Hz',g.gap?'Injected '+g.gap+' ms':''].filter(Boolean).join(' · '))
      const table=put(detail,'table',''),body=table.createTBody()
      table.setAttribute('aria-label','First attack and timer gap in milliseconds')
      function line(label,value,warning=false){
        const tr=body.insertRow()
        put(tr,'th',label).scope='row'
        put(tr,'td',value).className=warning?'tcWarning':''
        return tr
      }
      line('First deviation',signed(row.firstDeviation)).className='tcKey'
      line('Later peak',row.laterPeak==null?'—':row.laterPeak+' at step '+row.laterStep)
      if(t.audio!=null||t.notice!=null){
        line('To first audio ≈',format(t.audio)).className='tcKey'
        line('To notification',format(t.notice))
      }
      if(t.extensions!=null)line('Sustained extensions',format(t.extensions))
      line('Arm / start lead',format(t.arm)+' / '+format(t.lead))
      line('First detection in WAV',format(t.first))
      if(t.startup){
        const d=t.startup
        line('Clock policy',title(d.policy)).className='tcKey'
        for(const [i,label] of ['Create audio context','Build mixer','Resume audio','Prepare and wait','Arm recorder'].entries())
          line(label,format(d[armParts[i]]))
        line('Clock wait / target',format(d.waitMs)+' / '+format(d.targetMs))
        line('Clock age at start',format(d.clockAgeMs))
        line('First observed progress',format(d.firstProgressMs))
        line('Steady polls / checks',d.steady+' / '+d.checks)
      }
      for(const [label,v] of [['Step 1 margin',row.step],['Probe entry margin',row.entry],
        ['Probe ready margin',row.ready]])line(label,signed(v),v<0)
      line('Source shift',format(row.shift),row.shift>0)
      if(row.replay){
        const model=row.replay
        line('Time to first probe ready',format(model.work))
        line('24 ms lead · modeled margin',signed(model.reference),model.reference<0)
        line('44 ms lead · modeled margin',signed(model.dense),model.dense<0)
        put(detail,'p','The model holds setup work fixed. Live uses a 24 ms lead for the reference and 44 ms for a dense opening. A negative margin means late. Changing the score can change the work.')
      }
      t.evidence?.probes.forEach((p,i)=>{
        const id='Probe '+(i+1)+' '
        const deadline=t.evidence.deadlines?.[i]
        if(deadline)line(id+'deadline',deadline,true)
        line(id+'before / setup',format(p.beforeMs)+' / '+format(p.setupMs))
        line(id+'WAV / meter peak',format(p.wavPeak)+' / '+format(p.monitor?.peak),p.missing)
        if(p.quietMs!=null)line(id+'WAV separation',p.quietMs===100?'≥100':p.quietMs,p.quietMs<100)
        line(id+'meter onset',p.monitor?p.monitor.attack?'Detected':'No distinct onset':'Unavailable')
      })
      if(t.evidence?.frameDelta!=null){
        line('Worklet clock jumps',t.evidence.jumps)
        line('WAV minus recorder (frames)',t.evidence.frameDelta,t.evidence.frameDelta!==0)
      }
      const opening=t.evidence?.opening
      if(opening?.state==='consistent'){
        line('First onset on audio graph (ms from arm)',format(opening.graphMs))
        line('First onset in WAV (ms from start)',format(opening.wavMs))
        line('Arm / first worklet frame',opening.armFrame+' / '+opening.firstFrame,opening.firstFrame<opening.armFrame)
        if(opening.firstJumpSample!=null)line('First clock jump at WAV sample',opening.firstJumpSample)
        line('Onset frame / WAV sample',opening.onsetFrame+' / '+opening.wavSample)
        line('Clock drift before onset (frames)',signed(opening.priorDriftFrames),!!opening.priorDriftFrames)
        line('Attacks with same drift',opening.equalDrift+' / '+opening.count)
      }else if(opening?.state==='conflict')line('Onset check','Worklet and WAV disagree',true)
      line('Longest timer gap',format(t.gap)).className='tcKey'
      line(row.next?'Step '+row.next+' margin':'Next step',row.wake==='tail'?'No step pending':signed(row.margin),row.margin<0)
      if(t.trace.state==='offset'||t.trace.state==='unmatched'){
        line('Median gap on WAV',signed(t.trace.dueMinusAttackMs))
        line('On worklet clock',signed(t.trace.mappedGapMs))
      }
      if(row.firstDeviation==null)put(detail,'p','Step deviations withheld · '+(t.attribution??'unavailable')).className='tcWarning'
      put(detail,'p',describe(t,g.expected))
    }
    function renderStarts(){
      const picker=el('StartTake'),count=el('StartCount')
      picker.replaceChildren()
      startTakes=[]
      count.textContent=''
      if(el('Starts').open&&!el('Analysis').hidden){
        const all=starts(sides.A,sides.B),filter=el('StartFilter').value
        const gap=filter==='gaps'||filter==='overdue'
        const score=r=>filter==='audio'?r.take.audio:gap?r.take.gap??-1:r.firstDeviation==null?-1:Math.abs(r.firstDeviation)
        startTakes=all.filter(r=>filter==='audio'?r.take.audio!=null:filter==='late'?r.ready<0:
          filter==='deadlines'?r.take.evidence?.deadlines?.some(Boolean):filter==='overdue'?r.margin<0:
          filter==='timeouts'?!!r.take.progress:filter==='uncertain'?r.firstDeviation==null:true).sort((x,y)=>score(y)-score(x))
        count.textContent=startTakes.length+' of '+all.length+' takes · '+
          all.filter(r=>r.firstDeviation==null).length+' unconfirmed starts overall'
        for(const [i,r] of startTakes.entries()){
          const value=filter==='audio'?format(r.take.audio):gap?format(r.take.gap):signed(r.firstDeviation)
          put(picker,'option',r.side+' · '+(r.take.progress?'Timeout':value+' ms')+' · '+title(r.mode)+' · Pair '+r.pair+
            ' · '+title(r.group.workload)+' · '+r.group.source).value=i
        }
      }
      picker.hidden=!startTakes.length
      renderStartTake()
    }
    let rollTakes=[]
    function renderRollStep(){
      const active=rollTakes[el('RollTake').value]
      const e=active?.events[el('RollStep').value],detail=el('RollDetail')
      detail.replaceChildren()
      if(!e)return
      const {step,phase,marker,deviation,setup:x}=e
      const parts=['Step '+step,phaseNames[phase],format(e.stepMs)+' ms at entry']
      if(marker)parts.push('Probe #'+marker,signed(deviation)+' ms deviation',
        format(e.readyMs)+' ms ready',format(e.shiftMs)+' ms shift')
      else parts.push('No probe here')
      if(x)parts.push(x.lateVoices+'/'+x.voices+' load setups late',
        x.minMarginMs+' ms minimum',x.preview?'Early window':'No early window',x.restarted?'Restart':'No restart')
      put(detail,'p',parts.join(' · ')).className=x?.lateVoices||e.readyMs<0||x?.restarted?'tcWarning':'tcKey'
      if(!marker)return
      // Within one source, keep pair order and sample rate visible. This is
      // a list of observations, not a paired estimate across hosts.
      const same=rollTakes.filter(r=>r.side===active.side&&r.mode===active.mode)
      if(same.length>1)put(detail,'p','Same probe, '+active.side+' '+title(active.mode)+' (ms) · '+
        same.map(r=>'Pair '+r.pair+' ('+title(r.first)+' first, '+format(r.take.rate)+' Hz) '+
          signed(r.events.find(p=>p.step===step)?.deviation)).join(' · '))
    }
    function renderRollTake(){
      const row=rollTakes[el('RollTake').value],summary=el('RollSummary'),picker=el('RollStep')
      summary.replaceChildren()
      picker.replaceChildren()
      picker.hidden=!row?.events.length
      if(row){
        const {take:t,phases,events}=row
        put(summary,'p',describe(t,row.expected)).className=t.attribution==='aligned'?'':'tcWarning'
        if(events.length){
          if(t.attribution!=='aligned')put(summary,'p','Step deviations withheld · '+t.attribution).className='tcWarning'
          if(!t.rollTrace&&phases[0].phase!=='isolated')put(summary,'p','No load setup trace in this file.')
          const table=put(summary,'table',''),head=table.createTHead().insertRow()
          for(const name of ['Phase','Probes','Peak ms','Ready ms'])put(head,'th',name).scope='col'
          const body=table.createTBody()
          for(const p of phases){
            const tr=body.insertRow()
            if(p.phase==='first')tr.className='tcKey'
            put(tr,'th',p.name).scope='row'
            put(tr,'td',p.markers?p.measurements+'/'+p.markers:'—')
            put(tr,'td',format(p.worst))
            put(tr,'td',format(p.minReadyMs)).className=p.minReadyMs<0?'tcWarning':''
            if(p.voices)put(body.insertRow(),'td',p.steps+' steps · '+p.lateVoices+'/'+p.voices+
              ' load setups late · '+p.minMarginMs+' ms minimum').colSpan=4
          }
          events.forEach((e,i)=>put(picker,'option','Step '+e.step+' · '+phaseNames[e.phase]+
            (e.roll?' '+e.roll:'')+(e.marker?' · #'+e.marker:'')+
            (e.deviation!=null?' · '+signed(e.deviation)+' ms':'')+
            (e.setup?.lateVoices||e.readyMs<0?' · late':'')+(e.setup?.restarted?' · restart':'')).value=i)
          const focus=events.find(e=>e.setup?.lateVoices||e.readyMs<0||e.setup?.restarted)??
            events.find(e=>e.phase==='first')??events[0]
          picker.value=events.indexOf(focus)
        }
      }
      renderRollStep()
    }
    function renderRolls(){
      const picker=el('RollTake')
      rollTakes=[]
      picker.replaceChildren()
      if(el('Rolls').open)for(const side of sections){
        const group=selected(side)
        if(!group)continue
        for(const r of rolls(group)){
          put(picker,'option',side+' · Pair '+r.pair+' · '+title(r.mode)+' · '+title(group.workload)+
            ' · '+title(r.first)+' first · '+format(r.take.rate)+' Hz').value=rollTakes.length
          rollTakes.push({...r,side,expected:group.expected})
        }
      }
      renderRollTake()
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
    function renderMatchStep(){
      const target=el('MatchRow'),group=matches[el('MatchGroup').value]
      const row=group?.positions?.[el('RollPosition').value]??group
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
      if(group.positions){
        line('Probes',null,s=>s.planned?s.probes+'/'+s.planned:null)
        line('Median peak','median')
        line('Worst peak','worst')
        line('Peak pair / step',null,s=>s.peakPair?s.peakPair+' / '+s.peakStep:null)
        line('Probe ready','minReadyMs')
        line('Starts tracked',null,s=>s.tracked+'/'+s.starts)
        line('Load ready','minMarginMs')
        line('Load voices','voices')
        line('Late loads','lateLoads')
        line('Early starts','early')
        if(!s.planned)put(target,'p','No probe planned here. Only load setup timing can be compared.')
        if([left,right].some(x=>x&&x.tracked<x.starts))
          put(target,'p','Some load traces are unavailable. Only recorded starts contribute to setup counts.')
        if([left,right].some(x=>x?.total===1))
          put(target,'p','Only one take in this order on at least one side. Repeat before drawing conclusions.')
      }else{
        line('Attacks',null,s=>s.attacks==null?null:s.attacks+'/'+s.expected)
        for(const [key,name] of [['median','Median peak'],['p95','P95 peak'],['worst','Worst peak'],
          ['start','First attack'],['gap','Longest gap'],['late','Late steps'],
          ['lateVoices','Late setups'],['restarts','Restarts']])line(name,key)
      }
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
        if(warnings.length)put(target,'p',side+(group.positions?' · Whole takes':'')+' · '+warnings.join(' · ')).className='tcWarning'
      }
      if(group.positions){
        put(target,'p','Peaks use one maximum absolute probe deviation per measured take. Ready is the smallest setup margin. Negative means late. B − A is the change in ms or counts. Dashes mean unavailable.')
        put(target,'p','The CSV includes every dense and sustained group for these sources, both orders and all start steps.')
        return
      }
      put(target,'p','Times in ms. Peaks use each complete take’s worst absolute deviation. Positive B − A means a larger value in B. The CSV includes all groups for both sources.')
    }
    function renderMatch(){
      const picker=el('RollPosition'),group=matches[el('MatchGroup').value]
      picker.replaceChildren()
      picker.hidden=!group?.positions
      if(group?.positions){
        picker.add(new Option('All roll starts','all'))
        for(const [i,r] of group.positions.entries()){
          const detail=(r.left||r.right).planned?r.reason||signed(r.delta.worst)+' ms peak change':'No probe'
          picker.add(new Option('Roll '+(i+1)+' · Step '+r.step+' · '+detail,i))
        }
      }
      renderMatchStep()
    }
    function renderMatches(){
      const a=selected('A'),b=selected('B'),note=el('MatchNote')
      matches=[]
      el('MatchGroup').replaceChildren()
      el('RollPosition').replaceChildren()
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
      const rolling=el('MatchMetric').value==='roll',order=el('MatchOrder').value
      const filter=el('MatchFilter').value
      const all=(rolling?rollMatches:matched)(sourceGroups('A'),sourceGroups('B'))
      const rows=all.filter(r=>{
        const s=r.left||r.right
        return order==='all'||s.first===(order==='other'?s.group.other:order)
      })
      el('MatchedCsv').textContent=rolling?'Save roll matches CSV':'Save matched CSV'
      el('MatchedCsv').disabled=!all.length
      const ready=rows.filter(r=>!r.reason).length
      const summary=[ready+'/'+rows.length+' groups matched',rows.filter(r=>r.warning).length+' with warnings']
      if(rolling&&!all.length)summary.push('Open dense or sustained checks to compare roll starts')
      if(a.environment!==b.environment)summary.push('Runtime or host details differ')
      else if(!a.identified)summary.push('Runtime details limited. Verify the host and renderer')
      if(a.edition===b.edition)summary.push(a.edition?'Same edition label':'Edition labels unavailable')
      el('MatchControls').hidden=false
      matches=rows.filter(r=>filter==='all'||filter==='unmatched'&&r.reason||
        filter==='warning'&&r.warning||filter==='changed'&&(r.delta.worst||r.positions?.some(p=>p.delta.worst)))
      const list=el('MatchGroup')
      for(const [i,row] of matches.entries()){
        const s=row.left||row.right,g=s.group
        const label=[(i+1)+'/'+matches.length,title(g.workload),title(s.mode),'vs '+title(s.mode==='balanced'?g.other:'balanced'),title(s.first)+' first',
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
      renderStarts()
      renderOrders()
      renderMatches()
      renderRolls()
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
        line('Attacks',s=>s.attacks===null?null:s.attacks+'/'+s.expected+
          (s.loose||s.offsets?' · Check alignment':''))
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
        try{load(side,reviewWithProgress(latest),'Latest timing check')}
        catch(e){status(e.message,true)}
      }
    }
    el('Csv').onclick=()=>download('Studio-timing-comparison.csv',
      new Blob([csv(selected('A'),selected('B'))],{type:'text/csv;charset=utf-8'}))
    el('Starts').ontoggle=renderStarts
    el('StartTake').onchange=renderStartTake
    el('StartFilter').onchange=renderStarts
    el('StartCsv').onclick=()=>download('Studio-timing-starts.csv',
      new Blob([startsCsv(sides.A,sides.B)],{type:'text/csv;charset=utf-8'}))
    el('Rolls').ontoggle=renderRolls
    el('RollTake').onchange=renderRollTake
    el('RollStep').onchange=renderRollStep
    el('RollCsv').onclick=()=>download('Studio-timing-rolls.csv',
      new Blob([rollCsv(selected('A'),selected('B'))],{type:'text/csv;charset=utf-8'}))
    el('Repeats').ontoggle=renderOrders
    el('OrderFilter').onchange=renderOrders
    el('OrderCsv').onclick=()=>download('Studio-timing-orders.csv',
      new Blob([orderCsv(sides.A,sides.B)],{type:'text/csv;charset=utf-8'}))
    el('Matched').ontoggle=renderMatches
    el('MatchFilter').onchange=renderMatches
    el('MatchMetric').onchange=renderMatches
    el('MatchOrder').onchange=renderMatches
    el('MatchGroup').onchange=renderMatch
    el('RollPosition').onchange=renderMatchStep
    el('MatchedCsv').onclick=()=>{
      const rolling=el('MatchMetric').value==='roll'
      const data=(rolling?rollMatchesCsv:matchedCsv)(sourceGroups('A'),sourceGroups('B'))
      download(rolling?'Studio-timing-roll-matches.csv':'Studio-timing-matched.csv',
        new Blob([data],{type:'text/csv;charset=utf-8'}))
    }
    el('PairFile').onclick=()=>{
      const a=selected('A')
      if(!a||selected('B'))return
      const index=sides.A.findIndex(g=>g.edition!==a.edition&&g.environment===a.environment)
      if(index<0)return
      revision.B++
      load('B',sides.A,el('NameA').textContent,index)
    }
    el('Clear').onclick=()=>{
      el('StartFilter').value='all'
      el('OrderFilter').value='all'
      el('MatchFilter').value='all'
      el('MatchMetric').value='take'
      el('MatchOrder').value='all'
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
    const rehearsal=globalThis.StudioLongRehearsal?.mount(root)
    return {offer(receipt){
      latest=receipt
      for(const side of sections)el('Use'+side).disabled=false
    },busy(value){
      rehearsal?.busy(value)
      el('Controls').disabled=value
      if(value){
        for(const side of sections)revision[side]++
        status()
      }
    }}
  }
  const root=globalThis.document?.getElementById('timingCompare')
  return Object.freeze({review:reviewWithProgress,compare,parse,csv,byOrder,orderCsv,matched,matchedCsv,starts,startsCsv,rolls,rollCsv,
    rollMatches,rollMatchesCsv,...(root?mount(root):{})})
})()

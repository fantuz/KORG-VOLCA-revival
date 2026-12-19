// Standalone, local diagnostic. Its function wrappers can change scheduling.
// Keep this output out of uninstrumented timing studies and Studio imports.
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')

async function trace(inject){
  const original=JSON.stringify(p)
  const T=StudioTiming.prototype,M=StudioMix.prototype
  const {observeStep,observeVoice}=T,{hit}=M
  const fresh=()=>({seen:0,ordinary:0,roll:0,probe:0,late:[]})
  const records={balanced:fresh(),live:fresh()}
  const ms=s=>Math.round(s*1e6)/1000
  let timer,entered,margin,windowMs,restarted
  let pending=false,index,event,source,started,holdMs
  T.observeStep=function(when,now){
    timer=this
    entered=now
    margin=when-now
    windowMs=Math.round(this.horizon*1000)
    restarted=observeStep.call(this,when,now)
    return restarted
  }
  M.hit=function(song,i,note,when,mix,elapsed){
    // Offline reference rendering uses this method too. Only the two real
    // time mixes are followed by StudioTiming.observeVoice.
    if(!(this.ctx instanceof AudioContext))return hit.apply(this,arguments)
    if(pending||!timer)throw Error('Unpaired voice in the timing fixture')
    pending=true
    index=i
    event=note
    source=song.mix[0].voice!=='nubass'?'probe':(timer.steps-1)%7>=5?'roll':'ordinary'
    holdMs=null
    if(inject&&timer.mode==='balanced'&&timer.steps===47&&source==='ordinary'&&i===21&&note.offset===0){
      // A chosen ordinary step with no probe. Wait on the actual audio
      // clock without replacing it or rewriting the requested start.
      const before=this.ctx.currentTime,limit=performance.now()+1000
      while(this.ctx.currentTime<when+.067278){
        if(performance.now()>limit)throw Error('Audio clock did not advance')
      }
      holdMs=ms(this.ctx.currentTime-before)
    }
    started=hit.call(this,song,i,note,when,mix,elapsed)
    return started
  }
  T.observeVoice=function(due,ready){
    // Reuse the two original timestamps. The ordinary path takes no
    // additional clock samples and only allocates a row for a late voice.
    const result=observeVoice.call(this,due,ready)
    const r=records[this.mode]
    if(this!==timer||!pending||!r||r.seen>=688)throw Error('Unexpected timing fixture')
    pending=false
    r.seen++
    r[source]++
    if(ready>due){
      const track=Score.tracks[index]
      r.late.push({step:this.steps,voice:this.stepVoices,source,track:index+1,
        group:Score.groups[track.group],part:track.label,note:event.note,offsetTicks:event.offset,
        windowMs,wakeGapMs:this.gaps.at(-1)??null,stepMarginMs:ms(margin),restarted,
        setupElapsedMs:ms(ready-entered),readyMarginMs:ms(due-ready),
        startShiftMs:Number.isFinite(started)?ms(started-due):null,holdMs})
    }
    return result
  }
  try{
    const pair=await StudioBenchmark.run({sustained:true,first:'balanced'})
    if(pending||ports.access||ctx||playing||JSON.stringify(p)!==original)throw Error('Unexpected session state')
    for(const mode of ['balanced','live']){
      const r=pair[mode],data=records[mode]
      if(!r.rollTrace||!r.markerTrace)throw Error(r.reason||'No timing report')
      const {status,rate,steps,voices,lateVoices,loadVoices,attacks,restarts,minMarginMs}=r
      data.summary={status,rate,steps,voices,lateVoices,loadVoices,attacks,restarts,minMarginMs}
      data.rollLate=r.rollTrace.reduce((sum,row)=>sum+row.lateVoices,0)
      data.probeLate=r.markerTrace.filter(row=>row.readyMs<0).length
    }
    return records
  }finally{
    T.observeStep=observeStep
    T.observeVoice=observeVoice
    M.hit=hit
  }
}

function verify(records,inject){
  for(const mode of ['balanced','live']){
    const row=records[mode],s=row.summary
    assert.equal(s.status,'ok')
    assert.deepEqual([s.steps,s.voices,s.loadVoices,s.attacks],[56,688,668,20])
    assert.deepEqual([row.seen,row.ordinary,row.roll,row.probe],[688,324,344,20])
    assert.equal(row.late.length,s.lateVoices)
    assert.equal(row.late.filter(x=>x.source==='roll').length,row.rollLate)
    assert.equal(row.late.filter(x=>x.source==='probe'&&x.readyMarginMs<0).length,row.probeLate)
    if(row.late.length)assert.equal(Math.min(...row.late.map(x=>x.readyMarginMs)),s.minMarginMs)
    const held=row.late.filter(x=>x.holdMs!==null)
    if(inject&&mode==='balanced'){
      assert.equal(held.length,1)
      const x=held[0]
      assert.deepEqual([x.step,x.voice,x.source,x.track,x.part,x.note],[47,9,'ordinary',22,'Crash',49])
      assert.ok(x.readyMarginMs<=-67.278)
    }else assert.equal(held.length,0)
  }
}

async function main(){
  const args=process.argv.slice(2)
  const inject=args.includes('--inject')
  const runs=args.find(x=>/^--runs=[1-4]$/.test(x))
  if(args.length!==Number(inject)+Number(!!runs))
    throw Error('Use node workstation/trace_late.cjs [--inject] [--runs=1..4]')
  const file=join(__dirname,'..','studio.html')
  const sha256=createHash('sha256').update(readFileSync(file)).digest('hex')
  const browser=await require('playwright').chromium.launch({args:['--mute-audio']})
  try{
    for(let run=1;run<=Number(runs?.slice(7)??1);run++){
      const page=await browser.newPage({offline:true,serviceWorkers:'block'})
      try{
        await page.route(/^https?:/,route=>route.abort())
        await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI access')}}))
        await page.goto(pathToFileURL(file).href)
        const records=await page.evaluate(trace,inject)
        console.log(JSON.stringify({format:'studio-voice-diagnostic/1',run,sha256,inject,
          chromium:browser.version(),platform:process.platform,arch:process.arch,...records}))
        verify(records,inject)
      }finally{await page.close()}
    }
  }finally{await browser.close()}
}

main().catch(error=>{console.error(error);process.exitCode=1})

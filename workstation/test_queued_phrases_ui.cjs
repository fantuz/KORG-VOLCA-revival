// node workstation/test_queued_phrases_ui.cjs studio.html
// Add --baseline for the original 2.12 editor. No MIDI devices or audible playback.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')

async function main(){
  const args=process.argv.slice(2),baseline=args.includes('--baseline')
  const file=args.find(x=>!x.startsWith('--'))??path.join(__dirname,'../studio.html')
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1600,height:1100}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(/^https?:/,r=>r.abort())
    await page.addInitScript(()=>{
      window.confirm=()=>true
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        window.midiRequests++
        throw Error('Unexpected MIDI request')
      }})
    })
    await page.goto(pathToFileURL(file).href)
    const result=await page.evaluate(async ()=>{
      const song=Score.make(),parts=song.scenes[0]
      for(const i of [0,3,12,22])parts[i].length=1
      parts[0].steps[0].note=48
      Object.assign(parts[3].steps[0],{note:60,chord:'Minor',offset:6})
      Object.assign(parts[12].steps[0],{velocity:112})
      Object.assign(parts[22].steps[0],{note:36,roll:'3/1'})
      await audio()
      const info=new Map(),hit=graph.hit.bind(graph)
      graph.hit=(...args)=>{
        const result=hit(...args)
        const event=args[2]
        info.set([...voices.live].at(-1),[event.note,event.velocity,event.offset])
        return result
      }
      let sent=0
      ports.hit=()=>sent++
      const route=mode=>{
        ports.notes=mode==='notes'
        ports.mode=mode==='follow'?'follow':'internal'
        write=mode==='write'
      }
      const field=(id,value)=>{
        const input=document.getElementById(id)
        if(input.parentElement.hidden)throw Error('Hidden control '+id)
        input.value=value
        input.dispatchEvent(new Event('change',{bubbles:true}))
      }
      const runs=[]
      for(const [before,after] of [['local','local'],['notes','notes'],['follow','local'],
        ['write','local'],['local','notes'],['local','follow'],['local','write']]){
        if(!project(Score.validate(structuredClone(song))))throw Error('Cannot start phrase test')
        route(before)
        playing=true
        clock=Score.cursor(p)
        const start=ctx.currentTime+15
        const dt=scheduleOne(start,performance.now()+15000)
        scheduleOne(start+dt,performance.now()+15000+dt*1000)
        const original=[...voices.live],initialSent=sent
        if(original.length!==16)throw Error('Unexpected opening queue')
        route(after)
        focusPart(3,0)
        field('chord','Fifth')
        field('pitch',62)
        focusPart(22,0)
        field('roll','2/1')
        document.getElementById('accent').click()
        field('condition','even')
        focusPart(12,0)
        field('stutter',48)
        field('depth',64)
        field('condition','odd')
        const batch=i=>[...voices.live].filter(v=>v.origin==='0:'+i+':0').sort((a,b)=>a.t-b.t).map(v=>info.get(v))
        if(ctx.currentTime>=start||frames.length!==2||clock.step!==2||sent!==initialSent||
          !original.filter(v=>v.origin==='0:0:0').every(v=>voices.live.has(v)))throw Error('Changed transport, MIDI or Bass')
        if(p.scenes[0][3].steps[0].note!==62||p.scenes[0][22].steps[0].roll!=='2/1'||
          p.scenes[0][12].steps[0].depth!==64)throw Error('Lost a score edit')
        runs.push({mode:before+'/'+after,count:voices.live.size,unchanged:original.every(v=>voices.live.has(v)),
          keys:batch(3).map(h=>h[0]),kick:batch(22).map(h=>[h[1],h[2]]),beats:batch(12).map(h=>[h[1],h[2]])})
        route('local')
        halt(true)
        if(voices.live.size||window.midiRequests)throw Error('Unreleased voice or MIDI access')
      }
      return {runs,sent}
    })
    assert.deepEqual(errors,[])
    assert.equal(result.sent,16)
    const [local,...blocked]=result.runs
    assert.ok(blocked.every(r=>r.count===16&&r.unchanged))
    if(baseline)assert.ok(local.count===16&&local.unchanged)
    else assert.deepEqual(local,{mode:'local/local',count:12,unchanged:false,keys:[62,69,62,69],
      kick:[[120,0],[120,0],[120,12]],beats:[[112,0],[56,8],[28,16]]})
    console.log(JSON.stringify({chromium:browser.version(),baseline,local,unchanged:blocked.map(r=>r.mode)}))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

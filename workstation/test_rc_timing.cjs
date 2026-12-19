'use strict'
// Offline. Run from repository root. No Web Audio, wall-clock or OS timing claims.
const {execFileSync}=require('node:child_process'),vm=require('node:vm'),assert=require('node:assert/strict')
// Run node workstation/test_rc_timing.cjs in a full clone of this repository.
// Compare pinned source revisions even when the working copy has moved on.
const revisions=[
  'a4f0f0878f34eafcbf292ec66c158e69878a2d3a', // 1.0 RC1
  '1c8dd7a91bcf5d83b947f15a38e4133e25cfd7cc', // 1.0 RC2
  'a47fe9bd62addfd4400fb996177cfb75854af351', // 2.6
  '542260ed6c046c74b89d70453a23a57b41c6f880'  // 2.7
]
const source=(ref,name)=>execFileSync('git',['show',ref+':workstation/'+name],{encoding:'utf8'})
const ms=s=>+(s*1000).toFixed(3)
const fake=source('542260ed6c046c74b89d70453a23a57b41c6f880','test_sound.cjs')
const harness=fake.slice(fake.indexOf('class Param'),fake.indexOf('const master ='))+'globalThis.context=ctx; globalThis.track=new Node()'
function create(ref,modern) {
 const app=source(ref,'app.js')
 const body=app.slice(app.indexOf('function schedule('),app.indexOf('function scheduleOne('))
 assert.match(body,/function schedule\(/)
 const vmc=vm.createContext({structuredClone,assert})
 for(const name of ['project.js','sound.js',...(modern?['latency.js']:[])])vm.runInContext(source(ref,name),vmc)
 vm.runInContext('{'+harness+'}',vmc)
 vm.runInContext(body,vmc)
 const s=vmc.Score, p=s.make()
 p.chaining=true;p.chain='AB'
 p.timing=[{bar:1,tick:0,meter:'7/8'},{bar:1,tick:12,us:600000},{bar:1,tick:132,us:500000},{bar:2,tick:0,meter:'5/8'}]
 p.mix[0].decay=0
 for(const [step,note,velocity] of [[1,36,122],[3,48,73],[6,43,99],[9,51,60],[12,55,109],[14,39,86]])
  Object.assign(p.scenes[0][0].steps[step-1],{note,velocity,gate:2})
 const {secondsAt}=s.timeline(p,1,1)
 assert.equal(ms(secondsAt(48)),287.5)
 function voice(late){
   const ctx={...vmc.context,currentTime:.035+late/1000,sampleRate:44100}
   const engine=new vmc.Voices(ctx,vmc.track)
   const gate=secondsAt(2)-secondsAt(0)
   engine.hit(vmc.track,.035,gate,36,122,'bass',{decay:0})
   engine.hit(vmc.track,.035+secondsAt(48),gate,48,73,'bass',{decay:0})
   const [note,next]=engine.live
   assert.ok(note.sources.length)
   assert.ok(note.sources.every(s=>s.startAt===note.t&&s.endAt===note.end))
   assert.equal(ms(next.t),322.5)
   return {audioMs:ms(ctx.currentTime),startMs:ms(note.t),stopMs:ms(note.end),remainingMs:ms(note.end-ctx.currentTime),nextMs:ms(next.t)}
 }
 // Actual schedule() with scheduleOne() replaced by the score's own sixteenth
 // durations. No graph construction or device I/O. The test isolates deadlines.
 function transport(wakes,mode='balanced'){
   const ctx={currentTime:0},due=[],restart=[]
   const timing=modern?new vmc.StudioTiming():null
   if(timing)timing.select(mode)
   const lead=timing?timing.begin(ctx):.035
   let now=0
   Object.assign(vmc,{ctx,when:lead,playing:true,timing,p,clock:{scene:0,step:1,position:1,queued:null},write:false,frames:[],
     ports:{mode:'internal',buses:[],silence(){}},voices:{stop(t){restart.push(ms(t))}},message(){},
     performance:{now:()=>now},scheduleOne(when){
       const i=due.length;due.push(ms(when))
       vmc.clock.step=vmc.clock.position=i+1
       return secondsAt(24*(i+1))-secondsAt(24*i)
     }})
   for(const [wall,audio=wall] of wakes){
     now=wall;ctx.currentTime=audio/1000
     vmc.schedule()
   }
   return {due,restart,nextMs:ms(vmc.when),longestWake:timing?.longestWake}
 }
 // A gap in performance.now need not match a gap in the audio clock.
 // The split-clock case only matches step 3 headroom (322.5 - 139.32).
 // Intervening host timestamps and the full pump sequence are not available.
 const control=transport(Array.from({length:14},(_,i)=>[20*i]))
 const split=transport([[0],[100],[533.8,139.32],[650,260]])
 const stall=transport([[0],[100],[533.8]])
 const mild=transport([[0],[100],[402.5]])
 const late=voice(81.1)
 assert.deepEqual(control.due,[35,172.5,322.5])
 assert.deepEqual(split.due,control.due)
 assert.equal(stall.restart.length,1)
 if(modern){
   assert.equal(split.longestWake.marginMs,183.18)
   assert.equal(stall.longestWake.marginMs,-211.3)
 }
 assert.equal(stall.due[2],modern?568.8:558.8)
 assert.equal(mild.due[2],modern?437.5:322.5)
 assert.equal(late.remainingMs,modern?35.417:-45.683)
 assert.equal(voice(0).remainingMs,35.417)
 assert.equal(mild.restart.length,+modern)
 assert.equal(split.restart.length,0)
 assert.equal(mild.due[2],modern?437.5:322.5)
 assert.equal(late.remainingMs,modern?35.417:-45.683)
 assert.equal(late.startMs,modern?116.1:35)
 assert.equal(voice(0).remainingMs,35.417)
 return {ref,control,split,stall,mild,late,ontime:voice(0)}
}
const results=['a4f0f0878f34eafcbf292ec66c158e69878a2d3a','1c8dd7a91bcf5d83b947f15a38e4133e25cfd7cc','a47fe9bd62addfd4400fb996177cfb75854af351','542260ed6c046c74b89d70453a23a57b41c6f880'].map((r,i)=>create(r,i>=2))
const details=({ref,...d})=>JSON.stringify(d)
assert.equal(details(results[0]),details(results[1]))
assert.equal(details(results[2]),details(results[3]))
console.log(JSON.stringify(results,null,2))

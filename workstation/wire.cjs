// Synthetic probe for the isolated JACK check. Standard input contains only its generated return.
'use strict'
require('./project.js')
require('./midi.js')
require('./ports.js')
require('./loopback.js')
const notes=MidiLoop.probe(16)
const transport=[]
const sender=new LiveMidi({})
const output={id:'out',state:'connected',send(data,time){transport.push({time,data})}}
sender.access={inputs:new Map(),outputs:new Map([['out',output]])}
sender.connect('','out','send')
sender.start(false,0)
for(let step=0;step<16;step++)sender.tick(step*125,125)
for(const [time,data] of [[1350,[0xbf,74,57]],[1400,[0xbf,74,91]],[2000,[0xfc]],[2050,[0xf2,16,0]]])
  sender.send(data,time)
sender.start(true,2100)
sender.tick(2100,125)
sender.send([0xfc],2225)
const all=[...transport,...notes].sort((a,b)=>a.time-b.time)
if(process.argv[2]==='verify'){
  const rx=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
  const report=MidiLoop.analyze(notes,rx.filter(e=>e.data[0]===0x8f||e.data[0]===0x9f))
  const exact=rx.length===all.length&&all.every((e,i)=>e.data.join()===rx[i].data.join())
  const result={path:'JACK dummy',events:all.length,returned:rx.length,exact,notes:report}
  console.log(JSON.stringify(result,null,2))
  if(!exact||!report.complete)process.exitCode=1
}else console.log(JSON.stringify(all))

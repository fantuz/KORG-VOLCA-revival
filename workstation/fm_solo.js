// Original six-operator Studio programs. Only the numeric operator patch
// crosses into a project. The local input is never forwarded to an output.
'use strict'
globalThis.FMSolo=(()=>{
  const programs=[
    ['Arc light','trios6',[1,87,2,620],[2,57,2,340],[3,31,1,125],[2.01,60,4,520],[5,42,1,265],[1,14,9,620]],
    ['Felt piano','pairs6',[1,85,3,765],[1,40,1,310],[2,45,8,610],[2,35,3,216],[4.01,33,1,190],[6,22,2,144]],
    ['Glass tide','fan6',[1,85,48,1300],[1.99,23,30,1250],[3.01,18,124,925],[2.5,14,28,645],[4,5,165,810],[1,25,40,620]],
    ['Low current','cascade6',[1,92,3,460],[1,61,4,490],[.5,42,2,315],[2,26,1,230],[3,31,2,90],[1,19,1,154]]
  ]
  const names=programs.map(row=>row[0])
  function preset(index){
    const [,algorithm,...ops]=programs[index]
    return {algorithm,operators:ops.map(([ratio,level,attack,decay])=>({ratio,level,attack,decay}))}
  }
  function read(file){
    if(!file||file.format!=='studio-fm-solo/1'||Object.keys(file).length!==2||
      !StudioSynth.validate('fm',file.patch)||file.patch.operators.length!==6)
      throw Error('Open a six-operator Studio FM Solo patch.')
    return structuredClone(file.patch)
  }
  return {preset,names,read}
})()
if(typeof module==='object')module.exports=globalThis.FMSolo

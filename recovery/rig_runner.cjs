// The Python CLI supplies only JSON via stdin. All code paths are local constants.
'use strict'
const fs=require('node:fs')
require('../workstation/samples.js')
require('../workstation/synth.js')
require('../workstation/project.js')
require('./preservation.js')
require('./rig.js')

async function run({refs,action,archive,pin,studio,preservation}){
  const R=RecoveryRig
  if(action==='restore'){
    const result=await R.restore(R.bytes(archive),pin,refs)
    if(!result.ok)throw Error('Virtual readback differs.')
    return {state:result.restored,after:result.after,before:result.before}
  }
  async function capture(){
    const state=R.fixture(refs)
    if(studio!==undefined)state.studio=studio
    if(preservation!==undefined){
      state.format='revival-virtual-rig/2'
      state.preservation=preservation
    }
    return R.backup(state,refs)
  }
  // No reference to the original rig remains. Retain the backup and pin separately.
  const saved=await capture()
  if(action==='backup')return {archive:R.decode(saved.data),pin:saved.pin}
  if(action!=='demo')throw Error('Unknown rehearsal.')
  const trials={}
  for(const fault in R.faults){
    if(fault==='corrupt'){
      try{await R.restore(saved.data,saved.pin,refs,fault)}
      catch(e){
        if(!e.message.startsWith('SHA-256 mismatch'))throw e
        trials.corrupt={ok:false,rejected_before_parse:true}
        continue
      }
      throw Error('Corrupt backup accepted.')
    }
    const {restored, ...report}=await R.restore(saved.data,saved.pin,refs,fault)
    if(!!restored!==(fault==='exact'))throw Error('Unexpected restore outcome.')
    trials[fault]=report
  }
  return {archive:R.decode(saved.data),pin:saved.pin,trials}
}

run(JSON.parse(fs.readFileSync(0,'utf8'))).then(output=>process.stdout.write(JSON.stringify(output)))
  .catch(error=>{console.error(error instanceof SyntaxError?'Invalid JSON.':error.message);process.exitCode=1})

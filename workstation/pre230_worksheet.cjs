'use strict'
// The archived 2.23–2.25 worksheets predate both the 512 ms Balanced
// tail and setup evidence. Compare all shared validation verbatim.
const assert=require('node:assert/strict')
module.exports=source=>{
  const start=source.indexOf('  // For the dense minute,')
  const end=source.indexOf('  const partial225=',start)
  assert.ok(start>=0&&end>start)
  return (source.slice(0,start)+'  const review225=r=>reviewStall(r,review224)\n'+source.slice(end))
    .replace('[36,75,112,208,288,400,432,448,512]','[36,75,112,208,288,400,432,448]')
    .replace('w.windowMs<448','w.windowMs!==448')
}

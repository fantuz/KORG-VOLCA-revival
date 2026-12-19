'use strict'
for(const f of ['./project','../recovery/preservation','../recovery/rig',
  '../recovery/rig_refs','./archive','./inspection','./archive_history'])require(f+'.js')
module.exports=async function fixture(){
  const state=RecoveryRig.fixture(RigReferences)
  const original=await RecoveryRig.backup(state,RigReferences)
  state.format='revival-virtual-rig/2'
  const book=state.preservation=Preservation.empty()
  book.manual['monotribe-b'].note='Private test evidence'
  book.manual['monotribe-a'].slots[0]='partial'
  const plain=await RecoveryRig.backup(state,RigReferences)
  const pass='Generated phrase only'
  const sealed=await StudioArchive.seal(plain,pass)
  const H=StudioArchiveHistory
  let rows=[]
  for(const archive of [original,plain,sealed]){
    const info=await StudioInspection.inspect(archive.data,archive.pin,pass)
    rows=H.append(rows,info)
  }
  const list=H.encode(rows)
  return {pass,original,plain,sealed,rows,list,pin:await RecoveryRig.hash(list)}
}

// The comparison owns its own verified copies. None is a restore target.
'use strict'
globalThis.StudioArchiveCompare=(()=>{
  class Pair{
    #sides={}
    clear(){this.#sides={}}
    swap(){const {A,B}=this.#sides;this.#sides={A:B,B:A}}
    info(side){
      const file=this.#sides[side]
      if(!file)return null
      return {kind:file.encrypted?'Encrypted':'Plain',size:file.size,version:file.state.format,
        song:RecoveryRig.project(file.state.studio).name,pin:file.filePin}
    }
    async put(side,data,pin,pass){
      if(side!=='A'&&side!=='B')throw Error('Choose A or B.')
      const target=this.#sides
      const file=await StudioInspection.verified(data,pin,pass)
      if(target!==this.#sides)return
      target[side]=file
    }
    result(){
      const {A,B}=this.#sides
      if(!A||!B)return null
      const sections=RestorePreview.archives(A.state,B.state)
      const fileSame=A.filePin===B.filePin,contentSame=A.pin===B.pin
      // An export deliberately excludes the titles, positions, CCs, values and fingerprints.
      const report={format:'revival-backup-comparison/1',fileSame,contentSame,
        sections:sections.map(s=>({name:s.name,changed:s.changed,details:s.rows.length}))}
      return {report,sections}
    }
  }
  function mount({run,guard,askKey,toFile,report}){
    const pair=new Pair(),panel=$('prCompareBackups'),status=$('prPairStatus')
    const state=(text,bad=false)=>{status.textContent=text;status.classList.toggle('prBad',bad)}
    let result,revision=0
    function show(){
      for(const side of ['A','B']){
        const x=pair.info(side)
        $('prPairLabel'+side).textContent=x?x.song+' · '+x.kind+' · '+Math.ceil(x.size/1024)+' KiB · '+x.pin.slice(0,12)+'…':'No verified file'
      }
      const body=$('prPairRows')
      body.replaceChildren()
      result=pair.result()
      $('prPairActions').hidden=!result
      if(!result){state('Choose two backups to compare.');return}
      const {report,sections}=result
      state(report.fileSame?'Identical files.':report.contentSame?'Different files · identical plain backup bytes.':
        sections.some(s=>s.changed)?'Different contents · changes from A to B.':'Different bytes · equivalent decoded fields.')
      for(const section of sections){
        const box=add(body,'details')
        add(box,'summary','',section.name+' · '+(section.changed?section.rows.length+' details':'Unchanged'))
        if(!section.changed)add(box,'p','','The decoded fields match.')
        const list=add(box,'div','prList')
        for(const {title,text} of section.rows){
          const row=add(list,'div')
          add(row,'b','',title)
          add(row,'span','',text)
        }
        box.open=section.changed
      }
    }
    function reset(){
      revision++
      pair.clear()
      $('prPairDigestA').value=$('prPairDigestB').value=''
      show()
    }
    panel.addEventListener('toggle',()=>{if(!panel.open)reset()})
    $('preserve').addEventListener('close',()=>{panel.open=false;reset()})
    $('prPairClear').onclick=reset
    $('prPairSwap').onclick=()=>{
      pair.swap()
      $('prPairDigestA').value=$('prPairDigestB').value=''
      show()
    }
    $('prPairExport').onclick=()=>{
      if(result)toFile('studio-comparison-counts.json',RecoveryRig.bytes(JSON.stringify(result.report,null,2)+'\n'))
    }
    for(const side of ['A','B']){
      const input=$('prPairFile'+side),expected=$('prPairDigest'+side)
      $('prPairChoose'+side).onclick=()=>input.click()
      input.onchange=()=>{
        const file=input.files[0]
        input.value=''
        if(!file)return
        run(async()=>{
          guard()
          const current=revision,pin=expected.value.trim().toLowerCase()
          const active=()=>current===revision&&panel.open&&$('preserve').open
          state('Verifying copy '+side+'…')
          try{
            if(!file.size||file.size>StudioArchive.limit)throw Error('Choose a Studio backup with up to 4 MiB of content.')
            const bytes=new Uint8Array(await file.arrayBuffer())
            let pass
            if(StudioArchive.encrypted(bytes)){
              if(pin&&await RecoveryRig.hash(bytes)!==pin)throw Error('Encrypted file SHA-256 mismatch.')
              if(!active())return
              pass=await askKey(false,'inspect')
              if(pass===null)return state('Cancelled. Previous selection unchanged.')
            }else if(/\.vrs$/i.test(file.name))throw Error('Damaged or unsupported encrypted file.')
            if(!active())return
            await pair.put(side,bytes,pin,pass)
            if(!active())return
            expected.value=''
            show()
          }catch(e){
            const hint=/mismatch|64-digit|Cannot unlock|4 MiB/.test(e.message)?e.message:'Invalid or unreadable backup.'
            if(active())state(side+' unchanged. '+hint,true)
          }finally{report()}
        })
      }
    }
    reset()
  }
  return {Pair,mount}
})()

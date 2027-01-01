// Presentation only. A link can preview a finish without writing a preference.
'use strict'
;(()=>{
  const key='studio.monotribe.finish',button=document.getElementById('tribeYellow')
  const requested=new URLSearchParams(location.search).get('finish')
  const valid=value=>value==='yellow'||value==='graphite'
  function paint(finish){
    const yellow=finish==='yellow'
    document.body.dataset.tribeFinish=yellow?'yellow':'graphite'
    button.setAttribute('aria-pressed',String(yellow))
    button.title=yellow?'Return to graphite':'Use the yellow V2 finish'
  }
  let saved
  try{saved=localStorage.getItem(key)}catch{}
  paint(valid(requested)?requested:saved)
  button.addEventListener('click',()=>{
    const next=button.getAttribute('aria-pressed')==='true'?'graphite':'yellow'
    paint(next)
    try{localStorage.setItem(key,next)}catch{}
  })
  window.addEventListener('storage',event=>{
    if(event.key===key)paint(event.newValue)
  })
})()

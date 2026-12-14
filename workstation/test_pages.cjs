// Recheck the official successful Pages revisions in history.md. Full Git history required.
// Use one isolated browser context per distinct publication. Serve HTML from Git in memory.
'use strict'
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const {chromium}=require('playwright')

const {readFileSync}=require('node:fs')
const builds=[
  '2a3c7c4b99837a6835cd8708e6cee21c4deeb057',
  'd60af8a70efcfcf2a20f71f9f01d5f7f37135e19',
  '15932cf0a67eebb2cc8aad19661532121227d629',
  '5a8b5cb4180ed12f3421ac60d71930d43807e401',
  '64d40f41a6760500b9442417db868543d0ba3bbc',
  'f361f396ded52fbb0fc3a96b6ef8becc2d71cb48',
  '3f28486d9d5953fc280f588b54133f0a85c3a307',
  'afe0ff5526e3acf76163a37b708a704973dda5c8',
  '1be028af04454febe799f73c549176544b9e241c',
  'a4f0f0878f34eafcbf292ec66c158e69878a2d3a',
  '56bd3b54e60deaa9bcfc27a72f08038e81f0eae8',
  '0fca59e532c6faac2fdaafadc869700d4279141f',
  '68c9369307fd5f3d4beee9309bab8d0ad334f9b5',
  '267d5ae168902163a66c9d7581eaa46c08b4024f',
  '1c8dd7a91bcf5d83b947f15a38e4133e25cfd7cc',
  '1f746023d329aa2ecd206570274c79429765387e',
  '8966f4ab32d4bc89649ebf0fb77d3a240784a591',
  '31ccf41ee4fbadfb235de607c07e9cf833bbeeb3',
  '1712c2bfefdcbf10d676f85eaa2a98820631a1e3',
  'ec849b31fa9f1596da60cb0d2816a85cd4b26175',
  'ddfd52e1ab141db87797e7028fc1a9fbaeb8a1cf',
  '7bbf13c08430af66e8d924d3779a90bb03b33775',
  'f3bc89272ed30372e6e8cbb54965d7b192876297',
  '230f69e97b991944aabb6a9be30e3b1255f519a1',
  '3edeaa4bfcc89db37f27c79514206e2155ee4a2f',
  '5d09467b51f88e1d8efd236afaa3294a9f8b86ce',
  '9efb16e2307a59f5d169d97fce1af4d8d3817812',
  '36789793237113e75a333a16d7b8dddd43f73d4a',
  '79cf2699d6a7d789d3950252d6a6c81935d17ef3',
  '49488c0136e7e75165d0a9035b513e9c1db9d955',
  '6d3a296eaa7c19a6eedff7e9b57664466699136e',
  'c9baf6a6ad9f5760a2cb766b99c6ea9c79d42e9d',
  '70b3a0870461c8bd50f41e1f654f47bbfbd0164d',
  '34c5278c1d928fd0d9657ff76ed1299dc5499470',
  '656f980b10c07fc412e4ec5744f0ad782bd38762',
  '89dea8017fb596fde85f664015dde5512478f442',
  '8012d10b932078ec32f31b29b62c7ee0677b65cf'
]
function source(ref,file){
  return execFileSync('git',['show',ref+':'+file],{cwd:__dirname+'/..',maxBuffer:8000000})
}

function inspectStudio(){
  const all=selector=>[...document.querySelectorAll(selector)]
  const grid=all('#grid section .cells button')
  const ids=all('button[id],input[id],textarea[id],select[id],a[id],audio[id]').map(el=>el.id)
  const controls=all('#grid button,#grid input,#bank button,#targets button,#ruler button,#pads button,#songButtons button')
    .map(el=>el.getAttribute('aria-label')||el.textContent)
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  check(all('#ruler button').length===16,'Step ruler')
  check(all('#pads button').length===12,'Live pads')
  check(all('#grid .gridline .part').length===23,'Parts')
  check(grid.length===304,'Steps '+grid.length)
  for(const selector of ['#bank','#targets','#songButtons'])check(all(selector+' button').length===8,selector)
  function score(){return JSON.stringify(p)}
  const initial=score()
  grid[4].dispatchEvent(new MouseEvent('click',{shiftKey:true,bubbles:true}))
  check(grid[4].classList.contains('mark') && score()===initial,'Inspect via shift')
  grid[7].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))
  check(grid[7].classList.contains('mark') && score()===initial,'Inspect via secondary click')
  const mute=all('.machine')[0]
  mute.click()
  check(score()!==initial,'Group mute')
  document.getElementById('undo').click()
  check(score()===initial,'Undo')
  document.getElementById('redo').click()
  check(score()!==initial,'Redo')
  all('#bank button')[4].click()
  check(p.scene===4,'Recall scene E')
  return {ids,controls}
}

async function audit(){
  const groups=new Map()
  for(const ref of builds){
    const html=source(ref,'docs/index.html')
    assert(html.equals(source(ref,'studio.html')),ref+' bundle mismatch')
    const hash=createHash('sha256').update(html).digest('hex')
    if(!groups.has(hash))groups.set(hash,{html,refs:[]})
    groups.get(hash).refs.push(ref)
  }
  const local={html:readFileSync(__dirname+'/../docs/index.html'),refs:['working tree']}
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  const errors=[],results=[]
  try{
    for(const [hash,{html,refs}] of [...groups,['local',local]]){
      const page=await browser.newPage()
      page.on('pageerror',error=>errors.push(refs[0]+' '+error.message))
      await page.route('**/*',route=>route.request().url()==='https://studio.invalid/'
        ?route.fulfill({body:html,contentType:'text/html; charset=utf-8'}):route.abort())
      await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{throw Error('Unexpected MIDI access')}}))
      await page.goto('https://studio.invalid/')
      const result=await page.evaluate(inspectStudio)
      result.staticIds=await page.evaluate(markup=>[...new DOMParser().parseFromString(markup,'text/html')
        .querySelectorAll('button[id],input[id],textarea[id],select[id],a[id],audio[id]')].map(el=>el.id),html.toString())
      results.push(result)
      console.log(refs.map(ref=>ref.slice(0,7)).join(' '),hash.slice(0,10),result.staticIds.length,result.ids.length,result.controls.length)
      await page.close()
    }
    const latest=results.at(-1)
    for(const item of results){
      for(const field of ['staticIds','ids','controls']){
        const pending=[...latest[field]]
        const missing=item[field].filter(name=>{
          const i=pending.indexOf(name)
          if(i<0)return true
          pending.splice(i,1)
          return false
        })
        assert.deepEqual(missing,[],field+' lost '+missing.join(', '))
      }
    }
    assert.deepEqual(errors,[])
    console.log(builds.length+' builds, '+groups.size+' distinct bundles and working tree passed')
  }finally{await browser.close()}
}
audit().catch(e=>{console.error(e);process.exitCode=1})

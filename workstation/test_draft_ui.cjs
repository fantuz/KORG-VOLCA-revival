// Edge with an isolated profile. Only synthetic projects, no MIDI or audio.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const file=process.argv[2]||path.join(__dirname,'index.html')
const url=file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href
const key='volca-revival-studio-v1'
const raw=page=>page.evaluate(k=>localStorage.getItem(k),key)
const warnsOnClose=page=>page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})))

async function edit(page,title){
  await page.fill('#title',title)
  await page.locator('#title').blur()
  assert.equal(await page.inputValue('#title'),title)
}
async function status(page,warning){
  assert.equal(await page.isVisible('#draftWarning'),warning)
  assert.equal(await page.textContent('#saved'),warning?'Save to file':'Local draft')
}
async function download(page,button){
  const [item]=await Promise.all([page.waitForEvent('download'),
    button==='Control+s'?page.keyboard.press(button):page.click(button)])
  return fs.readFileSync(await item.path(),'utf8')
}
async function resume(page,accept){
  let type
  page.once('dialog',dialog=>{
    type=dialog.type()
    return accept?dialog.accept():dialog.dismiss()
  })
  await page.click('#draftResume')
  assert.equal(type,'confirm','Replacing a protected draft requires confirmation')
}
async function protectedEdit(page,original){
  await status(page,true)
  if(original===null)assert.equal(await page.isVisible('#draftOriginal'),false)
  else assert.ok(await download(page,'#draftOriginal')===original,'Recovery download altered the original')
  await edit(page,'My other song')
  await status(page,true)
  assert.equal(await warnsOnClose(page),true)
  assert.equal(JSON.parse(await download(page,'#save')).name,'My other song')
  assert.equal(await warnsOnClose(page),false)
  assert.ok(await raw(page)===original,'Editing or exporting replaced the protected draft')
  await resume(page,false)
  await status(page,true)
  assert.ok(await raw(page)===original,'Cancelling changed the stored draft')
  await resume(page,true)
  await status(page,false)
  assert.equal(JSON.parse(await raw(page)).name,'My other song')
}

async function check(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  const errors=[]
  try{
    async function scenario(test){
      const context=await browser.newContext()
      context.setDefaultTimeout(8000)
      context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
      await context.addInitScript(k=>{
        if(window.draftWrites!==undefined)return
        Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{throw Error('Unexpected MIDI')}})
        const set=Storage.prototype.setItem
        window.draftWrites=0
        Storage.prototype.setItem=function(name,value){
          if(name===k){
            window.draftWrites++
            if(window.quotaFull)throw new DOMException('Out of space','QuotaExceededError')
          }
          return set.call(this,name,value)
        }
      },key)
      try{
        const page=await context.newPage()
        await page.goto(url)
        await test(page,context)
        assert.deepEqual(errors,[])
      }finally{await context.close()}
    }

    let project,snapshot
    await scenario(async page=>{
      await page.fill('#title','Saved rehearsal')
      assert.equal(JSON.parse(await download(page,'Control+s')).name,'Saved rehearsal')
      const chain=page.locator('#chain')
      const before=await chain.getAttribute('aria-pressed')
      await chain.press('Space')
      assert.notEqual(await chain.getAttribute('aria-pressed'),before)
      await status(page,false)
      assert.equal(await warnsOnClose(page),false)
      project=JSON.parse(await raw(page))
      assert.equal(project.name,'Saved rehearsal')
      await page.reload()
      assert.equal(await page.inputValue('#title'),project.name)
      assert.deepEqual(JSON.parse(await download(page,'#save')),project)
      snapshot=await download(page,'#fullDraft')
      await page.click('#openSets')
      await page.click('#setAdd')
      assert.equal(await warnsOnClose(page),true)
      await download(page,'#setCsv')
      assert.equal(await warnsOnClose(page),true)
      await download(page,'#setSave')
      assert.equal(await warnsOnClose(page),false)
    })

    for(const original of ['  {"name":"café"\r\n',JSON.stringify({...project,format:'volca-revival/project-99'},null,2)]){
      await scenario(async page=>{
        await page.evaluate(([k,text])=>localStorage.setItem(k,text),[key,original])
        await page.reload()
        await protectedEdit(page,original)
      })
    }

    await scenario(async page=>{
      await edit(page,'Stale draft')
      // A same-document write sends no storage event. The next edit must still check.
      await page.evaluate(([k,text])=>localStorage.setItem(k,text),[key,JSON.stringify(project)])
      await status(page,false)
      await edit(page,'Racing edit')
      await status(page,true)
      assert.equal(JSON.parse(await raw(page)).name,project.name)
    })

    for(const remove of [false,true]){
      await scenario(async(page,context)=>{
        await edit(page,'Shared draft')
        const other=await context.newPage()
        await other.goto(url)
        assert.equal(await other.inputValue('#title'),'Shared draft')
        if(remove)await other.evaluate(k=>localStorage.removeItem(k),key)
        else await edit(other,'Newer draft')
        const latest=await raw(other)
        if(remove)assert.equal(latest,null)
        else assert.equal(JSON.parse(latest).name,'Newer draft')
        await page.waitForSelector('#draftWarning')
        assert.equal(await warnsOnClose(page),true,'Keep the displaced copy until the user saves it')
        await protectedEdit(page,latest)
      })
    }

    await scenario(async page=>{
      await edit(page,'Last good draft')
      const original=await raw(page)
      await page.evaluate(()=>window.quotaFull=true)
      await edit(page,'Out of space')
      await status(page,true)
      assert.equal(JSON.parse(await download(page,'#save')).name,'Out of space')
      assert.ok(await raw(page)===original)
      await page.evaluate(()=>window.quotaFull=false)
      await edit(page,'Room again')
      await status(page,true)
      assert.ok(await raw(page)===original)
      await resume(page,true)
      await status(page,false)
      assert.equal(JSON.parse(await raw(page)).name,'Room again')
      assert.equal(await warnsOnClose(page),false)
    })

    await scenario(async(page,context)=>{
      await edit(page,'Only rehearsal')
      const original=await raw(page)
      const other=await context.newPage()
      await other.goto(url)
      await other.evaluate(k=>localStorage.removeItem(k),key)
      await page.waitForSelector('#draftWarning')
      assert.equal(await page.isVisible('#draftOriginal'),false)
      await other.evaluate(([k,text])=>localStorage.setItem(k,text),[key,original])
      await page.waitForSelector('#draftOriginal')
      assert.equal(await download(page,'#draftOriginal'),original)
      // A missed event must not make the user confirm replacement of an unseen version.
      await page.evaluate(k=>localStorage.setItem(k,'new draft'),key)
      await page.click('#draftResume')
      assert.equal(await download(page,'#draftOriginal'),'new draft')
      assert.equal(await raw(page),'new draft')
    })

    await scenario(async page=>{
      await page.addInitScript(()=>{
        Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Denied','SecurityError')}})
      })
      await page.reload()
      await status(page,true)
      await edit(page,'No local storage')
      await status(page,true)
      assert.equal(JSON.parse(await download(page,'#save')).name,'No local storage')
    })

    await scenario(async page=>{
      await edit(page,'Separate browser draft')
      const original=await raw(page)
      // Insert a real library export before Studio starts, in source or bundled HTML.
      await page.addInitScript(text=>{
        const observer=new MutationObserver(attach)
        function attach(){
          if(!document.documentElement)return
          observer.disconnect()
          const tag=document.createElement('script')
          tag.id='studio-snapshot'
          tag.type='application/json'
          tag.textContent=text
          document.documentElement.prepend(tag)
        }
        observer.observe(document,{childList:true})
        attach()
      },snapshot)
      await page.reload()
      assert.equal(await page.inputValue('#title'),project.name)
      await edit(page,'Embedded changes')
      assert.equal(await page.textContent('#saved'),'Save to file')
      assert.equal(await page.isVisible('#draftResume'),false)
      assert.equal(await page.evaluate(()=>window.draftWrites),0)
      assert.ok(await raw(page)===original)
    })
    console.log('Draft recovery, conflicts, storage failures, embedded snapshots, keyboard and close warnings passed.')
  }finally{await browser.close()}
}
check().catch(error=>{console.error(error);process.exitCode=1})

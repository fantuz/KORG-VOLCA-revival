// Only generated inputs go into the browser. No permission prompts or network endpoints.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {createHash}=require('node:crypto')
const path=require('node:path')
const fs=require('node:fs/promises')
require('../workstation/samples.js')
require('../workstation/synth.js')
require('../workstation/project.js')
const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../docs/restore.html')).href
const digest=raw=>createHash('sha256').update(raw).digest('hex')

async function test(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const errors=[],network=[]
  try{
    const page=await browser.newPage({viewport:{width:1180,height:820}})
    page.setDefaultTimeout(5000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(req.url()!==url)network.push(req.url())})
    const click=sel=>page.locator(sel).click()
    const text=sel=>page.textContent(sel)
    const upload=(sel,buffer)=>page.locator(sel).setInputFiles({name:'demo.json',mimeType:'application/json',buffer})
    async function download(sel){
      const [file]=await Promise.all([page.waitForEvent('download'),click(sel)])
      return fs.readFile(await file.path())
    }
    async function command(expected){
      await click('#command')
      await page.waitForFunction(s=>document.querySelector('#status').textContent.includes(s)&&
        !document.querySelector('#command').disabled,expected)
    }
    async function layout(){
      for(const width of [320,390,820,1180]){
        await page.setViewportSize({width,height:860})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
      }
    }
    await page.goto(url)
    assert.deepEqual(errors,[])
    assert.equal(await page.locator('#rack button').count(),7)
    await layout()
    if(process.env.RIG_SCREENSHOT)await page.screenshot({path:'build/restore18.png',fullPage:true})
    const song=Score.prism()
    const tracks=[3,4].map(slot=>({slot,channel:slot+1,velocity:87,
      patch:slot===4?FMSolo.preset(0):KickVoice.defaults,events:[
        {type:'on',key:1,note:50+slot,velocity:100,midi:true,at:0},
        {type:'off',key:1,at:210000}]}))
    RackClips.place(song,{format:'studio-rack-take/1',tracks,bpm:120,duration:420000,reason:'stop'},[3,4],1)
    const invalid=structuredClone(song)
    invalid.rackClips[0].take.tracks[1].patch.operators[0].level=101
    await upload('#project',Buffer.from(JSON.stringify(invalid)))
    await page.waitForSelector('#error:not(:empty)')
    assert.match(await text('#studioName'),/Night Transit/)
    song.meta.artist='Clé 雨'
    song.meta.notes='escaped " } { : and /'
    const raw=Buffer.from('\ufeff'+JSON.stringify(song,null,1)+'\r\n')
    await upload('#project',Buffer.from('{}'))
    await page.waitForSelector('#error:not(:empty)')
    assert.match(await text('#studioName'),/Night Transit/)
    await upload('#project',raw)
    await page.waitForFunction(()=>document.querySelector('#studioName').textContent.includes('Prism'))
    await click('#steps button:first-child')
    await page.selectOption('#clock','internal')
    await page.selectOption('#setting','1–8')
    await command('Backup checked')
    const pin=await text('#pin'),backup=await download('#save')
    assert.equal(digest(backup),pin)
    const state=JSON.parse(backup)
    assert.equal(state.units.fm.config.clock,'internal')
    assert.equal(state.units.fm.config.chain,'1–8')
    assert.equal(state.units.fm.patterns[0].steps[0],0)
    const original=JSON.parse(await download('#before'))
    await layout()
    await command('Working copy cleared')
    assert.equal(await page.locator('#steps button').count(),0)
    await click('#rollback summary')
    await click('#interrupt')
    await page.waitForFunction(()=>document.querySelector('#checks').textContent.includes('10 verified rollbacks'))
    assert.equal(await text('#badge'),'Cleared')
    assert.equal(await text('#pin'),pin)
    await layout()
    for(const [fault,expected] of Object.entries({swapped:'sequences 1, 16',missing:'Unresolved at 1',
      bank:'15, 16',relinked:'All 16 FM sound links match',edit:'Keys · working sequence',
      config:'Bass · settings',pair:'Monotribe B',release:'firmware identity',beat:'Beats · patterns 8',
      kick:'Kick · patterns 16',studio:'Studio project',corrupt:'rejected before opening'})){
      await page.selectOption('#fault',fault)
      await command(expected)
      assert.equal(await text('#badge'),'Cleared')
      assert.equal(await text('#pin'),pin)
      if(fault==='swapped'){
        const result=JSON.parse(await download('#after'))
        assert.deepEqual(result.sequences,original.sequences)
        assert.equal(result.programs[31],original.programs[0])
      }
    }
    await page.selectOption('#fault','exact')
    await command('Verified byte for byte')
    assert.deepEqual(await download('#download'),raw)
    assert.deepEqual(JSON.parse(await download('#after')),original)
    assert.equal(await page.inputValue('#clock'),'internal')
    assert.equal(await page.inputValue('#setting'),'1–8')
    assert.equal(await page.locator('#steps button:first-child').getAttribute('aria-pressed'),'false')
    await click('#rack button:last-child')
    assert.equal(await page.inputValue('#setting'),'Initial')
    assert.equal(await page.locator('#steps button').count(),8)
    await page.selectOption('#slot','-1')
    await command('Editing a restored copy')
    await page.reload()
    await page.selectOption('#voice','32')
    await click('#existing summary')
    await page.fill('#digest','0'.repeat(64))
    await upload('#archive',backup)
    await page.waitForSelector('#error:not(:empty)')
    assert.match(await text('#error'),/SHA-256 mismatch/)
    assert.match(await text('#studioName'),/Night Transit/)
    assert.equal(await page.inputValue('#voice'),'32')
    await page.fill('#digest',pin)
    await upload('#archive',backup)
    await page.waitForSelector('#save')
    await command('Working copy cleared')
    await command('Verified byte for byte')
    assert.deepEqual(await download('#download'),raw)
    await layout()
    await click('#rollback summary')
    await click('#undo')
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Previous edits recovered'))
    assert.equal(await text('#badge'),'Editable')
    assert.match(await text('#studioName'),/Night Transit/)
    assert.equal(await page.inputValue('#voice'),'32')
    assert.equal(await text('#pin'),'')
    assert.ok(await page.isHidden('#receipt'))
    assert.deepEqual(errors,[])
    assert.deepEqual(network,[])
    console.log('PASS · seven units, 13 trials, 10 interruptions, rollback, FM slots, project bytes, fresh reopen, wrong pin, four widths, no subrequests')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})

// Read only committed example projects. Reopen every edited download in the same editor.
'use strict'
const {chromium}=require('playwright'),fs=require('node:fs')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process')
const hash=data=>createHash('sha256').update(data).digest('hex')
const prior=[
  ['2.32','1a044fecd764b63b46b01ab37902b3a673d645b5','f7e470bc0bf4e2d214abc4ccbbcf17957e2a00cc1e43451a445511f29a78bdb7'],
  ['2.39','c8e1a1b584a8a899b4ab5f242a2c2af806dab386','b2acbb85cf88a7f4f3569410a10782fb306709ed02e3efdc8ea94bb937da849f']]
const archived=(sha,file)=>execFileSync('git',['show',sha+':'+file],{maxBuffer:5*1024**2})
async function run(){
  const dir='build/verified240'
  fs.mkdirSync(dir,{recursive:true})
  const files=prior.map(([version,sha,digest])=>{
    const bytes=archived(sha,'studio.html'),file=dir+'/'+version+'.html'
    assert.equal(hash(bytes),digest)
    fs.writeFileSync(file,bytes)
    return [version,file]
  })
  const current=process.argv[2]||'studio.html'
  const edition=fs.readFileSync(current,'utf8').match(/<title>Volca Revival Studio (2\.4[01])<\/title>/)[1]
  files.push([edition,current])
  const data=archived(prior[0][1],'docs/Evening.set.json')
  const songs=JSON.parse(data).projects,results=[],hashes=[]
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const order of [files,files.slice().reverse()])for(const [version,file] of order){
      const page=await browser.newPage({serviceWorkers:'block'})
      page.setDefaultTimeout(7000)
      page.on('dialog',d=>d.accept())
      await page.goto(pathToFileURL(file).href)
      assert.ok((await page.title()).includes(version))
      const row=[]
      for(const [index,song] of songs.entries()){
        async function open(buffer,name){
          await page.setInputFiles('#file',{name:'example.volca.json',mimeType:'application/json',buffer})
          await page.waitForFunction(n=>p.name===n,name)
        }
        await open(Buffer.from(JSON.stringify(song)),song.name)
        const expected=await page.evaluate(()=>structuredClone(p))
        expected.bpm+=3;expected.name='Review '+index
        for(const [id,value] of [['title',expected.name],['bpm',expected.bpm]]){
          await page.fill('#'+id,String(value));await page.locator('#'+id).blur()
        }
        const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
        const bytes=fs.readFileSync(await download.path())
        assert.deepEqual(JSON.parse(bytes),expected)
        await page.fill('#title','Scratch');await page.locator('#title').blur()
        await open(bytes,expected.name)
        assert.deepEqual(await page.evaluate(()=>structuredClone(p)),expected)
        row.push(hash(bytes))
      }
      await page.close()
      if(!hashes.length)hashes.push(...row)
      assert.deepEqual(row,hashes)
      results.push({version,songs:row.length,editor:hash(fs.readFileSync(file))})
    }
    console.log(JSON.stringify({engine:browser.version(),source:hash(data),hashes,results}))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1})

// CI only. The rollback opens a verified copy, leaving the updated profile intact.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {fileURLToPath}=require('node:url')

const digest=value=>createHash('sha256').update(value).digest('hex')
const draftTitle='Earlier rehearsal'
const songTitle='Saved performance'
const reopenProfiles=new Map([['launch-only','launched-only'],['reopen-only','reopened-only'],
  ...['launch-after','reopen-after','reopen-final','launch-final'].map(stage=>[stage,stage+'-profile']),
  ['reopen-repeat','reopened-repeat'],['launch-repeat','launched-repeat'],
  ['reopen-reader','reopened-reader'],['reopen','reopened']])

async function closeAndWait(app,timeout=20000,onExit=null){
  // Playwright closing the window alone is insufficient for replacing a portable folder.
  const child=app.process()
  const exited=new Promise((resolve,reject)=>{
    function check(code,signal){
      if(code===0&&!signal){
        try{onExit?.(Date.now());resolve()}catch(error){reject(error)}
      }
      else reject(Error('Unexpected Electron exit '+code+' '+signal))
    }
    if(child.exitCode!==null||child.signalCode!==null)check(child.exitCode,child.signalCode)
    else child.once('exit',check)
  })
  let timer
  try{
    // Either completion may arrive first. Timestamp the promise itself,
    // before waiting for both, without delaying the child exit notification.
    const [,closedAt]=await Promise.race([
      Promise.all([exited,Promise.resolve(app.close()).then(()=>Date.now())]),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Electron close timeout')),timeout)})
    ])
    return closedAt
  }finally{
    clearTimeout(timer)
  }
}

async function waitForReader(){
  // Synchronize with the disposable Setup observer only. Time out rather
  // than leaving an app running if the observer cannot start its reader.
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{
      process.stdin.destroy()
      reject(Error('Retry reader did not acknowledge'))
    },15000)
    process.stdin.once('data',chunk=>{
      clearTimeout(timer)
      process.stdin.destroy()
      if(chunk.toString()!=='R')reject(Error('Unexpected retry response'))
      else resolve()
    })
    process.stdout.write('UI48')
  })
}

async function exercise(page,work,phase,version,uiReady=()=>{}){
  page.setDefaultTimeout(20000)
  const file=path.join(work,'Performance.mid')
  const state=path.join(work,'earlier.json')
  await page.waitForFunction(()=>!!globalThis.StudioPreservation&&!document.getElementById('prStorage').hasAttribute('aria-busy'))
  assert.ok((await page.textContent('#edition')).includes('Desktop '+version.replace(/\.0$/,'')))
  await page.evaluate(()=>{
    if(ports.access||playing||draftPaused||typeof require!=='undefined')throw Error('Unexpected Studio startup')
    Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI access')}})
    // Only replace test music or allow one local checkpoint on this temporary profile.
    window.confirm=text=>/^Replace the current draft\?|^Store the full song, samples/.test(text)
  })
  await uiReady()
  const inspect=async()=>page.evaluate(async()=>{
    const points=(await StudioCheckpoints.inspect()).points
    if(points.length!==1||points[0].invalid||ports.access||draftPaused||playing||unsavedProject)
      throw Error('Checkpoint, project or isolation check failed')
    if(localStorage.getItem(storageKey)!==JSON.stringify(p))throw Error('Autosave and active score differ')
    return {pin:points[0].copy.pin,checkpointName:points[0].name,title:p.name,samples:Score.sampleCount(p),
      draft:JSON.stringify(p)}
  })
  if(phase==='seed'){
    const bytes=await page.evaluate(async([song,draft])=>{
      if(localStorage.getItem(storageKey)!==null||(await StudioCheckpoints.inspect()).points.length)
        throw Error('Expected a fresh profile')
      $('prism').click()
      change(()=>{p.name=song})
      const midi=MidiFile.encode(p,{embed:true})
      change(()=>{p.name=draft;p.bpm=121})
      $('prSavePoint').click()
      return Array.from(midi)
    },[songTitle,draftTitle])
    await page.waitForFunction(()=>!document.getElementById('prStorage').hasAttribute('aria-busy')&&
      document.getElementById('prPointStatus').textContent.includes('saved and verified'))
    const before=await inspect()
    assert.equal(before.title,draftTitle)
    assert.equal(before.checkpointName,draftTitle)
    assert.equal(before.samples,3)
    const earlier={project:digest(Buffer.from(bytes)),draft:digest(before.draft),checkpoint:before.pin,
      sampleDigest:sampleHash(before.draft)}
    fs.writeFileSync(file,Buffer.from(bytes),{flag:'wx'})
    fs.writeFileSync(state,JSON.stringify(earlier),{flag:'wx'})
    return
  }
  const earlier=JSON.parse(fs.readFileSync(state))
  const launchOnly=reopenProfiles.has(phase)&&phase.startsWith('launch-')
  if(!launchOnly)assert.equal(digest(fs.readFileSync(file)),earlier.project)
  const before=await inspect()
  assert.equal(before.pin,earlier.checkpoint)
  assert.equal(before.checkpointName,draftTitle)
  assert.equal(before.samples,3)
  assert.equal(sampleHash(before.draft),earlier.sampleDigest)
  if(phase==='open'||phase==='rollback'||reopenProfiles.has(phase)){
    assert.equal(before.title,draftTitle)
    assert.equal(digest(before.draft),earlier.draft)
    if(!launchOnly){
      // Check autosave before reopening the different song through the normal importer.
      await page.setInputFiles('#file',file)
      await page.waitForFunction(title=>p.name===title,songTitle)
    }
  }
  if(reopenProfiles.has(phase)){
    // The launch and import controls wait for the same interval after readiness.
    const opened=await inspect()
    assert.equal(opened.title,launchOnly?draftTitle:songTitle)
    assert.equal(opened.pin,earlier.checkpoint)
    if(launchOnly)assert.deepEqual(opened,before)
    fs.writeFileSync(path.join(work,phase+'-ready'),'ready',{flag:'wx'})
    const deadline=performance.now()+70000
    while(!fs.existsSync(path.join(work,phase+'-finished'))){
      if(performance.now()>deadline)throw Error('Reopen control did not finish')
      await new Promise(resolve=>setTimeout(resolve,25))
    }
    assert.deepEqual(await inspect(),opened)
    if(launchOnly)return {draft:digest(opened.draft),checkpoint:opened.pin,samples:opened.samples,
      sampleDigest:sampleHash(opened.draft)}
  }
  const result=await inspect()
  assert.equal(result.title,songTitle)
  assert.equal(result.samples,3)
  assert.equal(sampleHash(result.draft),earlier.sampleDigest)
  assert.equal(result.pin,earlier.checkpoint)
  const saved=await page.evaluate(()=>Array.from(MidiFile.encode(p,{embed:true})))
  assert.equal(digest(Buffer.from(saved)),earlier.project)
  return {...earlier,samples:result.samples}
}

// Compare the slot and the full sample object even when a project title
// or tempo differs from the draft. No sound data leaves the test profile.
function sampleHash(draft){
  return digest(JSON.stringify(JSON.parse(draft).mix.map(track=>track.sample??null)))
}

async function main(){
  const { _electron: electron }=require('playwright')
  const [executablePath,work,version,phase]=process.argv.slice(2)
  assert.equal(process.env.STUDIO_INSTALL_CHECK,'1')
  assert.equal(process.env.GITHUB_ACTIONS,'true')
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.equal(process.env.GITHUB_REF,'refs/heads/main')
  if(process.env.GITHUB_EVENT_NAME==='push'){
    assert.equal(process.env.GITHUB_REPOSITORY.toLowerCase(),'fantuz/korg-volca-revival')
    const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'))
    assert.equal(event.ref,'refs/heads/main')
    assert.match(process.env.GITHUB_SHA,/^[a-f0-9]{40}$/)
    assert.equal(event.head_commit.id,process.env.GITHUB_SHA)
    assert.ok(event.head_commit.message.split('\n',1)[0].includes('[studio-full]'))
  }else assert.equal(process.env.GITHUB_EVENT_NAME,'workflow_dispatch')
  const setup=process.platform==='win32'&&process.env.STUDIO_INSTALL_EDITION==='setup'
  assert.ok(['seed','open','restart','rollback','retry','retry-restart'].includes(phase)||
    (setup&&reopenProfiles.has(phase)))
  assert.equal(path.dirname(fs.realpathSync(work)),fs.realpathSync(path.resolve(__dirname,'../build/desktop')))
  const restored=['rollback','retry','retry-restart'].includes(phase)
  const control=reopenProfiles.get(phase)
  const profile=path.join(work,control??(restored?'recovered':'profile'))
  if(phase==='seed')fs.mkdirSync(profile)
  else assert.ok(fs.statSync(profile).isDirectory())
  assert.equal(fs.realpathSync(profile),path.join(fs.realpathSync(work),path.basename(profile)))
  const progress=state=>fs.appendFileSync(path.resolve(__dirname,'../build/exit-progress.jsonl'),
    JSON.stringify({at:new Date().toISOString(),stage:phase,version,state})+'\n')
  progress('launch')
  const app=await electron.launch({executablePath,chromiumSandbox:true,timeout:60000,
    args:['--mute-audio','--user-data-dir='+profile]})
  let result,started,uiMs
  try{
    // Only the Setup observer connects this private pipe. Never write
    // identities to the journal, installation receipt or diagnostic logs.
    if(setup&&process.env.STUDIO_SETUP_OBSERVER==='pipe'&&!process.stdout.isTTY){
      const frame=Buffer.alloc(8)
      frame.write('VR31')
      frame.writeUInt32LE(app.process().pid,4)
      if(phase==='retry')started=performance.now()
      process.stdout.write(frame)
    }
    const page=await app.firstWindow({timeout:30000})
    const actual=await app.evaluate(({app})=>({version:app.getVersion(),profile:app.getPath('userData'),
      dir:app.getAppPath(),exe:app.getPath('exe')}))
    assert.equal(actual.version,version)
    if(process.platform==='win32'){
      assert.equal(fs.realpathSync(actual.exe),fs.realpathSync(executablePath))
      assert.equal(fs.realpathSync(actual.dir),fs.realpathSync(path.join(path.dirname(executablePath),'resources','app')))
    }
    assert.equal(fs.realpathSync(actual.profile),fs.realpathSync(profile))
    await page.waitForURL('**/studio.html?desktop')
    assert.equal(fs.realpathSync(fileURLToPath(page.url())),fs.realpathSync(path.join(actual.dir,'studio.html')))
    progress('exercise')
    result=await exercise(page,work,phase,version,async()=>{
      if(started===undefined)return
      uiMs=Math.round(performance.now()-started)
      await waitForReader()
    })
    if(started!==undefined){
      // Report only elapsed time on the private observer pipe. This check
      // runs after MIDI, autosave, sample and checkpoint hashes match.
      const projectMs=Math.round(performance.now()-started)
      process.stdout.write('END8')
      const active=await page.evaluate(async()=>{
        try{
          return await Promise.race([new Promise(resolve=>setTimeout(()=>resolve(false),3000)),
            (async()=>{
              await audio()
              const context=ctx,origin=context.currentTime
              for(let n=0;n<150;n++){
                if(context.state==='running'&&context.currentTime>origin)return true
                await new Promise(resolve=>setTimeout(resolve,10))
              }
              return false
            })()])
        }catch{return false}
      })
      const ready=Buffer.alloc(16)
      ready.write('VR47')
      ready.writeUInt32LE(uiMs,4);ready.writeUInt32LE(projectMs,8)
      ready.writeUInt32LE(active?Math.round(performance.now()-started):0xffffffff,12)
      process.stdout.write(ready)
    }
  }finally{
    progress('closing')
    const closedAt=await closeAndWait(app,20000,setup?at=>{
      const file=path.join(work,phase+'-exit-ms')
      fs.writeFileSync(file+'.tmp',String(at),{flag:'wx'})
      fs.renameSync(file+'.tmp',file)
    }:null)
    if(setup)fs.writeFileSync(path.join(work,phase+'-close-ms'),String(closedAt),{flag:'wx'})
    progress('exited')
    fs.writeFileSync(path.join(work,phase+'-exit.json'),JSON.stringify({stage:phase,version,exitCode:0}),{flag:'wx'})
  }
  if(phase==='open'){
    // The installer and app have exited cleanly. Interrupt the acceptance
    // driver here, before it can record a normal success. A fresh driver
    // must reopen the changed draft and the restored profile separately.
    fs.writeFileSync(path.join(work,'pending.json'),JSON.stringify(result),{flag:'wx'})
    process.exitCode=75
    return
  }
  if(result)fs.writeFileSync(path.join(work,phase+'.json'),JSON.stringify(result),{flag:'wx'})
}

module.exports={exercise,closeAndWait,waitForReader}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})

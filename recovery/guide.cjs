// Regenerate the standalone offline reference with Node and marked.
const fs = require('node:fs')
const path = require('node:path')
const {marked} = require('marked')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8')
const data = JSON.parse(read('catalog.json')).packages
const {profiles, cases, assess} = require('./scenarios.cjs')
const groups = {restore_previews:'Review a backup', preservation_review:'FM timing and expression',
  librarian:'Studio Librarian', coverage_map:'Slot coverage', continuity:'Controller identity',
  rehearsal:'Restore a virtual set', fm_slots:'FM sound links',
  restore_evidence:'Saved music and settings', fm_reader:'Original FM pair', fm_evidence:'FM recovery evidence',
  drill:'Archive rehearsal', review:'Strict service review',
  field_notes:'Service evidence', kick_reader:'Kick stereo reader', fingerprints:'Public fingerprints',
  research:'Independent research', manufacturer:'KORG release history', community:'Community reports',
  second_reader:'Second mono reader', midilog:'MIDI byte logs', tracecompare:'Compare transport',
  assessment:'Review a case', offers:'Compare offers', hexcheck:'HEX file coverage',
  hexcompare:'Compare HEX passes',
  independent:'Bass &amp; Keys backup', bench:'Equipment', feasibility:'Service tools',
  evidence:'Readback verification',
  performance:'Personal music', recall:'Missing patterns', timing:'MIDI timing',
  theory:'Recovery design', hardware:'Board evidence', README:'Triage', analog:'Bass · Beats · Keys · Kick · Monotribe',
  digital:'FM · Sample · Drum', other:'Modular · NuBass · Mix · OK GO'}
const slug = s => s.toLowerCase().replace(/[^a-z0-9 ]/g,'').trim().replace(/ +/g,'-')
const chapters = Object.keys(groups).map(id => {
  const doc = marked.parse(read(id+'.md'))
    .replace(/href="(\w+)\.md(?:#([\w-]+))?"/g, (link, file, section) =>
      Object.hasOwn(groups, file) ? 'href="#'+(section || file)+'"' : link)
    .replace(/<h2>([^<]+)<\/h2>/g,(_,text)=>'<h2 id="'+slug(text)+'">'+text+'</h2>')
    .replace(/<table>/g,'<div class="wide"><table>').replace(/<\/table>/g,'</table></div>')
  return '<article id="'+id+'">'+doc+'</article>'
})

function check(model, hash, list) {
  const match = list.find(p => p.sha256 === hash || p.payloads.some(f => f.sha256 === hash))
  if (!match) return 'Stop. Unknown file. Use an original package listed in the catalog.'
  const who = match.model.split('-')[0]
  const detail = match.model.toUpperCase()+' '+match.version+' / '+match.name
  if (who !== model) return 'Stop. Different model. This file matches '+detail
  if (match.status !== 'current') return 'Stop. Archived release. No downgrade established. '+detail
  const file = match.payloads.find(f => f.sha256 === hash)
  const kind = file ? file.name : 'complete package'
  const note = who === 'monotribe' ? ' Check the regional package notes.' :
    who === 'fm' ? ' Two files are required, in order.' : ''
  return 'Hash matches '+detail+' / '+kind+'.'+note+' Check installed version and eligibility separately.'
}
async function inspect() {
  const select = document.querySelector('#model')
  const input = document.querySelector('input')
  const status = document.querySelector('output')
  const file = input.files[0]
  const model = select.value
  const result = text => {
    if (input.files[0] === file && select.value === model) status.textContent = text
  }
  if (!model || !file) return result('Optional. Select an original file to check it against the chosen model.')
  if (model === 'mix') return result('Stop. No KORG system updater listed for Mix.')
  if (file.size > 64000000) return result('Stop. File exceeds all catalog sizes.')
  result('Checking locally…')
  try {
    const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    const hash = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('')
    result(check(model, hash, list))
  } catch {
    result('Unable to check. Use Verify.ps1 for archive validation.')
  }
}
function showCase() {
  const get = id => document.getElementById(id)
  const view = assess(get('model').value, get('symptom').value)
  for (const id of ['name','decision','reason','detail','preserve']) get(id).textContent = view[id]
  get('case-evidence').textContent = view.evidence
  get('specific').href = '#' + view.link
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Volca &amp; Monotribe | Recovery</title>
<style>
*{box-sizing:border-box} body{margin:0 auto;max-width:1080px;background:#f7f5f0;color:#202624;font:17px/1.55 system-ui,sans-serif;padding:24px}
header,nav,.inputs{display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center}
header{justify-content:space-between;border-bottom:2px solid #232524;padding-bottom:15px;letter-spacing:.1em;font-size:14px}
header span{color:#9e370e;font-weight:700}
nav{padding:15px 0;font-size:15px}a{color:#006859;text-underline-offset:3px}
aside{background:#1c2423;color:white;padding:24px;border-radius:10px}aside b{font-size:22px}aside p{margin:.5em 0 1em;color:#cdd6d1}
select,input{padding:10px;border:1px solid #aaa;background:white;color:#222;border-radius:5px;font-size:16px;max-width:100%}
output{display:block;color:#ffbe95;font-weight:600;margin-top:14px;overflow-wrap:anywhere}
article{padding:18px 0 32px}article+article{border-top:4px solid #242625}
h1,h2,h3{line-height:1.15;letter-spacing:-.02em}h1{font-size:clamp(29px,4vw,44px)}h2{margin-top:1.6em;font-size:26px}
table{border-collapse:collapse;font-size:15px;width:100%;background:#fff}td,th{padding:12px;border-bottom:1px solid #ccd0cb;text-align:left;vertical-align:top}
th{background:#dce7e2}td:first-child{font-weight:600;min-width:120px}
.wide,pre{overflow:auto}pre{background:#ebeae5;padding:12px}code{font-size:.9em}li{margin-bottom:8px}
.plan{background:#fff;border:1px solid #d7dbd6;padding:clamp(16px,4vw,32px);border-radius:12px;margin:10px 0 16px}
.plan h1{margin:0 0 16px}.plan label{font-size:14px;font-weight:650;display:grid;gap:5px;min-width:0;flex:1 1 270px}
.plan select{width:100%;background:#f7f5f0}.plan h2{margin:12px 0 0}
.plan p{margin:8px 0 16px}.plan small{font-weight:650;color:#006859}.plan .result{border-left:4px solid #c55724;padding-left:18px;margin-top:22px}
details summary{cursor:pointer;font-weight:650}#specific{font-weight:600}
@media print{body{font-size:11pt;padding:0}aside,nav{display:none}article+article{break-before:page}tr,h2{break-inside:avoid}h2{break-after:avoid}.wide{overflow:visible}table{font-size:9pt}td,th{padding:5px;overflow-wrap:anywhere}td:first-child{min-width:0}}
</style>
<header><b>VOLCA REVIVAL &nbsp; / &nbsp; RECOVERY</b><span>OFFLINE &nbsp; · &nbsp; 13 DEC 2026</span></header>
<nav>${Object.entries(groups).map(([k,v])=>'<a href="#'+k+'">'+v+'</a>').join('')}<a href="#bass-rollback-rehearsal">Bass rehearsal</a></nav>
<section class="plan"><h1>What can be recovered?</h1>
<div class="inputs"><label>Instrument<select id="model">
${Object.entries(profiles).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')}</select></label>
<label>Scenario<select id="symptom">${Object.entries(cases).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')}</select></label></div>
<div class="result" aria-live="polite"><small id="name"></small><h2 id="decision"></h2><p id="reason"></p></div>
<p id="detail"></p><p id="preserve"></p><p><b>Offline evidence</b> · <span id="case-evidence"></span><br>Physical recovery remains unverified.</p>
<a href="#analog" id="specific">Read this model’s recovery notes</a></section>
<aside><details><summary>Check an updater file for this instrument</summary><p>Never listen to firmware audio. This check reads the package or update file locally. No upload, playback or connection to your instrument.</p>
<input type="file" aria-label="Local package or update file"><output aria-live="polite"></output></details></aside>
${chapters.join('')}
<script>const list=${JSON.stringify(data)}, profiles=${JSON.stringify(profiles)}, cases=${JSON.stringify(cases)};
${assess.toString()}
${showCase.toString()}
${check.toString()}
${inspect.toString()}
document.querySelectorAll('select').forEach(e=>e.addEventListener('change',showCase))
document.querySelectorAll('#model,input').forEach(e=>e.addEventListener('change',inspect))
showCase()
inspect()
</script></html>`
for(const m of html.matchAll(/href="#([^"]+)"/g)) {
  if(!html.includes('id="'+m[1]+'"')) throw Error('Missing target '+m[1])
}
for(const [, , id] of Object.values(profiles)) {
  if(!html.includes('id="'+id+'"')) throw Error('Missing scenario target '+id)
}
fs.writeFileSync(path.join(__dirname,'index.html'),html)

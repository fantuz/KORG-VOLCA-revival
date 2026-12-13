// Render only named repository documents. External references remain links.
const fs = require('node:fs')
const path = require('node:path').posix
const {marked} = require('marked')
const repo = 'https://github.com/fantuz/KORG-VOLCA-revival/blob/listening-preview-01/'
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const chapters = [
  ['CHANGELOG.md', 'Release notes'], ['README.md', 'Project overview'],
  ['ensemble/README.md', 'Listening guide'], ['bass/README.md', 'Bass'],
  ['keys/README.md', 'Keys'], ['beats/README.md', 'Beats'], ['kick/README.md', 'Kick'],
  ['rhythm/README.md', 'Shared timing'], ['ROADMAP.md', 'Roadmap'],
  ['PRESERVATION.md', 'Preservation'], ['bass/docs/engineering.md', 'Bass engineering'],
  ['DEVELOPMENT.md', 'Development'], ['recovery/README.md', 'Recovery overview'],
  ['recovery/theory.md', 'Recovery design'], ['recovery/hardware.md', 'Board evidence'],
  ['recovery/independent.md', 'Bass and Keys service study'],
  ['recovery/analog.md', 'Analog models'], ['recovery/digital.md', 'Digital models'],
  ['recovery/other.md', 'Other models'], ['NOTICE.md', 'Credits'], ['LICENSE', 'MIT license']
]
const index = new Map(chapters.map(([file], i) => [file, 'chapter-' + (i + 1)]))
const slug = title => title.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-')
function link(file, target) {
  if (target.startsWith('https://')) return target
  const [ref, heading] = target.split('#')
  const dest = ref ? path.join(path.dirname(file), ref) : file
  if (index.has(dest)) return '#' + index.get(dest) + (heading ? '-' + heading : '')
  if (dest.startsWith('..') || !fs.existsSync(dest)) throw Error('Unresolved link ' + target)
  return repo + dest + (heading ? '#' + heading : '')
}
function chapter([file]) {
  const id = index.get(file)
  const body = file === 'LICENSE' ? '<h1>MIT License</h1><pre>' + read(file) + '</pre>'
    : marked.parse(read(file))
      .replace(/href="([^"]+)"/g, (_, url) => 'href="' + link(file, url) + '"')
      .replace(/src="([^"]+)"/g, (_, src) => {
        const dest = path.join(path.dirname(file), src)
        if (!['bass/docs/groove.svg', 'bass/docs/panel.png'].includes(dest)) throw Error(dest)
        const mime = dest.endsWith('.png') ? 'png' : 'svg+xml'
        return 'src="data:image/' + mime + ';base64,' + fs.readFileSync(dest).toString('base64') + '"'
      })
      .replace(/<h2>([^<]+)<\/h2>/g, (_, t) => '<h2 id="' + id + '-' + slug(t) + '">' + t + '</h2>')
      .replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>')
  return '<article id="' + id + '"><a class="top" href="#contents">↑ Contents</a>' + body + '</article>'
}
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Volca Revival · Field notes 01</title>
<style>
*{box-sizing:border-box}body{max-width:990px;margin:auto;padding:clamp(16px,4vw,48px);background:#f6f4ee;color:#202624;font:17px/1.58 system-ui,sans-serif}
header{border-left:6px solid #b43a0e;padding-left:18px;font-weight:750;letter-spacing:.08em;font-size:14px}
header h1{font-size:clamp(38px,7vw,68px);margin:.2em 0}
nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px 18px;background:#1e2826;border-radius:8px;padding:24px;margin:24px 0}
nav a{color:#f6f4ee}nav b{color:#96ddcb;margin-right:8px}a{color:#006257;text-underline-offset:3px}
article{border-top:3px solid #283432;margin-top:36px;padding-top:16px}h1,h2,h3{line-height:1.18;letter-spacing:-.025em}
article h1{font-size:clamp(28px,5vw,42px)}h2{margin-top:1.6em;font-size:25px}.top{font-size:14px;font-weight:650}
p,li{overflow-wrap:anywhere}img{display:block;max-width:100%;height:auto}code{font-size:.9em}
pre{padding:15px;background:#ebe9e0}pre,.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:15px;background:white}
td,th{padding:10px;border-bottom:1px solid #ccd1ce;text-align:left;vertical-align:top}th{background:#dceae5}li{margin-bottom:7px}
@media print{body{background:white;padding:0;font-size:11pt}nav a,nav b{color:#222}.top{display:none}article{break-before:page}
pre{white-space:pre-wrap;overflow-wrap:anywhere}.scroll{overflow:visible}th,td{font-size:9pt;padding:4px;overflow-wrap:anywhere}tr,img{break-inside:avoid}}
</style>
<header id="contents">VOLCA REVIVAL &nbsp; / &nbsp; LISTENING PREVIEW 01<h1>Field notes</h1>13 DECEMBER 2026</header>
<p>Start with the listening guide, or choose an instrument below. All chapters and both Bass diagrams are embedded. Links to code, recordings and outside references require a connection.</p>
<p><strong>Independent research only.</strong> The experiments have not been validated on hardware. No installation is proposed. Never play system updater audio through speakers or headphones.</p>
<nav aria-label="Contents">${chapters.map(([file, title], i) => '<a href="#' + index.get(file) + '"><b>' + String(i+1).padStart(2,'0') + '</b>' + title + '</a>').join('')}</nav>
${chapters.map(chapter).join('\n')}
</html>\n`
const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), m => m[1])
if (new Set(ids).size !== ids.length) throw Error('Duplicate section id')
for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
  if (!ids.includes(anchor)) throw Error('Unresolved anchor ' + anchor)
}
process.stdout.write(html)

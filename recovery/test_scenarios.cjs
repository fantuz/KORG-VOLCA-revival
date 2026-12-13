// Unit tests for the offline decision table. Node only, no browser required.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {profiles, cases, assess} = require('./scenarios.cjs')
const {packages} = require('./catalog.json')
const html = fs.readFileSync(__dirname + '/index.html', 'utf8')
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1])
assert.equal(new Set(ids).size, ids.length, 'Section and live result IDs must be unique')
assert.ok(html.includes('<article id="evidence">') && html.includes('<span id="case-evidence">'))
assert.ok(html.includes('href="#when-service-supplies-both-hex-and-binary"'))
assert.ok(html.includes('href="#check-where-the-bytes-came-from"'))
assert.ok(html.includes('id="check-where-the-bytes-came-from"'))
assert.ok(html.includes('href="#check-blocks-before-file-assembly"'))
assert.ok(html.includes('id="check-blocks-before-file-assembly"') && html.includes('--require-blocks'))
assert.ok(html.includes('href="#compare-a-binary-with-its-hex-source"'))
for (const chapter of ['assessment', 'offers', 'hexcheck', 'hexcompare', 'feasibility', 'performance', 'recall', 'timing']) {
  assert.ok(html.includes('<article id="'+chapter+'">') && html.includes('href="#'+chapter+'"'))
}
const catalog = new Set(packages.filter(p => p.status==='current').map(p => p.model.split('-')[0]))
assert.deepEqual(new Set(Object.keys(profiles)),new Set([...catalog,'mix']))
let count = 0
for(const [id, [,version]] of Object.entries(profiles)) {
  if(id !== 'mix') {
    const current = packages.filter(p => p.model.split('-')[0]===id && p.status==='current')
    assert.ok(current.every(p => p.version===version))
  }
  for(const symptom of Object.keys(cases)) {
    const view = assess(id,symptom)
    assert.ok(Object.values(view).every(s => typeof s==='string' && s.trim()))
    assert.ok(html.includes('id="'+view.link+'"'))
    assert.ok(html.includes(view.decision))
    if(id==='mix' && symptom==='error') assert.match(view.decision,/No documented/)
    if(id!=='mix' && symptom==='dark') assert.match(view.decision,/Independent/)
    if(symptom==='dark' && ['bass','keys'].includes(id)) assert.equal(view.link,'independent')
    if(id!=='mix' && symptom==='pending') assert.match(view.decision,/Preserve power/)
    if(id!=='mix' && symptom==='older') assert.match(view.decision,/unproven/)
    if(symptom==='healthy') assert.match(view.reason,/unchanged/)
    if(symptom==='data' && ['bass','keys','monotribe'].includes(id)) {
      assert.equal(view.link,'recall')
      assert.match(view.reason,/before recalling/)
      assert.match(view.detail,{bass:/CC49/, keys:/PEAK and TEMPO/, monotribe:/startup source for A and B/}[id])
      assert.ok(html.includes(view.detail))
    }
    count++
  }
}
assert.equal(count,91)
console.log(count,'model and symptom cases passed')

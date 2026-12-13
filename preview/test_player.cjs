// Check playback decisions with simulated media elements. No audio output.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const page = fs.readFileSync(__dirname + '/player.html', 'utf8')
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1]
function element() {
  return {
    handlers: {}, paused: true, currentTime: 0,
    addEventListener(key, fn) { this.handlers[key] = fn },
    setAttribute(key, value) { this[key] = value },
    play() {
      this.paused = false
      this.handlers.play?.()
      this.handlers.playing?.()
      return Promise.resolve()
    },
    pause() {
      if (!this.paused) {
        this.paused = true
        this.handlers.pause?.()
      }
    }
  }
}
const elements = Object.fromEntries([...page.matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], element()]))
let frame
vm.runInNewContext(script, {
  document: {getElementById: id => elements[id]},
  requestAnimationFrame: callback => { frame = callback }
})
async function test() {
  const {plain, varied, mix, solo} = elements
  assert(mix.paused && solo.paused)
  for (const [button, start] of [[plain, 0], [varied, 8]]) {
    await button.handlers.click()
    assert.equal(mix.currentTime, start)
    assert.equal(button['aria-pressed'], 'true')
    mix.currentTime += 7.9
    frame()
    assert(!mix.paused)
    mix.currentTime = start + 8
    if (button === plain) mix.handlers.timeupdate()
    else frame()
    assert(mix.paused)
    assert.equal(button['aria-pressed'], 'false')
  }
  mix.currentTime = 0
  await mix.play()
  mix.currentTime = 9
  frame()
  assert(!mix.paused)
  await solo.play()
  assert(mix.paused && !solo.paused)
  await varied.handlers.click()
  assert(!mix.paused && solo.paused)
  console.log('Player checks passed for A, B, uninterrupted playback and solo switching')
}
test().catch(error => { console.error(error); process.exitCode = 1 })

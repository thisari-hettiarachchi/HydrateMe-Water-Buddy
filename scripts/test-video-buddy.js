const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

let now = 0;
let nextId = 0;
const timers = new Map();
const videos = [];
const sandbox = {
  console, URL, performance: { now: () => now },
  window: { location: { href: 'file:///app/renderer/index.html' } },
  setInterval: (cb) => { const id = ++nextId; timers.set(id, cb); return id; },
  clearInterval: (id) => timers.delete(id),
  document: {
    createElement: () => {
      const video = {
        paused: true, ended: false, duration: 8, currentTime: 0,
        callbacks: new Map(), plays: 0,
        play() { this.paused = false; this.ended = false; this.plays++; return Promise.resolve(); },
        pause() { this.paused = true; },
        requestVideoFrameCallback(cb) { const id = ++nextId; this.callbacks.set(id, cb); return id; },
        cancelVideoFrameCallback(id) { this.callbacks.delete(id); },
        frame() {
          const callbacks = [...this.callbacks.values()];
          this.callbacks.clear();
          callbacks.forEach((cb) => cb());
        },
      };
      videos.push(video);
      return video;
    },
  },
};
vm.runInNewContext(fs.readFileSync(require.resolve('../renderer/video-buddy.js'), 'utf8'), sandbox);
const buddy = new sandbox.window.VideoBuddy({ getContext: () => ({}) });
buddy.draw = () => {};
const advance = (ms) => { now += ms; [...timers.values()].forEach((cb) => cb()); };

(async () => {
  await buddy.play('idle');
  const idle = buddy.active;
  for (let second = 0; second < 3600; second++) {
    idle.frame();
    advance(1000);
  }
  assert.equal(buddy.active, idle);
  assert.equal(idle.plays, 1, 'healthy hour-long loop must not restart');
  assert.equal(idle.callbacks.size, 1);
  idle.pause();
  advance(2000);
  assert.equal(idle.paused, false, 'unexpected pause recovers');
  idle.callbacks.clear();
  advance(6000);
  assert.equal(idle.callbacks.size, 1, 'stalled frame callback recovers');
  advance(3600000);
  assert.equal(idle.callbacks.size, 1, 'sleep/wake keeps only one callback');
  await buddy.play('drink', { loop: false });
  const drink = buddy.active;
  drink.pause();
  drink.ended = true;
  advance(10000);
  assert.equal(drink.plays, 1, 'one-shot must stay finished');
  assert.equal(timers.size, 0);
  await buddy.play('idle');
  buddy.stop();
  advance(3600000);
  assert.equal(buddy.active, null);
  assert.equal(timers.size, 0);
  assert(videos.every((video) => video.paused && video.callbacks.size === 0));
  console.log('PASS: simulated hour, pause/stall/sleep recovery, one-shot completion, stop cleanup');
})().catch((error) => { console.error(error); process.exitCode = 1; });

// node sound.cjs : renders the game's own sound code offline into wav files
const { chromium } = require('playwright'), fs = require('fs'); const S = '/tmp/claude-0/s/507616518355/scratchpad/sound/';
const P = '{x:0,y:1,z:0}';
const jobs = {
  sword_on_sword: [1.6, 'yard', { 0.1: `s.clash(${P},.8,false,false)` }], mace_on_sword: [1.6, 'yard', { 0.1: `s.clash(${P},.8,true,false)` }], glance: [1.6, 'yard', { 0.1: `s.clash(${P},.6,false,true)` }],
  sword_on_shield: [1.6, 'yard', { 0.1: `s.clash(${P},.8,false,false,true)` }], mail: [1.6, 'yard', { 0.1: `s.armour(${P},.8,false)` }], helmet: [1.6, 'yard', { 0.1: `s.armour(${P},.8,true)` }],
  flesh_cut: [1.6, 'yard', { 0.1: `s.flesh(${P},.8,false)` }], flesh_mace: [1.6, 'yard', { 0.1: `s.flesh(${P},.8,true)` }], severed: [1.6, 'yard', { 0.1: `s.chop(${P})` }], cry: [1.6, 'yard', { 0.1: `s.cry(${P},.8,1)` }],
  sword_in_vault: [3.6, 'vault', { 0.1: `s.clash(${P},.8,false,false)` }], horn: [4, 'plain', { 0.1: 's.horn(true)' }], neigh: [2.5, 'plain', { 0.1: `s.neigh(${P},1)` }], trumpet: [2.5, 'plain', { 0.1: `s.trumpet(${P},1)` }],
  music_duel: [24, 'yard', {}, 'fight', 'duel'], music_war: [24, 'plain', {}, 'fight', 'war'], music_boss: [24, 'vault', {}, 'fight', 'boss'], music_title: [30, 'yard', {}, 'title'], music_part3: [30, 'dream', {}, 'book', 'part3'], music_part1: [30, 'dream', {}, 'book', 'part1'], music_won: [24, 'yard', {}, 'won'], music_last: [40, 'plain', {}, 'fight', 'last'], music_beast: [24, 'plain', {}, 'fight', 'beast'],
  battle: [8, 'plain', { 0.1: 's.field(.8,.6,.8)', 1: `s.clash({x:0,y:1,z:0},.8,false,false)`, 1.6: `s.flesh({x:0,y:1,z:0},.8,false)`, 2.2: `s.cry({x:0,y:1,z:0},.9,1)`, 3: `s.shout({x:0,y:1,z:0},2,'persian')`, 4: `s.clash({x:0,y:1,z:0},.6,false,true)`, 4.6:`s.chop({x:0,y:1,z:0})`, 5.5:`s.clash({x:0,y:1,z:0},.8,false,false,true)`, 6.2:`s.thud({x:0,y:1,z:0},1)` }], steps: [3, 'temple', { 0.2: `s.step(${P})`, 0.8: `s.step(${P})`, 1.4: `s.step(${P})` }],
};
(async () => {
  const b = await chromium.launch(), only = process.argv[2]?.split(',');
  await Promise.all(Object.entries(jobs).filter(([n]) => !only || only.includes(n)).map(async ([name, [len, air, at, mood, theme]]) => {
    const p = await b.newPage(); p.on('pageerror', (e) => console.log(name, 'PAGE', e.message)); await p.goto('http://localhost:5199/look.html?blank');
    const r = await p.evaluate(async ([len, air, at, mood, theme]) => {
      let c; window.AudioContext = function () { c = new OfflineAudioContext(2, 48000 * len, 48000); return c; };
      const { Sound } = await import('/src/game/audio.ts'), { Music } = await import('/src/game/music.ts'); const s = new Sound(), m = mood ? new Music(s) : null; { const real = window.setTimeout; window.setTimeout = (f) => { queueMicrotask(f); return 0; }; await s.forge(); window.setTimeout = real; } s.start(); s.enter(air);
      const plan = new Map(); const on = (t, f) => { const q = Math.round(t * 60) / 60; plan.set(q, [...(plan.get(q) ?? []), f]); };
      for (const [t, js] of Object.entries(at)) on(+t, new Function('s', js).bind(null, s));
      if (m) { performance.now = () => 0; on(0.05, () => m.set(mood, theme)); for (let t = 0.1; t < len - 0.1; t += 1 / 10) on(t, () => m.frame(mood === 'fight' ? Math.min(1, 1.5 * t / len) : 0, 0.1)); }
      for (const [t, fs] of plan) c.suspend(t).then(() => { for (const f of fs) f(); c.resume(); });
      const o = await c.startRendering(), l = o.getChannelData(0), k = o.getChannelData(1), d = new Int16Array(l.length * 2); let peak = 0;
      for (let i = 0; i < l.length; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(k[i])); d[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; d[2 * i + 1] = Math.max(-1, Math.min(1, k[i])) * 32767; }
      const u = new Uint8Array(d.buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return { peak, pcm: btoa(t) };
    }, [len, air, at, mood, theme]).catch((e) => { console.log(name, e.message.slice(0, 300)); return null; });
    await p.close(); if (!r) return; const d = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
    fs.writeFileSync(S + name + '.wav', Buffer.concat([h, d])); console.log(name, 'peak', r.peak.toFixed(2));
  })); await b.close();
})();

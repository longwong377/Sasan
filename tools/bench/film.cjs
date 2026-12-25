// film.cjs name plan(JSON or key) seconds [fps=30] [seed] [bot] : plays the real game on a virtual clock, one picture per frame. Env: W,H,LOW,SKIP(seconds before recording),EVAL (js run after start)
const { chromium } = require('playwright'); const fs = require('fs'); const S = '/tmp/claude-0/s/507616518355/scratchpad/film/';
const [name, planS, secs, fpsS = '30', seed = '7', bot = 'swordsman'] = process.argv.slice(2), fps = +fpsS, W = +(process.env.W ?? 960), H = +(process.env.H ?? 540), skip = +(process.env.SKIP ?? 0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [];
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message.slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.addInitScript((low) => {
    if (low) localStorage.setItem('sasan:picture', 'low'); else localStorage.setItem('sasan:picture', 'high'); localStorage.setItem('sasan:learned', '1'); const real = performance.now.bind(performance), rraf = requestAnimationFrame.bind(window); let hold = false, now = 0, q = [];
    window.requestAnimationFrame = (f) => { if (!hold) return rraf(() => f(performance.now())); q.push(f); return q.length; }; performance.now = () => (hold ? now : real());
    window.__clock = { hold() { now = real(); hold = true; }, step(ms) { now += ms; const l = q; q = []; for (const f of l) f(now); }, free() { hold = false; const l = q; q = []; for (const f of l) rraf(() => f(performance.now())); } };
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve();
  }, !!process.env.LOW);
  await p.goto(`http://localhost:${process.env.SRV ?? 5199}/?webgl&seed=${seed}`); await p.waitForFunction('window.duel', null, { timeout: 90000 });
  const plan = planS.trim().startsWith('{') ? JSON.parse(planS) : null;
  await p.evaluate(async ([plan, key, bot, seed, js]) => {
    const { makeMind } = await import('/src/sim/bout.ts'); if (plan) await duel.play(plan); else if (key.startsWith('story:')) {
      const G = await import('/src/game/saga.ts'), s = G.newSaga(7), q = G.sceneById(key.slice(6)); s.act = q.acts[0] ?? 1; s.oath = q.when && !q.when({ ...s, oath: 'king' }) ? 'rebel' : 'king'; G.draw(s); s.map.at = 0; s.scene = q.id; s.stage = 'ready'; s.men = { spearman: 6 }; if (s.act) s.hero.harness.push('cuirass', 'vambraces', 'greaves'); document.getElementById('menu').hidden = true; duel.saga = s; duel.book.show(s, null); [...document.querySelectorAll('#book button')].find((b) => /Draw|To the line/.test(b.textContent)).click(); while (!duel.state().playing) await new Promise((r) => setTimeout(r, 50)); } else { document.querySelector(`input[name=foe][value=${key}]`).checked = true; document.getElementById('go').click(); while (!duel.state().playing) await new Promise((r) => setTimeout(r, 50)); }
    { const v = duel.view, r = v.render.bind(v); window.__draw = true; v.render = () => { if (window.__draw) r(); }; v.adapt = () => {}; } __clock.hold(); if (bot !== 'none') duel.match.minds[0] = makeMind(bot, seed * 13 + 5); if (js) await (0, eval)(js); await new Promise((r) => setTimeout(r, 0));
  }, [plan, planS, bot, +seed, process.env.EVAL ?? '']);
  const dir = S + name; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const t0 = Date.now();
  await p.evaluate(async (n) => { window.__draw = false; for (let i = 0; i < n; i++) { __clock.step(1000 / 60); await new Promise((r) => setTimeout(r, 0)); } }, Math.round(skip * 60)); let n = 0;
  for (; n < secs * fps; n++) {
    const st = await p.evaluate(async ([k, dt]) => { for (let i = 0; i < k; i++) { window.__draw = i === k - 1; __clock.step(dt); await new Promise((r) => setTimeout(r, 0)); } return duel.state(); }, [Math.max(1, Math.round(60 / fps)), 1000 / 60]);
    await p.screenshot({ path: `${dir}/${String(n).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 88 }); if (!st.playing) break;
  }
  console.log(name, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's', JSON.stringify(await p.evaluate('({s:duel.state(),log:[...document.querySelectorAll("#log li")].map(e=>e.innerText)})')), [...new Set(errs)].slice(0, 5).join('\n')); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

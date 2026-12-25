// Opens fights of the game in a real browser and fails if one does not start or says anything is wrong. Needs a dev server. node tools/smoke.cjs [scene,scene | all | horses] ; PORT, Q (picture: low)
const { chromium } = require('playwright'), t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(5) + ' s';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), url = `http://localhost:${process.env.PORT ?? 5199}/?webgl&seed=7`; let p, errs = [], bad = 0, done = 0;
  const open = async () => { await p?.close(); p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on('pageerror', (e) => errs.push(e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); await p.addInitScript((q) => { for (const [k, v] of Object.entries({ picture: q, learned: '1', arrive: '0', begun: '1' })) localStorage.setItem('sasan:' + k, v); HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); }, process.env.Q ?? 'low'); await p.goto(url); await p.waitForFunction('window.duel', null, { timeout: 300000 }); };
  await open(); const want = process.argv[2] ?? 'horses', list = await p.evaluate(async (w) => { const { SCENES } = await import('/src/game/scenes.ts'), { FOES } = await import('/src/game/people.ts'); return SCENES.filter((q) => (w === 'all' ? true : w === 'horses' ? q.war || q.ride || (q.foes ?? []).some((f) => FOES[typeof f === 'string' ? f : f.id]?.mount) : w.split(',').includes(q.id))).map((q) => q.id); }, want);
  for (const id of list) {
    errs = []; let state = ''; try {
      if (++done % 12 === 0) await open();
      await p.evaluate(async (id) => { const G = await import('/src/game/saga.ts'), s = G.newSaga(7), q = G.sceneById(id); s.act = q.acts[0] ?? 1; s.oath = q.when && !q.when({ ...s, oath: 'king' }) ? 'rebel' : 'king'; G.draw(s); s.map.at = 0; s.scene = id; s.stage = 'ready'; s.men = { spearman: 6 }; s.hero.horse = { coat: 0, bard: true, name: 'Shabdiz' }; document.getElementById('menu').hidden = true; window.duel.saga = s; window.duel.book.show(s, null); [...document.querySelectorAll('#book button')].find((x) => /Draw|To the line/.test(x.textContent)).click(); }, id);
      await p.waitForFunction(() => window.duel.state().playing || /did not arrive/.test(document.getElementById('veil').textContent), null, { timeout: 180000 }); await p.waitForTimeout(2500); state = await p.evaluate(() => (window.duel.state().playing ? '' : 'did not start')); await p.evaluate(() => { window.duel.saga = null; document.getElementById('hud').hidden = true; });
    } catch (e) { errs.push(String(e.message).slice(0, 200)); }
    const e = [...new Set(errs)].filter((x) => !/GL Driver/.test(x)); if (state || e.length) { bad++; console.log(T(), 'BAD ', id, state, e.slice(0, 3).join(' | ')); await open().catch(() => {}); } else console.log(T(), 'ok  ', id);
  }
  console.log(`${list.length - bad} of ${list.length} fights start clean`); await b.close(); process.exit(bad ? 1 : 0);
})();

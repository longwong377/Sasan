// Photographs the pictures Steam asks for, from the game itself. Needs the dev server on 5199.
// Usage: node tools/capsules.cjs out_dir [name ...]    Sizes are Valve's; the hero picture must carry no lettering.
const { chromium } = require('playwright'), fs = require('fs');
const [out, ...only] = process.argv.slice(2);
// name, width, height, camera x y z, look-at x y z, lens, title size in parts of the height (0: none), title place
const SHOTS = [
  ['header_capsule', 920, 430, [1.0, 1.25, -3.3], [0.95, 1.38, 0], 30, 0.24, 'left'], ['small_capsule', 462, 174, [0.9, 1.35, -2.7], [0.95, 1.42, 0], 25, 0.36, 'left'], ['main_capsule', 1232, 706, [1.1, 1.05, -3.9], [0.95, 1.40, 0], 32, 0.19, 'left'],
  ['vertical_capsule', 748, 896, [0, 1.05, -4.0], [0, 1.52, 0], 34, 0.15, 'top'], ['library_capsule', 600, 900, [0, 1.05, -4.2], [0, 1.55, 0], 35, 0.13, 'top'], ['library_hero', 3840, 1240, [0.9, 1.0, -4.4], [0.8, 1.42, 0], 24, 0, ''],
];
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 920, height: 430 } });
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300))); await p.routeWebSocket(/5199/, () => {}); await p.addInitScript(() => localStorage.setItem('sasan:picture', 'high')); await p.goto('http://localhost:5199/?seed=5'); await p.waitForFunction('window.duel', null, { timeout: 90000 });
  await p.evaluate(async () => {
    const D = window.duel, V = D.view, { idleIntent } = await import('/src/sim/types.ts'); V.renderer.setAnimationLoop(null);
    await D.begin({ mode: 'demo', still: true, place: 'plain', sky: 'dusk', men: [{ name: 'he', kit: 'savar', weapon: 'sasanian-sword', x: 0, z: 0, yaw: 0.35, team: 0 }], battle: { goal: { kind: 'break' }, squads: [{ team: 0, kind: 'savar', n: 7, x: -7, z: 7, wide: 7 }, { team: 0, kind: 'spearman', n: 30, x: 5, z: 13, wide: 15 }, { team: 0, kind: 'savar', n: 8, x: 14, z: 20, wide: 8 }], beasts: [{ team: 0, x: 4.6, z: 9 }] } });
    const m = D.match, f = m.world.fighters[0]; f.safe = f.tireless = true;
    for (let i = 0; i < 70; i++) { const q = idleIntent(0.35); f.atEase = false; q.guard = true; q.guardX = 0.45; q.guardY = 0.35; f.intent = q; f.foe = null; for (let k = 0; k < 4; k++) { m.world.step(); m.world.drain(); } V.sync(1, 1 / 60); }
    document.querySelectorAll('#menu,#hud,#book,#veil').forEach((e) => (e.style.display = 'none'));
    const t = document.createElement('div'); t.id = 'cap'; document.body.append(t); t.textContent = 'Sasan';
  });
  for (const [name, w, h, eye, at, fov, size, where] of SHOTS.filter((s) => !only.length || only.includes(s[0]))) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(async ([w, h, eye, at, fov, size, where]) => {
      const V = window.duel.view, C = V.camera, t = document.getElementById('cap'); await new Promise((r) => setTimeout(r, 200)); V.renderer.setPixelRatio(1); V.renderer.setSize(w, h);
      t.style.cssText = `position:fixed;z-index:99;color:#f6e3b4;font:400 ${h * size}px/0.9 var(--title);text-shadow:0 ${h * 0.006}px ${h * 0.03}px #1a0a04cc;${where === 'left' ? `left:${w * 0.315}px;top:${h * 0.13}px` : `left:0;right:0;text-align:center;top:${h * 0.05}px`};display:${size ? 'block' : 'none'}`;
      C.aspect = w / h; C.fov = fov; C.updateProjectionMatrix(); C.position.set(...eye); C.lookAt(...at); C.updateMatrixWorld(true); V.place.right.value.set(-1, 0, 0); for (let k = 0; k < 2; k++) V.pipe.render(); await document.fonts.ready;
    }, [w, h, eye, at, fov, size, where]);
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 93, timeout: 60000 }); console.log(name, w, h);
  }
  await b.close();
})();

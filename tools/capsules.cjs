// Photographs the pictures Steam asks for, from the game itself. Needs the dev server on 5199.
// Usage: node tools/capsules.cjs out_dir [name ...]    Sizes are Valve's; the hero picture must carry no lettering.
const { chromium } = require('playwright'), fs = require('fs');
const [out, ...only] = process.argv.slice(2);
// name, width, height, camera x y z, look-at x y z, lens, title size in parts of the height (0: none), title place
const SHOTS = [
  ['header_capsule', 920, 430, [0.62, 0.80, -2.6], [1.18, 1.52, 0], 38, 0.52, 'left'], ['small_capsule', 462, 174, [0.62, 0.90, -2.9], [1.27, 1.50, 0], 29, 0.66, 'left'], ['main_capsule', 1232, 706, [0.55, 0.72, -2.7], [0.62, 1.55, 0], 44, 0.42, 'left'],
  ['vertical_capsule', 748, 896, [0.15, 0.72, -2.9], [0.02, 1.62, 0], 46, 0.27, 'top'], ['library_capsule', 600, 900, [0.15, 0.72, -3.0], [0.02, 1.66, 0], 47, 0.22, 'top'], ['library_hero', 3840, 1240, [0.7, 0.75, -2.9], [0.72, 1.45, 0], 34, 0, ''], ['library_logo', 1280, 720, [0, 0, 0], [0, 0, 0], 0, 0.8, 'logo'],
];
/** The mark: the spread wings, crescent and star that the kings of the house wore above their crowns, over the name. Drawn here, after the coins. */
const feathers = (d) => Array.from({ length: 7 }, (_, i) => { const a = (-4 + i * 11.5) * Math.PI / 180, l = 88 - i * 7.5, x = d * (12 + 2.2 * i), y = 44 - i * 3.6, X = x + d * Math.cos(a) * l, Y = y - Math.sin(a) * l, n = 5.6; return `<path d="M${x} ${y + n}Q${(x + X) / 2} ${(y + Y) / 2 + n * 1.6} ${X} ${Y}Q${(x + X) / 2 - d * 4} ${(y + Y) / 2 - n * 1.3} ${x} ${y - n}Z"/>`; }).join('');
const MARK = `<svg viewBox="-120 -52 240 172" width="100%" height="100%" style="overflow:visible;filter:drop-shadow(0 1px 1px #1a0a04) drop-shadow(0 2px 9px #1a0a04d0)"><defs><linearGradient id="au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset=".45" stop-color="#eec473"/><stop offset=".55" stop-color="#c98d3c"/><stop offset="1" stop-color="#f6dc9c"/></linearGradient></defs><g fill="url(#au)" stroke="#3b1c0a" stroke-width=".7">${feathers(1)}${feathers(-1)}<circle cx="0" cy="38" r="9"/><circle cx="0" cy="38" r="5.4" fill="#7d1c14"/><path d="M-19 5A19 19 0 0 0 19 5A21.5 21.5 0 0 1 -19 5Z"/><path d="M0 -14L2.6 -5.4L11.2 -5.6L4.2 -.4L7 8L0 2.9L-7 8L-4.2 -.4L-11.2 -5.6L-2.6 -5.4Z"/></g><text x="0" y="98" text-anchor="middle" font-family="Sasan Reed" font-size="41" letter-spacing="1" fill="url(#au)" stroke="#3b1c0a" stroke-width="1.6" paint-order="stroke">Mard ō Mard</text></svg>`;
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 920, height: 430 } });
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300))); await p.routeWebSocket(/5199/, () => {}); await p.addInitScript(() => localStorage.setItem('sasan:picture', 'high')); await p.goto('http://localhost:5199/?seed=5'); await p.waitForFunction('window.duel', null, { timeout: 90000 });
  await p.evaluate(async (mark) => {
    const D = window.duel, V = D.view, { idleIntent } = await import('/src/sim/types.ts'); V.renderer.setAnimationLoop(null);
    await D.begin({ mode: 'demo', still: true, place: 'plain', sky: 'dusk', men: [{ name: 'he', kit: 'savar', weapon: 'sasanian-sword', x: 0, z: 0, yaw: 0.25, team: 0 }, { name: 'they', kit: 'roman', weapon: 'spathion', shield: 'scutum', x: 1.2, z: -0.8, yaw: 2.4, team: 1 }], battle: { goal: { kind: 'break' }, squads: [{ team: 0, kind: 'savar', n: 7, x: -7, z: 7, wide: 7 }, { team: 0, kind: 'spearman', n: 30, x: 5, z: 13, wide: 15 }, { team: 0, kind: 'savar', n: 8, x: 14, z: 20, wide: 8 }], beasts: [{ team: 0, x: 4.6, z: 9 }] } });
    const m = D.match, [f, foe] = m.world.fighters; f.safe = f.tireless = foe.safe = foe.tireless = true;
    for (let i = 0; i < 64; i++) { const q = idleIntent(0.25), e = idleIntent(2.4); f.atEase = foe.atEase = false; q.attack = i > 54; q.dirX = -0.55; q.dirY = -0.83; e.guard = true; e.guardX = 0.2; e.guardY = 0.6; f.intent = q; foe.intent = e; for (let k = 0; k < 4; k++) { m.world.step(); m.world.drain(); } V.sync(1, 1 / 60); }
    document.querySelectorAll('#menu,#hud,#book,#veil').forEach((e) => (e.style.display = 'none'));
    const t = document.createElement('div'); t.id = 'cap'; document.body.append(t); t.innerHTML = mark; const v = document.createElement('div'); v.id = 'dark'; document.body.append(v); V.renderer.domElement.style.filter = 'contrast(1.16) saturate(1.12) brightness(1.04)';
  }, MARK);
  for (const [name, w, h, eye, at, fov, size, where] of SHOTS.filter((s) => !only.length || only.includes(s[0]))) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(async ([w, h, eye, at, fov, size, where, name]) => {
      const V = window.duel.view, C = V.camera, t = document.getElementById('cap'); await new Promise((r) => setTimeout(r, 200)); V.renderer.setPixelRatio(1); V.renderer.setSize(w, h);
      const L = where === 'logo', H = h * size; document.getElementById('dark').style.cssText = L ? 'display:none' : `position:fixed;inset:0;z-index:98;background:${where === 'left' ? 'linear-gradient(90deg,#1c0a05c8 0,#1c0a0560 38%,#0000 60%),' : where === 'top' ? 'linear-gradient(180deg,#1c0a05c0 0,#1c0a0540 30%,#0000 42%),' : ''}radial-gradient(ellipse at 55% 45%,#0000 55%,#12060399 100%)`; V.renderer.domElement.style.visibility = L ? 'hidden' : ''; if (L) { document.documentElement.style.background = document.body.style.background = 'transparent'; document.getElementById('stage').style.background = 'transparent'; }
      t.style.cssText = `position:fixed;z-index:99;height:${H}px;width:${H * 1.395}px;${where === 'left' ? `left:${w * 0.03}px;top:${name === 'main_capsule' ? h * 0.05 : (h - H) / 2}px` : L ? `left:${(w - H * 1.395) / 2}px;top:${(h - H) / 2}px` : `left:${(w - H * 1.395) / 2}px;top:${h * 0.03}px`};display:${size ? 'block' : 'none'}`; if (L) return;
      for (const a of V.arms.values()) a.trail.mesh.visible = false; V.figures[1].group.visible = where === 'top'; for (const a of V.arms.values()) if (a.arm.id === 'spathion' || a.arm.id === 'scutum') a.arm.mesh.visible = where === 'top'; C.aspect = w / h; C.fov = fov; C.updateProjectionMatrix(); C.position.set(...eye); C.lookAt(...at); C.updateMatrixWorld(true); V.place.right.value.set(-1, 0, 0); for (let k = 0; k < 2; k++) V.pipe.render(); await document.fonts.ready;
    }, [w, h, eye, at, fov, size, where, name]);
    await p.screenshot(where === 'logo' ? { path: `${out}/${name}.png`, omitBackground: true, timeout: 60000 } : { path: `${out}/${name}.jpg`, type: 'jpeg', quality: 93, timeout: 60000 }); console.log(name, w, h);
  }
  await b.close();
})();

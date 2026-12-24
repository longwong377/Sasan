// node tools/wares.cjs out_dir : every thing a market or a battlefield offers, photographed alone; tools/forge/wares.py turns them into the small pictures.
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const out = process.argv[2], only = process.argv.slice(3); fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 800 } });
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300))); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  let n = 0; const fresh = async () => { await p.goto(`http://localhost:${process.env.PORT ?? 5199}/tools/studio.html`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); await p.addStyleTag({ content: 'html,body{background:transparent!important}' }); }; await fresh();
  const list = [...'mail cuirass shoulders vambraces greaves aventail'.split(' ').map((k) => ['armour', k]), ...'sasanian-sword spathion mace oxmace axe spear bow shield scutum'.split(' ').map((k) => ['weapon', k]), ['horse', 'horse'], ['horse', 'bard'], ...'spearman bowman daylamite savar'.split(' ').map((k) => ['men', k])];
  for (const [k, id] of list) { if (only.length && !only.includes(id)) continue; try { if (n++ % 6 === 5) await fresh(); const l = await p.evaluate(([k, id]) => window.ware(k, id), [k, id]); if (l && !only.length && id === 'mail') console.log(l); await p.screenshot({ path: `${out}/${id}.png`, omitBackground: true }); } catch (e) { console.log(id, e.message.slice(0, 200)); } }
  await b.close();
})();

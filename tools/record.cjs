// node tools/record.cjs [url of the running dev server] : records the crowd's movements into public/assets/crowd.json
const { chromium } = require('playwright'), fs = require('fs'), zlib = require('zlib'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGE', e.message));
  await p.goto((process.argv[2] ?? 'http://localhost:5199') + '/look.html?blank'); const t = Date.now(), r = await p.evaluate(async () => (await import('/tools/record.ts')).record()); await b.close();
  const man = Buffer.from(r.man, 'base64'), horse = Buffer.from(r.horse, 'base64'), raw = Buffer.concat([man, horse]); r.meta.man = ['i16', 0, man.length / 2]; r.meta.horse = ['i16', man.length, horse.length / 2];
  const f = path.join(__dirname, '../public/assets/crowd.json'); fs.writeFileSync(f, JSON.stringify({ meta: r.meta, size: raw.length, data: zlib.gzipSync(raw, { level: 9 }).toString('base64') })); console.log((Date.now() - t) / 1000 + 's', r.meta.rows, 'frames', fs.statSync(f).size >> 10, 'KB'); for (const c of r.meta.clips) console.log(c.way, c.name, c.n, c.fps, c.speed);
})().catch((e) => { console.error(e); process.exit(1); });

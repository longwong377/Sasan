// stage.cjs out.png "query" [out2 query2 ...] : photographs set scenes through the real view, all at once. t=1,1.5,2 takes one picture per moment, side by side in one page load.
const { chromium } = require('playwright'); const S = __dirname + '/';
(async () => {
  const gpu = process.env.GPU === '1'; const b = await chromium.launch({ args: gpu ? ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--disable-vulkan-surface'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const a = process.argv.slice(2), jobs = []; for (let i = 0; i < a.length; i += 2) jobs.push([a[i], a[i + 1]]);
  await Promise.all(jobs.map(async ([out, qs]) => {
    const u = new URLSearchParams(qs), w = +(u.get('w') ?? 700), h = +(u.get('h') ?? 700), p = await b.newPage({ viewport: { width: w, height: h } }), errs = [];
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 700)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.message.slice(0, 700)));
    const t = Date.now(); await p.goto('http://localhost:5199/stage.html?' + (gpu ? '' : 'webgl&') + qs); await p.waitForFunction('window.ready', null, { timeout: 80000 }).catch(() => errs.push('timeout'));
    const times = await p.evaluate('window.times') ?? [0], views = (process.env.VIEWS ?? '').split('|'); let n = 0;
    for (const [i, m] of times.entries()) for (const [j, v] of views.entries()) { if (i || v) await p.evaluate(([m, v]) => window.shoot(m, v), [m, v]); await p.screenshot({ path: S + out, timeout: 400000 }); n++; }
    console.log(out, Date.now() - t, 'ms', n, 'shots', (await p.evaluate('window.log') ?? []).join(', '), [...new Set(errs)].slice(0, 5).join('\n'));
  })); await b.close();
})();

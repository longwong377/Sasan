const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ channel: undefined, args: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--disable-vulkan-surface'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const log = []; p.on('pageerror', (e) => log.push('PE ' + e.message)); p.on('console', (m) => { if (m.type() !== 'log') log.push(m.type() + ' ' + m.text().slice(0, 300)); });
  await p.goto('http://localhost:4173/?seed=5'); await p.waitForFunction(() => window.duel || /Could not/.test(document.querySelector('#go').textContent), null, { timeout: 40000 });
  await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(6000);
  console.log(await p.evaluate(() => JSON.stringify({ ...window.duel?.state(), stats: window.duel?.stats }))); await p.screenshot({ path: __dirname + '/gpu.png' }); console.log([...new Set(log)].slice(0, 12).join('\n')); await b.close();
})();

// Puts the finished build and the shell together for one system. Run `npm run build` in the main folder first.
const { packager } = require('@electron/packager'), fs = require('node:fs'), path = require('node:path');
const platform = process.argv[2] ?? process.platform, here = __dirname, dist = path.join(here, '../dist'), game = path.join(here, 'game');
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error('No finished build in dist. Run npm run build first.'); process.exit(1); }
fs.rmSync(game, { recursive: true, force: true }); fs.cpSync(dist, game, { recursive: true });
packager({ dir: here, out: path.join(here, 'out'), overwrite: true, platform, arch: platform === 'darwin' ? 'universal' : 'x64', asar: true, prune: true, name: 'Sasan', icon: path.join(here, 'icon'), ignore: [/^\/out/, /^\/pack\.cjs$/, /^\/steam/, /^\/README/], appCategoryType: 'public.app-category.action-games' }).then((p) => console.log(p.join('\n'))).catch((e) => { console.error(e); process.exit(1); });

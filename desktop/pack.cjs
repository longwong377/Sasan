// Puts the finished build and the shell together for one system. Run `npm run build` in the main folder first.
// `node pack.cjs linux --dry` checks everything it needs and says what it would do, and writes nothing.
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(2), dry = args.includes('--dry'), platform = args.find((a) => !a.startsWith('--')) ?? process.platform, here = __dirname, dist = path.join(here, '../dist'), game = path.join(here, 'game');
const stop = (why) => { console.error(why); process.exit(1); };
if (!['win32', 'linux', 'darwin'].includes(platform)) stop(`Unknown system "${platform}". Use win32, linux or darwin.`);
/** Everything that travels inside the game by somebody else, and the words its notice must hold. A new library fails here until it has its notice. */
const NOTICES = { three: /three\.js/i, 'jolt-physics': /Jolt Physics/i }, own = fs.readFileSync(path.join(here, '../public/licences.txt'), 'utf8');
for (const lib of Object.keys(JSON.parse(fs.readFileSync(path.join(here, '../package.json'), 'utf8')).dependencies ?? {})) if (!NOTICES[lib]?.test(own)) stop(`public/licences.txt has no notice for ${lib}.`);
const built = path.join(dist, 'licences.txt'), icon = path.join(here, `icon.${{ win32: 'ico', linux: 'png', darwin: 'icns' }[platform]}`), arch = platform === 'darwin' ? 'universal' : 'x64', out = path.join(here, 'out', `Sasan-${platform}-${arch}`);
const wrong = !fs.existsSync(path.join(dist, 'index.html')) ? 'No finished build in dist. Run npm run build first.' : !fs.existsSync(built) || fs.readFileSync(built, 'utf8') !== own ? 'dist has no licences.txt, or an old one. Run npm run build again.' : !fs.existsSync(icon) ? `${icon} is missing.` : '';
if (dry) { console.log(`Would pack for ${platform} (${arch}) into ${out}\nwith licences.txt beside the program, next to the notices of Electron and Chromium.\n${wrong || 'Everything it needs is there.'}`); process.exit(wrong ? 1 : 0); }
if (wrong) stop(wrong);
const { packager } = require('@electron/packager');
fs.rmSync(game, { recursive: true, force: true }); fs.cpSync(dist, game, { recursive: true });
packager({ dir: here, out: path.join(here, 'out'), overwrite: true, platform, arch, asar: true, prune: true, name: 'Mard o Mard', icon: path.join(here, 'icon'), ignore: [/^\/out/, /^\/pack\.cjs$/, /^\/steam/, /^\/README/], appCategoryType: 'public.app-category.action-games' }).then((made) => {
  // The game's own copy is shut inside its archive, so another lies where a person can open it.
  for (const p of made) { fs.copyFileSync(built, path.join(p, 'licences.txt')); for (const f of ['licences.txt', 'LICENSE', 'LICENSES.chromium.html']) if (!fs.existsSync(path.join(p, f))) throw new Error(`${p} has no ${f}`); console.log(p); }
}).catch((e) => { console.error(e); process.exit(1); });

// The desktop shell: opens the finished build full screen and keeps saves in one plain file that Steam Cloud can copy.
const { app, BrowserWindow, ipcMain, protocol, net, shell, Menu } = require('electron'), path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, 'game'), SAVE = () => path.join(app.getPath('userData'), 'saves.json');
protocol.registerSchemesAsPrivileged([{ scheme: 'sasan', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu'); for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', /* nor is it stopped for taking a while over its first picture */ 'disable-gpu-watchdog']) app.commandLine.appendSwitch(s); // the game never phones anyone
 app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
let win = null, saves = {};
/** What went wrong, in a plain file a player can send us if they choose. It is never sent anywhere by the game, and folder names are left out of it. */
const LOG = () => path.join(app.getPath('userData'), 'sasan.log'); let lines = 0;
const note = (...t) => { const s = t.map(String).join(' ').split(app.getPath('home')).join('~').slice(0, 2000); console.error(s); if (++lines > 2000) return; try { fs.appendFileSync(LOG(), `${new Date().toISOString()}  ${s}\n`); } catch { /* a full disk is not worth stopping for */ } };
process.on('uncaughtException', (e) => note('Shell:', e.stack ?? e)); process.on('unhandledRejection', (e) => note('Shell:', e?.stack ?? e));
/** The last good copy is kept beside the save, so a crash halfway through writing loses nothing. */
const read = (f) => { try { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const write = () => { const f = SAVE(), t = f + '.new'; try { fs.writeFileSync(t, JSON.stringify(saves)); if (read(f)) fs.copyFileSync(f, f + '.old'); fs.renameSync(t, f); } catch (e) { note('Could not save:', e.message); if (win) win.webContents.send('unsaved'); } };
ipcMain.on('saves', (e) => { e.returnValue = saves; });
ipcMain.on('save', (_e, k, v) => { if (typeof k === 'string' && typeof v === 'string') { saves[k] = v; write(); } });
ipcMain.on('quit', () => app.quit()); ipcMain.on('full', () => win && win.setFullScreen(!win.isFullScreen()));
/** The screens there are, largest first in the words a person would use, and the one the player asked for. */
const screens = () => { const { screen } = require('electron'), first = screen.getPrimaryDisplay().id; return screen.getAllDisplays().sort((a, b) => (b.id === first) - (a.id === first)); }, place = (n, full) => { const d = screens()[n] ?? screens()[0], a = d.workArea, w = Math.min(1600, a.width), h = Math.min(900, a.height); if (win.isFullScreen()) win.setFullScreen(false); win.setBounds({ x: a.x + ((a.width - w) >> 1), y: a.y + ((a.height - h) >> 1), width: w, height: h }); win.setFullScreen(full); };
ipcMain.on('screens', (e) => { e.returnValue = screens().map((d, i) => `${i ? `Screen ${i + 1}` : 'Main screen'}, ${Math.round(d.size.width * d.scaleFactor)} × ${Math.round(d.size.height * d.scaleFactor)}`); });
ipcMain.on('window', (_e, w) => { if (!win || !w) return; if (typeof w.full === 'boolean' && w.full !== win.isFullScreen()) win.setFullScreen(w.full); if (Number.isInteger(w.screen) && w.screen !== at) { at = w.screen; place(at, win.isFullScreen()); } }); let at = 0;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
  try { if (fs.existsSync(LOG())) fs.renameSync(LOG(), LOG() + '.old'); } catch { /* keep adding to it */ }
  note(`Mard ō Mard ${app.getVersion()}, ${process.platform} ${process.getSystemVersion()}, ${process.arch}`); app.getGPUInfo('basic').then((g) => note('Graphics:', (g.gpuDevice ?? []).map((d) => `${d.vendorId}:${d.deviceId} ${d.driverVersion ?? ''}${d.active ? ' in use' : ''}`).join(', '))).catch(() => {}); app.on('child-process-gone', (_e, d) => note('A helper stopped:', d.type, d.reason, d.exitCode));
  saves = read(SAVE()) ?? read(SAVE() + '.old') ?? {}; Menu.setApplicationMenu(null);
  protocol.handle('sasan', (r) => { const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(r.url).pathname))); return f.startsWith(ROOT + path.sep) ? net.fetch(pathToFileURL(f).href) : new Response('', { status: 404 }); });
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, fullscreen: !process.argv.includes('--windowed') && saves.full !== '0', backgroundColor: '#0c0a08', show: false, icon: path.join(__dirname, 'icon.png'), title: 'Mard ō Mard', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  at = Number(saves.screen) || 0; if (at) place(at, win.isFullScreen()); win.on('enter-full-screen', () => win.webContents.send('windowed', true)); win.on('leave-full-screen', () => win.webContents.send('windowed', false)); win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') note(e.level === 'error' ? 'Error:' : 'Warning:', e.message, `${String(e.sourceId).split('/').pop()}:${e.lineNumber}`); });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('sasan://')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  // Start again after a crash, but not for ever.
  let falls = []; win.webContents.on('render-process-gone', (_e, d) => { note('The game stopped:', d.reason, d.exitCode); if (d.reason === 'clean-exit') return; const now = Date.now(); falls = [...falls.filter((t) => now - t < 120000), now]; if (falls.length < 3) { win.reload(); return; } require('electron').dialog.showErrorBox('Mard ō Mard', 'The game stopped three times in two minutes, so it is closing. Your story is saved. A newer graphics driver often helps.'); app.quit(); });
  win.loadURL('sasan://game/index.html');
});

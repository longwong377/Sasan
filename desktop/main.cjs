// The desktop shell: opens the finished build full screen and keeps saves in one plain file that Steam Cloud can copy.
const { app, BrowserWindow, ipcMain, protocol, net, shell, Menu } = require('electron'), path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, 'game'), SAVE = () => path.join(app.getPath('userData'), 'saves.json');
protocol.registerSchemesAsPrivileged([{ scheme: 'sasan', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu'); for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', /* nor is it stopped for taking a while over its first picture */ 'disable-gpu-watchdog']) app.commandLine.appendSwitch(s); // the game never phones anyone
 app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
let win = null, saves = {};
/** The last good copy is kept beside the save, so a crash halfway through writing loses nothing. */
const read = (f) => { try { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const write = () => { const f = SAVE(), t = f + '.new'; try { fs.writeFileSync(t, JSON.stringify(saves)); if (read(f)) fs.copyFileSync(f, f + '.old'); fs.renameSync(t, f); } catch (e) { console.error('Could not save:', e.message); if (win) win.webContents.send('unsaved'); } };
ipcMain.on('saves', (e) => { e.returnValue = saves; });
ipcMain.on('save', (_e, k, v) => { if (typeof k === 'string' && typeof v === 'string') { saves[k] = v; write(); } });
ipcMain.on('quit', () => app.quit()); ipcMain.on('full', () => win && win.setFullScreen(!win.isFullScreen()));
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
  saves = read(SAVE()) ?? read(SAVE() + '.old') ?? {}; Menu.setApplicationMenu(null);
  protocol.handle('sasan', (r) => { const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(r.url).pathname))); return f.startsWith(ROOT + path.sep) ? net.fetch(pathToFileURL(f).href) : new Response('', { status: 404 }); });
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, fullscreen: !process.argv.includes('--windowed'), backgroundColor: '#0c0a08', show: false, icon: path.join(__dirname, 'icon.png'), title: 'Sasan', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('sasan://')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  // Start again after a crash, but not for ever.
  let falls = []; win.webContents.on('render-process-gone', (_e, d) => { console.error('The game stopped:', d.reason); if (d.reason === 'clean-exit') return; const now = Date.now(); falls = [...falls.filter((t) => now - t < 120000), now]; if (falls.length < 3) { win.reload(); return; } require('electron').dialog.showErrorBox('Sasan', 'The game stopped three times in two minutes, so it is closing. Your story is saved. A newer graphics driver often helps.'); app.quit(); });
  win.loadURL('sasan://game/index.html');
});

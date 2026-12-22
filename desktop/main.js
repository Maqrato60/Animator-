// Windows app shell: opens the Animator editor from web/ in its own window.
const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

// Squirrel installer events (install, update, uninstall): create or remove shortcuts, then exit.
if (require('electron-squirrel-startup')) app.quit();

const RELEASES = ['https://github.com/Maqrato60/Animator-releases/releases/', 'https://github.com/Maqrato60/Animator-/releases/'];
const fromReleases = url => RELEASES.some(r => String(url).startsWith(r));
let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 400, minHeight: 500, show: false,
    backgroundColor: '#101014', title: 'Animator',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'web', 'index.html'));
  // Links to other sites open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

// Save a file the editor made (GIF, video, project JSON) where the person chooses.
ipcMain.handle('animator:save', async (_e, filename, bytes) => {
  const safe = String(filename).replace(/[\\/:*?"<>|]+/g, '-');
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), safe) });
  if (r.canceled || !r.filePath) return { status: 'declined' };
  await fs.promises.writeFile(r.filePath, Buffer.from(bytes));
  return { status: 'saved', path: r.filePath };
});

ipcMain.handle('animator:open', (_e, url) => {
  if (fromReleases(url)) shell.openExternal(url);
});

// Updates, like Spotify: the new installer downloads quietly inside the app (with progress),
// then one click restarts into the new version. Nothing opens in the browser.
let pendingUpdate = null;
async function download(e, url, version) {
  if (!fromReleases(url)) throw new Error('Unexpected update address');
  const dir = path.join(app.getPath('userData'), 'updates');
  await fs.promises.mkdir(dir, { recursive: true });
  const file = path.join(dir, `Animator-Setup-${String(version).replace(/[^\w.-]/g, '')}.exe`);
  let res, lastErr;
  for (let i = 0; i < 3; i++) {             // a short network hiccup should not stop the update
    try { res = await fetch(url, { redirect: 'follow' }); if (res.ok && res.body) break; lastErr = new Error('HTTP ' + res.status); }
    catch (err) { lastErr = err; }
    res = null; await new Promise(r => setTimeout(r, 1500 * (i + 1)));
  }
  if (!res) throw lastErr || new Error('Download failed');
  const total = Number(res.headers.get('content-length')) || 0;
  try { const st = await fs.promises.stat(file); if (total && st.size === total) { pendingUpdate = file; return true; } } catch {}
  const part = file + '.part', out = fs.createWriteStream(part);
  let got = 0, lastSent = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!out.write(Buffer.from(value))) await new Promise(r => out.once('drain', r));
    const now = Date.now();
    if (total && now - lastSent > 120) { lastSent = now; e.sender.send('animator:progress', got / total); }
  }
  await new Promise((r, j) => out.end(err => err ? j(err) : r()));
  if (total && got !== total) throw new Error('Download incomplete');
  await fs.promises.rename(part, file);
  e.sender.send('animator:progress', 1);
  pendingUpdate = file;
  return true;
}
ipcMain.handle('animator:download', (e, url, version) => download(e, url, version));
ipcMain.handle('animator:apply', () => {
  if (!pendingUpdate) throw new Error('No update downloaded');
  spawn(pendingUpdate, [], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 300);
  return true;
});
// Older pages call this one: download and restart straight away.
ipcMain.handle('animator:update', async (e, url) => { await download(e, url, 'latest'); spawn(pendingUpdate, [], { detached: true, stdio: 'ignore' }).unref(); setTimeout(() => app.quit(), 300); return true; });

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

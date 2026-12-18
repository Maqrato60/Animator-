// Windows app shell: opens the Animator editor from web/ in its own window.
const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

// Squirrel installer events (install, update, uninstall): create or remove shortcuts, then exit.
if (require('electron-squirrel-startup')) app.quit();

const RELEASES = 'https://github.com/Maqrato60/Animator-/releases/';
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
  if (String(url).startsWith(RELEASES)) shell.openExternal(url);
});

// Download the new installer with progress, run it, and quit so it can replace this version.
ipcMain.handle('animator:update', async (e, url) => {
  if (!String(url).startsWith(RELEASES)) throw new Error('Unexpected update address');
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error('Download failed (' + res.status + ')');
  const total = Number(res.headers.get('content-length')) || 0;
  const file = path.join(os.tmpdir(), 'Animator-Setup-update.exe');
  const out = fs.createWriteStream(file);
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!out.write(Buffer.from(value))) await new Promise(r => out.once('drain', r));
    if (total) e.sender.send('animator:progress', got / total);
  }
  await new Promise((r, j) => out.end(err => err ? j(err) : r()));
  spawn(file, [], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 500);
  return true;
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// Windows app shell: opens the Animator editor from web/ in its own window.
const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 400, minHeight: 500,
    backgroundColor: '#101014', title: 'Animator',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'web', 'index.html'));
}

// Save a file the editor made (GIF, video, project JSON) where the person chooses.
ipcMain.handle('animator:save', async (_e, filename, bytes) => {
  const safe = String(filename).replace(/[\\/:*?"<>|]+/g, '-');
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), safe) });
  if (r.canceled || !r.filePath) return { status: 'declined' };
  await fs.promises.writeFile(r.filePath, Buffer.from(bytes));
  return { status: 'saved', path: r.filePath };
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

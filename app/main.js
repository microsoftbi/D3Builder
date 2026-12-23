// Electron 主进程：创建窗口 + 文件读写 IPC
const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs/promises');

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1120,
    minHeight: 700,
    title: 'D3Builder · 3D 属性编辑器',
    backgroundColor: '#17191e',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.loadFile(path.join(__dirname, 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // 冒烟测试模式：D3PLAY_SMOKE=/path/shot.png electron .
  if (process.env.D3PLAY_SMOKE) {
    const out = process.env.D3PLAY_SMOKE;
    win.webContents.on('console-message', (e, level, message) => {
      const msg = e && typeof e === 'object' && 'message' in e ? e.message : message;
      const lv = e && typeof e === 'object' && 'level' in e ? e.level : level;
      console.log(`[renderer:${lv}] ${msg}`);
    });
    win.webContents.once('did-finish-load', () => {
      if (process.env.D3PLAY_SMOKE_SELECT) {
        setTimeout(() => {
          const id = JSON.stringify(process.env.D3PLAY_SMOKE_SELECT);
          win.webContents.executeJavaScript(
            `document.querySelector('.tree-row[data-id=' + ${id} + ']')?.click();`
          ).catch(() => {});
        }, 1500);
      }
      if (process.env.D3PLAY_SMOKE_EVAL) {
        setTimeout(() => {
          win.webContents.executeJavaScript(process.env.D3PLAY_SMOKE_EVAL)
            .then((r) => console.log('[smoke:eval]', JSON.stringify(r)))
            .catch((err) => console.log('[smoke:eval:err]', err && err.message));
        }, 2600);
      }
      setTimeout(async () => {
        try {
          const img = await win.webContents.capturePage();
          await fs.writeFile(out, img.toPNG());
          console.log('[smoke] screenshot saved:', out);
          if (process.env.D3PLAY_SMOKE_PREVIEW) {
            openPreviewWindow(process.env.D3PLAY_SMOKE_PREVIEW);
            await new Promise((r) => setTimeout(r, 3200));
            const pimg = await previewWin.webContents.capturePage();
            const pout = out.replace(/\.png$/, '-preview.png');
            await fs.writeFile(pout, pimg.toPNG());
            console.log('[smoke] preview screenshot saved:', pout);
          }
        } catch (err) {
          console.error('[smoke] capture failed:', err);
        }
        app.quit();
      }, Number(process.env.D3PLAY_SMOKE_DELAY || 3500));
    });
  }
}

let previewWin = null;

// 素材“查看”按钮：弹出独立小窗预览模型
function openPreviewWindow(file) {
  if (!file || typeof file !== 'string') return;
  const base = path.basename(file);
  if (previewWin && !previewWin.isDestroyed()) previewWin.close();
  previewWin = new BrowserWindow({
    width: 680,
    height: 560,
    minWidth: 420,
    minHeight: 340,
    parent: win,
    title: '素材预览',
    backgroundColor: '#17191e',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  previewWin.setMenuBarVisibility(false);
  previewWin.loadFile(path.join(__dirname, 'preview.html'), { query: { file: base } });
  previewWin.on('closed', () => { previewWin = null; });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: '文件',
      submenu: [
        { label: '打开 JSON…', accelerator: 'CmdOrCtrl+O', click: () => win?.webContents.send('menu:open') },
        { label: '保存', accelerator: 'CmdOrCtrl+S', click: () => win?.webContents.send('menu:save') },
        { label: '另存为…', accelerator: 'CmdOrCtrl+Shift+S', click: () => win?.webContents.send('menu:save-as') },
        { type: 'separator' },
        { label: '重新读取素材库', click: () => win?.webContents.send('menu:reload-library') },
        { type: 'separator' },
        isMac ? { role: 'close', label: '关闭窗口' } : { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { label: '重置视角', accelerator: 'CmdOrCtrl+0', click: () => win?.webContents.send('menu:reset-view') },
        { type: 'separator' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { role: 'togglefullscreen', label: '全屏' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------------- IPC ---------------- */
ipcMain.handle('dialog:openScene', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: '打开 3D 素材 JSON',
    filters: [{ name: '3D 场景素材', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const filePath = res.filePaths[0];
  const content = await fs.readFile(filePath, 'utf8');
  return { path: filePath, content };
});

ipcMain.handle('dialog:saveScene', async (_e, { content, path: targetPath }) => {
  let filePath = targetPath;
  if (!filePath) {
    const res = await dialog.showSaveDialog(win, {
      title: '保存 3D 素材 JSON',
      defaultPath: 'scene.json',
      filters: [{ name: '3D 场景素材', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return null;
    filePath = res.filePath;
  }
  await fs.writeFile(filePath, content, 'utf8');
  return filePath;
});

ipcMain.handle('library:list', async () => {
  const dir = path.join(__dirname, '..', '3DM');
  let files = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.toLowerCase().endsWith('.json')).sort();
  } catch {
    files = [];
  }
  const assets = [];
  for (const f of files) {
    try {
      const content = await fs.readFile(path.join(dir, f), 'utf8');
      const spec = JSON.parse(content);
      const list = Array.isArray(spec.objects) ? spec.objects : [];
      const obj = list.find((o) => o.type === 'factoryModel') || list[0];
      if (!obj) continue;
      assets.push({ file: f, name: spec.meta?.name || obj.name || f.replace(/\.json$/i, ''), spec });
    } catch (err) {
      console.warn('[library] 跳过无效素材:', f, err.message);
    }
  }
  return { dir, assets };
});

ipcMain.handle('preview:open', (_e, file) => {
  openPreviewWindow(file);
  return true;
});

ipcMain.handle('library:getAsset', async (_e, file) => {
  const base = path.basename(String(file || ''));
  const filePath = path.join(__dirname, '..', '3DM', base);
  const content = await fs.readFile(filePath, 'utf8');
  return { file: base, spec: JSON.parse(content) };
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

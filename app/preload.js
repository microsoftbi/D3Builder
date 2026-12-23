// 预加载脚本：向渲染进程暴露受控的文件、素材库与预览小窗 API
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  openScene: () => ipcRenderer.invoke('dialog:openScene'),
  saveScene: (content, path) => ipcRenderer.invoke('dialog:saveScene', { content, path }),
  listLibrary: () => ipcRenderer.invoke('library:list'),
  openPreview: (file) => ipcRenderer.invoke('preview:open', file),
  getAsset: (file) => ipcRenderer.invoke('library:getAsset', file),
  onMenu: (channel, handler) => {
    const allowed = ['menu:open', 'menu:save', 'menu:save-as', 'menu:reload-library', 'menu:reset-view'];
    if (!allowed.includes(channel)) return;
    ipcRenderer.on(channel, () => handler());
  },
});

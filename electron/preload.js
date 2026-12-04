const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  hasCustomTitleBar: process.platform === 'win32' || process.platform === 'darwin',
  syncTitleBarTheme: (isDark) => ipcRenderer.invoke('sync-titlebar-theme', { isDark }),
  saveFile: (defaultFileName, base64Data, filterType) =>
    ipcRenderer.invoke('save-file-dialog', { defaultFileName, base64Data, filterType }),
  saveHwpxFile: (defaultFileName, base64Data) =>
    ipcRenderer.invoke('save-file-dialog', { defaultFileName, base64Data, filterType: 'hwpx' }),
  exportPdf: (htmlContent, defaultFileName) =>
    ipcRenderer.invoke('export-pdf', { htmlContent, defaultFileName }),
  printHtml: (htmlContent, title) =>
    ipcRenderer.invoke('print-html', { htmlContent, title }),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  googleLogin: () => ipcRenderer.invoke('google-auth-login'),
  cancelGoogleLogin: () => ipcRenderer.invoke('google-auth-cancel'),
  googleRefresh: (refreshToken) => ipcRenderer.invoke('google-auth-refresh', refreshToken),
  focusWindow: () => ipcRenderer.invoke('focus-window'),
  reloadEnv: () => ipcRenderer.invoke('reload-env'),
  restartApp: () => ipcRenderer.invoke('app-restart'),
  repairGoogleAuth: () => ipcRenderer.invoke('repair-google-auth'),
  onOpenHelp: (callback) => {
    const handler = (event, tab) => callback(tab);
    ipcRenderer.on('open-help', handler);
    return () => ipcRenderer.removeListener('open-help', handler);
  },
});

import type { DesktopBridge, HelpTab } from '../types/desktop.ts';
import type { ElectronAPI } from '../types/electron.ts';

/**
 * Electron preload API(window.electronAPI)를 플랫폼 중립 DesktopBridge로 어댑팅합니다.
 */
export const createElectronBridge = (api: ElectronAPI): DesktopBridge => ({
  runtime: 'electron',
  isDesktop: true,
  platform: api.platform || 'win32',
  hasCustomTitleBar: Boolean(api.hasCustomTitleBar),
  syncTitleBarTheme: (isDark) =>
    api.syncTitleBarTheme
      ? api.syncTitleBarTheme(isDark)
      : Promise.resolve({ success: true }),
  saveFile: (defaultFileName, base64Data, filterType) =>
    api.saveFile
      ? api.saveFile(defaultFileName, base64Data, filterType)
      : Promise.resolve({ success: false, error: 'saveFile not supported' }),
  saveHwpxFile: (defaultFileName, base64Data) =>
    api.saveHwpxFile
      ? api.saveHwpxFile(defaultFileName, base64Data)
      : Promise.resolve({ success: false, error: 'saveHwpxFile not supported' }),
  exportPdf: (htmlContent, defaultFileName) =>
    api.exportPdf
      ? api.exportPdf(htmlContent, defaultFileName)
      : Promise.resolve({ success: false, error: 'exportPdf not supported' }),
  printHtml: (htmlContent, title) =>
    api.printHtml
      ? api.printHtml(htmlContent, title)
      : Promise.resolve({ success: false, error: 'printHtml not supported' }),
  openExternal: (url) =>
    api.openExternal
      ? api.openExternal(url)
      : Promise.resolve({ success: false, error: 'openExternal not supported' }),
  googleLogin: () =>
    api.googleLogin
      ? api.googleLogin()
      : Promise.resolve({ success: false, errorCode: 'not_supported', error: 'googleLogin not supported' }),
  cancelGoogleLogin: () =>
    api.cancelGoogleLogin
      ? api.cancelGoogleLogin()
      : Promise.resolve({ success: false, canceled: false }),
  googleRefresh: (refreshToken) =>
    api.googleRefresh
      ? api.googleRefresh(refreshToken)
      : Promise.resolve({ success: false, errorCode: 'not_supported', error: 'googleRefresh not supported' }),
  focusWindow: () => (api.focusWindow ? api.focusWindow() : Promise.resolve(false)),
  reloadEnv: () =>
    api.reloadEnv ? api.reloadEnv() : Promise.resolve({ success: true, isMock: true }),
  restartApp: () => (api.restartApp ? api.restartApp() : Promise.resolve()),
  repairGoogleAuth: () =>
    api.repairGoogleAuth
      ? api.repairGoogleAuth()
      : Promise.resolve({ success: false, error: '데스크톱 환경에서만 지원됩니다.' }),
  onOpenHelp: (callback: (tab: HelpTab) => void) =>
    api.onOpenHelp ? api.onOpenHelp(callback) : () => {},
});

import type {
  CancelGoogleLoginResult,
  EnvStatusResult,
  FileFilterType,
  GoogleAuthResult,
  GoogleRefreshResult,
  GoogleUser,
  HelpTab,
  RepairGoogleAuthResult,
  SaveFileResult,
  SimpleIpcResult,
} from './desktop.ts';

export type {
  CancelGoogleLoginResult,
  EnvStatusResult,
  FileFilterType,
  GoogleAuthResult,
  GoogleRefreshResult,
  GoogleUser,
  HelpTab,
  RepairGoogleAuthResult,
  SaveFileResult,
  SimpleIpcResult,
};

export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  hasCustomTitleBar: boolean;
  syncTitleBarTheme: (isDark: boolean) => Promise<SimpleIpcResult>;
  saveFile: (
    defaultFileName: string,
    base64Data: string,
    filterType?: FileFilterType
  ) => Promise<SaveFileResult>;
  saveHwpxFile: (defaultFileName: string, base64Data: string) => Promise<SaveFileResult>;
  exportPdf: (htmlContent: string, defaultFileName: string) => Promise<SaveFileResult>;
  printHtml: (htmlContent: string, title?: string) => Promise<SimpleIpcResult>;
  openExternal: (url: string) => Promise<SimpleIpcResult>;
  googleLogin: () => Promise<GoogleAuthResult>;
  cancelGoogleLogin: () => Promise<CancelGoogleLoginResult>;
  googleRefresh: (refreshToken: string) => Promise<GoogleRefreshResult>;
  focusWindow: () => Promise<boolean>;
  reloadEnv: () => Promise<EnvStatusResult>;
  restartApp: () => Promise<void>;
  repairGoogleAuth: () => Promise<RepairGoogleAuthResult>;
  onOpenHelp: (callback: (tab: HelpTab) => void) => () => void;
}

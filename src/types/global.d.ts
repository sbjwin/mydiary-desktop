import type { ElectronAPI } from './electron.ts';
import type { ConfirmOptions, ToastType } from './domain.ts';

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }

  interface WindowEventMap {
    'mydiary:toast': CustomEvent<{ message: string; type: ToastType }>;
    'mydiary:confirm': CustomEvent<ConfirmOptions>;
    'mydiary:shortcut-save': CustomEvent<void>;
    'mydiary:shortcut-new': CustomEvent<void>;
    'mydiary:shortcut-search': CustomEvent<void>;
  }

  interface ImportMetaEnv {
    readonly VITE_USE_MOCK_GOOGLE?: string;
  }
}

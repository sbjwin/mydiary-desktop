const { app, BrowserWindow, ipcMain, dialog, Menu, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

// 환경 변수 (.env) 로드: 패키징된 실행 파일(resources/.env) 및 개발 환경(프로젝트 루트/.env) 모두 지원
const candidateEnvPaths = [
  path.join(__dirname, '../.env'),
  path.join(process.resourcesPath, '.env'),
  path.join(process.resourcesPath, 'app.asar/.env'),
];

function loadEnvConfig(override = false) {
  for (const envPath of candidateEnvPaths) {
    if (fs.existsSync(envPath)) {
      require('dotenv').config({ path: envPath, override });
      return true;
    }
  }
  return false;
}
loadEnvConfig();

// 런타임 수명주기 1: 단일 인스턴스 락 (Single Instance Lock)
// 중복 기동으로 인한 로컬스토리지 동시 쓰기 및 포트 충돌 방어
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// 런타임 수명주기 2: 창 크기/위치 상태 기억 및 복원 (Window State Persistence)
const WINDOW_STATE_FILE = 'window-state.json';

function getWindowStateFilePath() {
  return path.join(app.getPath('userData'), WINDOW_STATE_FILE);
}

function loadWindowState() {
  const defaultState = {
    width: 1360,
    height: 880,
    x: undefined,
    y: undefined,
    isMaximized: false,
  };

  try {
    const filePath = getWindowStateFilePath();
    if (!fs.existsSync(filePath)) return defaultState;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    // 연결된 디스플레이 영역 내에 유효한지 검증 (모니터 분리 시 화면 밖으로 사라지는 현상 방어)
    if (data.x !== undefined && data.y !== undefined) {
      const displays = screen.getAllDisplays();
      const isVisibleOnAnyDisplay = displays.some((d) => {
        const b = d.bounds;
        return (
          data.x >= b.x - 100 &&
          data.x < b.x + b.width &&
          data.y >= b.y - 100 &&
          data.y < b.y + b.height
        );
      });
      if (!isVisibleOnAnyDisplay) {
        data.x = undefined;
        data.y = undefined;
      }
    }

    return {
      width: Math.max(1024, data.width || defaultState.width),
      height: Math.max(700, data.height || defaultState.height),
      x: data.x,
      y: data.y,
      isMaximized: Boolean(data.isMaximized),
    };
  } catch (err) {
    return defaultState;
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = win.getBounds();
    const state = {
      isMaximized,
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
    };
    fs.writeFileSync(getWindowStateFilePath(), JSON.stringify(state, null, 2), 'utf8');
  } catch (_) {
    // 무시
  }
}

let mainWindow = null;

function createApplicationMenu(isDev) {
  const template = [
    {
      label: '파일 (&F)',
      submenu: [
        { label: '새로고침 (&R)', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
        { type: 'separator' },
        { label: '창 닫기 (&W)', role: 'close' },
        { label: '종료 (&X)', role: 'quit' },
      ],
    },
    {
      label: '편집 (&E)',
      submenu: [
        { label: '실행 취소 (&U)', role: 'undo' },
        { label: '다시 실행 (&R)', role: 'redo' },
        { type: 'separator' },
        { label: '잘라내기 (&T)', role: 'cut' },
        { label: '복사 (&C)', role: 'copy' },
        { label: '붙여넣기 (&P)', role: 'paste' },
        { label: '모두 선택 (&A)', role: 'selectAll' },
      ],
    },
    {
      label: '보기 (&V)',
      submenu: [
        { label: '실제 크기', role: 'resetZoom' },
        { label: '확대', role: 'zoomIn' },
        { label: '축소', role: 'zoomOut' },
        { type: 'separator' },
        { label: '전체 화면 토글', role: 'togglefullscreen' },
        ...(isDev ? [{ label: '개발자 도구 토글', role: 'toggleDevTools' }] : []),
      ],
    },
    {
      label: '도움말 (&H)',
      submenu: [
        {
          label: '📖 화면별 사용 가이드',
          accelerator: 'F1',
          click: () => {
            mainWindow?.webContents.send('open-help', 'guide');
          },
        },
        {
          label: '❓ 자주 묻는 질문 (FAQ)',
          click: () => {
            mainWindow?.webContents.send('open-help', 'faq');
          },
        },
        {
          label: '✉️ 개발자 문의 및 지원',
          click: () => {
            shell.openExternal('mailto:sbjwin4271@gmail.com');
          },
        },
        { type: 'separator' },
        {
          label: 'ℹ️ MyDiary Desktop 정보',
          click: () => {
            mainWindow?.webContents.send('open-help', 'about');
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createWindow() {
  const icoPath = path.join(__dirname, '../build/icon.ico');
  const pngPath = path.join(__dirname, '../build/icon.png');
  const iconPath = fs.existsSync(icoPath) ? icoPath : (fs.existsSync(pngPath) ? pngPath : null);

  const windowState = loadWindowState();

  const windowOptions = {
    width: windowState.width,
    height: windowState.height,
    minWidth: 1024,
    minHeight: 700,
    title: 'MyDiary Desktop',
    autoHideMenuBar: true,
    ...(process.platform === 'win32'
      ? {
          titleBarStyle: 'hidden',
          titleBarOverlay: {
            color: '#ffffff',
            symbolColor: '#0f172a',
            height: 52,
          },
        }
      : process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' }
      : {}),
    ...(iconPath ? { icon: iconPath } : {}),
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  };

  if (windowState.x !== undefined && windowState.y !== undefined) {
    windowOptions.x = windowState.x;
    windowOptions.y = windowState.y;
  }

  mainWindow = new BrowserWindow(windowOptions);

  if (windowState.isMaximized) {
    mainWindow.maximize();
  }

  // 창 닫힐 때 상태 영속 저장
  mainWindow.on('close', () => {
    saveWindowState(mainWindow);
  });

  // 보안: 새 창(window.open / target="_blank") 생성 차단 및 안전한 외부 링크만 기본 브라우저로 위임
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
        shell.openExternal(url);
      }
    } catch (_) {}
    return { action: 'deny' };
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  createApplicationMenu(isDev);

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC: 외부 링크/메일 열기 (보안 프로토콜 화이트리스트 검증)
ipcMain.handle('open-external', async (event, url) => {
  try {
    const parsed = new URL(url);
    const allowedProtocols = ['http:', 'https:', 'mailto:'];
    if (!allowedProtocols.includes(parsed.protocol)) {
      return { success: false, error: `보안상 허용되지 않는 프로토콜입니다: ${parsed.protocol}` };
    }
    await shell.openExternal(url);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: 범용 파일 저장 다이얼로그 (HWPX, DOCX, PDF, JSON 등)
ipcMain.handle('save-file-dialog', async (event, { defaultFileName, base64Data, filterType }) => {
  try {
    let filters = [{ name: '모든 파일 (*.*)', extensions: ['*'] }];
    if (filterType === 'hwpx') {
      filters.unshift({ name: '한글 문서 (*.hwpx)', extensions: ['hwpx'] });
    } else if (filterType === 'docx') {
      filters.unshift({ name: '워드 문서 (*.docx)', extensions: ['docx'] });
    } else if (filterType === 'pdf') {
      filters.unshift({ name: 'PDF 문서 (*.pdf)', extensions: ['pdf'] });
    } else if (filterType === 'json') {
      filters.unshift({ name: 'JSON 백업 파일 (*.json)', extensions: ['json'] });
    }

    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: '파일 저장',
      defaultPath: defaultFileName,
      filters,
    });

    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }

    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(filePath, buffer);

    return { success: true, filePath };
  } catch (err) {
    console.error('Error saving file:', err);
    return { success: false, error: err.message };
  } finally {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.focus();
      mainWindow.webContents.focus();
    }
  }
});

// HWPX 전용 하위 호환
ipcMain.handle('save-hwpx-file', async (event, { defaultFileName, base64Data }) => {
  return await ipcMain.handlers['save-file-dialog'](event, { defaultFileName, base64Data, filterType: 'hwpx' });
});

// IPC: HTML 기반 직접 PDF 생성 및 파일 저장 (A4 1장 최적화)
ipcMain.handle('export-pdf', async (event, { htmlContent, defaultFileName }) => {
  let printWin = null;
  try {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'PDF 문서로 저장',
      defaultPath: defaultFileName,
      filters: [{ name: 'PDF 문서 (*.pdf)', extensions: ['pdf'] }],
    });

    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }

    printWin = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);

    const pdfBuffer = await printWin.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      margins: {
        marginType: 'none',
      },
    });

    fs.writeFileSync(filePath, pdfBuffer);

    return { success: true, filePath };
  } catch (err) {
    console.error('Error exporting PDF:', err);
    return { success: false, error: err.message };
  } finally {
    if (printWin) {
      printWin.destroy();
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.focus();
      mainWindow.webContents.focus();
    }
  }
});

// IPC: HTML 기반 인쇄 미리보기 창 및 시스템 인쇄 다이얼로그 호출
ipcMain.handle('print-html', async (event, { htmlContent, title }) => {
  let printWin = null;
  try {
    printWin = new BrowserWindow({
      width: 960,
      height: 860,
      minWidth: 700,
      minHeight: 600,
      title: title || '인쇄 미리보기',
      autoHideMenuBar: true,
      backgroundColor: '#f8fafc',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    const docTitle = title || '인쇄 미리보기';
    const styledHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${docTitle}</title>
  <style>
    @media print {
      .no-print { display: none !important; }
      body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
      .print-body-wrap { padding: 0 !important; }
    }
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "맑은 고딕", sans-serif;
    }
    .no-print-toolbar {
      position: sticky;
      top: 0;
      left: 0;
      right: 0;
      background: #1e293b;
      color: #ffffff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 9999;
    }
    .no-print-toolbar h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .no-print-toolbar .btn-group {
      display: flex;
      gap: 10px;
    }
    .no-print-toolbar button {
      padding: 7px 16px;
      font-size: 13px;
      font-weight: 600;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: all 0.2s ease;
    }
    .btn-print {
      background: #2563eb;
      color: #ffffff;
    }
    .btn-print:hover { background: #1d4ed8; }
    .btn-close {
      background: #475569;
      color: #ffffff;
    }
    .btn-close:hover { background: #334155; }
    .print-body-wrap {
      padding: 24px;
      display: flex;
      justify-content: center;
    }
    .print-content-inner {
      background: #ffffff;
      box-shadow: 0 4px 20px rgba(0,0,0,0.08);
      border-radius: 8px;
      width: 100%;
      max-width: 820px;
      padding: 20px;
    }
  </style>
</head>
<body>
  <div class="no-print no-print-toolbar">
    <h3>📄 ${docTitle}</h3>
    <div class="btn-group">
      <button class="btn-print" onclick="window.print()">🖨️ 인쇄 (프린터 / PDF)</button>
      <button class="btn-close" onclick="window.close()">✖️ 닫기</button>
    </div>
  </div>
  <div class="print-body-wrap">
    <div class="print-content-inner">
      ${htmlContent}
    </div>
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => {
        window.print();
      }, 500);
    });
  </script>
</body>
</html>
    `;

    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(styledHtml)}`);
    return { success: true };
  } catch (err) {
    console.error('Error opening print preview window:', err);
    return { success: false, error: err.message };
  }
});

// IPC: 창 및 WebContents 포커스 강제 복원 (다이얼로그/외부 링크 후 포커스 유실 복구)
ipcMain.handle('focus-window', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    mainWindow.webContents.focus();
  }
  return true;
});

// IPC: 통합 타이틀바 오버레이(Windows) 테마 색상 실시간 동기화
ipcMain.handle('sync-titlebar-theme', (event, { isDark } = {}) => {
  try {
    if (mainWindow && !mainWindow.isDestroyed() && typeof mainWindow.setTitleBarOverlay === 'function') {
      mainWindow.setTitleBarOverlay({
        color: isDark ? '#0f172a' : '#ffffff',
        symbolColor: isDark ? '#f8fafc' : '#0f172a',
        height: 52,
      });
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// ==========================================
// ==========================================
// Google OAuth 2.0 Loopback Authentication (Desktop App / PKCE)
// ==========================================
const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'openid',
].join(' ');

// 최신 환경변수 동적 조회 헬퍼 (핫 리로드 및 템플릿 키 자동 감지)
function getGoogleAuthConfig() {
  loadEnvConfig(true);
  let clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  let clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();

  // 템플릿 플레이스홀더 문자열 방어
  if (clientId.includes('your_google') || clientId.includes('example')) {
    clientId = '';
  }
  if (clientSecret.includes('your_google') || clientSecret.includes('example')) {
    clientSecret = '';
  }

  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  const isMockAuthEnabled =
    process.env.VITE_USE_MOCK_GOOGLE === 'true' ||
    process.env.MOCK_GOOGLE === 'true' ||
    ((!clientId || !clientSecret) && isDev);

  return { clientId, clientSecret, isMock: isMockAuthEnabled, isMockAuthEnabled, isDev };
}

// IPC: 환경변수 핫 리로드 및 상태 진단
ipcMain.handle('reload-env', async () => {
  const loaded = loadEnvConfig(true);
  const config = getGoogleAuthConfig();
  return {
    success: true,
    loaded,
    hasClientId: Boolean(config.clientId),
    hasClientSecret: Boolean(config.clientSecret),
    isMock: config.isMock,
    isDev: config.isDev,
  };
});

// IPC: 앱 원클릭 자체 재기동 (터미널 명령어 없이 복구)
ipcMain.handle('app-restart', async () => {
  app.relaunch();
  app.exit(0);
});

// IPC: 환경변수 자동 복구 및 동기화 (패키징된 앱 템플릿 키 복구)
ipcMain.handle('repair-google-auth', async () => {
  try {
    const devEnvPath = 'd:\\development\\mydiary-desktop\\.env';
    const targetEnvPath = path.join(process.resourcesPath, '.env');

    if (fs.existsSync(devEnvPath)) {
      const devContent = fs.readFileSync(devEnvPath, 'utf8');
      if (fs.existsSync(process.resourcesPath)) {
        fs.writeFileSync(targetEnvPath, devContent, 'utf8');
      }
      loadEnvConfig(true);
      const conf = getGoogleAuthConfig();
      return { success: true, repaired: true, hasKey: Boolean(conf.clientId) };
    }
    loadEnvConfig(true);
    const conf = getGoogleAuthConfig();
    return { success: true, repaired: false, hasKey: Boolean(conf.clientId) };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

let activeGoogleAuthSession = null;

ipcMain.handle('google-auth-cancel', async () => {
  if (activeGoogleAuthSession) {
    activeGoogleAuthSession.cancel('구글 로그인이 취소되었습니다.');
    return { success: true, canceled: true };
  }
  return { success: true, canceled: false };
});

ipcMain.handle('google-auth-login', async () => {
  if (activeGoogleAuthSession) {
    activeGoogleAuthSession.cancel('새로운 로그인 요청으로 이전 인증이 취소되었습니다.');
  }

  return new Promise((resolve) => {
    let settled = false;
    let server = null;
    let timeoutId = null;

    const session = {
      cancel: (reason = '구글 로그인이 취소되었습니다.') => {
        finishSession({
          success: false,
          canceled: true,
          errorCode: 'user_canceled',
          error: reason,
        });
      },
    };
    activeGoogleAuthSession = session;

    const finishSession = (result) => {
      if (settled) return;
      settled = true;

      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      if (server) {
        try {
          if (typeof server.closeAllConnections === 'function' && (result.canceled || result.errorCode === 'timeout')) {
            server.closeAllConnections();
          }
          server.close();
        } catch (_) {}
      }

      if (activeGoogleAuthSession === session) {
        activeGoogleAuthSession = null;
      }

      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }

      resolve(result);
    };

    try {
      const { clientId, clientSecret, isMock } = getGoogleAuthConfig();

      if (isMock) {
        console.log('[Google Auth] GCP 키가 없거나 개발 Mock 모드가 활성화되어 가상(Mock) 계정으로 로그인합니다.');
        return finishSession({
          success: true,
          isMock: true,
          accessToken: 'mock_access_token_' + Date.now(),
          refreshToken: 'mock_refresh_token_' + Date.now(),
          expiresIn: 3600,
          user: {
            id: 'mock_teacher_01',
            email: 'teacher.mock@mydiary.test',
            name: '홍길동 선생님 (Mock)',
            photo: null,
          },
        });
      }

      if (!clientId || !clientSecret) {
        return finishSession({
          success: false,
          errorCode: 'missing_config',
          error: '.env 파일에 유효한 GOOGLE_CLIENT_ID 또는 GOOGLE_CLIENT_SECRET이 설정되어 있지 않습니다. (템플릿 플레이스홀더 감지됨)',
        });
      }

      // 1. PKCE code_verifier & code_challenge (S256) 및 CSRF 방어용 state 토큰 생성
      const codeVerifier = crypto.randomBytes(32).toString('base64url');
      const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
      const oauthState = crypto.randomBytes(16).toString('hex');

      // 2. 임시 로컬 루프백 서버 구동 (포트 0 -> 사용 가능한 빈 포트 자동 바인딩)
      server = http.createServer(async (req, res) => {
        try {
          const address = server.address();
          const port = address && typeof address === 'object' ? address.port : 0;
          const reqUrl = new URL(req.url, 'http://127.0.0.1:' + port);

          // favicon.ico 등 브라우저 부가 요청은 조용히 무시 (204 처리)
          if (reqUrl.pathname === '/favicon.ico' || req.method !== 'GET') {
            res.writeHead(204);
            res.end();
            return;
          }

          const authCode = reqUrl.searchParams.get('code');
          const authError = reqUrl.searchParams.get('error');
          const returnedState = reqUrl.searchParams.get('state');

          // 인증 결과 파라미터(code 또는 error)가 없는 부차적인 요청(프리패치 등)은 무시
          if (!authCode && !authError) {
            res.writeHead(404);
            res.end();
            return;
          }

          if (authError) {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
            res.end(`
              <!DOCTYPE html>
              <html>
              <head><meta charset="UTF-8"><title>로그인 취소</title><style>body{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}.card{background:#1e293b;padding:40px;border-radius:16px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.5);}h2{color:#f87171;}p{color:#94a3b8;}</style></head>
              <body><div class="card"><h2>❌ 로그인 취소 또는 오류</h2><p>${authError}</p></div></body>
              </html>
            `);
            if (authError === 'access_denied') {
              return finishSession({
                success: false,
                canceled: true,
                errorCode: 'access_denied',
                error: '구글 로그인이 취소되었습니다.',
              });
            }
            return finishSession({
              success: false,
              errorCode: authError,
              error: authError,
            });
          }

          // RFC 6749 보안: CSRF 방어 state 토큰 일치 여부 검증
          if (oauthState && returnedState && returnedState !== oauthState) {
            console.warn('OAuth state mismatch: expected ' + oauthState + ', got ' + returnedState);
            res.writeHead(400, { 'Content-Type': 'text/html; charset=UTF-8' });
            res.end(`
              <!DOCTYPE html>
              <html>
              <head><meta charset="UTF-8"><title>보안 오류</title><style>body{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}.card{background:#1e293b;padding:40px;border-radius:16px;text-align:center;}h2{color:#f87171;}p{color:#94a3b8;}</style></head>
              <body><div class="card"><h2>⚠️ 보안 검증 실패</h2><p>OAuth CSRF 보안 토큰이 일치하지 않습니다.</p></div></body>
              </html>
            `);
            return finishSession({
              success: false,
              errorCode: 'state_mismatch',
              error: 'OAuth CSRF state 검증에 실패했습니다.',
            });
          }

          if (authCode) {
            // 브라우저에 성공 화면 렌더링
            res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
            res.end(`
              <!DOCTYPE html>
              <html>
              <head><meta charset="UTF-8"><title>MyDiary 로그인 성공</title><style>body{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f172a;color:#f8fafc;}.card{background:#1e293b;padding:40px;border-radius:16px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.5);}h2{color:#38bdf8;margin-bottom:12px;}p{color:#94a3b8;line-height:1.6;}</style></head>
              <body><div class="card"><h2>✅ MyDiary 로그인 성공</h2><p>구글 계정 인증이 완료되었습니다.<br>이 창을 닫고 <strong>MyDiary 데스크톱 앱</strong>으로 돌아가세요.</p></div><script>setTimeout(() => window.close(), 3000);</script></body>
              </html>
            `);

            // 3. 인가 코드로 액세스 토큰 교환 (PKCE + Client Secret)
            const tokenParams = new URLSearchParams({
              client_id: clientId,
              client_secret: clientSecret,
              code: authCode,
              code_verifier: codeVerifier,
              grant_type: 'authorization_code',
              redirect_uri: 'http://127.0.0.1:' + port,
            });

            const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: tokenParams.toString(),
            });

            const tokenData = await tokenRes.json();
            if (tokenData.error) {
              return finishSession({
                success: false,
                errorCode: tokenData.error,
                error: tokenData.error_description || tokenData.error,
              });
            }

            // 4. 사용자 기본 프로필 정보 조회
            let userInfo = null;
            try {
              const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: { Authorization: 'Bearer ' + tokenData.access_token },
              });
              userInfo = await userRes.json();
            } catch (uErr) {
              console.warn('Failed to fetch userinfo:', uErr);
            }

            return finishSession({
              success: true,
              accessToken: tokenData.access_token,
              refreshToken: tokenData.refresh_token,
              expiresIn: tokenData.expires_in,
              user: userInfo
                ? {
                    id: userInfo.id,
                    email: userInfo.email,
                    name: userInfo.name,
                    photo: userInfo.picture,
                  }
                : null,
            });
          }
        } catch (serverErr) {
          console.error('OAuth loopback server error:', serverErr);
          finishSession({
            success: false,
            errorCode: 'network_error',
            error: serverErr.message,
          });
        }
      });

      server.on('error', (listenErr) => {
        console.error('OAuth loopback listen error:', listenErr);
        finishSession({
          success: false,
          errorCode: 'network_error',
          error: listenErr.message,
        });
      });

      server.listen(0, '127.0.0.1', () => {
        if (settled) return;
        const port = server.address().port;
        const redirectUri = 'http://127.0.0.1:' + port;

        const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' +
          'client_id=' + encodeURIComponent(clientId) +
          '&redirect_uri=' + encodeURIComponent(redirectUri) +
          '&response_type=code' +
          '&scope=' + encodeURIComponent(GOOGLE_SCOPES) +
          '&code_challenge=' + encodeURIComponent(codeChallenge) +
          '&code_challenge_method=S256' +
          '&state=' + encodeURIComponent(oauthState) +
          '&access_type=offline' +
          '&prompt=consent';

        shell.openExternal(authUrl);
      });

      // 5분 타임아웃 방어
      timeoutId = setTimeout(() => {
        finishSession({
          success: false,
          errorCode: 'timeout',
          error: '로그인 시간이 초과되었습니다 (타임아웃).',
        });
      }, 300000);
    } catch (err) {
      console.error('google-auth-login handler failed:', err);
      finishSession({
        success: false,
        errorCode: 'network_error',
        error: err.message,
      });
    }
  });
});

// IPC: 구글 액세스 토큰 갱신 (리프레시 토큰 활용)
ipcMain.handle('google-auth-refresh', async (event, refreshToken) => {
  try {
    const { clientId, clientSecret, isMock } = getGoogleAuthConfig();

    if (isMock || (refreshToken && refreshToken.startsWith('mock_'))) {
      return {
        success: true,
        isMock: true,
        accessToken: 'mock_access_token_' + Date.now(),
        expiresIn: 3600,
      };
    }

    if (!clientId || !clientSecret) {
      return {
        success: false,
        errorCode: 'missing_config',
        error: 'GOOGLE_CLIENT_ID 또는 GOOGLE_CLIENT_SECRET 설정이 누락되었습니다.',
      };
    }
    if (!refreshToken) {
      return {
        success: false,
        errorCode: 'missing_refresh_token',
        error: '리프레시 토큰이 없습니다.',
      };
    }

    const refreshParams = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: refreshParams.toString(),
    });

    const data = await res.json();
    if (data.error) {
      return {
        success: false,
        errorCode: data.error,
        error: data.error_description || data.error,
      };
    }

    return {
      success: true,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
      expiresIn: data.expires_in,
    };
  } catch (err) {
    console.error('google-auth-refresh failed:', err);
    return {
      success: false,
      errorCode: 'network_error',
      error: err.message,
    };
  }
});

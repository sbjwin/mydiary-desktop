/**
 * @file capture-guide-screenshots-playwright.cjs
 * @description Playwright Chromium + WebKit 이중 엔진으로 1360x880 다크/라이트 시각 회귀 검증 및 가이드 캡처를 수행합니다.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'log', 'visual-regression');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.join(distDir, relPath);
      if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function main() {
  let playwright;
  try {
    playwright = require('playwright');
  } catch {
    console.error('❌ playwright 패키지가 설치되어 있지 않습니다. `npx playwright install chromium webkit` 후 실행하세요.');
    process.exit(1);
  }

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    console.error('❌ dist/index.html이 없습니다. 먼저 `npm run build`를 실행하세요.');
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const { server, url } = await startStaticServer();

  try {
    for (const engineName of ['chromium', 'webkit']) {
      const browserType = playwright[engineName];
      if (!browserType) continue;
      const browser = await browserType.launch();

      for (const themeId of ['ocean', 'dark']) {
        const context = await browser.newContext({ viewport: { width: 1360, height: 880 } });
        const page = await context.newPage();

        await page.addInitScript((theme) => {
          localStorage.setItem('mydiary_theme_id', theme);
          localStorage.setItem('@mydiary:initialized', 'true');
        }, themeId);

        await page.goto(url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);

        const hasHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        if (hasHorizontalOverflow) {
          throw new Error(`[${engineName}/${themeId}] 수평 오버플로우 감지됨`);
        }

        const outFile = path.join(outDir, `weekly_${engineName}_${themeId}.png`);
        await page.screenshot({ path: outFile });
        console.log(`✅ 캡처 통과: ${path.relative(rootDir, outFile)}`);
        await context.close();
      }
      await browser.close();
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error('❌ Playwright 시각 검증 실패:', err);
  process.exit(1);
});

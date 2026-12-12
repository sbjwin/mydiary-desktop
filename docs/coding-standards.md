# MyDiary Desktop 코딩 및 엔지니어링 표준 (Coding Standards)

이 문서는 MyDiary Desktop 프로젝트에서 모든 개발자(인간 및 AI 에이전트)가 준수해야 하는 공통 코딩 및 보안 표준입니다.

---

## 1. 언어 및 타입 정책 (TypeScript `strict` + `erasableSyntaxOnly`)
- **TypeScript 표준**: 렌더러(`src/`) 코드는 `tsconfig.json` 기준 `strict: true`, `erasableSyntaxOnly: true`를 준수하는 TypeScript(`.ts`/`.tsx`)로 작성합니다. (`electron/main.js`, `electron/preload.js`는 CommonJS JS 유지)
- **타입 안전성 & Node Type Stripping 호환**:
  - `any` 남용을 금지하고 `unknown` + 타입 가드, 또는 `src/types/domain.ts` 및 `src/types/electron.ts`의 SSOT 타입을 사용합니다.
  - `enum`, `namespace`, 생성자 파라미터 프로퍼티를 금지하며 `as const` 리터럴 유니온을 사용합니다.
  - `scripts/test-integrity.cjs`의 Node 네이티브 Type Stripping 직접 실행을 위해 코어 모듈(`utils/`, `database/`, `services/`, `theme.ts`) 간 상대 import에는 `.ts` 확장자를 명시하고, 타입 전용 import는 반드시 `import type { ... }`을 사용합니다.

---

## 2. React 19 & Vite 프런트엔드 표준
- **컴포넌트 분리**: 거대 컴포넌트(Fat Component)를 지양하고 모달, 에디터, 탭을 명확히 분리합니다.
- **모던 훅 활용**: `useState`, `useEffect`, `useMemo`, `useCallback`을 기반으로 불필요한 전체 리렌더링을 방지합니다.
- **디자인 토큰**: `src/theme.ts` 및 바닐라 CSS 변수를 기반으로 일관된 색상/간격을 유지합니다.
- **단일 진실 공급원(SSOT)**: 시스템 브라우저 `alert()`, `confirm()`의 무단 사용을 엄격히 금지하고, 인앱 커스텀 모달 다이얼로그(`ConfirmModal.tsx`)를 사용합니다.

---

## 3. Electron 런타임 & IPC 보안 표준
- **Context Isolation 필수**: `contextIsolation: true`, `nodeIntegration: false` 원칙을 철저히 준수합니다.
- **Preload 화이트리스트 IPC**: Renderer 프로세스가 Node.js API(`fs`, `child_process` 등)에 직접 접근하지 못하게 차단하고, `electron/preload.js`의 명시적 화이트리스트 IPC 채널(`window.electronAPI.*`)만을 통해 통신합니다.
- **단일 인스턴스 락**: 중복 실행 방지를 위해 `app.requestSingleInstanceLock()`을 필수로 적용합니다.

---

## 4. 국가 표준 문서(HWPX / OWPML) 규격 보호
- **KS X 6101 표준 준수**: `HwpxExportService.ts`의 XML 파싱 구조, 단락 속성(`secPr`, `colPr`), 표(Table) 셀 너비/테두리 레이아웃은 공공기관 및 학교 표준 규격을 준수하므로 임의로 훼손하지 않습니다.
- **XML Injection 방어**: 사용자 입력 텍스트(학생 이름, 일지 본문 등)는 XML 특수문자(`&`, `<`, `>`, `"`, `'`)를 철저히 이스케이프하여 전달합니다.

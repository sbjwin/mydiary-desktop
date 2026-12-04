/**
 * @file capture-guide-screenshots.cjs
 * @description Electron 오프스크린 렌더링으로 README/HelpModal용 가이드 스크린샷 4종을 자동 캡처합니다.
 */
const electronMod = require('electron');

// IDE/에이전트 터미널 등에서 ELECTRON_RUN_AS_NODE=1이 설정된 경우 이를 제거하고 Electron 메인 프로세스로 재기동
if (typeof electronMod === 'string' || !electronMod.app) {
  const { spawnSync } = require('child_process');
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  const res = spawnSync(electronMod, [__filename], {
    stdio: 'inherit',
    env: cleanEnv,
  });
  process.exit(res.status ?? 1);
}

const { app, BrowserWindow } = electronMod;
const path = require('path');
const fs = require('fs');
const os = require('os');

const rootDir = path.resolve(__dirname, '..');
const distIndexPath = path.join(rootDir, 'dist', 'index.html');
const guideDir = path.join(rootDir, 'public', 'guide');

// GPU 드라이버 이슈로 인한 빈 프레임 방지 및 임시 userData 격리
app.disableHardwareAcceleration();
const tempUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'mydiary-guide-capture-'));
app.setPath('userData', tempUserData);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonday(baseDate) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(baseDate, offset) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
  return formatDate(d);
}

function buildSeedData() {
  const today = new Date();
  const mondayDate = getMonday(today);
  const weekKey = formatDate(mondayDate);
  const endDate = addDays(mondayDate, 6);

  const students = [
    {
      id: 'stu-guide-1',
      name: '김민준',
      school_grade: '중앙초 5학년',
      course: '초등 수학 5-2 심화',
      status: 'active',
      first_enrolled_date: '2026-03-02',
      current_term_number: 2,
      terms: [
        { term_number: 1, start_date: '2026-03-02', end_date: '2026-08-28', status: 'completed', pause_reason: '여름방학 특강 종료' },
        { term_number: 2, start_date: '2026-09-01', status: 'active' },
      ],
      payment_type: '지사입금',
      study_method: '방문지도',
      mobile_phone: '010-2345-6789',
      parent_name: '이수진 (모)',
      parent_mobile_phone: '010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
      notes: '도형 감각과 연산 정확도가 뛰어나며 심화 서술형 문제에 적극적입니다.',
      default_schedules: [
        { dayOfWeek: 1, startTime: '14:00', duration: 60, subject: '초등 수학 5-2 심화' },
        { dayOfWeek: 3, startTime: '14:00', duration: 60, subject: '초등 수학 5-2 심화' },
      ],
    },
    {
      id: 'stu-guide-2',
      name: '이서윤',
      school_grade: '서초중 1학년',
      course: '중등 영어 독해·문법',
      status: 'active',
      first_enrolled_date: '2026-05-04',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-05-04', status: 'active' }],
      payment_type: '직접결제(카드)',
      study_method: '교실수업',
      mobile_phone: '010-3456-7891',
      parent_name: '박지영 (모)',
      parent_mobile_phone: '010-8765-4321',
      address: '서울시 서초구 반포대로 88',
      notes: '어휘 암기 성실도가 우수하며 문장 구조 분석 연습을 병행 중입니다.',
      default_schedules: [
        { dayOfWeek: 2, startTime: '16:00', duration: 60, subject: '중등 영어 독해' },
        { dayOfWeek: 4, startTime: '16:00', duration: 60, subject: '중등 영어 문법' },
      ],
    },
    {
      id: 'stu-guide-3',
      name: '박도현',
      school_grade: '역삼초 6학년',
      course: '초등 사고력 수학',
      status: 'active',
      first_enrolled_date: '2026-06-08',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-06-08', status: 'active' }],
      payment_type: '지사입금',
      study_method: '방문지도',
      mobile_phone: '010-4567-8912',
      parent_name: '박성훈 (부)',
      parent_mobile_phone: '010-7654-3219',
      address: '서울시 강남구 역삼로 45',
      notes: '문제 풀이 속도는 빠르나 검산 습관 정착이 필요합니다.',
      default_schedules: [
        { dayOfWeek: 1, startTime: '16:00', duration: 60, subject: '사고력 수학' },
        { dayOfWeek: 5, startTime: '15:00', duration: 60, subject: '사고력 수학' },
      ],
    },
    {
      id: 'stu-guide-4',
      name: '최수아',
      school_grade: '대치초 4학년',
      course: '국어 논술 · 독서',
      status: 'active',
      first_enrolled_date: '2026-09-07',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-09-07', status: 'active' }],
      payment_type: '직접결제(계좌이체)',
      study_method: '교실수업',
      mobile_phone: '010-5678-9123',
      parent_name: '김미영 (모)',
      parent_mobile_phone: '010-6543-2198',
      address: '서울시 강남구 도곡로 210',
      notes: '문단 요약 능력이 좋으며 발표 시 자신감이 향상되고 있습니다.',
      default_schedules: [
        { dayOfWeek: 3, startTime: '16:00', duration: 60, subject: '국어 논술' },
        { dayOfWeek: 6, startTime: '11:00', duration: 60, subject: '독서 토론' },
      ],
    },
    {
      id: 'stu-guide-5',
      name: '정하윤',
      school_grade: '도곡중 2학년',
      course: '중등 수학 2-2',
      status: 'paused',
      first_enrolled_date: '2026-04-06',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-04-06', end_date: '2026-11-20', status: 'paused', pause_reason: '기말고사 기간 학교 자습' }],
      payment_type: '지사입금',
      study_method: '교실수업',
      mobile_phone: '010-6789-1234',
      parent_name: '정우성 (부)',
      parent_mobile_phone: '010-5432-1987',
      address: '서울시 강남구 남부순환로 300',
      notes: '시험 종료 후 1월 재수강 예정입니다.',
      default_schedules: [],
    },
  ];

  // 최근 6개월 바 차트가 고르게 보이도록 월별 수업 일지 생성 (이번 주 날짜와는 겹치지 않게 과거 날짜 사용)
  const records = [];
  const monthCounts = [3, 4, 5, 4, 5, 2]; // 5개월 전 ~ 이번 달(이번 주 일지 2건과 합쳐 4건)
  for (let mOffset = 5; mOffset >= 0; mOffset--) {
    const count = monthCounts[5 - mOffset];
    for (let k = 0; k < count; k++) {
      let refDate;
      if (mOffset === 0) {
        // 이번 달 과거 기록이 이번 주와 겹치지 않도록 이번 주 월요일 이전 날짜로 배치
        refDate = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() - 3 - k * 2);
      } else {
        refDate = new Date(today.getFullYear(), today.getMonth() - mOffset, Math.min(24, 3 + k * 4));
      }
      const dateStr = formatDate(refDate);
      records.push({
        id: `rec-guide-m${mOffset}-${k}`,
        student_id: 'stu-guide-1',
        class_date: dateStr,
        class_time: '14:00',
        course: '초등 수학 5-2 심화',
        content: `${6 - mOffset}단원 핵심 개념 정리 및 응용 서술형 ${k + 1}유형 집중 풀이 완료`,
        homework: `심화 워크북 p.${24 + k * 4}~${27 + k * 4} 오답 노트 정리`,
        notes: '수업 집중도가 높고 풀이 과정을 논리적으로 설명함',
        created_at: new Date().toISOString(),
      });
    }
  }

  // 이번 주 김민준 월요일·수요일 일지 (최신 일지로 보장)
  const monStr = addDays(mondayDate, 0);
  const tueStr = addDays(mondayDate, 1);
  const wedStr = addDays(mondayDate, 2);
  const thuStr = addDays(mondayDate, 3);
  const friStr = addDays(mondayDate, 4);
  const satStr = addDays(mondayDate, 5);

  records.unshift(
    {
      id: 'rec-guide-latest-1',
      student_id: 'stu-guide-1',
      class_date: wedStr,
      class_time: '14:00',
      course: '초등 수학 5-2 심화 (디딤돌 최상위)',
      content:
        '• 4단원 소수의 곱셈 심화 응용 문제 풀이 및 오답 정리\n• 직전 과제 점검: 소수점 자리 이동 실수 유형 3문항 보충 설명 완료\n• 단원 마무리 서술형 평가 95점 달성',
      homework: '최상위 수학 5-2 p.82 ~ p.85 핵심 유형 및 실전 문제 풀이',
      notes: '질문이 매우 적극적이며 검산 습관이 눈에 띄게 좋아졌습니다. 다음 시간 도형의 합동 단원 예습 안내했습니다.',
      created_at: new Date().toISOString(),
    },
    {
      id: 'rec-guide-prev-1',
      student_id: 'stu-guide-1',
      class_date: monStr,
      class_time: '14:00',
      course: '초등 수학 5-2 심화 (디딤돌 최상위)',
      content: '• 소수의 곱셈 계산 원리 복습 및 복합 문장제 문제 풀이 완료',
      homework: '최상위 수학 5-2 p.78 ~ p.81 문장제 오답 정리',
      notes: '과제를 성실히 수행해 왔음',
      created_at: new Date().toISOString(),
    },
    {
      id: 'rec-guide-stu2-1',
      student_id: 'stu-guide-2',
      class_date: tueStr,
      class_time: '16:00',
      course: '중등 영어 독해',
      content: '• 관계대명사 구문 독해 6지문 분석 및 핵심 어휘 40개 테스트 통과',
      homework: 'Unit 5 워크북 지문 2개 해석 및 영작 10문항',
      notes: '어휘 암기 정확도가 매우 높습니다.',
      created_at: new Date().toISOString(),
    },
    {
      id: 'rec-guide-stu3-1',
      student_id: 'stu-guide-3',
      class_date: monStr,
      class_time: '16:00',
      course: '초등 사고력 수학',
      content: '• 경우의 수와 확률 기초 탐색 및 트리 다이어그램 작성 연습',
      homework: '사고력 프린트 12문항 풀어오기',
      notes: '풀이 속도가 빠르므로 조건 누락 여부를 꼭 확인하도록 지도함.',
      created_at: new Date().toISOString(),
    }
  );

  const scheduleItems = [
    {
      id: 'sch-1',
      studentId: 'stu-guide-1',
      studentName: '김민준',
      date: monStr,
      startTime: '14:00',
      duration: 60,
      subject: '초등 수학 5-2 심화',
      course: '초등 수학 5-2 심화',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-2345-6789 / (모)010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
    },
    {
      id: 'sch-2',
      studentId: 'stu-guide-3',
      studentName: '박도현',
      date: monStr,
      startTime: '16:00',
      duration: 60,
      subject: '사고력 수학',
      course: '사고력 수학',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-4567-8912 / (부)010-7654-3219',
      address: '서울시 강남구 역삼로 45',
    },
    {
      id: 'sch-3',
      studentId: 'stu-guide-4',
      studentName: '최수아',
      date: tueStr,
      startTime: '11:00',
      duration: 60,
      subject: '국어 논술',
      course: '국어 논술',
      statusNote: '시간변경',
      paymentType: '직접결제(계좌이체)',
      phoneInfo: '(본)010-5678-9123 / (모)010-6543-2198',
      address: '서울시 강남구 도곡로 210',
    },
    {
      id: 'sch-4',
      studentId: 'stu-guide-2',
      studentName: '이서윤',
      date: tueStr,
      startTime: '16:00',
      duration: 60,
      subject: '중등 영어 독해',
      course: '중등 영어 독해',
      statusNote: '',
      paymentType: '직접결제(카드)',
      phoneInfo: '(본)010-3456-7891 / (모)010-8765-4321',
      address: '서울시 서초구 반포대로 88',
    },
    {
      id: 'sch-5',
      studentId: 'stu-guide-1',
      studentName: '김민준',
      date: wedStr,
      startTime: '14:00',
      duration: 60,
      subject: '초등 수학 5-2 심화',
      course: '초등 수학 5-2 심화',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-2345-6789 / (모)010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
    },
    {
      id: 'sch-6',
      studentId: 'stu-guide-4',
      studentName: '최수아',
      date: wedStr,
      startTime: '16:00',
      duration: 60,
      subject: '독서 토론',
      course: '독서 토론',
      statusNote: '',
      paymentType: '직접결제(계좌이체)',
      phoneInfo: '(본)010-5678-9123 / (모)010-6543-2198',
      address: '서울시 강남구 도곡로 210',
    },
    {
      id: 'sch-7',
      studentId: 'stu-guide-2',
      studentName: '이서윤',
      date: thuStr,
      startTime: '16:00',
      duration: 60,
      subject: '중등 영어 문법',
      course: '중등 영어 문법',
      statusNote: '보강',
      paymentType: '직접결제(카드)',
      phoneInfo: '(본)010-3456-7891 / (모)010-8765-4321',
      address: '서울시 서초구 반포대로 88',
    },
    {
      id: 'sch-8',
      studentId: 'stu-guide-3',
      studentName: '박도현',
      date: friStr,
      startTime: '15:00',
      duration: 60,
      subject: '사고력 수학',
      course: '사고력 수학',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-4567-8912 / (부)010-7654-3219',
      address: '서울시 강남구 역삼로 45',
    },
    {
      id: 'sch-9',
      studentId: 'stu-guide-4',
      studentName: '최수아',
      date: satStr,
      startTime: '11:00',
      duration: 60,
      subject: '독서 토론',
      course: '독서 토론',
      statusNote: '',
      paymentType: '직접결제(계좌이체)',
      phoneInfo: '(본)010-5678-9123 / (모)010-6543-2198',
      address: '서울시 강남구 도곡로 210',
    },
  ];

  const weeklyPlans = {
    [weekKey]: {
      weekKey,
      startDate: weekKey,
      endDate,
      mainNotes: '이번 주 목요일 학부모 상담 주간 진행 · 금요일 5학년 단원 평가 및 오답 노트 점검 예정',
      prevAbsentNotes: '',
      specialNotes: '',
      scheduleItems,
      callItems: [],
      updatedAt: new Date().toISOString(),
    },
  };

  const rollbackSnapshot = {
    snapshotCreatedAt: new Date().toISOString(),
    studentsCount: students.length,
    recordsCount: records.length,
    plansCount: 1,
    students,
    records,
    weeklyPlans,
  };

  return { students, records, weeklyPlans, rollbackSnapshot };
}

async function captureWindowToFile(win, outPath) {
  const image = await win.webContents.capturePage();
  const pngBuffer = image.toPNG();
  if (!pngBuffer || pngBuffer.length < 20000) {
    throw new Error(`캡처된 이미지 크기가 비정상적으로 작습니다 (${pngBuffer?.length || 0} bytes): ${outPath}`);
  }
  fs.writeFileSync(outPath, pngBuffer);
  const size = image.getSize();
  console.log(`✅ 캡처 완료: ${path.relative(rootDir, outPath)} (${size.width}x${size.height}, ${(pngBuffer.length / 1024).toFixed(1)} KB)`);
}

app.whenReady().then(async () => {
  let win = null;
  try {
    if (!fs.existsSync(distIndexPath)) {
      throw new Error('dist/index.html이 존재하지 않습니다. 먼저 vite build를 실행하세요.');
    }
    fs.mkdirSync(guideDir, { recursive: true });

    win = new BrowserWindow({
      width: 1360,
      height: 860,
      show: false,
      backgroundColor: '#f8fafc',
      webPreferences: {
        offscreen: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    win.webContents.setFrameRate(30);

    await win.loadFile(distIndexPath);

    const seed = buildSeedData();
    await win.webContents.executeJavaScript(`
      (() => {
        localStorage.clear();
        localStorage.setItem('mydiary_theme_id', 'ocean');
        localStorage.setItem('@mydiary:students', ${JSON.stringify(JSON.stringify(seed.students))});
        localStorage.setItem('@mydiary:records', ${JSON.stringify(JSON.stringify(seed.records))});
        localStorage.setItem('@mydiary:weekly_plans', ${JSON.stringify(JSON.stringify(seed.weeklyPlans))});
        localStorage.setItem('@mydiary:rollback_snapshot', ${JSON.stringify(JSON.stringify(seed.rollbackSnapshot))});
      })();
    `);

    await win.reload();
    await win.webContents.executeJavaScript('document.fonts.ready');
    await sleep(700);

    // 1. 주간 시간표 (기본 첫 탭)
    await captureWindowToFile(win, path.join(guideDir, 'guide_weekly.png'));

    // 2. 수업 일지 탭 (최신 일지 1건 선택하여 에디터 + 직전 수업 참조 카드 함께 노출)
    await win.webContents.executeJavaScript(`
      (() => {
        const tabs = Array.from(document.querySelectorAll('.nav-tab-btn'));
        const diaryTab = tabs.find((el) => el.textContent.includes('수업 일지'));
        if (diaryTab) diaryTab.click();
      })();
    `);
    await sleep(450);
    await win.webContents.executeJavaScript(`
      (() => {
        const stuBtns = Array.from(document.querySelectorAll('.rail-student-item'));
        const minjunBtn = stuBtns.find((el) => el.textContent.includes('김민준'));
        if (minjunBtn) minjunBtn.click();
      })();
    `);
    await sleep(300);
    await win.webContents.executeJavaScript(`
      (() => {
        const cards = document.querySelectorAll('.diary-item-card');
        if (cards.length > 0) cards[0].click();
      })();
    `);
    await sleep(450);
    await captureWindowToFile(win, path.join(guideDir, 'guide_diary.png'));

    // 3. 학생 관리 탭 (김민준 선택 -> 성장 요약 4카드 + 6개월 차트 + 최근 일지 5건)
    await win.webContents.executeJavaScript(`
      (() => {
        const tabs = Array.from(document.querySelectorAll('.nav-tab-btn'));
        const stuTab = tabs.find((el) => el.textContent.includes('학생 관리'));
        if (stuTab) stuTab.click();
      })();
    `);
    await sleep(500);
    await captureWindowToFile(win, path.join(guideDir, 'guide_students.png'));

    // 4. 백업 및 복원 탭
    await win.webContents.executeJavaScript(`
      (() => {
        const tabs = Array.from(document.querySelectorAll('.nav-tab-btn'));
        const backupTab = tabs.find((el) => el.textContent.includes('백업 및 복원'));
        if (backupTab) backupTab.click();
      })();
    `);
    await sleep(450);
    await captureWindowToFile(win, path.join(guideDir, 'guide_backup.png'));
  } catch (err) {
    console.error('❌ 가이드 스크린샷 캡처 실패:', err);
    process.exitCode = 1;
  } finally {
    if (win && !win.isDestroyed()) {
      win.destroy();
    }
    try {
      fs.rmSync(tempUserData, { recursive: true, force: true });
    } catch (_) {}
    app.quit();
  }
});

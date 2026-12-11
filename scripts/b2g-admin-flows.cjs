// B2G 관리자 실사용 흐름 점검 (Edge + playwright-core). 데모 데이터(sessionStorage)만 사용, 외부·운영 DB 연결 없음.
// 사용: (빌드 후 next start -p 3100 실행 상태에서)
//   node scripts/b2g-admin-flows.cjs http://localhost:3100 <출력폴더>
// playwright-core 는 프로젝트에 설치하지 않았다 → NODE_PATH 로 다른 폴더의 node_modules 를 지정해 실행
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:3100';
const OUT = process.argv[3] || __dirname;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FORBID = '이 화면을 볼 수 없습니다';

const results = [];
const ok = (area, name, pass, detail = '') => {
  results.push({ area, name, pass: pass === null ? null : !!pass, detail });
  console.log(`${pass === null ? 'SKIP' : pass ? 'PASS' : 'FAIL'}  [${area}] ${name}${detail ? '  — ' + detail : ''}`);
};
async function step(area, name, fn) {
  try { await fn(); } catch (e) { ok(area, name, false, 'EXCEPTION ' + String(e.message).split('\n')[0]); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function settle(page) { await page.waitForLoadState('networkidle').catch(() => {}); await sleep(250); }
async function go(page, p) { await page.goto(`${BASE}${p}`); await settle(page); }
async function has(page, text) { return (await page.getByText(text).count()) > 0; }
const dialog = page => page.getByRole('dialog');
async function toastText(page) { const t = page.locator('.ad-toast'); return (await t.count()) ? (await t.first().innerText()) : ''; }
async function nav(page, label) { await page.locator('.ad-nav__link', { hasText: label }).click(); await settle(page); }

async function login(page, email) {
  await page.goto(`${BASE}/admin/login`);
  await page.evaluate(() => sessionStorage.removeItem('genz.demo.session.v1')); // 다른 계정으로 바꿔 로그인
  await go(page, '/admin/login');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill('demo1234');
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByLabel('인증 코드').fill('123456');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL(u => !u.pathname.startsWith('/admin/login') && u.pathname !== '/admin', { timeout: 15000 });
  await settle(page);
}
async function store(page) { return page.evaluate(() => JSON.parse(sessionStorage.getItem('genz.demo.store.v1') || 'null')); }

async function download(page, click) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), click()]);
  const file = path.join(OUT, dl.suggestedFilename());
  await dl.saveAs(file);
  const buf = fs.readFileSync(file);
  return { file, buf, bom: buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, text: buf.toString('utf8').replace(/^\uFEFF/, '') };
}

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const jsErrors = [];
  const newCtx = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: 'ko-KR', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
    ctx.on('page', p => p.on('pageerror', e => jsErrors.push(`${p.url()} :: ${e.message}`)));
    return ctx;
  };

  // =====================================================================
  // 1) 기관 관리자 전체 흐름: 로그인 → 메뉴 순회 → 로그아웃 → 뒤로 가기 차단
  // =====================================================================
  {
    const ctx = await newCtx(); const page = await ctx.newPage(); const A = '로그인~로그아웃';
    await step(A, '전체 흐름', async () => {
      await go(page, '/admin/login');
      await page.getByRole('button', { name: /admin@garam\.example/ }).click();
      ok(A, '데모 계정 카드 → 이메일·비밀번호 자동 입력', (await page.getByLabel('이메일').inputValue()) === 'admin@garam.example' && (await page.getByLabel('비밀번호').inputValue()) === 'demo1234');
      await page.getByRole('button', { name: '다음' }).click();
      ok(A, '비밀번호 → 2단계 인증 화면', await page.getByLabel('인증 코드').isVisible());
      await page.getByRole('button', { name: '이전' }).click();
      ok(A, '2단계 화면 "이전" → 비밀번호 화면', await page.getByLabel('비밀번호').isVisible());
      await page.getByRole('button', { name: '다음' }).click();
      await page.getByLabel('인증 코드').fill('123456');
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 10000 }); await settle(page);
      ok(A, '로그인 → 교육현황', page.url().endsWith('/admin/dashboard'));
      ok(A, '상단에 계정·역할 표시', (await page.locator('.ad-gnb__user').innerText()) === 'admin@garam.example' && (await page.locator('.ad-gnb .ad-badge').innerText()) === '기관 관리자');
      // 11-28: 메뉴 이름 변경, 12-10: 화면 제목도 메뉴 이름과 같게
      for (const [label, url, title] of [['교육과정 관리', '/admin/cohorts', '교육과정 관리'], ['교육 성과 보고서', '/admin/reports', '교육 성과 보고서'], ['담당자 관리', '/admin/staff', '담당자 관리'], ['기관 설정 및 관리 이력', '/admin/settings', '기관 설정 및 관리 이력'], ['교육현황', '/admin/dashboard', '교육현황']]) {
        await nav(page, label);
        const h = await page.locator('.ad-head__title').innerText();
        const active = await page.locator('.ad-nav__link.is-active').innerText();
        ok(A, `메뉴 "${label}" 이동·활성 표시`, page.url().endsWith(url) && h === title && active.includes(label.split(' ')[0]), `${h} / active=${active}`);
      }
      await page.getByRole('button', { name: '로그아웃' }).click();
      await page.waitForURL(/\/admin\/login/, { timeout: 8000 });
      ok(A, '로그아웃 → 로그인 화면', page.url().includes('/admin/login'));
      ok(A, '로그아웃 시 세션 삭제', (await page.evaluate(() => sessionStorage.getItem('genz.demo.session.v1'))) === null);
      await page.goBack(); await settle(page); await sleep(500);
      ok(A, '뒤로 가기로 관리자 화면 재진입 불가', page.url().includes('/admin/login'), page.url());
      await login(page, 'admin@garam.example');
      await go(page, '/admin/login'); await sleep(500);
      ok(A, '로그인 상태에서 /admin/login → 관리자 화면으로', !page.url().includes('/admin/login'), page.url());
    });
    await ctx.close();
  }

  // =====================================================================
  // 2) 플랫폼 운영자: 기관 등록·수정, CMS, 대리 조회, 데모 초기화
  // =====================================================================
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await login(page, 'ops@genz-demo.example');
    const ORG = '하늘시 일자리지원센터 (가상)';

    let A = '모달·토스트';
    await step(A, '기관 만들기 모달 닫기', async () => {
      await go(page, '/admin/platform/orgs');
      await page.getByRole('button', { name: '+ 기관 만들기' }).click();
      ok(A, '모달 열림 + 첫 입력칸에 포커스', (await dialog(page).isVisible()) && (await page.evaluate(() => document.activeElement?.closest('[role=dialog]') !== null)));
      await page.keyboard.press('Escape'); await sleep(200);
      ok(A, 'ESC로 닫힘', (await dialog(page).count()) === 0);
      await page.getByRole('button', { name: '+ 기관 만들기' }).click();
      await page.mouse.click(10, 450); await sleep(200);
      ok(A, '바깥(배경) 클릭으로 닫힘', (await dialog(page).count()) === 0);
      await page.getByRole('button', { name: '+ 기관 만들기' }).click();
      await dialog(page).getByLabel('기관 이름').click(); await page.mouse.down(); await page.mouse.up();
      ok(A, '모달 안쪽 클릭은 닫히지 않음', (await dialog(page).count()) === 1);
      await dialog(page).getByRole('button', { name: '취소' }).click(); await sleep(200);
      ok(A, '취소 버튼으로 닫힘', (await dialog(page).count()) === 0);
      ok(A, '닫은 뒤 여는 버튼으로 포커스 복귀', await page.evaluate(() => document.activeElement?.textContent?.includes('기관 만들기')));
    });

    A = '기관 등록·수정';
    await step(A, '기관 등록', async () => {
      await page.getByRole('button', { name: '+ 기관 만들기' }).click();
      await dialog(page).getByRole('button', { name: '만들기' }).click();
      ok(A, '이름 없이 만들기 → 오류 문구', await has(page, '기관 이름을 입력하세요.'));
      await dialog(page).getByLabel('기관 이름').fill(ORG);
      await dialog(page).getByLabel('계약 종료').fill('2027-01-01');
      await dialog(page).getByRole('button', { name: '만들기' }).click();
      ok(A, '종료일 < 시작일 → 오류 문구', await has(page, '계약 종료일은 시작일 이후여야 합니다.'));
      await dialog(page).getByLabel('계약 종료').fill('2028-05-31');
      await dialog(page).getByLabel('유형').selectOption({ label: '공공기관' });
      await dialog(page).getByRole('button', { name: '만들기' }).click(); await sleep(200);
      ok(A, '만들기 → 모달 닫힘 + 토스트', (await dialog(page).count()) === 0 && (await toastText(page)).includes('기관을 만들었습니다'));
      const row = page.locator('tr', { hasText: ORG });
      ok(A, '목록에 새 기관 (공공기관 · 운영 · 관리자 ⚠ 0명)', (await row.count()) === 1 && (await row.innerText()).includes('공공기관') && (await row.innerText()).includes('운영') && (await row.innerText()).includes('0명'), (await row.innerText()).replace(/\s+/g, ' '));
      await sleep(3000);
      ok('모달·토스트', '토스트 약 2.6초 뒤 자동으로 사라짐', (await page.locator('.ad-toast').count()) === 0);
    });
    await step(A, '기관 상세 수정 (관리자 초대·상태 변경)', async () => {
      await page.getByRole('link', { name: ORG }).click(); await settle(page);
      ok(A, '기관 상세 진입 (동적 경로)', (await page.locator('.ad-head__title').innerText()) === ORG);
      ok(A, '담당자 없음 경고', await has(page, '담당자가 없습니다'));
      await page.getByRole('button', { name: '기관 관리자 초대' }).click();
      const send = dialog(page).getByRole('button', { name: '초대 보내기' });
      await dialog(page).getByLabel('이메일').fill('not-an-email');
      ok(A, '잘못된 이메일 → 초대 버튼 비활성', await send.isDisabled());
      await dialog(page).getByLabel('이메일').fill('Manager@Haneul.example');
      await send.click(); await sleep(200);
      ok(A, '초대 → 담당자 표에 "초대 중" (이메일 소문자)', await page.locator('tr', { hasText: 'manager@haneul.example' }).filter({ hasText: '초대 중' }).count() === 1);
      await page.getByRole('button', { name: '일시정지(으)로' }).click();
      ok(A, '상태 변경 확인 모달 (위험 표시)', (await dialog(page).getByText('학습자의 새 참여와 기록 저장이 중단됩니다').count()) === 1 && (await page.locator('.ad-modal__title--danger').count()) === 1);
      await dialog(page).getByRole('button', { name: '변경' }).click(); await sleep(200);
      ok(A, '상태 → 일시정지 배지·토스트', (await page.locator('.ad-head .ad-badge').innerText()) === '일시정지' && (await toastText(page)).includes('기관 상태를 변경했습니다'));
      await page.getByRole('button', { name: '운영(으)로' }).click();
      await dialog(page).getByRole('button', { name: '변경' }).click(); await sleep(200);
      ok(A, '상태 → 운영 복귀', (await page.locator('.ad-head .ad-badge').innerText()) === '운영');
      await page.reload(); await settle(page);
      ok(A, '새로고침 후에도 변경 유지 (sessionStorage)', (await page.locator('tr', { hasText: 'manager@haneul.example' }).count()) === 1);
    });
    await step(A, '기관 정지가 참여 화면에 반영', async () => {
      await go(page, '/admin/platform/orgs/org-nuri');
      await page.getByRole('button', { name: '일시정지(으)로' }).click();
      await dialog(page).getByRole('button', { name: '변경' }).click(); await sleep(200);
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill('Z8RT-2MXB'); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(300);
      ok(A, '누리군 정지 → 누리군 코드 참여 시 J02 안내', await has(page, '지금은 이 코드로 참여할 수 없습니다'));
      await go(page, '/admin/platform/orgs/org-nuri');
      await page.getByRole('button', { name: '운영(으)로' }).click();
      await dialog(page).getByRole('button', { name: '변경' }).click(); await sleep(200);
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill('Z8RT-2MXB'); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(300);
      ok(A, '운영 복귀 → 같은 코드로 식별번호 단계 진입', await page.getByLabel('식별번호').isVisible());
    });
    await step(A, '즉시 파기 처리', async () => {
      await go(page, '/admin/platform/orgs');
      await page.getByRole('link', { name: ORG }).click(); await settle(page);
      await page.getByRole('button', { name: '즉시 파기 요청 처리' }).click();
      const btn = dialog(page).getByRole('button', { name: '처리' });
      ok(A, '즉시 파기: 문서 번호 없으면 처리 버튼 비활성', await btn.isDisabled());
      await page.keyboard.press('Escape'); await sleep(150);
      ok(A, '즉시 파기: ESC로 취소', (await dialog(page).count()) === 0);
    });

    A = 'CMS';
    const NEW_TITLE = '신입 보고 요령 (가상)';
    await step(A, '새 콘텐츠 등록 → 게시', async () => {
      await nav(page, '공통 콘텐츠 CMS');
      ok(A, '카드뉴스 탭 기본 선택, 게시본 8개', (await page.locator('tbody tr').count()) === 8, String(await page.locator('tbody tr').count()));
      await page.getByRole('button', { name: '+ 새 초안' }).click();
      const save = dialog(page).getByRole('button', { name: '초안 저장' });
      ok(A, '제목 없으면 저장 비활성', await save.isDisabled());
      await dialog(page).getByLabel('제목').fill(NEW_TITLE);
      await dialog(page).getByLabel('주제').selectOption({ index: 2 });
      await dialog(page).getByLabel(/슬라이드 내용/).fill('1. 결론부터\n2. 근거');
      const preview = dialog(page).locator('[aria-label="학습자 화면 미리보기"]');
      ok(A, '입력 즉시 학습자 미리보기 반영', (await preview.innerText()).includes(NEW_TITLE) && (await preview.innerText()).includes('결론부터'));
      await save.click(); await sleep(200);
      const row = page.locator('tbody tr', { hasText: NEW_TITLE });
      ok(A, '저장 → 목록에 "초안" + 토스트', (await row.count()) === 1 && (await row.innerText()).includes('초안') && (await toastText(page)).includes('초안으로 저장했습니다'));
      await row.getByRole('button', { name: '편집' }).click();
      await dialog(page).getByLabel('제목').fill(NEW_TITLE + ' 수정');
      await dialog(page).getByRole('button', { name: '초안 저장' }).click(); await sleep(200);
      ok(A, '초안 편집 → 같은 행이 수정됨 (새 행 없음)', (await page.locator('tbody tr', { hasText: NEW_TITLE }).count()) === 1 && (await page.locator('tbody tr', { hasText: NEW_TITLE + ' 수정' }).count()) === 1);
      await page.locator('tbody tr', { hasText: NEW_TITLE }).getByRole('button', { name: '게시' }).click();
      ok(A, '게시 확인 모달', (await dialog(page).getByText('새 버전으로 게시됩니다').count()) === 1);
      await dialog(page).getByRole('button', { name: '게시' }).click(); await sleep(200);
      ok(A, '게시 → "게시" 배지 + 토스트', (await page.locator('tbody tr', { hasText: NEW_TITLE }).innerText()).includes('게시') && (await toastText(page)).includes('게시했습니다'));
    });
    await step(A, '게시본 수정 → 새 버전', async () => {
      const v1 = page.locator('tbody tr', { hasText: '첫 출근의 시작' });
      await v1.getByRole('button', { name: '편집' }).click();
      ok(A, '게시본 편집 시 "v2 초안" 안내', (await dialog(page).getByText('저장하면 v2 초안이 만들어집니다').count()) === 1);
      await dialog(page).getByLabel(/슬라이드 내용/).fill('개정 내용 (가상)');
      await dialog(page).getByRole('button', { name: '초안 저장' }).click(); await sleep(200);
      const rows = page.locator('tbody tr', { hasText: '첫 출근의 시작' });
      ok(A, '원본 v1 유지 + v2 초안 추가', (await rows.count()) === 2 && (await rows.nth(0).innerText()).includes('v1') && (await rows.nth(0).innerText()).includes('게시') && (await rows.nth(1).innerText()).includes('v2') && (await rows.nth(1).innerText()).includes('초안'));
      await rows.nth(1).getByRole('button', { name: '게시' }).click();
      await dialog(page).getByRole('button', { name: '게시' }).click(); await sleep(200);
      ok(A, 'v2 게시 → v1 자동 숨김', (await rows.nth(0).innerText()).includes('숨김') && (await rows.nth(1).innerText()).includes('게시'));
      await rows.nth(0).getByRole('button', { name: '숨김 해제' }).click(); await sleep(150);
      ok(A, '숨김 해제 → 토스트', (await toastText(page)).includes('다시 보이게 했습니다'));
      const used = page.locator('tbody tr', { hasText: '현재 조직 이해하기' });
      ok(A, '이수 기준 사용 기관 수 표시', (await used.innerText()).includes('2곳'), (await used.innerText()).replace(/\s+/g, ' '));
      await used.getByRole('button', { name: '숨김' }).click(); await sleep(150);
      ok(A, '이수 기준에 쓰이는 콘텐츠 숨김 → 기관 수 경고 토스트', (await toastText(page)).includes('기관 2곳'));
      await page.getByRole('tab', { name: '퀴즈' }).click();
      ok(A, '퀴즈 탭: 기존 초안(개정안 v2) 표시', await page.locator('tbody tr', { hasText: '질문·소통 퀴즈 개정안' }).count() === 1);
      await page.getByRole('tab', { name: '체크리스트' }).click();
      ok(A, '체크리스트 탭 전환', (await page.locator('tbody tr').count()) === 3);
    });

    A = '플랫폼 대리 조회';
    await step(A, '기관 콘솔 열기·감사 로그', async () => {
      await go(page, '/admin/platform/orgs/org-garam');
      await page.getByRole('button', { name: '기관 콘솔 열기' }).click(); await page.waitForURL(/\/admin\/dashboard/); await settle(page);
      ok(A, '대리 조회 배너 + 기관 메뉴 표시', (await page.locator('.ad-proxy').innerText()).includes('가람시 청년일자리센터') && (await page.locator('.ad-nav__link', { hasText: '교육현황' }).count()) === 1);
      await go(page, '/admin/settings');
      await page.getByLabel('교육 종료 후 보존 기간 (개월)').fill('18');
      await page.getByRole('button', { name: '저장' }).click(); await sleep(200);
      await page.getByRole('tab', { name: '감사 로그' }).click();
      const r = page.locator('tbody tr', { hasText: '기본 보존 기간 변경' }).first();
      ok(A, '운영자 조치가 기관 감사 로그에 "운영팀"으로 기록', (await r.innerText()).includes('운영팀'), (await r.innerText()).replace(/\s+/g, ' '));
      await page.locator('.ad-proxy__close').click(); await settle(page);
      ok(A, '기관 콘솔 닫기 → 배너·기관 메뉴 사라짐', (await page.locator('.ad-proxy').count()) === 0 && (await page.locator('.ad-nav__link', { hasText: '교육현황' }).count()) === 0);
      await go(page, '/admin/platform/audit');
      ok(A, '전체 감사 로그에 기관 생성·CMS·상태 변경 기록', (await has(page, '기관 생성')) && (await has(page, '콘텐츠 게시')) && (await has(page, '기관 상태 변경')));
      const csv = await download(page, () => page.getByRole('button', { name: 'CSV' }).click());
      ok('CSV', '감사 로그 CSV: UTF-8 BOM + 한글', csv.bom && csv.text.startsWith('일시,행위자,역할,기관,행위,대상') && csv.text.includes('기관 생성'));
    });

    A = '데모 초기화';
    await step(A, '초기화', async () => {
      await go(page, '/admin/platform/orgs');
      ok(A, '초기화 전: 새 기관 존재', (await page.locator('tr', { hasText: ORG }).count()) === 1);
      await page.getByRole('button', { name: '데모 데이터 초기화' }).click(); await sleep(300);
      ok(A, '초기화 → 새 기관 사라짐(시드 2개)', (await page.locator('tbody tr').count()) === 2);
      ok(A, '초기화 후에도 로그인 유지', !page.url().includes('/admin/login') && (await page.locator('.ad-gnb__user').innerText()) === 'ops@genz-demo.example');
      await go(page, '/admin/platform/content');
      ok(A, 'CMS도 시드로 복원', (await page.locator('tbody tr').count()) === 8 && !(await has(page, NEW_TITLE)));
      await page.reload(); await settle(page);
      ok(A, '초기화 상태가 새로고침 후에도 유지', (await page.locator('tbody tr').count()) === 8);
    });
    await ctx.close();
  }

  // =====================================================================
  // 3) 기관 관리자: 기수 생성·수정, 코드 발급·복사, 교육생, 수동 인정, 보고서
  // =====================================================================
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await login(page, 'admin@garam.example');
    const NEW = '2027 하반기 신규 채용 3기 (테스트)';
    let newId = '';

    let A = '기수 생성';
    await step(A, '3단계 마법사', async () => {
      await go(page, '/admin/cohorts');
      await page.getByRole('link', { name: '+ 기수 만들기' }).click(); await settle(page);
      await page.getByRole('button', { name: '취소' }).click();
      ok(A, '취소 → 확인 모달', (await dialog(page).getByText('작성 중인 내용이 사라집니다').count()) === 1);
      await page.keyboard.press('Escape'); await sleep(150);
      ok(A, 'ESC → 계속 작성', (await dialog(page).count()) === 0 && page.url().includes('/admin/cohorts/new'));
      await page.getByRole('button', { name: '다음' }).click();
      ok(A, '1단계: 이름 없음 → 오류', await has(page, '기수 이름을 1~60자로 입력하세요.'));
      await page.getByLabel('기수 이름').fill(NEW);
      await page.getByLabel('종료일').fill('2027-10-01');
      await page.getByRole('button', { name: '다음' }).click();
      ok(A, '1단계: 종료일 < 시작일 → 오류', await has(page, '종료일은 시작일과 같거나 이후여야 합니다.'));
      await page.getByLabel('종료일').fill('2027-10-30');
      await page.getByRole('button', { name: '다음' }).click();
      ok(A, '2단계 이수 기준 진입', await page.locator('.ad-steps li.is-current').innerText() === '② 이수 기준');
      for (const t of ['필수 카드뉴스', '퀴즈', 'AI 팀장 시뮬레이션']) await page.locator('label.ad-toggle', { hasText: t }).locator('input').uncheck();
      await page.getByRole('button', { name: '다음' }).click();
      ok(A, '2단계: 항목 모두 끔 → 오류', await has(page, '이수 항목을 하나 이상 켜 주세요.'));
      await page.getByRole('button', { name: '기본값 불러오기' }).click();
      await page.getByRole('button', { name: '다음' }).click();
      ok(A, '3단계: 보존 기본값 = 종료일 + 12개월', (await page.getByLabel(/보존 기한/).inputValue()) === '2028-10-30');
      await page.getByLabel(/보존 기한/).fill('2029-10-30');
      await page.getByRole('button', { name: '만들기' }).click();
      ok(A, '3단계: 기본값과 다르면 사유 필수', await has(page, '기본값과 다르게 정할 때는 사유를 적어 주세요.'));
      await page.getByLabel('변경 사유').fill('기관 규정 2년 보관 (테스트)');
      ok(A, '설정 요약 표시', (await page.locator('.ad-callout').innerText()).includes(NEW));
      await page.getByRole('button', { name: '만들기' }).click();
      await page.waitForURL(/\/admin\/cohorts\/org-garam-c\d+/, { timeout: 10000 }); await settle(page);
      newId = new URL(page.url()).pathname.split('/').pop();
      ok(A, '만들기 → 새 기수 "참여 코드" 탭 + 안내', (await page.getByRole('tab', { selected: true }).innerText()) === '참여 코드' && (await has(page, '기수를 만들었습니다')), newId);
      ok(A, '새 기수 상태 "예정", 식별형', (await page.locator('.ad-head').innerText()).includes('예정') && (await page.locator('.ad-head').innerText()).includes('식별형'));
      await go(page, '/admin/cohorts');
      ok(A, '기수 목록에 표시 (보존 2029-10-30)', (await page.locator('tr', { hasText: NEW }).innerText()).includes('2029-10-30'));
    });

    A = '참여 코드';
    let issued = '';
    await step(A, '발급·복사·QR·폐기', async () => {
      await go(page, '/admin/cohorts/garam-1?tab=codes');
      ok(A, '?tab=codes 로 탭 직접 진입', (await page.getByRole('tab', { selected: true }).innerText()) === '참여 코드');
      ok(A, '정지 코드가 맨 위 + 사유 표시', (await page.locator('tbody tr').first().innerText()).includes('P2LD-9WCE') && (await has(page, '입력 실패가 많아 자동 정지되었습니다')));
      await page.getByRole('button', { name: '+ 코드 발급' }).click();
      await dialog(page).getByLabel(/최대 사용 수/).fill('30');
      await dialog(page).getByRole('button', { name: '발급' }).click(); await sleep(200);
      const t = await toastText(page);
      issued = (t.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/) || [''])[0];
      ok(A, '발급 → 토스트에 새 코드', !!issued, t);
      const row = page.locator('tbody tr', { hasText: issued });
      ok(A, '새 코드 행: 0 / 30, 사용 중, 강조 표시', (await row.innerText()).includes('0 / 30') && (await row.innerText()).includes('사용 중') && ((await row.getAttribute('style')) || '').includes('outline'));
      ok(A, '코드 문자 규칙 (0·O·1·I·L 제외)', /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(issued));
      await row.getByRole('button', { name: '링크 복사' }).click(); await sleep(250);
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      ok(A, '링크 복사 → 클립보드 = /join/코드 + 토스트', clip === `${BASE}/join/${issued.replace('-', '')}` && (await toastText(page)).includes('참여 링크를 복사했습니다'), clip);
      await row.getByRole('button', { name: 'QR' }).click();
      ok(A, 'QR 모달: 코드·링크 표시', (await dialog(page).innerText()).includes(issued) && (await dialog(page).innerText()).includes(`/join/${issued.replace('-', '')}`));
      ok('모달·토스트', 'QR 코드·링크 고정폭 글꼴', (await dialog(page).locator('.ad-mono').first().evaluate(e => getComputedStyle(e).fontFamily)).toLowerCase().includes('mono'));
      await page.mouse.click(8, 8); await sleep(150);
      ok('모달·토스트', 'QR 모달 바깥 클릭 닫힘', (await dialog(page).count()) === 0);
      // 복사한 링크로 실제 참여 (같은 탭의 데모 데이터)
      await page.goto(clip); await settle(page);
      ok(A, '복사한 링크로 참여 화면 → 식별번호 단계', await page.getByLabel('식별번호').isVisible().catch(() => false));
      await go(page, '/admin/cohorts/garam-1?tab=codes');
      await page.locator('tbody tr', { hasText: 'P2LD-9WCE' }).first().getByRole('button', { name: '재개' }).click(); await sleep(150);
      ok(A, '정지 코드 재개 → 사용 중', (await page.locator('tbody tr', { hasText: 'P2LD-9WCE' }).first().innerText()).includes('사용 중'));
      await page.locator('tbody tr', { hasText: issued }).getByRole('button', { name: '폐기' }).click();
      ok(A, '폐기 확인 모달(위험)', (await page.locator('.ad-modal__title--danger').innerText()).includes('폐기'));
      await dialog(page).getByRole('button', { name: '폐기' }).click(); await sleep(150);
      const rrow = page.locator('tbody tr', { hasText: issued });
      ok(A, '폐기 → 상태 폐기, 복사·QR 버튼 사라짐', (await rrow.innerText()).includes('폐기') && (await rrow.getByRole('button', { name: '링크 복사' }).count()) === 0);
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill(issued); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(300);
      ok(A, '폐기 코드로 참여 → J01 (존재 여부 숨김)', await has(page, '사용할 수 없는 코드입니다'));
      await go(page, `/admin/cohorts/${newId}?tab=codes`);
      await page.getByRole('button', { name: '+ 코드 발급' }).click();
      await dialog(page).getByRole('button', { name: '발급' }).click(); await sleep(200);
      const futureCode = ((await toastText(page)).match(/[A-Z0-9]{4}-[A-Z0-9]{4}/) || [''])[0];
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill(futureCode); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(300);
      ok(A, '예정 기수 코드 → "10월 05일부터 참여" 안내', await has(page, '10월 05일부터 참여할 수 있습니다'));
    });

    A = '기수 수정';
    await step(A, '이수 기준·보존 기한·조기 종료', async () => {
      await go(page, '/admin/cohorts/garam-1?tab=settings');
      const before = await store(page);
      await page.getByRole('button', { name: '편집' }).click();
      await page.locator('label.ad-check', { hasText: '2차 오답 재도전까지 요구' }).locator('input').uncheck();
      await page.getByRole('button', { name: '저장' }).click();
      const msg = await dialog(page).innerText();
      ok(A, '저장 전 재판정 미리보기 (이수 N명 → M명)', /이수 \d+명 → \d+명/.test(msg), msg.replace(/\s+/g, ' ').slice(0, 80));
      await dialog(page).getByRole('button', { name: '저장하고 다시 판정' }).click(); await sleep(200);
      ok(A, '저장 → 토스트 + 변경 이력', (await toastText(page)).includes('전원 다시 판정') && (await page.locator('tbody tr').first().innerText()).includes('이수 기준 변경'));
      const after = await store(page);
      ok(A, '규칙 실제 반영 (requireReview=false)', before.cohorts.find(c => c.id === 'garam-1').rule.quiz.requireReview === true && after.cohorts.find(c => c.id === 'garam-1').rule.quiz.requireReview === false);
      await page.getByRole('button', { name: '편집' }).click();
      for (const t of ['필수 카드뉴스', '퀴즈', 'AI 팀장 시뮬레이션']) await page.locator('label.ad-toggle', { hasText: t }).locator('input').uncheck();
      ok(A, '항목 모두 끔 → 저장 버튼 비활성', await page.getByRole('button', { name: '저장' }).isDisabled());
      await page.getByRole('button', { name: '취소' }).click();
      await page.getByRole('tab', { name: '개요' }).click();
      await page.getByRole('button', { name: '보존 기한 변경' }).click();
      const ok1 = dialog(page).getByRole('button', { name: /변경|단축/ });
      ok(A, '보존 기한: 사유 없으면 비활성', await ok1.isDisabled());
      await dialog(page).getByLabel('새 보존 기한').fill('2028-01-31');
      ok(A, '보존 기한 앞당기면 경고 + "단축" 버튼', (await dialog(page).getByText('기한을 앞당기면').count()) === 1 && (await dialog(page).getByRole('button', { name: '단축' }).count()) === 1);
      await dialog(page).getByLabel('새 보존 기한').fill('2028-09-30');
      await dialog(page).getByLabel('사유').fill('감사 대비 연장 (테스트)');
      await dialog(page).getByRole('button', { name: '변경' }).click(); await sleep(200);
      ok(A, '보존 기한 연장 반영', (await page.locator('.ad-card', { hasText: '보존 기한' }).innerText()).includes('2028-09-30'));
      // 교육 취소·조기 종료는 아래 "기수 상태 정책" 블록에서 새 데이터로 따로 검증한다
    });

    A = '교육생';
    await step(A, '명단·PIN·잠금·삭제', async () => {
      await go(page, '/admin/cohorts/garam-1?tab=trainees');
      const chips = await page.locator('.ad-chip').allInnerTexts();
      ok(A, '필터 칩 개수 표시', chips.length === 5 && chips[0].startsWith('전체 50'), chips.join(' | '));
      await page.locator('.ad-chip', { hasText: '잠금' }).click();
      ok(A, '잠금 필터 → GR27-0019', (await page.locator('tbody tr').count()) === 1 && (await page.locator('tbody tr').innerText()).includes('GR27-0019'));
      await page.locator('tbody tr').getByRole('button', { name: '잠금 해제' }).click(); await sleep(150);
      ok(A, '잠금 해제 → 토스트 + 목록에서 빠짐', (await toastText(page)).includes('잠금을 해제했습니다') && (await page.locator('tbody tr').innerText()).includes('조건에 맞는 교육생이 없습니다'));
      await page.locator('.ad-chip', { hasText: '전체' }).click();
      await page.getByPlaceholder('식별번호').fill('0012');
      ok(A, '식별번호 검색', (await page.locator('tbody tr').count()) === 1);
      await page.getByPlaceholder('식별번호').fill('');
      // CSV 업로드
      await page.getByRole('button', { name: 'CSV 업로드' }).first().click();
      await dialog(page).getByRole('button', { name: '개인정보 열 포함 예시' }).click();
      await dialog(page).getByRole('button', { name: '검사' }).click();
      ok(A, '이름 열 포함 CSV → 파일 전체 거절', (await dialog(page).getByText(/이름·연락처로 보이는 열/).count()) === 1);
      await dialog(page).getByRole('button', { name: '정상 예시' }).click();
      await dialog(page).getByRole('button', { name: '검사' }).click();
      ok(A, '정상 예시 검사: 추가 3 · 중복 1 · 오류 1', (await dialog(page).innerText()).includes('추가 3명') && (await dialog(page).innerText()).includes('중복 1명') && (await dialog(page).innerText()).includes('형식 오류 1건'));
      await dialog(page).getByRole('button', { name: '3명 등록하고 PIN 만들기' }).click(); await sleep(200);
      ok(A, 'PIN 배부 패널 열림', (await dialog(page).getByText('이 화면을 벗어나면 다시 받을 수 없습니다').count()) === 1);
      ok(A, '확인 전 "닫기" 비활성', await dialog(page).getByRole('button', { name: '닫기', exact: true }).isDisabled());
      await page.keyboard.press('Escape'); await sleep(150);
      ok('모달·토스트', 'PIN 패널 ESC → 닫히지 않고 경고', (await dialog(page).count()) === 1 && (await dialog(page).getByText('닫으면 PIN을 다시 볼 수 없습니다').count()) === 1);
      await page.mouse.click(8, 8); await sleep(150);
      ok('모달·토스트', 'PIN 패널 바깥 클릭 → 닫히지 않음', (await dialog(page).count()) === 1);
      const pinCsv = await download(page, () => dialog(page).getByRole('button', { name: /배부 파일 다운로드/ }).click());
      const lines = pinCsv.text.trim().split(/\r\n/);
      ok('CSV', 'PIN 배부 CSV: BOM + 헤더 + 3행 + 6자리 PIN', pinCsv.bom && lines[0] === '식별번호,PIN' && lines.length === 4 && lines.slice(1).every(l => /^GR27-005[1-3],\d{6}$/.test(l)), lines.join(' / '));
      await dialog(page).getByLabel(/파일을 내려받아/).check();
      await dialog(page).getByRole('button', { name: '닫기', exact: true }).click(); await sleep(150);
      ok(A, '확인 후 닫기 → 토스트, 53명', (await toastText(page)).includes('PIN 배부를 마쳤습니다') && (await page.locator('.ad-chip').first().innerText()) === '전체 53');
      // 새 PIN으로 실제 참여
      const [no1, pin1] = lines[1].split(',');
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill('K7QM-4XRT'); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(200);
      await page.getByLabel('식별번호').fill(no1); await page.getByLabel('PIN (숫자 6자리)').fill(pin1);
      await page.getByRole('button', { name: '확인', exact: true }).click(); await sleep(200);
      ok(A, '업로드로 받은 PIN으로 참여 성공', await has(page, '시작 전에 확인해 주세요'), `${no1}`);
      await go(page, '/admin/cohorts/garam-1?tab=trainees');
      await page.getByRole('button', { name: '직접 추가' }).click();
      await dialog(page).getByLabel('식별번호').fill('GR27-0012');
      await dialog(page).getByRole('button', { name: '추가' }).click();
      ok(A, '직접 추가: 중복 식별번호 거절', await dialog(page).getByText('이미 등록된 식별번호입니다.').isVisible());
      await page.keyboard.press('Escape');
      // PIN 재발급
      await page.getByPlaceholder('식별번호').fill('GR27-0012');
      await page.locator('tbody tr').getByRole('button', { name: 'PIN 재발급' }).click();
      await dialog(page).getByLabel('유출 의심', { exact: true }).check();
      await dialog(page).getByRole('button', { name: '재발급' }).click(); await sleep(200);
      const newPin = (await dialog(page).locator('.ad-secret').innerText()).trim();
      ok(A, '재발급 → 새 PIN 1회 표시 (고정폭 글꼴)', /^\d{6}$/.test(newPin) && (await dialog(page).locator('.ad-secret').evaluate(e => getComputedStyle(e).fontFamily)).toLowerCase().includes('mono'), newPin);
      await dialog(page).getByRole('button', { name: 'PIN 복사' }).click(); await sleep(150);
      ok(A, 'PIN 복사 → 클립보드', (await page.evaluate(() => navigator.clipboard.readText())) === newPin);
      await dialog(page).getByLabel(/PIN을 교육생에게/).check();
      await dialog(page).getByRole('button', { name: '닫기', exact: true }).click(); await sleep(150);
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill('K7QM-4XRT'); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(200);
      await page.getByLabel('식별번호').fill('GR27-0012'); await page.getByLabel('PIN (숫자 6자리)').fill('482913');
      await page.getByRole('button', { name: '확인', exact: true }).click(); await sleep(200);
      ok(A, '재발급 후 옛 PIN 거절', await has(page, '식별번호 또는 PIN이 올바르지 않습니다'));
      await page.getByLabel('PIN (숫자 6자리)').fill(newPin);
      await page.getByRole('button', { name: '확인', exact: true }).click(); await sleep(200);
      ok(A, '재발급 후 새 PIN 성공', await has(page, '시작 전에 확인해 주세요'));
      // 삭제
      await go(page, '/admin/cohorts/garam-1?tab=trainees');
      await page.getByPlaceholder('식별번호').fill('GR27-0053');
      await page.locator('tbody tr').getByRole('button', { name: '삭제' }).click();
      const del = dialog(page).getByRole('button', { name: '삭제' });
      await dialog(page).getByLabel('사유').fill('본인 삭제 요청 (테스트)');
      await dialog(page).getByLabel(/확인을 위해 식별번호/).fill('GR27-005');
      ok(A, '삭제: 식별번호 정확히 입력 전 비활성', await del.isDisabled());
      await dialog(page).getByLabel(/확인을 위해 식별번호/).fill('GR27-0053');
      await del.click(); await sleep(150);
      ok(A, '삭제 → 목록에서 사라짐 + 토스트', (await page.locator('.ad-chip').first().innerText()) === '전체 52' && (await toastText(page)).includes('삭제했습니다'));
    });

    A = '교육생 상세·수동 인정';
    await step(A, '상세 조회·수동 인정·반영', async () => {
      await go(page, '/admin/cohorts/garam-1?tab=trainees');
      await page.getByPlaceholder('식별번호').fill('GR27-0012');
      await page.getByRole('link', { name: 'GR27-0012' }).click(); await settle(page);
      ok(A, '목록 → 상세 (중첩 동적 경로)', (await page.locator('.ad-head__title').innerText()) === 'GR27-0012');
      ok(A, '"학습 완료 · 평가 실패" / "미완료 (유효 답변 부족)" 배지', (await has(page, '학습 완료 · 평가 실패')) && (await has(page, '미완료 (유효 답변 부족)')));
      ok(A, '초기 상태 미이수', (await page.locator('.ad-head .ad-badge').first().innerText()) === '미이수');
      const headNote = await page.locator('.ad-head .ad-note').innerText();
      ok(A, '날짜가 포트폴리오 설계와 일치 (첫 참여 03-03 · 마지막 03-14, KST)', headNote.includes('첫 참여 2027-03-03') && headNote.includes('마지막 학습 2027-03-14'), headNote);
      ok(A, '시나리오 일시 03-10 / 03-14 (설계 일치)', (await page.locator('tr', { hasText: '업로드 권한이 없을 때' }).first().innerText()).includes('2027-03-10') && (await page.locator('tr', { hasText: '보고 기준이 바뀌었을 때' }).first().innerText()).includes('2027-03-14'));
      ok(A, '퀴즈 답·AI 원문 비표시 안내', await has(page, '퀴즈에서 고른 답, AI 대화·답변 원문'));
      const simCard = page.locator('.ad-card', { hasText: 'AI 팀장 시뮬레이션' }).first();
      const before = await simCard.locator('.ad-card__title').innerText();
      const scoreBefore = await page.locator('.ad-card', { hasText: 'AI 팀장 점수' }).innerText();
      await simCard.locator('tr', { hasText: '보고 기준이 바뀌었을 때' }).getByRole('button', { name: '수동 인정' }).click();
      const grant = dialog(page).getByRole('button', { name: '인정' });
      ok(A, '사유 "기타" + 메모 없음 → 인정 비활성', await grant.isDisabled());
      await dialog(page).getByLabel('기타 사유').fill('교육장 대면 실습으로 수행 (테스트)');
      await grant.click(); await sleep(200);
      const after = await simCard.locator('.ad-card__title').innerText();
      ok(A, '인정 → 토스트 + "✓ 수동 인정" 배지', (await toastText(page)).includes('수동 이수 인정을 기록했습니다') && (await simCard.getByText('✓ 수동 인정').count()) === 1);
      ok(A, '항목 충족 수 1/2 → 2/2', before.includes('1 / 2') && after.includes('2 / 2'), `${before} → ${after}`);
      ok(A, '전체 판정 → "이수 · 수동 인정 포함"', (await page.locator('.ad-head .ad-badge').first().innerText()) === '이수 · 수동 인정 포함');
      ok(A, '성취도(AI 점수) 변화 없음', (await page.locator('.ad-card', { hasText: 'AI 팀장 점수' }).innerText()) === scoreBefore);
      ok(A, '처리 이력에 사유와 함께 기록', (await page.locator('tbody tr', { hasText: '수동 이수 인정' }).first().innerText()).includes('교육장 대면 실습'));
      const s = await store(page);
      const auditRow = s.audit.find(a => a.action === '수동 이수 인정');
      ok(A, '감사 로그 기록 (대상은 내부 ID)', !!auditRow && auditRow.target.includes('garam-1-t012') && !auditRow.target.includes('GR27-'), auditRow && auditRow.target);
      // 다른 화면 반영
      await go(page, '/admin/cohorts/garam-1?tab=trainees');
      await page.getByPlaceholder('식별번호').fill('GR27-0012');
      ok(A, '교육생 목록에 "이수 · 수동 인정 포함" 반영', (await page.locator('tbody tr').innerText()).includes('이수 · 수동 인정 포함'));
      await go(page, '/admin/reports');
      const rep = await download(page, () => page.getByRole('button', { name: '⤓ CSV 다운로드' }).click());
      const line = rep.text.split(/\r\n/).find(l => l.startsWith('GR27-0012,'));
      ok(A, '이수 현황 CSV에 "Y(수동 인정)" 반영', !!line && line.startsWith('GR27-0012,Y,') && line.includes('Y(수동 인정)'), line);
      // 인정 취소 → 원래 판정
      await go(page, '/admin/cohorts/garam-1?tab=trainees');
      await page.getByPlaceholder('식별번호').fill('GR27-0012');
      await page.getByRole('link', { name: 'GR27-0012' }).click(); await settle(page);
      await page.getByRole('button', { name: '인정 취소' }).click(); await sleep(150);
      ok(A, '인정 취소 → 원래 판정(미이수)으로 복귀', (await page.locator('.ad-head .ad-badge').first().innerText()) === '미이수');
      // 기기 해제
      const devs = await page.locator('.ad-card', { hasText: '기기 1' }).count();
      await page.locator('.ad-card', { hasText: '기기 1' }).first().getByRole('button', { name: '해제' }).click();
      await dialog(page).getByRole('button', { name: '해제' }).click(); await sleep(150);
      ok(A, '기기 연결 해제', (await page.locator('.ad-card', { hasText: /기기 \d · 연결/ }).count()) === devs - (devs > 1 ? 0 : 1) || (await toastText(page)).includes('기기 연결을 해제했습니다'));
      const s2 = await store(page);
      const leaked = s2.audit.filter(a => /GR27-\d{4}/.test(a.target));
      ok(A, '감사 로그 전체에 식별번호 원문 없음 (RET-07)', leaked.length === 0, leaked.map(a => `${a.action}:${a.target}`).join(' | '));
      await page.getByRole('link', { name: '2027 상반기 신규 채용 1기' }).click(); await settle(page);
      ok(A, '상세 → 기수 링크로 교육생 탭 복귀', (await page.getByRole('tab', { selected: true }).innerText()) === '교육생');
    });

    A = '대시보드 반영';
    await step(A, '대시보드', async () => {
      await go(page, '/admin/dashboard');
      ok(A, '대시보드 표시 (식별형 기수 기본)', (await page.locator('.ad-kpi').count()) >= 3);
      await page.locator('select.ad-select').selectOption({ label: '청년 직장생활 체험 주간 (익명형)' }).catch(async () => {
        const opts = await page.locator('select.ad-select option').allInnerTexts();
        await page.locator('select.ad-select').selectOption({ label: opts.find(o => o.includes('체험 주간')) });
      });
      await sleep(200);
      ok(A, '익명형 기수 선택 시 "기기" 단위', (await page.locator('main').innerText()).includes('기기'));
      ok(A, 'SOS 지표 없음', !(await page.locator('main').innerText()).includes('SOS 이용'));
    });

    A = 'CSV';
    await step(A, '보고서 3종', async () => {
      await go(page, '/admin/reports');
      for (const [title, head] of [['이수 현황', '식별번호,이수,카드뉴스,퀴즈 1·2차,AI 팀장,체크리스트,마지막 학습'], ['성취도 집계', '구분,대상,지표 1,지표 2,지표 3,n'], ['이용 집계', '기능,이용 인원,참여 대비']]) {
        await page.getByRole('button', { name: new RegExp(title) }).click();
        const f = await download(page, () => page.getByRole('button', { name: '⤓ CSV 다운로드' }).click());
        const rows = f.text.split(/\r\n/);
        ok(A, `${title} CSV: UTF-8 BOM·한글 헤더·행 수`, f.bom && rows[0] === head && rows.length > 1 && !/[\uFFFD]|ì|ë/.test(f.text), `${path.basename(f.file)} ${rows.length - 1}행`);
        ok(A, `${title} CSV: 값 없음은 '–' (엑셀에 '- 로 보이는 칸 없음)`, !/(^|,)'-(,|\r|$)/m.test(f.text));
      }
      await page.getByRole('button', { name: /이수 현황/ }).click();
      const opts = await page.locator('select.ad-select option').allInnerTexts();
      await page.locator('select.ad-select').selectOption({ label: opts.find(o => o.includes('익명형')) });
      ok(A, '익명형 기수 이수 현황 → 다운로드 차단', (await page.getByRole('button', { name: '⤓ CSV 다운로드' }).isDisabled()) && (await has(page, '교육생별 이수 현황 보고서를 만들 수 없습니다')));
      await go(page, '/admin/settings');
      await page.getByRole('tab', { name: '감사 로그' }).click();
      ok(A, '다운로드마다 감사 로그 (3건 이상)', (await page.locator('tbody tr', { hasText: '보고서 다운로드' }).count()) >= 4);
    });

    A = '담당자·설정';
    await step(A, '담당자 초대·역할', async () => {
      await go(page, '/admin/staff');
      ok(A, '본인(유일한 관리자) 역할·해제 잠금', (await page.getByLabel('admin@garam.example 역할').isDisabled()) && (await page.locator('tr', { hasText: 'admin@garam.example' }).getByRole('button', { name: '권한 해제' }).isDisabled()));
      await page.getByRole('button', { name: '+ 담당자 초대' }).click();
      await dialog(page).getByLabel('이메일').fill('viewer@garam.example');
      await dialog(page).getByRole('button', { name: '초대 보내기' }).click();
      ok(A, '이미 담당자인 이메일 거절', await dialog(page).getByText('이미 이 기관의 담당자입니다.').isVisible());
      await dialog(page).getByLabel('이메일').fill('new@garam.example');
      await dialog(page).getByRole('button', { name: '초대 보내기' }).click(); await sleep(150);
      ok(A, '초대 → "초대 중" + 토스트', (await page.locator('tr', { hasText: 'new@garam.example' }).innerText()).includes('초대 중') && (await toastText(page)).includes('초대 메일'));
      await page.getByLabel('new@garam.example 역할').selectOption('org_admin'); await sleep(150);
      ok(A, '역할 변경 → 토스트', (await toastText(page)).includes('역할을 변경했습니다'));
      await page.locator('tr', { hasText: 'new@garam.example' }).getByRole('button', { name: '권한 해제' }).click();
      await dialog(page).getByRole('button', { name: '해제' }).click(); await sleep(150);
      ok(A, '권한 해제 → 목록에서 제거', (await page.locator('tr', { hasText: 'new@garam.example' }).count()) === 0);
      await go(page, '/admin/settings');
      ok(A, '기관 설정: 기관 정보 읽기 전용 + SOS 저장 안 함', (await has(page, '변경은 운영팀에 요청하세요')) && (await has(page, '이용 가능 · 저장 안 함')));
      await page.getByLabel('교육 종료 후 보존 기간 (개월)').fill('99');
      ok(A, '보존 기간 범위 밖 → 오류·저장 비활성', (await has(page, '1~60개월로 입력하세요.')) && (await page.getByRole('button', { name: '저장' }).isDisabled()));
    });
    await ctx.close();
  }

  // =====================================================================
  // 4) 기관 열람자: 읽기 전용
  // =====================================================================
  {
    const ctx = await newCtx(); const page = await ctx.newPage(); const A = '역할별 접근';
    await step(A, '열람자 읽기 전용', async () => {
      await login(page, 'viewer@garam.example');
      await go(page, '/admin/cohorts');
      ok(A, '열람자: "+ 기수 만들기" 없음', (await page.getByRole('link', { name: '+ 기수 만들기' }).count()) === 0);
      await go(page, '/admin/cohorts/garam-1');
      const tabs = await page.getByRole('tab').allInnerTexts();
      ok(A, '열람자: 기수 탭에 "설정" 없음', !tabs.includes('설정'), tabs.join(' | '));
      ok(A, '열람자: 보존 기한 변경 버튼 없음', (await page.getByRole('button', { name: '보존 기한 변경' }).count()) === 0);
      await page.getByRole('tab', { name: '참여 코드' }).click();
      ok(A, '열람자: 코드 발급·폐기·재개 없음, 복사는 가능', (await page.getByRole('button', { name: '+ 코드 발급' }).count()) === 0 && (await page.getByRole('button', { name: '폐기' }).count()) === 0 && (await page.getByRole('button', { name: '재개' }).count()) === 0 && (await page.getByRole('button', { name: '링크 복사' }).count()) > 0);
      await page.getByRole('tab', { name: '교육생' }).click();
      ok(A, '열람자: 업로드·추가·재발급·삭제 없음', (await page.getByRole('button', { name: 'CSV 업로드' }).count()) === 0 && (await page.getByRole('button', { name: '삭제' }).count()) === 0 && (await page.getByRole('button', { name: 'PIN 재발급' }).count()) === 0);
      await page.getByRole('link', { name: 'GR27-0012' }).click(); await settle(page);
      ok(A, '열람자: 교육생 상세 조회 가능, 수동 인정·기기 해제 없음', (await page.locator('.ad-head__title').innerText()) === 'GR27-0012' && (await page.getByRole('button', { name: '수동 인정' }).count()) === 0 && (await page.getByRole('button', { name: '해제' }).count()) === 0);
      await go(page, '/admin/reports');
      const f = await download(page, () => page.getByRole('button', { name: '⤓ CSV 다운로드' }).click());
      ok(A, '열람자: 보고서 다운로드 가능', f.bom);
      for (const p of ['/admin/platform', '/admin/platform/orgs', '/admin/platform/orgs/org-garam', '/admin/platform/content', '/admin/platform/audit', '/admin/staff', '/admin/cohorts/new']) {
        await go(page, p); ok(A, `열람자: ${p} → 403`, await has(page, FORBID));
      }
    });
    await ctx.close();
  }
  {
    const ctx = await newCtx(); const page = await ctx.newPage(); const A = '역할별 접근';
    await step(A, '누리군 관리자 기관 분리', async () => {
      await login(page, 'admin@nuri.example');
      for (const p of ['/admin/cohorts/garam-1', '/admin/cohorts/garam-1/trainees/garam-1-t012', '/admin/cohorts/garam-ev?tab=codes', '/admin/platform/orgs/org-garam']) {
        await go(page, p); ok(A, `누리 관리자: ${p} → 403`, await has(page, FORBID));
      }
      await go(page, '/admin/reports');
      const opts = await page.locator('select.ad-select option').allInnerTexts();
      ok(A, '누리 관리자: 보고서 범위에 자기 기수만', opts.length === 1 && opts[0].includes('2027 신규 공무원 과정'), opts.join(' | '));
      await go(page, '/admin/settings'); await page.getByRole('tab', { name: '감사 로그' }).click();
      ok(A, '누리 관리자: 감사 로그에 가람시 기록 없음', !(await page.locator('main').innerText()).includes('garam'));
    });
    await step(A, '운영자: 기관 미선택 시 기관 화면 안내', async () => {
      await login(page, 'ops@genz-demo.example');
      await go(page, '/admin/cohorts');
      ok(A, '운영자: 기관 콘솔 미선택 → "기관을 먼저 선택하세요"', await has(page, '기관을 먼저 선택하세요'));
    });
    await ctx.close();
  }

  // =====================================================================
  // 5) 2026-11-27 정책: 기수 상태 (예정 → 취소 / 진행 → 조기 종료)
  // =====================================================================
  {
    const ctx = await newCtx(); const page = await ctx.newPage(); const A = '기수 상태 정책';
    await login(page, 'admin@garam.example');
    let futureCode = '';
    await step(A, '상태별 버튼 노출', async () => {
      await go(page, '/admin/cohorts/garam-2?tab=settings');
      ok(A, '예정 기수: [교육 취소]만 있고 [조기 종료] 없음', (await page.getByRole('button', { name: '교육 취소' }).count()) === 1 && (await page.getByRole('button', { name: '조기 종료' }).count()) === 0);
      await go(page, '/admin/cohorts/garam-1?tab=settings');
      ok(A, '진행 기수: [조기 종료]만 있고 [교육 취소] 없음', (await page.getByRole('button', { name: '조기 종료' }).count()) === 1 && (await page.getByRole('button', { name: '교육 취소' }).count()) === 0);
      // 예정 기수에 코드 하나 발급해 둔다 (취소 후 비활성 확인용)
      await go(page, '/admin/cohorts/garam-2?tab=codes');
      await page.getByRole('button', { name: '+ 코드 발급' }).click();
      await dialog(page).getByRole('button', { name: '발급' }).click(); await sleep(200);
      futureCode = ((await toastText(page)).match(/[A-Z0-9]{4}-[A-Z0-9]{4}/) || [''])[0];
      ok(A, '예정 기수: 코드 발급 가능', !!futureCode, futureCode);
    });
    await step(A, '교육 취소 (예정 기수)', async () => {
      const before = (await store(page)).cohorts.find(c => c.id === 'garam-2');
      await go(page, '/admin/cohorts/garam-2?tab=settings');
      await page.getByRole('button', { name: '교육 취소' }).click();
      const msg = (await dialog(page).innerText()).replace(/\s+/g, ' ');
      const btn = dialog(page).getByRole('button', { name: '교육 취소' });
      ok(A, '취소 모달: 사유 없으면 버튼 비활성', await btn.isDisabled());
      ok(A, '취소 모달 문구: 상태·일정 유지·보존 기한·코드 비활성 수', /상태가 .취소.로 바뀝니다/.test(msg) && msg.includes('일정(2027-09-01 ~ 2027-09-26)') && msg.includes('보존 기한(2028-09-26)까지 그대로') && msg.includes('참여 코드 1개가 비활성화') && msg.includes('새 코드를 발급할 수 없습니다'), msg.slice(0, 160));
      await page.keyboard.press('Escape'); await sleep(150);
      ok(A, '취소 모달 ESC → 아무것도 바뀌지 않음', (await page.locator('.ad-head .ad-badge').first().innerText()) === '예정');
      await page.getByRole('button', { name: '교육 취소' }).click();
      await dialog(page).getByLabel('취소 사유').fill('채용 일정 연기 (테스트)');
      await dialog(page).getByRole('button', { name: '교육 취소' }).click(); await sleep(250);
      const after = (await store(page)).cohorts.find(c => c.id === 'garam-2');
      ok(A, '취소 → 상태 "취소" 즉시 + 토스트', (await page.locator('.ad-head .ad-badge').first().innerText()) === '취소' && (await toastText(page)).includes('교육을 취소했습니다'));
      ok(A, '일정·보존 기한·명단·이수 기준 그대로', after.startsOn === before.startsOn && after.endsOn === before.endsOn && after.retentionUntil === before.retentionUntil && JSON.stringify(after.rule) === JSON.stringify(before.rule) && (await store(page)).trainees.filter(t => t.cohortId === 'garam-2').length === 12);
      ok(A, '취소 일시·사유·처리자 저장', !!after.canceledAt && after.cancelReason === '채용 일정 연기 (테스트)' && after.canceledBy === 'admin@garam.example', `${after.canceledAt} · ${after.canceledBy}`);
      ok(A, '상단 안내에 취소 일시·사유·처리자', (await page.locator('.ad-callout--warn').first().innerText()).includes('채용 일정 연기') && (await page.locator('.ad-callout--warn').first().innerText()).includes(after.canceledAt));
      ok(A, '변경 이력 "교육 취소"', (await page.locator('tbody tr').first().innerText()).includes('교육 취소'));
      ok(A, '취소 후 [교육 취소]·[조기 종료] 둘 다 없음', (await page.getByRole('button', { name: '교육 취소' }).count()) === 0 && (await page.getByRole('button', { name: '조기 종료' }).count()) === 0);
      const edit = page.getByRole('button', { name: '편집' });
      ok(A, '취소 기수: 이수 기준 [편집] 비활성 + 이유 툴팁', (await edit.isDisabled()) && ((await edit.getAttribute('title')) || '').includes('취소된 기수'));
      await page.getByRole('tab', { name: '참여 코드' }).click();
      const crow = page.locator('tbody tr', { hasText: futureCode });
      ok(A, '취소 기수: 기존 코드 "비활성", 복사·QR·폐기 없음', (await crow.innerText()).includes('비활성') && (await crow.getByRole('button').count()) === 0);
      const issue = page.getByRole('button', { name: '+ 코드 발급' });
      ok(A, '취소 기수: 새 코드 발급 비활성 + 이유', (await issue.isDisabled()) && ((await issue.getAttribute('title')) || '').includes('취소된 기수') && (await has(page, '기존 참여 코드는 모두 비활성')));
      await page.getByRole('tab', { name: '교육생' }).click();
      ok(A, '취소 기수: CSV 업로드·직접 추가 비활성', (await page.getByRole('button', { name: 'CSV 업로드' }).isDisabled()) && (await page.getByRole('button', { name: '직접 추가' }).isDisabled()));
      ok(A, '취소 기수: PIN 재발급 비활성, 교육생 삭제는 가능', (await page.locator('tbody tr').first().getByRole('button', { name: 'PIN 재발급' }).isDisabled()) && (await page.locator('tbody tr').first().getByRole('button', { name: '삭제' }).isEnabled()));
      await page.locator('tbody tr').first().getByRole('link').click(); await settle(page);
      const ov = page.getByRole('button', { name: '수동 인정' }).first();
      ok(A, '취소 기수: 교육생 상세의 수동 인정 비활성', (await ov.count()) > 0 && (await ov.isDisabled()));
      await go(page, '/admin/cohorts/garam-2');
      ok(A, '취소 기수: 보존 기한 변경은 가능', await page.getByRole('button', { name: '보존 기한 변경' }).isEnabled());
      await go(page, '/join');
      await page.getByLabel('참여 코드').fill(futureCode); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(300);
      ok(A, '취소 기수 코드로 참여 → J-01', await has(page, '사용할 수 없는 코드입니다'));
      await go(page, '/admin/cohorts');
      ok(A, '기수 목록: "취소" 배지·필터', (await page.locator('tr', { hasText: '2027 하반기 신규 채용 2기' }).innerText()).includes('취소') && (await (async () => { await page.locator('.ad-chip', { hasText: '취소' }).click(); return (await page.locator('tbody tr').count()) === 1; })()));
      await page.reload(); await settle(page);
      ok(A, '새로고침 후에도 취소 유지', (await page.locator('tr', { hasText: '2027 하반기 신규 채용 2기' }).innerText()).includes('취소'));
      const audit = (await store(page)).audit.find(a => a.action === '교육 취소');
      ok(A, '감사 로그 "교육 취소" (대상 = 기수 ID)', !!audit && audit.target.startsWith('garam-2'), audit && audit.target);
    });
    await step(A, '조기 종료 (진행 기수)', async () => {
      await go(page, '/admin/cohorts/garam-1?tab=settings');
      await page.getByRole('button', { name: '조기 종료' }).click();
      const msg = (await dialog(page).innerText()).replace(/\s+/g, ' ');
      ok(A, '조기 종료 모달 문구: 즉시 종료·종료일 오늘·코드 2개 비활성', msg.includes('지금 바로 종료됩니다') && msg.includes('종료일이 오늘(2027-03-15)로 바뀝니다') && msg.includes('참여 코드 2개가 비활성화') && msg.includes('새 참여와 코드 발급이 막힙니다'), msg.slice(0, 160));
      await dialog(page).getByRole('button', { name: '조기 종료' }).click(); await sleep(250);
      const c = (await store(page)).cohorts.find(x => x.id === 'garam-1');
      ok(A, '조기 종료 → 상태 "종료" 즉시 (모달 문구와 일치)', (await page.locator('.ad-head .ad-badge').first().innerText()) === '종료' && c.endsOn === '2027-03-15' && !!c.endedEarlyAt, `${c.endsOn} · ${c.endedEarlyAt}`);
      ok(A, '시작일·보존 기한 그대로', c.startsOn === '2027-03-02' && c.retentionUntil === '2028-03-27');
      ok(A, '종료 후 [조기 종료]·[교육 취소] 없음 + "조기 종료됨" 표시', (await page.getByRole('button', { name: '조기 종료' }).count()) === 0 && (await page.getByRole('button', { name: '교육 취소' }).count()) === 0 && (await has(page, '조기 종료됨')));
      ok(A, '종료 기수: 이수 기준 [편집] 비활성', await page.getByRole('button', { name: '편집' }).isDisabled());
      await page.getByRole('tab', { name: '참여 코드' }).click();
      const rows = await page.locator('tbody tr').allInnerTexts();
      ok(A, '종료 기수: 사용 중·정지 코드 모두 "비활성"', rows.filter(r => /K7QM-4XRT|P2LD-9WCE/.test(r)).every(r => r.includes('비활성')) && !rows.some(r => r.includes('사용 중')), rows.map(r => r.replace(/\s+/g, ' ')).join(' / '));
      ok(A, '종료 기수: 새 코드 발급 비활성', await page.getByRole('button', { name: '+ 코드 발급' }).isDisabled());
      await page.getByRole('tab', { name: '교육생' }).click();
      ok(A, '종료 기수: 명단 등록 비활성, PIN 재발급은 가능', (await page.getByRole('button', { name: 'CSV 업로드' }).isDisabled()) && (await page.locator('tbody tr').first().getByRole('button', { name: 'PIN 재발급' }).isEnabled()));
      await page.getByPlaceholder('식별번호').fill('GR27-0012');
      await page.getByRole('link', { name: 'GR27-0012' }).click(); await settle(page);
      ok(A, '종료 기수: 수동 인정은 가능', await page.getByRole('button', { name: '수동 인정' }).first().isEnabled());
      for (const code of ['K7QM-4XRT', 'P2LD-9WCE']) {
        await go(page, '/join');
        await page.getByLabel('참여 코드').fill(code); await page.getByRole('button', { name: '참여하기' }).click(); await sleep(300);
        ok(A, `종료 기수 코드 ${code} → J-05`, await has(page, '교육 기간이 끝나 새로 참여할 수 없습니다'));
      }
      await go(page, '/admin/dashboard');
      ok(A, '종료 후 대시보드 정상 표시', (await page.locator('.ad-kpi').count()) >= 3);
    });
    await ctx.close();
  }

  // =====================================================================
  // 6) 2026-11-27 정책: 기관 정보 수정 (운영자만) · 관리자·열람자 조회
  // =====================================================================
  {
    const ctx = await newCtx(); const page = await ctx.newPage(); const A = '기관 정보 수정';
    const NEWNAME = '가람시 청년일자리지원센터 (수정)';
    await step(A, '운영자 수정', async () => {
      await login(page, 'ops@genz-demo.example');
      await go(page, '/admin/platform/orgs/org-garam');
      ok(A, '기본 정보에 기관 ID 표시', (await page.locator('.ad-card').first().innerText()).includes('org-garam'));
      ok(A, '변경 이력 초기 "없음"', await has(page, '아직 변경 이력이 없습니다'));
      await page.getByRole('button', { name: '기관 정보 수정' }).click();
      const save = dialog(page).getByRole('button', { name: '저장' });
      ok(A, '바꾼 것이 없으면 저장 비활성', await save.isDisabled());
      ok(A, '수정 항목은 기관명·계약 기간뿐 (유형·보존 없음)', (await dialog(page).locator('input, select').count()) === 3);
      await dialog(page).getByLabel('기관 이름').fill('  ');
      ok(A, '이름 비우면 오류 + 저장 비활성', (await dialog(page).getByText('기관 이름을 입력하세요.').isVisible()) && (await save.isDisabled()));
      await dialog(page).getByLabel('기관 이름').fill(NEWNAME);
      await dialog(page).getByLabel('계약 종료').fill('2026-12-31');
      ok(A, '계약 종료 < 시작 → 오류 + 저장 비활성', (await dialog(page).getByText('계약 종료일은 시작일 이후여야 합니다.').isVisible()) && (await save.isDisabled()));
      await dialog(page).getByLabel('계약 종료').fill('2028-06-30');
      await save.click(); await sleep(250);
      ok(A, '저장 → 제목 변경 + 토스트', (await page.locator('.ad-head__title').innerText()) === NEWNAME && (await toastText(page)).includes('기관 ID와 기수·학습 데이터는 그대로'));
      ok(A, '주소(기관 ID) 그대로', page.url().endsWith('/admin/platform/orgs/org-garam'));
      const hist = await page.locator('.ad-section', { hasText: '기관 정보 변경 이력' }).locator('tbody tr').first().innerText();
      ok(A, '변경 이력: 이전 → 이후 (기관명·계약 기간)', hist.includes('기관명 가람시 청년일자리센터 → ' + NEWNAME) && hist.includes('계약 기간 2027-01-01 ~ 2027-12-31 → 2027-01-01 ~ 2028-06-30') && hist.includes('ops@genz-demo.example'), hist.replace(/\s+/g, ' '));
      const s = await store(page);
      const o = s.orgs.find(x => x.id === 'org-garam');
      ok(A, '데이터: 같은 ID, 기수·교육생·담당자·코드 연결 유지', !!o && o.name === NEWNAME && s.cohorts.filter(c => c.orgId === 'org-garam').length === 3 && s.trainees.filter(t => t.cohortId.startsWith('garam-')).length === 100 && s.staff.filter(x => x.orgId === 'org-garam').length === 3);
      const a = s.audit.find(x => x.action === '기관 정보 수정');
      ok(A, '감사 로그: 대상 = 기관 ID, 이 기관 로그로 기록', !!a && a.orgId === 'org-garam' && a.target.startsWith('org-garam'), a && a.target);
      await go(page, '/admin/platform/orgs');
      ok(A, '기관 목록에 새 이름, 기수 수 그대로', (await page.locator('tr', { hasText: NEWNAME }).innerText()).includes('2028-06-30') && (await page.locator('tr', { hasText: NEWNAME }).locator('td').nth(4).innerText()) === '3');
      await page.getByRole('link', { name: NEWNAME }).click(); await settle(page);
      await page.getByRole('button', { name: '기관 콘솔 열기' }).click(); await page.waitForURL(/\/admin\/dashboard/); await settle(page);
      ok(A, '기관 콘솔: 새 이름 + 기존 기수 데이터 그대로', (await page.locator('.ad-gnb__org').innerText()) === NEWNAME && (await page.locator('select.ad-select option').allInnerTexts()).some(x => x.includes('2027 상반기 신규 채용 1기')));
    });
    await step(A, '기관 관리자·열람자는 조회만', async () => {
      await login(page, 'admin@garam.example'); // 같은 탭 = 같은 데모 데이터
      await go(page, '/admin/settings');
      const info = await page.locator('.ad-section', { hasText: '기관 정보' }).innerText();
      ok(A, '기관 관리자: 바뀐 기관명·계약 기간 조회', info.includes(NEWNAME) && info.includes('2027-01-01 ~ 2028-06-30') && info.includes('변경은 운영팀에 요청하세요'));
      ok(A, '기관 관리자: 기관 정보 수정 버튼·입력 없음', (await page.getByRole('button', { name: '기관 정보 수정' }).count()) === 0 && (await page.locator('.ad-section', { hasText: '기관 정보' }).locator('input').count()) === 0);
      await page.getByRole('tab', { name: '감사 로그' }).click();
      ok(A, '기관 관리자: 감사 로그에 "기관 정보 수정" (운영팀)', (await page.locator('tbody tr', { hasText: '기관 정보 수정' }).first().innerText()).includes('운영팀'));
      await go(page, '/admin/platform/orgs/org-garam');
      ok(A, '기관 관리자: 기관 상세(수정 화면) → 403', await has(page, FORBID));
      await login(page, 'viewer@garam.example');
      const menu = (await page.locator('.ad-nav__link').allInnerTexts()).map(x => x.trim());
      ok(A, '열람자 메뉴: 대시보드·기수·보고서·기관 정보', menu.join('|') === '교육현황|교육과정 관리|교육 성과 보고서|기관 정보', menu.join(' | '));
      await nav(page, '기관 정보');
      ok(A, '열람자: 기관 정보 조회 (바뀐 이름)', (await page.locator('.ad-head__title').innerText()) === '기관 정보' && (await page.locator('main').innerText()).includes(NEWNAME));
      ok(A, '열람자: 탭·감사 로그·보존 설정·수정 없음', (await page.getByRole('tab').count()) === 0 && (await page.locator('main input').count()) === 0 && (await page.locator('main button').count()) === 0);
      await go(page, '/admin/platform/orgs/org-garam');
      ok(A, '열람자: 기관 상세(수정 화면) → 403', await has(page, FORBID));
    });
    await ctx.close();
  }

  ok('공통', '브라우저 JS 오류 없음', jsErrors.length === 0, jsErrors.slice(0, 6).join(' || '));
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'admin-flows-result.json'), JSON.stringify(results, null, 2));
  const fail = results.filter(r => r.pass === false).length, skip = results.filter(r => r.pass === null).length;
  console.log(`\nSUMMARY pass=${results.length - fail - skip} fail=${fail} skip=${skip}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

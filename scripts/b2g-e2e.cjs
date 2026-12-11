// B2G 프로토타입 브라우저 점검 (Edge + playwright-core).
// 사용: (빌드 후 next start -p 3100 실행 상태에서) node scripts/b2g-e2e.cjs http://localhost:3100 <스크린샷폴더>
// playwright-core 는 프로젝트에 설치하지 않았다 → NODE_PATH 로 다른 폴더의 node_modules 를 지정하거나 npm i -D playwright 후 사용
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require('playwright-core');
const path = require('path');
const BASE = process.argv[2] || 'http://localhost:3100';
const SHOTS = process.argv[3] || __dirname;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const FORBID = '이 화면을 볼 수 없습니다';

async function login(page, email) {
  await page.goto(`${BASE}/admin/login`);
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill('demo1234');
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByLabel('인증 코드').fill('123456');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL(u => !u.pathname.startsWith('/admin/login') && u.pathname !== '/admin', { timeout: 15000 });
}
async function navLabels(page) { return (await page.locator('.ad-nav__link').allInnerTexts()).map(s => s.trim()); }
async function visit(page, p) { await page.goto(`${BASE}${p}`); await page.waitForLoadState('networkidle'); await page.waitForTimeout(300); }
async function hasText(page, t) { return (await page.getByText(t).count()) > 0; }

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const errors = [];
  const newCtx = async (vp = { width: 1280, height: 800 }) => {
    const ctx = await browser.newContext({ viewport: vp, locale: 'ko-KR' });
    ctx.on('page', p => {
      p.on('pageerror', e => errors.push(`${p.url()} :: ${e.message}`));
    });
    return ctx;
  };

  // ---------- 인트로 ----------
  for (const vp of [{ width: 1280, height: 800 }, { width: 360, height: 740 }]) {
    const ctx = await newCtx(vp); const page = await ctx.newPage();
    await page.goto(`${BASE}/intro/index.html`); await page.waitForTimeout(1500);
    const tag = `인트로 ${vp.width}px`;
    const org = page.locator('.entry-org'), adm = page.locator('#entryAdmin');
    ok(`${tag}: 버튼·링크 표시`, (await org.isVisible()) && (await adm.isVisible()));
    const bo = await org.boundingBox(), ba = await adm.boundingBox();
    const inView = b => b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height;
    ok(`${tag}: 화면 안에 위치`, inView(bo) && inView(ba), `org=${JSON.stringify(bo)} admin=${JSON.stringify(ba)}`);
    const overlap = bo && ba && !(bo.x + bo.width < ba.x || ba.x + ba.width < bo.x || bo.y + bo.height < ba.y || ba.y + ba.height < bo.y);
    ok(`${tag}: 두 요소 겹치지 않음`, !overlap);
    // 클릭 가능 여부: 요소 중심의 최상단 요소가 자기 자신인지
    const topIsSelf = async (sel) => page.evaluate(s => { const el = document.querySelector(s); const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (t === el || el.contains(t)); }, sel);
    ok(`${tag}: 버튼이 최상단(클릭 가능)`, (await topIsSelf('.entry-org')) && (await topIsSelf('#entryAdmin')));
    await page.screenshot({ path: path.join(SHOTS, `intro-${vp.width}.png`) });
    // 스크롤하면 사라지는지
    await page.mouse.wheel(0, 1500); await page.waitForTimeout(1200);
    const op = await page.evaluate(() => [getComputedStyle(document.getElementById('entry')).opacity, getComputedStyle(document.getElementById('entryAdmin')).opacity]);
    ok(`${tag}: 스크롤 후 흐려짐`, op.every(o => parseFloat(o) < 0.5), `opacity=${op.join(',')}`);
    if (vp.width === 1280) {
      // 11-28: 페이지 이동 대신 첫 화면 가운데 반투명 패널(iframe ?embed=1)로 연다. 링크 주소(href)는 그대로라 새 탭에서는 단독 화면
      const panelSrc = async () => { await page.waitForSelector('#entryFrame.is-ready', { timeout: 15000 }).catch(() => {}); return page.evaluate(() => document.getElementById('entryFrame').contentWindow.location.pathname); };
      await page.goto(`${BASE}/intro/index.html`); await page.waitForTimeout(1200);
      await page.locator('.entry-org').click();
      ok('인트로: 교육 코드 버튼 → 패널 안 /join', (await panelSrc()) === '/join' && page.url().includes('/intro/'), page.url());
      ok('인트로: 링크 주소는 /join (새 탭용)', (await page.locator('.entry-org').getAttribute('href')) === '/join');
      await page.goto(`${BASE}/intro/index.html`); await page.waitForTimeout(1200);
      await page.locator('#entryAdmin').click();
      ok('인트로: 관리자 모드 → 패널 안 /admin/login', (await panelSrc()) === '/admin/login' && page.url().includes('/intro/'), page.url());
      ok('인트로: 링크 주소는 /admin/login (새 탭용)', (await page.locator('#entryAdmin').getAttribute('href')) === '/admin/login');
    }
    await ctx.close();
  }

  // ---------- 참여 ----------
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    const codeInput = () => page.getByLabel('참여 코드');
    const tryCode = async (c) => { await visit(page, '/join'); await codeInput().fill(c); await page.getByRole('button', { name: '참여하기' }).click(); await page.waitForTimeout(300); };
    await tryCode('P2LD-9WCE'); ok('참여: 정지 코드 → J02', await hasText(page, '지금은 이 코드로 참여할 수 없습니다'));
    await tryCode('X4VB-7YQE'); ok('참여: 만료 코드 → J01', await hasText(page, '사용할 수 없는 코드입니다'));
    await tryCode('ZZZZ-ZZZZ'); ok('참여: 없는 코드 → J01(같은 문구)', await hasText(page, '사용할 수 없는 코드입니다'));

    // 식별형 + PIN 5회 잠금
    await tryCode('K7QM-4XRT');
    ok('참여: 식별형 코드 → 식별번호 단계', await page.getByLabel('식별번호').isVisible());
    await page.getByLabel('식별번호').fill('GR27-0012');
    let lastMsg = '';
    for (let i = 1; i <= 5; i++) {
      await page.getByLabel('PIN (숫자 6자리)').fill('000000');
      await page.getByRole('button', { name: '확인', exact: true }).click(); await page.waitForTimeout(150);
      lastMsg = await page.locator('.jn-err').innerText().catch(() => '');
    }
    ok('참여: 틀린 PIN 5회 → 잠금', lastMsg.includes('15분'), lastMsg);
    await page.getByLabel('PIN (숫자 6자리)').fill('482913');
    await page.getByRole('button', { name: '확인', exact: true }).click(); await page.waitForTimeout(150);
    ok('참여: 잠금 후 맞는 PIN도 거부', (await page.locator('.jn-err').innerText().catch(() => '')).includes('15분'));

    // 새 탭 상태로 정상 식별형
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
    await tryCode('K7QM-4XRT');
    await page.getByLabel('식별번호').fill('GR27-0012');
    await page.getByLabel('PIN (숫자 6자리)').fill('482913');
    await page.getByRole('button', { name: '확인', exact: true }).click(); await page.waitForTimeout(300);
    ok('참여: 식별형 정상 PIN → 공유 범위 확인', await hasText(page, '시작 전에 확인해 주세요'));
    const startBtn = page.getByRole('button', { name: '시작하기' });
    ok('참여: 동의 전 시작 버튼 비활성', await startBtn.isDisabled());
    await page.getByLabel('위 내용을 확인했습니다').check(); await startBtn.click(); await page.waitForTimeout(300);
    ok('참여: 식별형 입장 완료', await hasText(page, '입장 준비가 끝났어요'));
    const space = await page.evaluate(() => localStorage.getItem('genz.demo.space.v1'));
    ok('참여: localStorage 저장', !!space && space.includes('GR27-0012'));
    await tryCode('K7QM-4XRT'); ok('참여: 재진입 → 이미 참여 중', await hasText(page, '이미 참여 중인 교육입니다'));

    // 익명형
    await page.evaluate(() => { localStorage.clear(); });
    await tryCode('H3PN-6KWD');
    ok('참여: 익명형 → 바로 공유 범위 확인', await hasText(page, '시작 전에 확인해 주세요'));
    await page.getByLabel('위 내용을 확인했습니다').check(); await page.getByRole('button', { name: '시작하기' }).click(); await page.waitForTimeout(300);
    ok('참여: 익명형 입장 완료', await hasText(page, '입장 준비가 끝났어요'));

    // 링크형 /join/[code] (async params)
    await page.evaluate(() => { localStorage.clear(); });
    await visit(page, '/join/K7QM4XRT');
    ok('참여: /join/K7QM4XRT 링크 → 식별번호 단계 자동 진입', await page.getByLabel('식별번호').isVisible().catch(() => false));
    await ctx.close();
  }

  // ---------- 관리자: 미로그인 가드 ----------
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    for (const p of ['/admin', '/admin/dashboard', '/admin/cohorts/garam-1', '/admin/platform']) {
      await visit(page, p); await page.waitForURL(/\/admin\/login/, { timeout: 8000 }).catch(() => {});
      ok(`가드: 미로그인 ${p} → 로그인`, page.url().includes('/admin/login'), page.url());
    }
    // 잘못된 비밀번호 / MFA
    await page.getByLabel('이메일').fill('admin@garam.example'); await page.getByLabel('비밀번호').fill('wrong');
    await page.getByRole('button', { name: '다음' }).click(); await page.waitForTimeout(200);
    ok('로그인: 틀린 비밀번호 문구', await hasText(page, '이메일 또는 비밀번호가 올바르지 않습니다'));
    await page.getByLabel('비밀번호').fill('demo1234'); await page.getByRole('button', { name: '다음' }).click();
    await page.getByLabel('인증 코드').fill('000000'); await page.getByRole('button', { name: '로그인', exact: true }).click(); await page.waitForTimeout(200);
    ok('로그인: 틀린 MFA 문구', await hasText(page, '인증 코드가 올바르지 않습니다'));
    await ctx.close();
  }

  // ---------- 역할별 ----------
  const roles = [
    { email: 'ops@genz-demo.example', name: '플랫폼 운영자' },
    { email: 'admin@garam.example', name: '가람 관리자' },
    { email: 'viewer@garam.example', name: '가람 열람자' },
    { email: 'admin@nuri.example', name: '누리 관리자' },
  ];
  for (const r of roles) {
    const ctx = await newCtx(); const page = await ctx.newPage();
    try {
      await login(page, r.email);
      const first = new URL(page.url()).pathname;
      ok(`${r.name}: 로그인 → 첫 화면`, true, first);
      ok(`${r.name}: 메뉴`, true, (await navLabels(page)).join(' | '));
      await page.screenshot({ path: path.join(SHOTS, `admin-${r.email.split('@')[0]}-${r.email.split('@')[1].split('.')[0]}.png`), fullPage: true });

      if (r.email.startsWith('viewer')) {
        for (const p of ['/admin/staff', '/admin/cohorts/new']) { await visit(page, p); ok(`열람자: ${p} → 403`, await hasText(page, FORBID)); }
        await visit(page, '/admin/settings'); // 2026-11-27 정책: 열람자는 기관 정보 조회만
        ok('열람자: /admin/settings → 기관 정보 읽기 전용 (감사 로그 탭 없음)', !(await hasText(page, FORBID)) && (await page.locator('.ad-head__title').innerText()) === '기관 정보' && (await page.getByRole('tab').count()) === 0);
        await visit(page, '/admin/cohorts/garam-1');
        ok('열람자: 자기 기관 기수는 열림', !(await hasText(page, FORBID)));
      }
      if (r.email === 'admin@nuri.example') {
        await visit(page, '/admin/cohorts/garam-1'); ok('누리: 가람 기수 직접 접근 → 403', await hasText(page, FORBID));
        await visit(page, '/admin/cohorts'); ok('누리: 기수 목록에 가람 기수 없음', !(await hasText(page, '2027 상반기 신규 채용 1기')));
      }
      if (r.email === 'admin@garam.example') {
        await visit(page, '/admin/platform'); ok('가람 관리자: /admin/platform → 403', await hasText(page, FORBID));
        for (const p of ['/admin/dashboard', '/admin/cohorts', '/admin/cohorts/garam-1', '/admin/reports', '/admin/staff', '/admin/settings', '/admin/cohorts/new']) {
          await visit(page, p); ok(`가람 관리자: ${p} 열림`, !(await hasText(page, FORBID)));
        }
        // 교육생 상세 (중첩 동적 경로)
        await visit(page, '/admin/cohorts/garam-1');
        const tabs = await page.getByRole('tab').allInnerTexts().catch(() => []);
        ok('가람 관리자: 기수 상세 탭', tabs.length > 0, tabs.join(' | '));
        // 새로고침 후 세션 유지
        await page.reload(); await page.waitForLoadState('networkidle');
        ok('가람 관리자: 새로고침 후 로그인 유지', !page.url().includes('/admin/login'));
      }
      if (r.email.startsWith('ops')) {
        for (const p of ['/admin/platform', '/admin/platform/orgs', '/admin/platform/content', '/admin/platform/audit']) { await visit(page, p); ok(`운영자: ${p} 열림`, !(await hasText(page, FORBID))); }
      }
      // 로그아웃
      await page.getByRole('button', { name: '로그아웃' }).click(); await page.waitForURL(/\/admin\/login|\/intro/, { timeout: 8000 }).catch(() => {});
      ok(`${r.name}: 로그아웃`, /\/admin\/login|\/intro/.test(page.url()), page.url());
      await visit(page, '/admin/dashboard'); await page.waitForURL(/\/admin\/login/, { timeout: 8000 }).catch(() => {});
      ok(`${r.name}: 로그아웃 후 재접근 차단`, page.url().includes('/admin/login'));
    } catch (e) { ok(`${r.name}: 시나리오 실행`, false, e.message.split('\n')[0]); }
    await ctx.close();
  }

  ok('브라우저 JS 오류 없음', errors.length === 0, errors.slice(0, 8).join(' || '));
  await browser.close();
  const fail = results.filter(r => !r.pass).length;
  console.log(`\nSUMMARY pass=${results.length - fail} fail=${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

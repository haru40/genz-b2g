// 기존 B2C 인트로가 원본과 같은지 비교 (스크롤 위치별 애니메이션 상태 + 화면 픽셀).
// 원본 genz-project/public 을 읽기 전용 정적 서버로 띄우고, 프로토타입(next start)과 같은 위치에서 비교한다.
// 사용: node scripts/b2g-intro-compare.cjs <프로토타입 URL> <원본 public 폴더> <출력 폴더>
// 프로토타입에만 있는 #entry·#entryAdmin(기관 진입 버튼·링크)은 비교에서 뺀다. 첫 화면 SCROLL 안내 숨김(12-10)도 [바로 들어가기] 뒤 상태로 맞춰 뺀다.
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require('playwright-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PROTO = process.argv[2] || 'http://localhost:3100';
const ORIG_DIR = process.argv[3] || path.resolve(__dirname, '..', '..', 'genz-project', 'public');
const OUT = process.argv[4] || __dirname;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webp': 'image/webp' };

function serve(root, port) {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const p = path.normalize(path.join(root, decodeURIComponent(req.url.split('?')[0])));
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    }).listen(port, '127.0.0.1', () => res(s));
  });
}

// 시간 기반 효과를 같은 값으로 고정 (두 페이지가 같은 프레임을 그리도록) + CSS 애니메이션 정지
const FREEZE = `(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(() => cb(1000)); })();`;
const NO_ANIM = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} #entry,#entryAdmin{display:none!important}';

async function state(page) {
  return page.evaluate(() => [...document.querySelectorAll('body *')]
    .filter(el => !el.closest('#entry,#entryAdmin') && el.getAttribute('style'))
    .map(el => `${el.tagName}#${el.id}.${[...el.classList].join('.')}|${el.getAttribute('style')}`));
}
async function settleState(page) {
  let prev = '', same = 0;
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(120); const s = JSON.stringify(await state(page)); same = s === prev ? same + 1 : 0; prev = s; if (same >= 3) return true; }
  return false;
}
async function scrollTo(page, r) {
  await page.evaluate(r => { const intro = document.getElementById('intro') || document.querySelector('.intro'); const stage = document.querySelector('.stage'); const d = intro.offsetHeight - stage.offsetHeight; window.scrollTo(0, intro.offsetTop + r * d); }, r);
}

(async () => {
  const server = await serve(path.resolve(ORIG_DIR), 3200);
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const rows = []; let fails = 0;
  for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const pages = {};
    for (const [k, url] of [['orig', 'http://127.0.0.1:3200/intro/index.html'], ['proto', `${PROTO}/intro/index.html`]]) {
      const ctx = await browser.newContext({ viewport: vp, locale: 'ko-KR' });
      await ctx.addInitScript(FREEZE);
      const p = await ctx.newPage();
      p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
      await p.goto(url); await p.addStyleTag({ content: NO_ANIM });
      // 프로토타입 첫 화면은 SCROLL 안내를 [바로 들어가기] 뒤에 보여 준다 (12-10) → 누른 뒤 상태로 원본과 비교
      await p.evaluate(() => document.documentElement.classList.add('entry-skip'));
      await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(1500);
      pages[k] = p;
    }
    const cmp = await browser.newPage();
    for (const r of [0, 0.01, 0.03, 0.06, 0.1, 0.2, 0.3, 0.45, 0.6, 0.6856, 0.75, 0.82, 0.9, 0.96, 1]) {
      for (const p of Object.values(pages)) await scrollTo(p, r);
      const conv = await Promise.all(Object.values(pages).map(settleState));
      const [a, b] = [await state(pages.orig), await state(pages.proto)];
      const diffs = a.filter(x => !b.includes(x)).concat(b.filter(x => !a.includes(x)));
      const shots = await Promise.all(['orig', 'proto'].map(async k => (await pages[k].screenshot()).toString('base64')));
      if ([0, 0.3, 0.6856, 0.9].includes(r)) shots.forEach((s, i) => fs.writeFileSync(path.join(OUT, `intro-${vp.width}-${String(r).replace('.', '_')}-${i ? 'proto' : 'orig'}.png`), Buffer.from(s, 'base64')));
      const px = await cmp.evaluate(async ([s1, s2]) => {
        const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + src; });
        const [i1, i2] = await Promise.all([load(s1), load(s2)]);
        const c = document.createElement('canvas'); c.width = i1.width; c.height = i1.height; const g = c.getContext('2d');
        g.drawImage(i1, 0, 0); const d1 = g.getImageData(0, 0, c.width, c.height).data;
        g.clearRect(0, 0, c.width, c.height); g.drawImage(i2, 0, 0); const d2 = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let k = 0; k < d1.length; k += 4) if (Math.abs(d1[k] - d2[k]) + Math.abs(d1[k + 1] - d2[k + 1]) + Math.abs(d1[k + 2] - d2[k + 2]) > 24) n++;
        return n / (d1.length / 4);
      }, shots);
      const pass = conv.every(Boolean) && diffs.length === 0 && px < 0.002;
      if (!pass) fails++;
      const line = `${pass ? 'PASS' : 'FAIL'}  ${vp.width}px r=${r}  상태차이=${diffs.length}  픽셀차이=${(px * 100).toFixed(3)}%  수렴=${conv.join('/')}`;
      console.log(line); if (diffs.length) console.log('   ', diffs.slice(0, 4).join('\n    '));
      rows.push(line);
    }
    for (const [k, p] of Object.entries(pages)) { if (p.errors.length) console.log(`  JS 오류(${k} ${vp.width}px): ${p.errors.slice(0, 3).join(' | ')}`); await p.context().close(); }
    await cmp.close();
  }
  await browser.close(); server.close();
  console.log(`\nSUMMARY fail=${fails} / ${rows.length}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

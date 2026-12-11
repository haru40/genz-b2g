/* =========================================================
   B2G 프로토타입 (11-28): 첫 화면 통합 진입
   1) [바로 들어가기] — 일반 B2C. 진입 버튼·"관리자 모드"가 사라지고 제목 아래에 SCROLL 안내가 나타난다 (첫 화면에는 SCROLL 안내 없음).
      이후는 기존 인트로처럼 직접 스크롤 (12-10 사용자 결정 — 사무실까지 자동 재생하지 않음). 새로고침하면 버튼이 다시 보인다.
      교육생 패널에서 입장해도 같은 상태가 된다.
   2) [교육 코드로 참여]·[관리자 모드] — 페이지를 옮기지 않고 첫 화면 가운데 반투명 패널에 /join·/admin/login 을 띄운다.
      - 패널 안 화면은 ?embed=1 모드(src/lib/demo/embed.ts): 높이·준비·닫기·입장을 메시지로 알려 온다.
      - 관리자 로그인에 성공하면 패널 안 화면이 최상위 창을 관리자 콘솔로 옮긴다.
      - 새 탭 열기(Ctrl/⌘·가운데 클릭)는 기존처럼 단독 화면으로 열린다.
   ========================================================= */
(() => {
  const btn = document.getElementById('entryGo');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 1) 바로 들어가기: 진입 요소 숨김 + SCROLL 안내 표시 (intro.css html.entry-skip) ----------
  // 전환 효과는 바뀌는 동안만 켠다 (평소 스크롤 연출에 지연이 생기지 않게)
  let skipTimer = 0;
  function skip() {
    const root = document.documentElement;
    clearTimeout(skipTimer); root.classList.add('entry-anim', 'entry-skip');
    skipTimer = setTimeout(() => root.classList.remove('entry-anim'), 400);
  }
  if (btn) btn.addEventListener('click', skip);

  // ---------- 2) 첫 화면 가운데 반투명 패널 ----------
  const modal = document.getElementById('entryModal');
  if (!modal) return;
  const panel = modal.querySelector('.entry-modal__panel'), frame = document.getElementById('entryFrame');
  const closeBtn = modal.querySelector('.entry-modal__close');
  const KINDS = {
    join: { url: '/join?embed=1', label: '기관 교육 참여' },
    admin: { url: '/admin/login?embed=1', label: '관리자 로그인' },
  };
  let opener = null, readyTimer = 0, hideTimer = 0, animTimer = 0;

  // 패널이 열려 있는 동안 뒤 화면은 포커스·클릭·스크롤 불가.
  // overflow:hidden 은 쓰지 않는다 — 스크롤바가 사라지며 화면 폭이 바뀌어 바다·제목이 옆으로 밀리므로 (11-28 사용자 지적).
  // 대신 휠·터치·스크롤 키를 막고, 스크롤바를 끌어도 제자리로 되돌린다.
  const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
  let lockY = 0;
  const blockEvt = e => e.preventDefault();
  const blockKey = e => { if (SCROLL_KEYS.includes(e.key) && !e.target.closest?.('button, input, textarea, select')) e.preventDefault(); };
  const holdY = () => { if (scrollY !== lockY) scrollTo(0, lockY); };
  const setBackground = off => {
    [...document.body.children].forEach(el => { if (el !== modal && el.tagName !== 'SCRIPT') el.inert = off; });
    if (off) {
      lockY = scrollY;
      addEventListener('wheel', blockEvt, { passive: false }); addEventListener('touchmove', blockEvt, { passive: false });
      addEventListener('keydown', blockKey); addEventListener('scroll', holdY);
    } else {
      removeEventListener('wheel', blockEvt); removeEventListener('touchmove', blockEvt);
      removeEventListener('keydown', blockKey); removeEventListener('scroll', holdY);
    }
    // 첫 화면 제목·버튼 숨김 (intro.css). 전환 효과는 열고 닫는 동안만 켠다 (평소 스크롤 연출에 지연이 생기지 않게)
    const root = document.documentElement;
    clearTimeout(animTimer); root.classList.add('entry-anim'); root.classList.toggle('entry-open', off);
    animTimer = setTimeout(() => root.classList.remove('entry-anim'), 400);
  };
  const showFrame = (focus = true) => {
    clearTimeout(readyTimer);
    frame.classList.add('is-ready'); modal.classList.add('is-ready'); // 높이가 맞춰진 뒤 제자리에서 표시 (intro.css)
    if (focus) try { frame.focus(); frame.contentDocument?.querySelector('input:not([type=hidden]), button')?.focus(); } catch { /* 무시 */ }
  };

  function open(kind, from) {
    const k = KINDS[kind]; if (!k) return;
    clearTimeout(hideTimer);
    opener = from || null;
    panel.setAttribute('aria-label', k.label); frame.title = k.label;
    frame.classList.remove('is-ready'); modal.classList.remove('is-ready'); frame.style.height = '';
    frame.src = k.url;
    modal.hidden = false; setBackground(true);
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('is-open')));
    readyTimer = setTimeout(() => showFrame(false), 10000); // 준비 알림이 안 오더라도 보이게 (그 전까지 "불러오는 중")
  }

  function close() {
    if (modal.hidden) return;
    clearTimeout(readyTimer);
    modal.classList.remove('is-open'); setBackground(false);
    hideTimer = setTimeout(() => { modal.hidden = true; frame.src = 'about:blank'; frame.classList.remove('is-ready'); modal.classList.remove('is-ready'); }, reduce ? 0 : 300);
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }

  modal.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', close));
  modal.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    // 포커스 가두기: 닫기 버튼 ↔ 패널 안 화면
    if (e.key === 'Tab' && document.activeElement === closeBtn) { e.preventDefault(); frame.focus(); }
  });

  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data || e.data.source !== 'genz-embed') return;
    const d = e.data;
    if (d.type === 'size' && d.height > 0) frame.style.height = d.height + 'px';
    else if (d.type === 'ready') showFrame();
    else if (d.type === 'close') close();
    else if (d.type === 'enter') { close(); skip(); } // 기관 학습 공간 입장 → 바로 들어가기와 같은 첫 화면 (기관 공간 분리는 미구현)
  });

  const bind = (el, kind) => el && el.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // 새 탭 등은 기존 링크대로
    e.preventDefault(); open(kind, el);
  });
  bind(document.querySelector('.entry-org'), 'join');
  bind(document.getElementById('entryAdmin'), 'admin');
})();

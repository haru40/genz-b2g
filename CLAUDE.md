@AGENTS.md

# 젠지표류기 B2G 관리자 프로토타입 — 작업 규칙

**세션을 시작하면 먼저 `HANDOFF.md`를 읽는다.** 현재 상태, 실행 방법(포터블 Node), 데모 계정, 검증 결과가 정리돼 있다. 포트폴리오 원자료는 `PORTFOLIO.md`.

## 지금 단계 (2026-12-11 개발 종료)
- **프로토타입 개발은 12-11에 종료했다.** 포트폴리오 제작이 우선이다. 추가 기능 개발 · 사용자 테스트 · 실제 DB 연동 · GitHub 업로드는 하지 않는다 (README §9 #18).
- 코드 · 디자인을 바꾸지 않는다. 문제를 발견하면 목록으로 보고하고 사용자 확인 후에만 고친다. 해석이 갈리면 먼저 묻는다.
- 확정 정책은 `docs/b2g/README.md` §2 · §9 (정책 **v6** + 화면 확정 #15~#18). 기획 문서는 12-11에 현재 구현 기준으로 최신화했다. 문서를 바꾸면 README §9 + 관련 문서 + 원본 `genz-project/docs/b2g`를 함께 갱신한다.

## 이 폴더는 무엇인가
- 기존 서비스 `genz-project`를 복사한 **B2G 확장 프로토타입**이다. 운영 서비스와 분리되어 있다. `.git` 없음.
- 위치: USB `<USB>\haru\zenz\genz-b2g-prototype` (드라이브 문자는 PC마다 다름: 11-28 `E:`, 12-10 `D:`)
- 포터블 Node·점검 도구: USB `<USB>\haru\zenz\_tools` (프로젝트 밖). 실행법은 `HANDOFF.md` §3·§4
- 포트폴리오 캡처: USB `<USB>\haru\zenz\portfolio\assets\b2g\` (`screens/` 최종, `before-after/` 실제 이전 캡처만 — 이전 화면을 만들어 내지 않는다)
- 기획 문서: `docs/b2g/` (README → 60-admin-wireframe → 70-portfolio-screens 순서로 읽기). `PROTOTYPE.md`는 11-25 기준이라 실행·시나리오는 `HANDOFF.md`가 최신.
- 기존 서비스 개선 사항은 `docs/b2c-backlog.md` — B2G 작업과 섞지 않는다.

## 지켜야 할 것
- **운영 코드·운영 DB·운영 브랜치·배포 사이트를 바꾸지 않는다.** 원본 `genz-project` 폴더의 코드는 건드리지 않는다 (원본에서 `npm run dev`도 실행하지 않는다 — 원본에는 운영 `.env.local`이 있다).
- **`.env.local`을 이 폴더에 만들지 않는다.** 실행할 때는 터미널 프로세스에만 접속 불가 더미 값을 준다: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:59999`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=dummy-local-key` (없으면 기존 `src/lib/supabase.ts`가 빌드·실행 오류).
- 서버는 **운영 빌드 권장**: `npm run build` 후 `npx next start -p 3000 -H 127.0.0.1`. 개발 서버(`npx next dev -p 3000 -H 127.0.0.1`)는 교육생 상세 경로를 404로 응답하는 Turbopack 문제가 있다. `-H 127.0.0.1`로 같은 네트워크의 다른 PC에서 접속되지 않게.
- 관리자·참여 화면은 `src/lib/demo/`의 **가상 데이터**만 쓴다. 실제 기관명·개인정보를 넣지 않는다 (예시 도메인은 `.example`).
- 인트로(`public/intro/`)는 스크롤 스토리·디자인·애니메이션을 유지한다. B2G 추가분은 첫 화면 진입 요소뿐이다: [교육 코드로 참여] [바로 들어가기] 버튼, "관리자 모드" 링크, 가운데 반투명 패널(`#entryModal`), `js/entry.js`, 그리고 SCROLL 안내(`#hint`)를 [바로 들어가기]·교육생 입장 뒤에만 보이는 규칙(`html.entry-skip`, 12-10). 그 밖의 인트로 변경은 사용자 확인 후에 하고, 바꿨다면 `scripts/b2g-intro-compare.cjs`로 원본과 비교한다 (진입 요소 `#entry`·`#entryAdmin`은 비교에서 제외, 비교는 `entry-skip` 상태 — 이 id·클래스를 유지할 것).
- GitHub 업로드는 하지 않기로 했다 (12-11). 만약 다시 요청받으면 `feature/b2g` 브랜치 + PR로만 (참고 절차: `HANDOFF.md` §10).

## 코드 규칙 (실제로 걸렸던 것)
- 이 버전의 Next.js(16)는 API가 다르다. 코드를 쓰기 전에 `node_modules/next/dist/docs/`를 확인한다 (예: 페이지 `params`는 Promise, `useSearchParams`는 빌드 시 Suspense 필요 → 프로토타입은 `window.location.search`로 대체, 미들웨어는 `proxy.ts`). React Compiler가 켜져 있어 수동 `useMemo`가 lint 오류가 될 수 있다. effect 안 setState는 기존 코드처럼 `Promise.resolve().then(() => set…)`.
- `globals.css`가 모든 요소에 Pretendard를 `!important`로 강제한다. 다른 글꼴이 필요하면 `src/app/admin/admin.css` 상단처럼 선택자 우선순위를 높인다.
- **날짜 문자열에 `toISOString().slice(0, 10)`을 쓰지 않는다** — 한국 시간(UTC+9)에서 하루 앞당겨진다. 로컬 연·월·일로 만든다.
- **감사 로그 대상에는 식별번호(`GR27-…`) 원문을 넣지 않는다** — 내부 ID(`교육생 garam-1-t012`, 기수·기관 ID)만 (QA RET-07).
- 화면·CSV의 "값 없음"은 `–`(en dash). `-`는 CSV 수식 방지 규칙에 걸려 Excel에 `'-`로 보인다.
- 기수 상태는 `cohortStatus()`로만 판정하고, 종료·취소 제한은 `isClosed()`·`closedReason()`·`codeDisplayStatus()`(`src/lib/demo/data.ts`)를 쓴다. 상태 때문에 못 하는 작업은 숨기지 말고 **비활성 + 이유 툴팁**.
- PowerShell에서 `[cohortId]`·`(console)`처럼 대괄호·괄호가 든 경로는 `-LiteralPath`를 쓴다.
- **패널 모드(11-28)**: 인트로 패널은 `/join?embed=1`, `/admin/login?embed=1`을 iframe으로 연다. `src/lib/demo/embed.ts`의 `useEmbed()`가 iframe + `embed=1`일 때만 켜진다 (직접 주소로 열면 단독 화면). 패널 전용 스타일은 `.jn-root--embed`, `.ad-login--embed`, `html.is-embed`에만 둔다 — 단독 화면을 바꾸지 않게. 메시지 형식 `{source:'genz-embed', type:'ready'|'size'|'close'|'enter'}`.
- **화면이 움직이지 않게**: 모달·패널에서 뒤 화면 스크롤을 막을 때 `overflow:hidden`을 쓰지 않는다 (스크롤바가 사라져 화면 폭이 바뀌고 배경이 밀림). 휠·터치·키 차단 + 스크롤 위치 고정으로 처리 (`entry.js`). 인트로 요소에 상시 CSS transition을 걸지 않는다 (intro.js가 매 프레임 인라인 opacity를 쓰므로 스크롤 연출이 늦어짐).
- **관리자 콘솔 테마(흰색·파랑)**는 `admin.css`의 `.ad-root` 토큰·규칙에만 있다. 로그인·참여 화면(`.ad-login`, `.jn-root`)은 바다·종이 팔레트 유지. `.ad-root .ad-btn` 규칙이 변형 버튼(`--line`·`--danger`·`--ghost-light`)보다 뒤에 오면 덮어쓰므로 변형 규칙을 그 뒤에 둔다. 화면 코드에 직접 적힌 차트 색(`#2B729E` 등)은 CSS 속성 선택자로 덮어쓴다.
- 관리자 메뉴 이름 = 화면 제목 = 브레드크럼 첫 칸 (12-10): 교육현황 · 교육과정 관리 · 교육 성과 보고서 · 담당자 관리 · 기관 설정 및 관리 이력 (열람자는 "기관 정보"). 하나를 바꾸면 셋 다 + `b2g-admin-flows.cjs` 기대값 + 문서(10-ia-flows §1.2)를 함께.
- 콘솔 상단 바(12-10): "젠지 표류기 메인" 링크는 `/intro/index.html`로 (`/`에 `<a>`를 쓰면 Next lint 오류). 860px 이하에서는 상단 바의 역할·로그아웃·메인 링크를 숨기고 `.ad-nav__me`(☰ 메뉴 안)에 같은 것을 둔다. 메뉴 링크 클래스 `.ad-nav__link`는 점검 스크립트가 메뉴 개수로 세므로 메뉴 항목에만 쓴다.
- 패널 '준비' 신호(`embed.ts`)는 글꼴을 최대 1.5초만 기다린다 (12-10). 외부 글꼴 CDN이 느린 네트워크에서 패널이 10초간 안 뜨던 문제.
- 자동 점검(Playwright)은 기본으로 스크롤바를 숨긴다. 폭·밀림 확인은 `ignoreDefaultArgs: ['--hide-scrollbars']`로. 입력 단계 중간에 `fullPage` 캡처를 하면 화면 크기가 바뀌며 입력값이 초기화될 수 있다.

## 구조 요약
- `public/intro/js/entry.js` — 첫 화면 통합 진입: [바로 들어가기]·교육생 입장 = 진입 요소 숨김 + SCROLL 안내(`skip()`), 참여·관리자 반투명 패널
- `src/app/join/**`, `src/components/join/*` — 기관 교육생 참여 (익명형/식별형, 패널 모드 지원)
- `src/app/admin/login` — 관리자 로그인 (데모 계정·MFA, 패널 모드 지원)
- `src/app/admin/(console)/**` — 관리자 콘솔 (역할별 메뉴·권한), 공통 레이아웃에서 `DemoProvider`가 데모 로그인 가드
- `src/components/admin/*`, `src/lib/demo/*` — 공통 UI, 가상 데이터·상태 판정·이수 판정·KPI·CSV·패널 모드(`embed.ts`)
- `scripts/b2g-*.cjs` — 브라우저 점검 스크립트 (앱 코드 아님, `playwright-core`는 `<USB>\haru\zenz\_tools\pw`에 설치해 `NODE_PATH`로 지정). 추가 점검·최종 검수·포트폴리오 캡처는 `<USB>\haru\zenz\_tools\checks`
- 기존 `/admin/learning`과 B2C 화면은 그대로

# HANDOFF — 젠지표류기 B2G 관리자 프로토타입

> **최종 갱신: 2026-12-11 — 프로토타입 개발 종료.** 포트폴리오 제작이 우선이라 추가 기능 개발 · 사용자 테스트 · 실제 DB 연동 · GitHub 업로드는 하지 않는다.
> 포트폴리오 원자료는 [PORTFOLIO.md](PORTFOLIO.md), 최종 검증 결과는 [docs/b2g/40-qa.md §10](docs/b2g/40-qa.md).
> 서비스 정책은 v6 그대로 (`docs/b2g/README.md` §2 · §9). 11-28 ~ 12-10 변경은 화면(디자인 · 문구 · 진입 방식)뿐이며 README §9 #15~#18에 기록했다.

## 0. 다시 열 때

1. 이 문서와 `CLAUDE.md`를 읽는다
2. 화면을 다시 봐야 하면 §3 · §4대로 서버 실행 → http://localhost:3000/
3. 새 작업 요청이 와도 **개발 종료 상태**임을 먼저 알리고, 바꾸기 전에 사용자 확인을 받는다

> USB 드라이브 문자는 PC마다 다르다 (11-28 PC = `E:`, 12-10 PC = `D:`). 아래 `<USB>`를 실제 문자로 바꿔 쓴다 (`Get-PSDrive -PSProvider FileSystem`).

---

## 1. 현재 상태

| 항목 | 상태 |
| --- | --- |
| 프로토타입 | `<USB>\haru\zenz\genz-b2g-prototype` — 가상 데이터로 동작, **12-11 개발 종료** |
| 서비스 정책 | v6 그대로 |
| 기획 문서 | **12-11 최신화 완료** (README · 10 · 20 · 40 · 60 · 70). 원본 `genz-project/docs/b2g`에도 동기화 (해시 일치 확인) |
| 남은 결정 | 없음 (11-28 남은 결정 5건 → 12-10 모두 결정 · 반영, §6) |
| 최종 검수 | 이용을 막는 문제 0건 (§8) |
| 포트폴리오 | `PORTFOLIO.md` 작성, 캡처 `<USB>\haru\zenz\portfolio\assets\b2g\` (최종 38장 + 전후 23장) |
| GitHub | **미업로드** (사용자 결정: 진행 안 함) — 참고 절차 §10 |
| 운영 서비스 · DB | **변경 없음.** 원본 `genz-project`는 12-10~11에 기획 문서 6개만 바뀜 (코드 0), 프로토타입 폴더에 `.env*` 없음 |

---

## 2. 기존 운영 서비스 · DB 보호 원칙 (계속 지킴)

| 원칙 | 내용 |
| --- | --- |
| 원본 코드 불변 | 원본 `genz-project` 코드는 수정하지 않는다. 원본에는 `docs/b2g/*`, `docs/b2c-backlog.md` 문서만 추가 (커밋 안 됨) |
| `.env.local` 금지 | 이 폴더에 만들지 않는다. 원본에는 운영 키가 있으므로 **원본 폴더에서 `npm run dev` 금지** |
| 실행할 때 env | 터미널 프로세스에만 접속 불가 더미 값 (`http://127.0.0.1:59999`) |
| 데이터 | `src/lib/demo/` 가상 데이터만 (브라우저 sessionStorage). 실제 기관명 · 개인정보 금지, 예시 도메인 `.example` |
| 인트로 | 스크롤 스토리 · 디자인 · 애니메이션 유지. 바꾸면 `scripts/b2g-intro-compare.cjs`로 원본 비교 (12-11 30/30) |

---

## 3. 포터블 Node (설치 권한 없음)

| 도구 | 경로 |
| --- | --- |
| Node v22.23.5 (공식 zip, SHA256 확인) | `<USB>\haru\zenz\_tools\node-v22.23.5-win-x64` |
| 점검용 `playwright-core` (브라우저는 PC의 Edge) | `<USB>\haru\zenz\_tools\pw\node_modules` |
| 추가 점검 · 캡처 스크립트 | `<USB>\haru\zenz\_tools\checks\*.cjs` (§8.2) |
| 점검 결과 · 임시 캡처 | `<USB>\haru\zenz\_tools\out` (덮어써짐 — 보존할 캡처는 portfolio 폴더에 있음) |
| 11-28 인트로 수정 전 원본 | `<USB>\haru\zenz\_backup\intro-before-20261128\` |

```powershell
$env:Path = "<USB>\haru\zenz\_tools\node-v22.23.5-win-x64;$env:Path"   # 터미널마다
node -v   # v22.23.5
```

- `_tools`가 없으면: `https://nodejs.org/dist/v22.23.5/node-v22.23.5-win-x64.zip` + `SHASUMS256.txt`로 해시 확인 후 압축 해제
- `node_modules`(481MB)가 없으면 프로젝트 폴더에서 `npm install`

---

## 4. 서버 실행 · 접속

운영 빌드 권장 (개발 서버 Turbopack은 교육생 상세를 404로 응답하는 문제가 있음).

```powershell
$env:Path = "<USB>\haru\zenz\_tools\node-v22.23.5-win-x64;$env:Path"
Set-Location <USB>\haru\zenz\genz-b2g-prototype
$env:NEXT_TELEMETRY_DISABLED = '1'
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:59999'            # 접속 불가 더미 (운영 DB 아님)
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'dummy-local-key'
npm run build                              # src 를 고쳤을 때만. 12-11 빌드가 최신
npx next start -p 3000 -H 127.0.0.1
```

- `public/` (인트로 html · css · js)은 다시 빌드하지 않아도 반영. 브라우저는 **Ctrl+F5**
- 개발 서버를 강제 종료해 빌드가 타입 오류로 실패하면 `.next\dev` 삭제 후 다시 빌드
- B2C의 Supabase · AI 기능은 "연결 설정 필요" · 책상 메모 "Failed to fetch"가 정상
- **느린 PC · 네트워크 주의 (12-10 PC)**: 메모리 8GB에 여유 1GB 미만, 외부 글꼴 CDN이 매우 느림 → 자동 점검 첫 페이지 로드가 20초 넘게 걸려 가끔 시간 초과. 실패하면 한 번 더 실행

| 화면 | URL |
| --- | --- |
| **메인 (통합 진입)** | http://localhost:3000/ (→ `/intro/index.html`) |
| 교육생 참여 단독 | http://localhost:3000/join · 링크형 http://localhost:3000/join/K7QM4XRT |
| 관리자 로그인 단독 (데모 계정 카드 있음) | http://localhost:3000/admin/login |

---

## 5. 데모 계정 · 참여

**관리자** — 비밀번호 `demo1234`, 2단계 인증 `123456` (메인 "관리자 모드" 패널에서는 직접 입력, 단독 화면은 카드 클릭)

| 역할 | 이메일 | 메뉴 |
| --- | --- | --- |
| 플랫폼 운영자 | `ops@genz-demo.example` | 전체 현황 · 기관 관리 · 공통 콘텐츠 CMS · 감사 로그 (전체). 기관 상세 [기관 콘솔 열기] → 기관 메뉴 대리 조회 (노란 배너) |
| 기관 관리자 (가람시 청년일자리센터) | `admin@garam.example` | 교육현황 · 교육과정 관리 · 교육 성과 보고서 · 담당자 관리 · 기관 설정 및 관리 이력 |
| 기관 열람자 (가람시) | `viewer@garam.example` | 교육현황 · 교육과정 관리(읽기) · 교육 성과 보고서 · 기관 정보(읽기) |
| 기관 관리자 (누리군 청년센터) | `admin@nuri.example` | 기관 분리 확인용 |

**교육생** (메인 [교육 코드로 참여] 패널 또는 `/join`, 데모 기준일 2027-03-15)

| 경우 | 입력 | 결과 |
| --- | --- | --- |
| 식별형 | `K7QM-4XRT` → `GR27-0012` · PIN `482913` → 공유 범위 확인 → 시작하기 | 입장 완료 → [기관 학습 공간 입장] = 패널 닫힘 + SCROLL 안내 |
| 익명형 | `H3PN-6KWD` → 공유 범위 확인 → 시작하기 | 입장 완료 |
| 오류 | `P2LD-9WCE`(정지) · `X4VB-7YQE`(만료) · 틀린 PIN 5회(15분 잠금) · 잠긴 교육생 `GR27-0019` | 안내 문구 |

- 데이터는 브라우저 탭마다 따로 저장. 역할을 바꾸려면 같은 탭에서 로그아웃 → 다른 계정. 노란 DEMO 띠 [데모 데이터 초기화] 또는 탭 닫기 = 처음 상태

---

## 6. 확정 화면 (11-28 구현 · 12-10 확정)

| 영역 | 확정 내용 | 문서 |
| --- | --- | --- |
| 첫 화면 | 제목 아래 [교육 코드로 참여] [바로 들어가기](화살표 없음) + 작은 "관리자 모드". **첫 화면에는 SCROLL 안내 없음** | README §9 #15, 10-ia-flows LF-1, 60 부록 A.1 |
| [바로 들어가기] | 진입 버튼 · 관리자 모드가 사라지고 SCROLL 안내 표시. 자동 재생 없음 (코드 삭제). 새로고침하면 버튼 다시 | 〃 |
| 교육생 입장 후 | 패널이 닫히고 [바로 들어가기]와 같은 상태 | 〃 |
| 관리자 로그인 후 | 콘솔 전체 화면 이동 (12-10 A안 유지) | 〃 |
| 패널 | 어두운 투명 유리, 움직임 없음, 스크롤바 유지. 참여 패널 = 제목 · 안내 · 코드 · [참여하기], 관리자 패널 = 제목 · 이메일 · 비밀번호 · [다음] (윗줄 "GEN Z OFFICE GUIDE · ADMIN" 12-10 숨김). **글꼴 대기 최대 1.5초** (12-10) | 60 부록 A.1 |
| 콘솔 테마 | 흰색 · 파랑 `#2563EB`, 상태 색 · DEMO 띠 유지 | 60 §4.1-1 |
| 메뉴 = 화면 제목 | 교육현황 · 교육과정 관리 · 교육 성과 보고서 · 담당자 관리 · 기관 설정 및 관리 이력 (열람자 "기관 정보"). 브레드크럼 "교육과정 관리 ›" | README §9 #16, 10-ia-flows §1.2 |
| 콘솔 상단 바 | "젠지 표류기 메인" 링크. 860px 이하 한 줄(☰ · 브랜드 · 기관명 …), 계정 · 역할 · 메인 · 로그아웃은 ☰ 메뉴 안 | README §9 #17, 60 §4.1 |
| 대시보드 | 내용 · 구성 그대로 | — |

---

## 7. 변경 기록

### 7.1 12-10 ~ 12-11 (이번 세션)

| 파일 | 내용 |
| --- | --- |
| `src/app/admin/(console)/{dashboard,cohorts,reports,staff,settings}/page.tsx` | 화면 제목을 메뉴 이름으로, 대시보드 빈 상태 버튼 "교육과정 관리로 이동" |
| `src/app/admin/(console)/cohorts/{[cohortId],[cohortId]/trainees/[traineeId],new}/page.tsx` | 브레드크럼 "교육과정 관리" |
| `src/components/admin/AdminShell.tsx` | 상단 바 메인 링크, ☰ 메뉴 안 계정 블록(`.ad-nav__me`), 역할 배지 공통화 |
| `src/app/admin/admin.css` | 관리자 패널 윗줄 숨김, 메인 링크 스타일, 860px 이하 상단 바 한 줄 |
| `src/lib/demo/embed.ts` | 패널 '준비' 신호의 글꼴 대기 최대 1.5초 |
| `public/intro/index.html` | [바로 들어가기] 화살표 삭제 |
| `public/intro/css/intro.css` | 첫 화면 SCROLL 안내 숨김, `html.entry-skip` (진입 요소 숨김 + SCROLL 표시) |
| `public/intro/js/entry.js` | 자동 재생 삭제, `skip()` — [바로 들어가기] · 교육생 입장 공통 |
| `scripts/b2g-admin-flows.cjs` | 메뉴 = 제목 기대값 |
| `scripts/b2g-intro-compare.cjs` | 원본 비교를 [바로 들어가기] 뒤 상태로 (첫 화면 SCROLL 숨김은 의도된 차이) |
| `docs/b2g/README.md` · `10` · `20` · `40` · `60` · `70` | 11-28 ~ 12-10 화면 변경 반영, 결정 기록 #15~#18, QA 검증 결과 §10 → 원본 `genz-project/docs/b2g` 동기화 |
| `PORTFOLIO.md` (새 파일) · `HANDOFF.md` · `CLAUDE.md` | 포트폴리오 원자료 · 인수인계 |

### 7.2 이전 기록 요약

- **11-25**: 기획 문서 v5, 와이어프레임 캔버스, 원본을 이 폴더로 복사, 인트로 진입 · `/join` · `/admin/login` · 관리자 콘솔(가상 데이터)
- **11-27**: 첫 빌드 · 실행, 오류 5건 수정 (대시보드 lint, 감사 로그 식별번호 → 내부 ID, KST 날짜 2건, Excel `'-` → `–`). 정책 #13 · #14 확정 → v6
- **11-28**: 첫 화면 통합 진입 + 반투명 패널, 패널 움직임 · 배경 밀림 제거, 콘솔 흰색 · 파랑 테마, 메뉴 이름 변경. 개발 서버 404 → 운영 빌드로 전환
- 상세 문구 비교 · 이전 상태는 `PORTFOLIO.md` §5.2

### 7.3 원본 대비 전체 (업로드 대상이 될 경우)

| 구분 | 파일 |
| --- | --- |
| 기존 파일 수정 | `public/intro/index.html`, `css/intro.css`, `js/intro.js`, `CLAUDE.md`, (`next-env.d.ts` 자동 생성 — 원본 것으로 되돌려도 됨) |
| 문서 (새 파일) | `HANDOFF.md`, `PORTFOLIO.md`, `PROTOTYPE.md`(11-25 기준, 실행은 이 문서가 최신), `docs/b2g/*` 8개, `docs/b2c-backlog.md` |
| 인트로 (새 파일) | `public/intro/js/entry.js` |
| 가상 데이터 · 로직 | `src/lib/demo/data.ts`, `session.ts`, `csv.ts`, `embed.ts` |
| 참여 | `src/app/join/page.tsx`, `join/[code]/page.tsx`, `src/components/join/JoinFlow.tsx`, `join.css` |
| 로그인 · 콘솔 | `src/app/admin/login/page.tsx`, `admin.css`, `(console)/**`, `src/components/admin/*` |
| 점검 스크립트 | `scripts/b2g-e2e.cjs`, `b2g-admin-flows.cjs`, `b2g-intro-compare.cjs` |

올리지 않을 것: `node_modules/`, `.next/`, `.env*`, `tsconfig.tsbuildinfo`

---

## 8. 최종 검증 (2026-12-11)

### 8.1 결과

| 점검 | 결과 |
| --- | --- |
| 빌드 · lint (바꾼 TS 파일) | ✅ · 0건 |
| `scripts/b2g-e2e.cjs` | ✅ 71/71 |
| `scripts/b2g-admin-flows.cjs` | ✅ 231/231 |
| `scripts/b2g-intro-compare.cjs` | ✅ 30/30 (픽셀 차이 0%) |
| `_tools/checks/panel-check.cjs` · `still-check` · `shift-check` | ✅ 34/34 · 이동 0 · 폭 유지 (실제 네트워크) |
| `_tools/checks/decisions-1210-check.cjs` | ✅ 41/41 |
| `_tools/checks/final-review.cjs` (전 화면 × 1440 · 360) | ✅ 이용 차단 문제 0, JS 오류 0, 가로 넘침 0, 잘린 글자 0, 메뉴명 = 제목 |
| `npm test` | 11-27 96/96 (이후 B2C 로직 변경 없음) |

**최종 검수 메모 (이용을 막지 않음, 수정 안 함)**
- 360px 콘솔 표는 상태 · 관리 열이 가로 스크롤 안에 있다 (기준 폭 데스크톱 1280 · 태블릿 768). 스크롤하면 모든 버튼에 닿음 확인
- 익명형 기수 개요의 보존 안내 문구에 "식별번호 · PIN"이 함께 적혀 있다 (익명형엔 없는 항목, 식별형과 같은 문구 사용)

**미검증**: Chrome · Safari · 실제 휴대폰, 스크린리더, 실제 DB · 서버 · 배치, 실제 사용자 테스트

### 8.2 점검 실행

```powershell
$env:Path = "<USB>\haru\zenz\_tools\node-v22.23.5-win-x64;$env:Path"
$env:NODE_PATH = '<USB>\haru\zenz\_tools\pw\node_modules'
Set-Location <USB>\haru\zenz\genz-b2g-prototype          # 서버 실행 중이어야 함
node scripts/b2g-e2e.cjs           http://localhost:3000 <USB>\haru\zenz\_tools\out
node scripts/b2g-admin-flows.cjs   http://localhost:3000 <USB>\haru\zenz\_tools\out
node scripts/b2g-intro-compare.cjs http://localhost:3000 <USB>\haru\zenz\genz-project\public <USB>\haru\zenz\_tools\out
node <USB>\haru\zenz\_tools\checks\panel-check.cjs     http://localhost:3000 <USB>\haru\zenz\_tools\out
node <USB>\haru\zenz\_tools\checks\final-review.cjs    http://localhost:3000 <USB>\haru\zenz\_tools\out\review
node <USB>\haru\zenz\_tools\checks\portfolio-shots.cjs http://localhost:3000 <USB>\haru\zenz\portfolio\assets\b2g\screens
```

- 자동 점검 브라우저는 기본으로 스크롤바를 숨긴다 → 폭 · 밀림은 `shift-check`처럼 `ignoreDefaultArgs: ['--hide-scrollbars']`
- PowerShell 5.1에서 `node ... 2>$null | 파이프`는 출력이 사라질 수 있다 → `$r = & node ... 2>&1; $r | % { "$_" }`
- `portfolio-shots.cjs`는 `screens/`를 덮어쓴다. `before-after/`는 건드리지 않음

---

## 9. 포트폴리오 자료

- 원자료: [PORTFOLIO.md](PORTFOLIO.md) — 팀 프로젝트와 개인 확장 구분, 문제 해결 사례 7건, 기획 문서 경로, QA 요약, 캡처 목록 · 전후 비교 · 이전 화면이 없는 변경 기록
- 캡처: `<USB>\haru\zenz\portfolio\assets\b2g\screens\` (38장) · `before-after\` (23장, 실제 이전 캡처만)
- 기존 포트폴리오 사이트: `<USB>\haru\zenz\portfolio\index.html` (팀 프로젝트 소개 포함, B2G는 아직 안 넣음)
- 와이어프레임 캔버스 (v5, 갱신 보류): https://claude.ai/artifact/TJUdDFvUuqoizRmzYVMimi

---

## 10. GitHub 업로드 — 진행 안 함 (참고 절차만)

사용자 결정(12-11)으로 업로드하지 않는다. 나중에 하게 되면:
- 원본 폴더는 건드리지 말고 새로 clone → `git switch -c feature/b2g 3f2cfc5` (원본 기준 커밋) → `.git` · `node_modules` · `.next` · `.env*` 제외하고 복사 → `git status`가 §7.3 목록뿐인지 확인 → `feature/b2g` 푸시 + PR만 (병합 금지)
- 원격 `https://github.com/genz-pyoryugi/genz-project.git`. Vercel 운영 브랜치 · 프리뷰 환경변수가 운영 Supabase를 가리키지 않는지 먼저 확인

## 11. 백업

- 프로젝트는 USB에만 있다. 클라우드에 한 번 백업 권장
```powershell
$src = '<USB>\haru\zenz\genz-b2g-prototype'; $tmp = '<USB>\haru\zenz\_backup\genz-b2g-prototype'
robocopy $src $tmp /E /XD "$src\node_modules" "$src\.next" /NFL /NDL /NJH
Compress-Archive -Path $tmp -DestinationPath "<USB>\haru\zenz\genz-b2g-backup-$(Get-Date -Format yyyyMMdd).zip"
```

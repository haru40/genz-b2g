# 젠지표류기 B2G 관리자 프로토타입 (데모)

> 기존 서비스(`genz-project`)와 **분리된 복사본**입니다. 운영 코드·운영 DB·운영 브랜치·배포 사이트와 연결되지 않습니다.
> 기획 근거: `docs/b2g/` (특히 `60-admin-wireframe.md`, `70-portfolio-screens.md`)

## 1. 기존 서비스 보호

| 조치 | 내용 |
| --- | --- |
| 별도 폴더 | `e:\haru\zenz\genz-b2g-prototype` — 원본 `genz-project` 는 수정하지 않음 |
| Git 없음 | `.git` 을 복사하지 않음 → 이 폴더에서 커밋·푸시가 원본 저장소로 가지 않음 |
| 비밀 키 없음 | `.env.local` 을 복사하지 않음 → Supabase·OpenAI 운영 키가 없어 **운영 DB·외부 AI에 연결될 수 없음** |
| 가상 데이터 | 관리자·참여 화면은 `src/lib/demo/data.ts` 의 가상 데이터만 사용. 변경 내용은 브라우저 `sessionStorage`(관리자) · `localStorage`(학습 공간 표시)에만 저장 |
| 데모 표시 | 관리자·로그인·참여 화면 상단에 노란 **DEMO** 띠 |

> 키가 없으므로 기존 B2C 기능 중 Supabase·AI 가 필요한 부분(학습 기록 저장, AI 팀장, SOS 등)은 이 복사본에서 "연결 설정 필요" 상태로 보입니다. 프로토타입 범위(인트로 진입, 기관 참여, 관리자 화면)는 키 없이 동작합니다.

## 2. 로컬 실행

이 PC에는 아직 Node.js 가 없습니다. 먼저 설치하세요.

```powershell
winget install OpenJS.NodeJS.LTS      # 또는 https://nodejs.org 에서 LTS 설치 (20 이상)
# 새 터미널을 연 뒤
cd e:\haru\zenz\genz-b2g-prototype
npm install                            # node_modules 는 복사돼 있지만, 한 번 실행해 두면 안전
npm run dev
```

브라우저에서 `http://localhost:3000` 을 엽니다. (운영 서비스와 동시에 띄우려면 `npm run dev -- -p 3100`)

> 2026-11-27 빌드·테스트·브라우저 검증 완료 (결과: `HANDOFF.md`). 기존 `src/lib/supabase.ts`는 환경변수가 없으면 오류를 내므로, `.env.local` 대신 실행하는 터미널에서만 접속 불가 더미 값을 줍니다:
> `$env:NEXT_PUBLIC_SUPABASE_URL='http://127.0.0.1:59999'; $env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='dummy-local-key'; npm run dev`

## 3. 접속 URL

| 화면 | URL |
| --- | --- |
| 인트로 (기존 + 기관 진입 경로) | `http://localhost:3000/` → `/intro/index.html` |
| 기관 교육생 참여 | `http://localhost:3000/join` · 링크형 `http://localhost:3000/join/K7QM4XRT` |
| 관리자 로그인 | `http://localhost:3000/admin/login` |
| 관리자 콘솔 | `http://localhost:3000/admin` (로그인 후 역할별 첫 화면으로 이동) |

## 4. 데모 계정 (모두 가상)

| 역할 | 이메일 | 비밀번호 | 2단계 인증 코드 |
| --- | --- | --- | --- |
| 플랫폼 운영자 | `ops@genz-demo.example` | `demo1234` | `123456` |
| 기관 관리자 (가람시 청년일자리센터) | `admin@garam.example` | `demo1234` | `123456` |
| 기관 열람자 (가람시 청년일자리센터) | `viewer@garam.example` | `demo1234` | `123456` |
| 기관 관리자 (누리군 청년센터 — 기관 분리 확인용) | `admin@nuri.example` | `demo1234` | `123456` |

로그인 화면 오른쪽의 계정 카드를 누르면 이메일·비밀번호가 채워집니다.

## 5. 둘러보기 시나리오

### 학습자 (회원가입 없음)
1. `/` 첫 화면 — 기존 `SCROLL` 은 그대로 B2C 시작. 그 위의 **기관 코드로 참여하기** 버튼, 오른쪽 아래 **기관 담당자 로그인** 링크 (스크롤을 시작하면 제목과 함께 사라짐)
2. 식별형: 코드 `K7QM-4XRT` → 식별번호 `GR27-0012` · PIN `482913` → 공유 범위 확인 → 입장
3. 익명형: 코드 `H3PN-6KWD` → 공유 범위 확인 → 입장
4. 입장하면 참여 정보가 브라우저(localStorage `genz.demo.space.v1`)에 저장됨. 사무실 화면의 기관 공간 배지는 아직 없음 (인트로는 버튼·링크 추가만 하기로 결정)
5. 오류 확인: `P2LD-9WCE`(정지) · `X4VB-7YQE`(만료) · 틀린 PIN 5회 → 잠금

### 기관 관리자 `admin@garam.example`
1. 성과 대시보드 — 이수 현황과 학습 성취도가 분리됨, 소표본 "표본 부족", SOS 지표 없음
2. 교육 기수 → `2027 상반기 신규 채용 1기` → 참여 코드(발급·QR·폐기) / 교육생(CSV 업로드 → PIN 1회 배부, 재발급, 잠금 해제, 삭제) / 설정(이수 기준 편집 → 재판정 확인, 보존 기한, 조기 종료)
3. 교육생 `GR27-0012` 상세 — "학습 완료 · 평가 실패" 와 "미완료 (유효 답변 부족)" 배지, **수동 인정** → 사유 → 이수 상태 변화
4. 새 기수 만들기 (3단계) · 성과 보고서 CSV · 담당자 초대 · 기관 설정 감사 로그

### 기관 열람자 `viewer@garam.example`
- 메뉴가 대시보드 · 교육 기수 · 보고서만 보임. 모든 변경 버튼이 사라짐
- `/admin/staff`, `/admin/cohorts/new` 를 주소창에 직접 입력하면 **403 화면**

### 플랫폼 운영자 `ops@genz-demo.example`
- 전체 현황(B2C·기관 분리, AI 평가 실패율) · 기관 관리(생성·상태 변경·관리자 초대·즉시 파기) · 공통 콘텐츠 CMS(초안 → 게시, 숨김) · 전체 감사 로그
- 기관 목록에서 **기관 콘솔 열기** → 노란 대리 조회 배너와 함께 기관 화면 사용, 조치는 감사 로그에 "운영팀"으로 남음

### 기관 분리 확인
- `admin@nuri.example` 로 로그인 → 가람시 기수가 보이지 않음
- 가람시 기수 주소 `/admin/cohorts/garam-1` 을 직접 입력 → 403 (존재 여부를 알리지 않음)

## 6. 실제 서비스 적용 시 (이 프로토타입에 없는 것)

| 영역 | 프로토타입 | 실제 서비스 |
| --- | --- | --- |
| 로그인 | 가상 계정 · 고정 MFA 코드 · sessionStorage | Supabase Auth 초대 링크 → 비밀번호 + TOTP MFA 필수 (aal2). 셀프 가입 경로 없음 |
| 미인증 접근 차단 | 화면 가드 (`DemoProvider`) | **`src/proxy.ts`** 에서 `/admin/:path*` 요청의 세션·MFA 수준을 서버에서 확인해 로그인 화면으로 돌려보냄 (아래 예시) |
| 권한 | 화면에서 메뉴·버튼 숨김 | 모든 관리자 데이터는 `security definer` RPC 로만 제공하고, 첫 줄에서 `org_role(org_id)` 확인. 화면 숨김은 편의일 뿐 |
| 기관 분리 | 클라이언트 필터 | DB 함수 + RLS. 다른 기관 ID 요청은 403 |
| PIN | 평문 가상 데이터 | bcrypt 해시만 저장, 배부 파일은 생성 직후 1회만 |
| 참여 | localStorage 배지 | 서버 `org_join` RPC 검증 후 기관 공간 전용 익명 세션 생성 |
| 감사 로그 | 메모리 배열 | insert 전용 테이블 |

```ts
// src/proxy.ts — 실제 서비스용 예시 (프로토타입에는 넣지 않음: 데모 로그인이 서버 세션을 쓰지 않기 때문)
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin/login') return NextResponse.next();
  const session = await readSupabaseSession(request);           // @supabase/ssr 로 쿠키 세션 확인
  if (!session || session.user.is_anonymous || session.aal !== 'aal2') {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: '/admin/:path*' };
```

## 7. 추가·변경한 파일

| 구분 | 파일 |
| --- | --- |
| 인트로 (기존 파일 최소 수정) | `public/intro/index.html` (진입 버튼·담당자 링크 5줄), `public/intro/css/intro.css` (해당 스타일 추가), `public/intro/js/intro.js` (스크롤 시 진입 요소 페이드) |
| 기관 참여 | `src/app/join/page.tsx`, `src/app/join/[code]/page.tsx`, `src/components/join/JoinFlow.tsx`, `src/components/join/join.css` |
| 관리자 로그인 | `src/app/admin/login/page.tsx` |
| 관리자 콘솔 | `src/app/admin/(console)/**` — 대시보드, 기수·참여 코드, 교육생·상세, 보고서, 담당자, 기관 설정, 플랫폼(전체 현황·기관 관리·CMS·감사 로그) |
| 공통 | `src/components/admin/*` (셸·가드·UI·이수 기준 편집기·코드·명단), `src/app/admin/admin.css`, `src/lib/demo/*` (가상 데이터·판정·세션·CSV) |
| 그대로 | 기존 `/admin/learning` 등 나머지 기능 |

데모 데이터를 처음 상태로 돌리려면 관리자 화면 상단 DEMO 띠의 **데모 데이터 초기화** 를 누르거나 탭을 닫았다 여세요.

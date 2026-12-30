<div align="center">

# 젠지표류기 B2G

**개인 학습에서 기관용 교육 관리로**

2026.11.25 – 12.11 · 개인 프로젝트 · 서비스 확장 기획

<img src="docs/readme/b2c-to-b2g-v2.png" alt="기존 서비스 B2C(개인 학습 · 실무 상황 연습) → 확장 서비스 B2G(기관 교육 운영 · 학습 성과 관리)" width="612">

[`관리자 콘솔 보기 ↗`](https://genz-b2g-demo.vercel.app/admin/login) &nbsp; [`상세 기획서 보기 ↗`](#-상세-기획-문서-및-실행-방법)

가상 데이터 기반 프로토타입 · 실제 기관 도입 전 단계
</div>

<br>

## 📌 목차

1. [프로젝트 개요](#-프로젝트-개요)
2. [기획 배경 및 확장 전략](#-기획-배경-및-확장-전략)
3. [문제 정의 및 해결 방안](#-문제-정의-및-해결-방안)
4. [서비스 설계](#-서비스-설계)
5. [검증 결과 및 향후 과제](#-검증-결과-및-향후-과제)
6. [상세 기획 문서 및 실행 방법](#-상세-기획-문서-및-실행-방법)

---

## 🧭 프로젝트 개요

> **기존 개인 학습 중심의 젠지표류기를 기관 단위의 교육 운영과 학습 성과 관리가 가능한 서비스로 확장 기획하고,<br>프로토타입으로 구현한 개인 프로젝트입니다.**

<table>
<tr>
<td width="50%"><img src="docs/b2g/images/02-join-code.png" alt="교육생 참여 화면: 교육 담당자에게 받은 참여 코드 입력"></td>
<td width="50%"><img src="docs/b2g/images/04-admin-login.png" alt="관리자 로그인 화면: 기관 담당자 이메일 · 비밀번호 입력"></td>
</tr>
<tr>
<td align="center"><b>교육생 참여 화면</b><br>별도 회원가입 없이 기관 교육 참여</td>
<td align="center"><b>관리자 로그인 화면</b><br>역할별 권한에 따른 교육 관리</td>
</tr>
</table>

### 프로토타입 구현 구조

기존 B2C 서비스 및 운영 DB와 분리된 가상 데이터 환경에서 기관 교육 참여와 관리자 기능을 구현했습니다.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontFamily": "-apple-system, BlinkMacSystemFont, Segoe UI, Malgun Gothic, Apple SD Gothic Neo, sans-serif", "fontSize": "14px", "primaryColor": "#f3effe", "primaryBorderColor": "#d6c8fb", "primaryTextColor": "#4c1d95", "lineColor": "#8b5cf6", "secondaryColor": "#f1f5f9", "tertiaryColor": "#f8fafc", "clusterBkg": "#faf8ff", "clusterBorder": "#e9e3fd", "edgeLabelBackground": "#ffffff"}, "flowchart": {"nodeSpacing": 40, "rankSpacing": 50, "padding": 14}}}%%
flowchart LR
  subgraph B["브라우저"]
    I["첫 화면<br/>public/intro<br/>entry.js"]
    P["가운데 패널<br/>iframe ?embed=1"]
    J["참여 화면<br/>/join · /join/코드"]
    A["관리자 콘솔<br/>/admin/*"]
    S[("가상 데이터<br/>sessionStorage")]
  end
  I -->|교육 코드 · 관리자 모드| P
  P --> J
  P -->|로그인 성공 → 전체 화면| A
  J <--> S
  A <--> S
  L["src/lib/demo<br/>data · session · csv · embed"] -.-> J
  L -.-> A
```

---

## 💡 기획 배경 및 확장 전략

### 기획 배경

초기에는 기업별 맞춤 교육 서비스(B2B)를 구상했으나, 기업별 교육 자료 확보와 업무 규정 적용의 한계로 B2C MVP를 우선 구현했습니다.

팀 프로젝트 종료 후, 기존 콘텐츠가 **한국산업인력공단 직업기초능력 가이드북**을 기반으로 구성된 점에 착안해 기관용 교육 서비스로의 확장을 기획했습니다.

### 확장 전략

| 구분 | 내용 |
| :-- | :-- |
| 잠재 고객 | 지자체 청년센터 · 공공 취업지원기관 · 직업교육기관 |
| 확장 가설 | 기존 학습 콘텐츠에 교육 관리 기능을 결합하면 기관 교육 프로그램으로 활용 가능 |
| 접근 방식 | 기존 학습 경험 유지 및 기관별 운영·성과 관리 기능 추가 |

---

## 🔎 문제 정의 및 해결 방안

| 문제 | 해결 방안 | 설계 근거 |
| :-- | :-- | :-- |
| 교육생 식별 불가 | 참여 코드·식별번호·PIN 도입 | 회원가입에 따른 진입 장벽 최소화 |
| AI 평가 실패로 인한 미이수 위험 | 학습 완료와 AI 평가 상태 분리 | 학습 이수 여부를 AI 평가 성공 여부에 의존하지 않도록 설계 |
| 민감한 상담 정보의 장기 보관 | 기관 상담 원문 미저장 | 상담 기능을 유지하면서 민감정보 보관 위험 최소화 |

---

## 🛠 서비스 설계

### 서비스 구조 (AS-IS → TO-BE)

<img src="docs/readme/service-structure.png" alt="AS-IS 젠지표류기 B2C(인트로 → 사무실 학습 → 성장 기록) → TO-BE 통합 진입 화면에서 일반 사용자 · 기관 교육생 · 관리자로 진입" width="900">

| 관리자 메뉴 (기관) | 화면 |
| :-- | :-- |
| 교육현황 | 이수 현황 · 학습 성취도 · 이용 |
| 교육과정 관리 | 기수 목록 → 개요 · 참여 코드 · 교육생 · 설정 |
| 교육 성과 보고서 | CSV 미리보기 · 다운로드 |
| 담당자 관리 | 초대 · 역할 변경 · 해제 *(관리자만)* |
| 기관 설정 및 관리 이력 | 기본 보존 기간 · 감사 로그 *(열람자는 "기관 정보"만)* |

### 핵심 기능

<img src="docs/readme/feature-flow.png" alt="교육 개설 → 교육생 관리 → 성과 확인 → 결과 보고" width="928">

<table>
<tr valign="top">
<td width="50%"><img src="docs/readme/feat-1-course.png" alt="교육과정 개설 화면: 새 기수 이수 기준 설정"><h3>교육과정 운영</h3>교육 일정 및 이수 기준 설정</td>
<td width="50%"><img src="docs/readme/feat-2-trainees.png" alt="교육생 명단 관리 화면"><h3>교육생 관리</h3>교육생 명단 등록 및 참여 코드·PIN 발급</td>
</tr>
<tr valign="top">
<td width="50%"><img src="docs/readme/feat-3-dashboard.png" alt="교육현황 대시보드 화면"><h3>학습 현황 및 성과 관리</h3>참여율·이수율·학습 성취도 모니터링</td>
<td width="50%"><img src="docs/readme/feat-4-reports.png" alt="교육 성과 보고서 화면"><h3>교육 결과 보고</h3>교육 결과 집계 및 CSV 보고서 제공</td>
</tr>
</table>

### User Flow

**교육생 (식별형)** — 회원가입 없이 3단계

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontFamily": "-apple-system, BlinkMacSystemFont, Segoe UI, Malgun Gothic, Apple SD Gothic Neo, sans-serif", "fontSize": "15px", "actorBkg": "#f3effe", "actorBorder": "#d6c8fb", "actorTextColor": "#6d28d9", "actorLineColor": "#cbd5e1", "signalColor": "#7c3aed", "signalTextColor": "#111827", "noteBkgColor": "#f1f5f9", "noteBorderColor": "#e2e8f0", "noteTextColor": "#334155", "sequenceNumberColor": "#ffffff", "primaryColor": "#f3effe", "primaryBorderColor": "#d6c8fb", "primaryTextColor": "#6d28d9", "lineColor": "#7c3aed"}, "sequence": {"actorMargin": 80, "messageMargin": 44, "boxMargin": 12, "noteMargin": 14, "mirrorActors": true, "actorFontSize": 15, "messageFontSize": 14, "noteFontSize": 13, "actorFontWeight": 700}}}%%
sequenceDiagram
  autonumber
  actor S as 교육생
  participant M as 첫 화면
  participant J as 참여 화면
  participant O as 기관 학습 공간
  S->>M: 교육 코드로 참여
  M->>J: 교육 코드 입력
  J-->>S: 기관 및 교육과정 확인
  S->>J: 식별번호 · PIN 입력
  Note over J: 인증 예외 처리<br/>5회 실패 시 15분 잠금 · 분실 시 재발급
  J-->>S: 학습 정보 공유 범위 안내
  S->>J: 동의 및 학습 시작
  J->>O: 기관 학습 공간 입장
  O-->>S: 개인별 학습 기록 및 이수 반영
```

### 권한 설계

| 기능 | 기관 열람자 | 기관 관리자 | 플랫폼 운영자 |
| :-- | :-: | :-: | :-: |
| 교육현황 · 성과 보고서 | 조회 | 조회 | 조회 |
| 교육과정 · 교육생 관리 | 조회 | 관리 | 관리 |
| 참여 코드 · PIN 발급 | — | 관리 | 관리 |
| 수동 이수 인정 | — | 가능 | 가능 |
| 담당자 관리 · 감사 로그 | — | 소속 기관 | 전체 기관 |
| 기관 정보 | 조회 | 조회 | 관리 |

### KPI 설계

**교육 참여부터 학습 완료, 성취도까지 단계별로 측정할 수 있는 지표 체계를 설계했습니다.**

<img src="docs/readme/kpi-flow.png" alt="참여(교육을 시작했는가?) → 이수(교육을 완료했는가?) → 성취도(학습 내용을 이해했는가?)" width="928">

#### 핵심 성과 지표

| 구분 | 핵심 지표 | 측정 기준 | 활용 목적 |
| :-- | :-- | :-- | :-- |
| 참여 | 교육 참여율 | 참여 인원 / 등록 인원 | 교육 참여 현황 파악 |
| 이수 | 교육 이수율 | 이수 인원 / 등록 인원 | 교육 완료 여부 파악 |
| 성취도 | 1차 퀴즈 정답률 | 정답 수 / 응시 문항 수 | 초기 이해도 확인 |
| 성취도 | 오답 회복률 | 재도전 정답 수 / 재도전 대상 오답 수 | 재학습 결과 확인 |

#### 보조 지표

| 구분 | 측정 항목 |
| :-- | :-- |
| 참여 | 일별 활성, 기능별 이용 현황 |
| 이수 | 미이수 인원, 항목별 충족률 |
| 성취도 | 자기평가 변화, AI 팀장 평균 점수 |

#### 지표 설계 원칙

- **이수와 성취도 분리**: 학습 완료 여부를 AI 평가 점수와 분리하여 판단
- **데이터 분리**: 기존 B2C 개인 학습 기록은 기관 지표에서 제외
- **개인정보 보호**: 5명 미만 집계는 표본 부족으로 표시

> 현재는 핵심 지표와 측정 기준을 정의한 프로토타입 단계이며, 실제 기관 도입 후 초기 데이터를 기반으로 목표값을 설정할 예정입니다.

---

## ✅ 검증 결과 및 향후 과제

### 기능 검증 결과

| 검증 항목 | 결과 |
| :-- | :-- |
| 관리자 주요 업무 흐름 | 자동화 테스트 231/231 통과 |
| 교육 참여·권한·기관 분리 등 기본 기능 | 자동화 테스트 71/71 통과 |
| 기존 B2C 인트로 화면 보존 | 비교 대상 30구간 픽셀 차이 0% |
| 역할별 화면 및 반응형 레이아웃 | 이용을 차단하는 문제 0건 |

### 주요 개선 사례

#### 교육 참여 및 관리자 로그인 패널 로딩 속도 개선

<img src="docs/readme/speed-improvement.png" alt="개선 전 10초 → 개선 후 1.4초, 약 86% 단축" width="884">

| 구분 | 내용 |
| :-- | :-- |
| 문제 | 참여·로그인 패널 표시 지연 |
| 원인 | 외부 글꼴 로딩 대기 |
| 개선 | 글꼴 로딩 최대 대기 시간 설정 |
| 결과 | 패널 표시 시간 약 1.4초로 단축 |

<sub>동일 PC 테스트 환경에서 측정한 결과</sub>

### 한계 및 향후 검증 과제

| 현재 한계 | 향후 검증 방향 |
| :-- | :-- |
| 기관 교육 수요 미검증 | 기관 담당자 인터뷰 |
| 실제 교육생 사용성 미검증 | 시범 교육 및 사용자 테스트 |
| 가상 데이터 기반 KPI | 실제 학습 데이터 확보 및 목표 지표 설정 |
| 실제 인증 및 운영 DB 미연동 | 서버 측 인증·권한 검증 및 데이터 연동 |

※ 프로토타입은 Claude Code를 활용하여 구현했으며, 서비스 기획·정책 결정·화면 설계 및 검수는 직접 수행했습니다.

---

## 📚 상세 기획 문서 및 실행 방법

### 프로젝트 구조

B2G 확장에서 추가 · 변경한 부분만 표시했습니다.

```text
genz-b2g/
├── docs/b2g/                 기획 문서 8종 (정책 · IA · 기능정의 · KPI · QA · 예외 · 화면설계)
│   └── images/               README 화면 캡처
├── public/intro/
│   └── js/entry.js           첫 화면 통합 진입 · 가운데 패널
├── src/
│   ├── app/
│   │   ├── join/             교육생 참여 (코드 · 식별번호 · PIN · 공유 범위)
│   │   └── admin/
│   │       ├── login/        관리자 로그인 (2단계 인증 · 패널 모드)
│   │       └── (console)/    교육현황 · 교육과정 관리 · 보고서 · 담당자 · 기관 설정 · 플랫폼
│   ├── components/
│   │   ├── join/             참여 흐름 화면
│   │   └── admin/            콘솔 레이아웃 · 메뉴 · 공통 UI · 코드 · 명단 · 이수 기준 편집
│   └── lib/demo/             가상 데이터 · 상태 판정 · 이수 판정 · CSV · 패널 모드
├── scripts/b2g-*.cjs         화면 흐름 자동 점검
├── PORTFOLIO.md              문제 해결 사례 정리
└── README_B2C.md             원래 팀 프로젝트(B2C) 소개
```

### 기획 문서

| 문서 | 내용 |
| :-- | :-- |
| [README.md (기획)](docs/b2g/README.md) | 확정 정책 · 기존 구현 분석 · **의사결정 기록 18건** |
| [10-ia-flows.md](docs/b2g/10-ia-flows.md) | IA · 학습자 / 관리자 User Flow |
| [20-functional-spec.md](docs/b2g/20-functional-spec.md) | 기능정의서 · 권한 매트릭스 · 화면별 요구사항 |
| [30-data-kpi.md](docs/b2g/30-data-kpi.md) | ERD · PIN · 보존 처리 · KPI 산출 기준 |
| [40-qa.md](docs/b2g/40-qa.md) | QA 시나리오 · 프로토타입 검증 결과 |
| [50-exceptions.md](docs/b2g/50-exceptions.md) | 예외 처리 · 안내 문구 |
| [60-admin-wireframe.md](docs/b2g/60-admin-wireframe.md) | 관리자 화면설계 (22개 화면) |
| [70-portfolio-screens.md](docs/b2g/70-portfolio-screens.md) | 핵심 화면 명세 |
| [PORTFOLIO.md](PORTFOLIO.md) | 문제 발견 → 원인 → 대안 → 결정 → 결과 사례 |

### 실행 방법

```bash
npm install

# 실제 DB에 연결되지 않도록 접속 불가 더미 값만 넣습니다 (.env.local 을 만들지 않습니다)
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:59999
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=dummy-local-key
npm run build
npx next start -p 3000
```

| 화면 | 주소 · 데모 계정 (모두 가상) |
| :-- | :-- |
| 첫 화면 (통합 진입) | http://localhost:3000/ |
| 관리자 | `admin@garam.example` · `viewer@garam.example` · `ops@genz-demo.example` / 비밀번호 `demo1234` / 인증 코드 `123456` |
| 교육생 (식별형) | 코드 `K7QM-4XRT` → 식별번호 `GR27-0012` · PIN `482913` |
| 교육생 (익명형) | 코드 `H3PN-6KWD` |

---

<div align="center">

**🏝️ 원래 서비스: [젠지표류기 (B2C 팀 프로젝트)](README_B2C.md)**

<sub>개인 프로젝트 · 현정현 · 2026</sub>

</div>

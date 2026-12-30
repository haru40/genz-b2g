<div align="center">

**젠지표류기 B2G 확장** · 개인 프로젝트 · 서비스 기획 · 2026.11.25 – 12.11

`가상 데이터 프로토타입` `실제 기관 도입 전 단계` `기존 B2C 서비스 변경 없음`

<br>

<img src="docs/readme/b2c-to-b2g-v2.png" alt="기존 서비스 B2C(개인 학습 · 실무 상황 연습) → 확장 서비스 B2G(기관 교육 운영 · 학습 성과 관리)" width="612">

</div>

<br>

## 📌 목차

1. [프로젝트 개요](#-프로젝트-개요)
2. [기획 배경 및 확장 전략](#-기획-배경-및-확장-전략)
3. [문제 정의 및 해결 방안](#-문제-정의-및-해결-방안)
4. [서비스 설계](#-서비스-설계)
5. [프로토타입 구현](#-프로토타입-구현)
6. [검증 결과 및 향후 과제](#-검증-결과-및-향후-과제)
7. [상세 기획 문서 및 실행 방법](#-상세-기획-문서-및-실행-방법)

<br>

## 🧭 프로젝트 개요

> **팀 프로젝트 젠지표류기(B2C)의 학습 경험은 그대로 두고, 기관용 교육 관리를 더해 학습 현황과 성과를 관리할 수 있게 확장한 개인 기획 프로젝트**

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

**대상**<br>지자체 청년센터 · 공공기관 · 기업의 신입 교육 담당자와 교육생 *(가정)*

**참여 방식**<br>
`식별형` 교육 코드 + 식별번호 + PIN → 교육생별 이수<br>
`익명형` 교육 코드만 → 집계만 제공

**관리자 권한 3종**<br>
`플랫폼 운영자` `기관 관리자` `기관 열람자`

**흐름**<br>첫 화면 하나에서 일반 사용자 · 교육생 · 관리자가 모두 진입

> [!NOTE]
> **🔓 회원가입은 여전히 없습니다.**<br>
> 이름 · 연락처를 받지 않고, 기관이 미리 등록한 **식별번호 + 개인별 PIN**으로 필요한 만큼만 식별합니다.<br>
> 모든 기관명 · 교육생 · 이메일은 가상 데이터이며, 데이터는 브라우저에만 저장됩니다.

<br>

## 💡 기획 배경 및 확장 전략

### 기획 배경

| 출발점 | 접근 | 전환점 |
| :-- | :-- | :-- |
| 팀 프로젝트 사용자 테스트(2026.10.28)에서 **실제 대상(입사 1개월 이내)을 한 명도 만나지 못했고**, 사내 자료 · 부서별 맞춤 콘텐츠 요구는 MVP 범위 밖이라 보류 | 학습 콘텐츠를 **한국산업인력공단 직업기초능력 가이드북** 기반으로 만들었기 때문에, 공공 교육 자료와 맞닿은 **기관 교육**으로 연결 | 기존 코드를 분석해 기관이 쓰려면 막히는 문제 3가지를 찾고, 정책 · 권한 · 지표부터 다시 설계 *(기관 도입 가정)* |

> 처음 팀 기획은 기업 · 공공기관용 B2B였지만, 6주 · 팀 구현 역량을 고려해 핵심 학습 기능 중심의 B2C MVP를 먼저 만들었습니다. 이 프로젝트는 그때 미룬 기관용 기능을 개인 작업으로 다시 기획한 것입니다.

### 서비스 구조 (AS-IS → TO-BE)

```mermaid
flowchart LR
  subgraph ASIS["AS-IS · B2C"]
    A0["젠지표류기<br/>익명 · 개인 학습 하나"] --> A1["인트로"] --> A2["사무실 · 오브제 8개"] --> A3["퇴근길"]
  end
  subgraph TOBE["TO-BE · 첫 화면 통합 진입"]
    T0(["첫 화면"])
    T0 -->|바로 들어가기| U1["일반 사용자<br/>기존 사무실 그대로"]
    T0 -->|교육 코드로 참여| U2["교육생"]
    U2 --> U2a["식별형<br/>코드 + 식별번호 + PIN"]
    U2 --> U2b["익명형<br/>코드만"]
    U2a --> SP["공유 범위 확인 → 기관 학습 공간"]
    U2b --> SP
    T0 -->|관리자 모드| U3["관리자 로그인"]
    U3 --> R1["기관 관리자<br/>교육 운영 · 보고서 · 담당자 · 기관 설정"]
    U3 --> R2["기관 열람자<br/>조회 · 보고서"]
    U3 --> R3["플랫폼 운영자<br/>전체 기관 · 콘텐츠 · 감사 로그"]
  end
  ASIS ==> TOBE
```

| 관리자 메뉴 (기관) | 화면 |
| :-- | :-- |
| 교육현황 | 이수 현황 · 학습 성취도 · 이용 |
| 교육과정 관리 | 기수 목록 → 개요 · 참여 코드 · 교육생 · 설정 |
| 교육 성과 보고서 | CSV 미리보기 · 다운로드 |
| 담당자 관리 | 초대 · 역할 변경 · 해제 *(관리자만)* |
| 기관 설정 및 관리 이력 | 기본 보존 기간 · 감사 로그 *(열람자는 "기관 정보"만)* |

<br>

## 🔎 문제 정의 및 해결 방안

| | AS-IS (문제) | | TO-BE (해결 방안) | 선택 이유 |
| :-: | :-- | :-: | :-- | :-- |
| 🪪 | **익명 기록** — 누가 이수했는지 알 수 없음 | → | **식별번호 + PIN 참여** | 가입 없이 바로 쓰는 장점은 지키고, 기관에 필요한 만큼만 식별 |
| ✅ | **AI 평가 오류** — 평가가 실패하면 끝까지 해도 미이수 | → | **활동 완료 기준 이수** | AI 오류가 이수를 흔들지 않게. 점수는 '성취도'로 분리 |
| 🔒 | **상담 원문 무기한 저장** — 지울 방법 없음 | → | **기관 공간 상담 미저장** | 끄면 필요할 때 쓸 곳이 없고, 저장하면 "기관은 상담을 보지 않는다"를 못 지킴 |

<br>

## 🛠 서비스 설계

### 핵심 기능

<table>
<tr align="center">
<th width="25%">🚪 진입</th><th width="25%">🎓 교육생 참여</th><th width="25%">📊 교육 현황</th><th width="25%">🛡️ 관리 · 권한</th>
</tr>
<tr valign="top">
<td><img src="docs/b2g/images/01-first-screen.png" alt="첫 화면 통합 진입"><br><b>첫 화면 통합 진입</b><br><sub>바로 들어가기 · 교육 코드 · 관리자 모드</sub></td>
<td><img src="docs/b2g/images/02-join-code.png" alt="교육 코드 입력 패널"><br><b>교육 코드로 참여</b><br><sub>페이지 이동 없는 가운데 패널</sub></td>
<td><img src="docs/b2g/images/10-dashboard.png" alt="교육현황 대시보드"><br><b>교육현황 대시보드</b><br><sub>이수 현황과 학습 성취도 분리</sub></td>
<td><img src="docs/b2g/images/16-role-proxy.png" alt="운영자 대리 조회 배너"><br><b>3종 관리자 권한</b><br><sub>운영자가 기관 화면을 보면 노란 배너</sub></td>
</tr>
<tr valign="top">
<td><img src="docs/b2g/images/04-admin-login.png" alt="관리자 로그인 패널"><br><b>관리자 로그인</b><br><sub>같은 첫 화면에서 · 2단계 인증</sub></td>
<td><img src="docs/b2g/images/03-join-consent.png" alt="공유 범위 확인"><br><b>공유 범위 확인</b><br><sub>기관이 보는 것 / 보지 않는 것</sub></td>
<td><img src="docs/b2g/images/11-rules.png" alt="이수 기준 설정"><br><b>이수 기준 설정</b><br><sub>AI 평가가 실패해도 학습 완료면 이수</sub></td>
<td><img src="docs/b2g/images/13-pin-once.png" alt="PIN 1회 표시"><br><b>명단 · PIN 1회 배부</b><br><sub>원문 저장 안 함 · 다시 볼 수 없음</sub></td>
</tr>
</table>

### User Flow

**교육생 (식별형)** — 회원가입 없이 3단계

```mermaid
sequenceDiagram
  autonumber
  actor S as 교육생
  participant M as 첫 화면 패널
  participant J as 참여 화면
  participant O as 기관 학습 공간
  S->>M: 교육 코드로 참여
  M->>J: 교육 코드 입력 (K7QM-4XRT)
  J-->>S: 기관 · 기수 확인
  S->>J: 식별번호 + PIN
  Note over J: 5회 실패 → 15분 잠금<br/>분실 → 관리자 재발급
  J-->>S: 공유 범위 안내 (기관이 보는 것 / 보지 않는 것)
  S->>J: 확인 · 시작하기
  J->>O: 입장 (개인 학습 기록과 분리)
  O-->>S: 학습 활동이 교육생별 이수 판정에 반영
```

> 익명형은 식별번호 · PIN 단계 없이 **코드 → 공유 범위 확인 → 학습**이며, 기관에는 집계만 제공됩니다.

**기관 관리자** — 기수 준비부터 보고까지

```mermaid
flowchart LR
  A["기수 만들기<br/>이름 · 기간 · 참여 방식"] --> B["이수 기준 설정<br/>카드뉴스 · 퀴즈 1·2차 · AI 팀장 · 체크리스트"]
  B --> C["명단 등록<br/>식별번호만 · PIN 자동 생성 · 1회 배부"]
  C --> D["참여 코드 발급<br/>링크 · QR"]
  D --> E["교육현황 확인<br/>미이수 · 항목별 충족률"]
  E --> F["교육생 상세<br/>필요 시 수동 이수 인정 (사유 · 감사 로그)"]
  F --> G["교육 성과 보고서<br/>CSV"]
```

### 권한 설계

| 기능 | 👁 기관 열람자 | ✏️ 기관 관리자 | 🛡 플랫폼 운영자 |
| :-- | :-: | :-: | :-: |
| 교육현황 · 교육 성과 보고서(CSV) | ● | ● | ● |
| 교육과정 · 참여 코드 · 교육생 | 조회만 | ● | ● |
| 코드 발급 · 명단 · PIN · 수동 이수 인정 | — | ● | ● |
| 교육 취소(예정 기수) · 조기 종료(진행 기수) | — | ● | ● |
| 담당자 관리 · 감사 로그 | — | ● 자기 기관 | ● 전체 |
| 기관 정보 (개설 · 수정) | 조회만 | 조회만 | ● |
| **퀴즈 답 · AI 대화 원문 · SOS 상담** | **누구도 볼 수 없음** | | |

- 권한이 없는 메뉴 · 버튼은 **숨기고**, 상태 때문에 못 하는 작업은 **비활성 + 이유 툴팁**
- 권한 없는 주소로 직접 들어오면 403 (기관 존재 여부도 노출하지 않음)

### KPI 설계

> **이수(끝까지 했는가)** 와 **성취도(얼마나 잘했는가)** 를 섞지 않습니다.

| 🙋 참여 | ✅ 이수 | 🎯 성취도 |
| :-- | :-- | :-- |
| 등록 인원 · 참여율 | 이수율 · 미이수 인원 | 1차 퀴즈 정답률 · 오답 재도전 회복률 |
| 일별 활성 · 기능별 이용 (SOS 제외) | 항목별 충족률 | 카드뉴스 자기평가 변화 |
| 식별형은 교육생, 익명형은 참여 기기 단위 | 점수와 무관 · 수동 인정 반영 | AI 팀장 평균 점수 (평가 성공만) · 주제별 |

- 5명 미만 집계는 **"표본 부족"** 으로 가리고, 개인 학습(B2C) 기록은 기관 지표에 넣지 않습니다.

<br>

## 🎬 프로토타입 구현

### 기능 구현 화면

<details open>
<summary><b>📱 교육생 참여 (모바일)</b></summary>
<br>

| ① 교육 코드 | ② 식별번호 · PIN | ③ 공유 범위 확인 |
| :-: | :-: | :-: |
| <img src="docs/b2g/images/05-m-code.png" width="240" alt="교육 코드 입력"> | <img src="docs/b2g/images/06-m-identify.png" width="240" alt="식별번호와 PIN 입력"> | <img src="docs/b2g/images/07-m-consent.png" width="240" alt="공유 범위 확인"> |

</details>

<details open>
<summary><b>🧑‍💼 기관 관리자</b></summary>
<br>

| 교육생 명단 | 교육생 상세 | 수동 이수 인정 | 교육 성과 보고서 |
| :-: | :-: | :-: | :-: |
| <img src="docs/b2g/images/12-trainees.png" alt="교육생 명단"> | <img src="docs/b2g/images/14-trainee-detail.png" alt="교육생 상세 이수 항목"> | <img src="docs/b2g/images/15-manual-approval.png" alt="수동 이수 인정 모달"> | <img src="docs/b2g/images/17-reports.png" alt="교육 성과 보고서 CSV 미리보기"> |
| 이름 없이 식별번호로 · 남은 항목 | 항목별 충족 · AI 평가 실패도 학습 완료면 충족 | 사유 필수 · 감사 로그 | 실적 보고용 CSV |

</details>

<details>
<summary><b>🏝 기존 B2C 첫 화면은 그대로 (AS-IS → TO-BE)</b></summary>
<br>

| AS-IS · 원본 B2C | TO-BE · 진입 요소만 추가 |
| :-: | :-: |
| <img src="docs/b2g/images/00-asis-b2c-intro.png" alt="원본 B2C 첫 화면"> | <img src="docs/b2g/images/01-first-screen.png" alt="통합 진입 첫 화면"> |

스크롤 스토리 · 사무실은 원본과 픽셀 단위로 비교해 같음을 확인했습니다.

</details>

### 프로토타입 작동 구조

```mermaid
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

- 실제 DB · 서버 없이 **가상 데이터**로 화면 흐름 · 권한 · 상태 판정 · CSV 형식을 검증하는 프로토타입입니다.
- 운영 중인 B2C 서비스 · DB에는 연결하지 않습니다 (실행 시 접속 불가 더미 주소만 사용).

<br>

## ✅ 검증 결과 및 향후 과제

| 검증 | 결과 |
| :-- | :-- |
| 관리자 업무 흐름 (기수 · 코드 · 명단 · PIN · 수동 인정 · 취소 · 보고서 · 감사 로그) | 자동 점검 231개 항목 통과 |
| 참여 · 권한 · 기관 분리 · 로그아웃 | 자동 점검 71개 항목 통과 |
| 기존 B2C 첫 화면 · 스크롤 스토리 보존 | 원본과 픽셀 비교 30구간 차이 0% |
| 3개 역할 전 화면 (1440 · 360px) | 이용을 막는 문제 0건 |

> [!IMPORTANT]
> **한계** — 기관 요구는 **가정**해서 정의했고, 검증은 **가상 데이터 프로토타입**에서 한 것입니다. 실제 기관 담당자 인터뷰와 교육생 검증, 실제 DB · 서버 구현은 다음 단계입니다.<br>
> 프로토타입 코드는 AI 코딩 도구(Claude Code)로 구현했고, 정책 · 화면 결정과 검수는 직접 했습니다.

<br>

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

<br>

<div align="center">

**🏝️ 원래 서비스: [젠지표류기 (B2C 팀 프로젝트)](README_B2C.md)**

<sub>개인 프로젝트 · 현정현 · 2026</sub>

</div>

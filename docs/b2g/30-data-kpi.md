# 30. ERD · 데이터 처리 · KPI 산출 기준

## 1. ERD

기존 테이블(회색 주석 "기존")은 **수정하지 않는다**. 신규 테이블은 기존 기록과 `auth.users.id` 하나로만 이어진다.

```mermaid
erDiagram
  orgs ||--o{ cohorts : "운영"
  orgs ||--o{ org_staff : "담당자"
  cohorts ||--o{ completion_rules : "이수 기준 (버전)"
  cohorts ||--o{ trainees : "사전 명단 (식별형)"
  cohorts ||--o{ join_codes : "참여 코드"
  cohorts ||--o{ memberships : "참여"
  cohorts ||--o{ cohort_stat_snapshots : "보존 만료 통계"
  trainees ||--o| memberships : "식별형: 1명 1참여"
  join_codes ||--o{ memberships : "참여 경로"
  join_codes ||--o{ join_attempts : "시도 기록"
  memberships ||--|{ space_sessions : "기기(익명 사용자)"
  auth_users ||--o| space_sessions : "없으면 B2C"
  auth_users ||--o{ lt_visits : "기존"
  auth_users ||--o{ lt_attempts : "기존"
  auth_users ||--o{ lt_events : "기존"
  auth_users ||--o{ simulation_attempts : "기존"
  auth_users ||--o{ checklist_completions : "기존"
  auth_users ||--o{ sos_sessions : "기존"
  auth_users ||--o{ org_staff : "담당자 계정"

  orgs { uuid id PK
    text name
    text kind
    text status
    date contract_starts_on
    date contract_ends_on
    int default_retention_months }
  cohorts { uuid id PK
    uuid org_id FK
    text name
    text mode
    date starts_on
    date ends_on
    date retention_until
    timestamptz canceled_at
    uuid canceled_by
    text cancel_reason
    timestamptz ended_early_at }
  completion_rules { uuid cohort_id FK
    int version
    jsonb rule
    uuid created_by
    timestamptz created_at }
  trainees { uuid id PK
    uuid cohort_id FK
    text trainee_no
    text pin_hash
    smallint failed_streak
    smallint failed_total
    timestamptz locked_until }
  join_codes { uuid id PK
    uuid cohort_id FK
    text code UK
    timestamptz expires_at
    int max_uses
    int use_count
    text status }
  memberships { uuid id PK
    uuid cohort_id FK
    uuid org_id FK
    uuid trainee_id FK
    uuid join_code_id FK
    text consent_version
    timestamptz consented_at }
  space_sessions { uuid user_id PK
    uuid membership_id FK
    timestamptz linked_at
    timestamptz unlinked_at }
  join_attempts { bigint id PK
    uuid join_code_id FK
    uuid trainee_id
    boolean success
    timestamptz at }
  org_staff { uuid user_id PK
    uuid org_id PK
    text role
    uuid invited_by
    timestamptz revoked_at }
  cohort_stat_snapshots { uuid cohort_id FK
    jsonb stats
    jsonb suppressed
    timestamptz created_at }
  admin_audit_log { bigint id PK
    uuid actor
    uuid org_id
    text action
    text target
    jsonb detail
    timestamptz at }
```

### 1.1 핵심 관계

| 관계 | 의미 |
| --- | --- |
| `memberships` | "한 학습자가 한 기수에 참여함" 1건. 식별형은 교육생 1명당 1건, 익명형은 기기(공간) 1개당 1건 |
| `space_sessions` | 익명 사용자 ↔ 참여. **`user_id`가 PK** → 익명 사용자 하나는 최대 한 참여에만 속함. 식별형 교육생은 기기 수만큼 행이 생김 |
| `space_sessions`에 없는 사용자 | B2C 개인 학습 공간 |
| 기관 귀속 판정 | 기록의 `user_id` → `space_sessions` → `memberships.cohort_id` → `cohorts.org_id`. 조인 한 번으로 정해지며 모호한 경우가 없음 |

### 1.2 테이블 정의 (신규)

| 테이블 | 주요 열 · 제약 |
| --- | --- |
| `orgs` | `kind in (gov, public, company, edu)`, `status in (active, paused, ended)`, `default_retention_months` 1~60 기본 12. `name`·`contract_starts_on`·`contract_ends_on` 수정은 플랫폼 운영자 RPC만 (`id` 불변 → 기수·담당자·학습 데이터 연결 유지), 수정마다 `admin_audit_log`에 action `org_update`, target = 기관 ID, `detail` = 이전·이후 값 |
| `cohorts` | `mode in (anonymous, identified)` 생성 후 변경 불가, `ends_on >= starts_on`, `retention_until` 기본 = `ends_on + default_retention_months`. **상태 판정**: 보존 기한 지남 → 보존 만료 · `canceled_at` 있음 → 취소 · `ended_early_at` 있음 → 종료 · 날짜(오늘 < 시작 → 예정, ≤ 종료 → 진행, 그 뒤 → 종료). 취소는 `canceled_at is null and 오늘 < starts_on`일 때만, `cancel_reason` 필수, 일정·보존 기한 변경 없음. 조기 종료는 진행 중일 때만, `ends_on` = 오늘 + `ended_early_at`. 취소·종료 기수의 `join_codes`는 참여 검증에서 비활성으로 취급하고 새 발급 거절 |
| `completion_rules` | `(cohort_id, version)` PK. 변경 시 새 버전 추가, 판정은 최신 버전 |
| `trainees` | `unique(cohort_id, trainee_no)`, `trainee_no ~ '^[A-Za-z0-9-]{1,40}$'`, `pin_hash`는 bcrypt. 이 열은 어떤 RPC·뷰도 반환하지 않음 |
| `join_codes` | `code` 8자(혼동 글자 제외 32자 집합), `status in (active, paused, revoked)` |
| `memberships` | 식별형은 `trainee_id` 필수 + `unique(trainee_id)`, 익명형은 null. `consent_version` = 동의한 고지 문구 버전 |
| `space_sessions` | `user_id` PK → `auth.users(id) on delete cascade`, `unlinked_at`이 있으면 해제된 기기 |
| `join_attempts` | 코드별·교육생별 시도 기록. 보존 만료 또는 90일 후 삭제 |
| `org_staff` | `role in (org_admin, org_viewer)`, 익명 사용자 불가 |
| `cohort_stat_snapshots` | 비식별 집계 JSON만. 식별번호·`user_id` 포함 금지 |
| `admin_audit_log` | insert만 허용(수정·삭제 권한 없음). 대상은 ID로만 기록하고 식별번호 원문은 남기지 않음 |
| `completion_overrides` | 수동 이수 인정. `(membership_id, item, target)` 단위, `reason` 필수, `granted_by`, `granted_at`, `revoked_at`. 보존 만료 시 함께 삭제 |

모든 신규 테이블: RLS 활성화, `anon`·`authenticated` 직접 권한 회수, 읽기·쓰기는 `security definer` RPC로만.

### 1.3 기존 테이블 추가 열 — `simulation_attempts`

| 열 | 타입 | 값 | 기존 행 |
| --- | --- | --- | --- |
| `completion_status` | text | `completed_goal` · `completed_turns` · `incomplete_short` · `incomplete_invalid` (§5.5) | null = 판정 전 기록 |
| `end_reason` | text | `goal` 팀장이 목표 달성으로 마무리 · `max_turns` 답변 5회 · `user` 사용자가 평가 요청 | null |
| `valid_turns` | smallint | 유효 답변 수 | null |
| `valid_chars` | smallint | 유효 답변 글자 수 합계 (공백 제외) | null |
| `invalid_reasons` | jsonb | 사유 코드별 횟수만 (`noise`, `repeat`, `near_repeat`, `random`, `echo`, `short`). 원문 없음. 기관 화면 비노출 | null |
| `eval_status` | text not null | `scored` 평가 성공 · `failed_format` AI 응답 형식 오류 · `failed_error` AI 호출 오류·시간 초과 | `fallback`으로 채움 |
| `session_ref` | uuid | 같은 대화(세션 토큰의 `sessionId`) | null |
| `retry_of` | uuid → `simulation_attempts.id` | 이 행이 재평가한 실패 행 | null |
| `superseded_by` | uuid → `simulation_attempts.id` | 재평가에 성공해 대체된 실패 행에 기록 | null |

- 학습 완료 열 4개는 **평가 AI 호출 전에** 서버가 세션 토큰의 대화 기록으로 계산한다. 평가가 실패해도 값이 정해진다.
- 재평가 행은 원래 행의 학습 완료 값을 그대로 복사한다 (같은 대화).

- `failed_error` 행은 점수·피드백·답변 원문 열이 모두 비어 있다.
- 같은 `session_ref`의 평가 재시도는 최대 3회, 세션 토큰 유효 시간(4시간) 안에서만 가능하다.
- 다시 답변하기(`attempt` 증가, 새 대화)와 평가 재시도(같은 대화, `attempt` 유지)는 다르다.

## 2. PIN 처리

| 단계 | 처리 |
| --- | --- |
| 생성 | DB에서 `gen_random_bytes` 기반 6자리 숫자 → `crypt(pin, gen_salt('bf', 10))` 저장 → 원문은 응답 1회에만 담고 저장하지 않음 |
| 배부 | 명단 등록 RPC 응답으로 `(식별번호, PIN)` 목록을 한 번만 반환 → 브라우저에서 CSV로 저장. 서버는 다시 만들 수 없음 |
| 검증 | `org_join_identified(code, trainee_no, pin)` 한 함수 안에서: 코드 상태 → 코드 시간당 실패 수 → 교육생 잠금 → bcrypt 비교 → 실패 횟수 갱신. 교육생이 없을 때도 더미 해시로 비교해 응답 시간 차이를 없앰 |
| 잠금 | 실패 시 `failed_streak+1`, `failed_total+1`. streak 5 → `locked_until = now()+15분`, streak 초기화. total 10 → 재발급 전까지 잠금. 성공 시 streak만 초기화 |
| 코드 보호 | 코드별 최근 1시간 실패 100회 초과 → 코드 `paused`, 관리자 화면 경고. 전체 교육생 대상 무작위 시도를 제한 |
| 재발급 | 새 해시로 교체, streak·total·잠금 초기화, 선택 시 `space_sessions.unlinked_at` 일괄 기록, 감사 로그 |

> 6자리 PIN 자체의 경우의 수는 100만 개라 해시만으로는 오프라인 대입을 막지 못한다. 보호는 (1) 해시를 DB 밖으로 내보내지 않는 권한 설계와 (2) 시도 횟수 제한에 기댄다.

## 3. 학습 공간 처리 (클라이언트)

| 항목 | 개인 학습 공간 (B2C) | 기관 공간 |
| --- | --- | --- |
| Supabase 세션 저장 키 | 기존 기본 키 (변경 없음) | `genz.space.<membershipId>.auth` |
| 로컬 상태 키 | 기존 키 그대로 (`genz_quiz_scores` 등) | `genz.space.<membershipId>:` + 기존 키 |
| 공간 목록 | — | `genz.spaces.v1` (`membershipId`, 기관명, 기수명). 접속할 때마다 서버 `my_spaces()`로 유효성 확인 → 해제·만료된 공간은 로컬 데이터까지 삭제 |
| 학습 추적 큐 | 기존 | 공간별 큐. 공간 전환 전 큐를 비우거나 공간별로 유지 |

## 4. 보존 만료 처리

### 4.1 순서 (매일 03:00 KST, `retention_until < 오늘`인 기수)

1. **대상 확정**: 해당 기수 `memberships` → `space_sessions.user_id` 목록. 이 목록 밖의 사용자는 절대 다루지 않는다. 목록 사용자 중 `space_sessions`가 없는 사용자(B2C)가 섞이면 즉시 중단한다.
2. **스냅샷**: 기수 통계 계산 → §4.2 재식별 검토 기준 적용 → `cohort_stat_snapshots` 저장 (억제 항목 목록 포함). 실패하면 이후 단계를 진행하지 않는다.
3. **원본 학습 기록 삭제** (한 트랜잭션, 대상 사용자만, 아래 순서):

   | 순서 | 테이블 | 이유 |
   | --- | --- | --- |
   | 1 | `lt_answers`, `lt_attempt_items`, `lt_quiz_progress` | `lt_attempts`를 참조 |
   | 2 | `lt_attempts` (오답 재도전 → 전체 응시 순) | `source_attempt_id` 자기 참조 |
   | 3 | `lt_events` | `lt_visits` 참조 |
   | 4 | `lt_visits` | |
   | 5 | (해당 없음) | SOS는 기관 공간에서 저장하지 않고, 고민상담소는 비활성·서버 저장 없음. 방어적으로 `sos_sessions`에 대상 사용자 행이 있으면 배치를 중단하고 운영자에게 알림 (비저장 경로 오작동 탐지) |
   | 6 | `auth.users` (공간 익명 사용자) | `simulation_attempts`, `checklist_completions`, `personal_checklists`, `calendar_quiz_attempts`는 cascade로 함께 삭제 |

4. **식별·연결 정보 삭제**: `trainees`(식별번호·PIN 해시), `space_sessions`, `memberships`, `join_attempts`, 해당 기수 `join_codes`
5. 기수 상태 `보존 만료`, 실행 결과(테이블별 삭제 건수만) 감사 로그. 식별번호·`user_id`는 남기지 않는다.

- 기관 관리자 화면에서 만료 30일 전부터 "삭제 예정 건수"를 미리 보여 준다.
- 배치가 중간에 실패하면 트랜잭션 전체를 되돌리고 다음 날 다시 시도한다. 3회 연속 실패하면 플랫폼 운영자에게 알린다.

### 4.2 비식별 통계 재식별 검토 기준

| 기준 | 내용 |
| --- | --- |
| 최소 집단 크기 | 모든 칸 n ≥ 5. 미달 칸은 값 대신 "억제" |
| 기수 전체가 5명 미만 | 기수 스냅샷을 남기지 않음 (기관 연간 합계에만 합산) |
| 개인 단위 행 | 스냅샷에 두지 않음 |
| 교차 분석 | 한 차원까지만 (예: 직장 경험별 평균). 각 칸 n ≥ 5일 때만 |
| 분포 값 | 평균만 저장, 중앙값·사분위는 n ≥ 10일 때만, 최솟값·최댓값 저장 안 함 |
| 시간 정보 | 월 단위로 낮춤 |
| 자유 입력 | 저장 안 함 |
| 차분 공격 | 같은 기수의 스냅샷은 1회만 생성 (재계산으로 빼기 비교 방지) |
| 검토 절차 | 배치가 기준을 자동 적용 → 첫 3개 기관은 플랫폼 운영자가 억제 결과를 직접 확인 |

---

## 5. KPI 산출 기준

### 5.1 공통 규칙

| 규칙 | 내용 |
| --- | --- |
| 집계 단위 (학습자) | 식별형 = **교육생**(여러 기기 기록 합산), 익명형 = **참여(기기)** |
| 대상 기록 | 해당 기수 `memberships`에 연결되고 `unlinked_at`이 없는 `space_sessions`의 `user_id` 기록 |
| 기간 | 기수 `starts_on 00:00` ~ `ends_on 24:00` (KST). 기간 밖 기록은 이수·성취도에서 제외 |
| 제외 | 테스트 퀴즈(`is_test`), 중단된 응시(`completed=false`), AI 평가 실패 행(성취도에서만) |
| 퀴즈 응시 구분 | 1차 = 첫 완료 전체 응시, 2차 = 1차를 출처로 한 첫 완료 오답 재도전. 이후 재도전·전체 재응시는 이수·성취도 계산에 쓰지 않는다 (이용 건수에만 포함) |
| 소표본 | 분모 또는 집단 n < 5 → "표본 부족" |
| 기관 전체 보기 | 기수별 결과를 합산. 한 교육생은 기수마다 별도 학습자로 센다 (기수가 다르면 다른 참여) |
| B2C | `space_sessions`에 없는 사용자. 기관 KPI에 절대 포함하지 않음 |
| 갱신 | 대시보드 5분 캐시, 화면에 기준 시각 표시 |

### 5.2 참여 지표

| ID | 지표 | 산출식 | 출처 | 비고 |
| --- | --- | --- | --- | --- |
| K-P1 | 등록 인원 | 기수 `trainees` 수 | `trainees` | 식별형만 |
| K-P2 | 참여 인원 | 기간 내 `lt_visits`가 1건 이상인 학습자 수 | `lt_visits` | 익명형은 기기 수 |
| K-P3 | 참여율 | K-P2 ÷ K-P1 × 100 | — | 식별형만 |
| K-P4 | 일별 활성 | 날짜별, 그날 `lt_events`가 있는 학습자 수 | `lt_events` | |
| K-P5 | 기능별 이용 인원 | 오브제 키별로 `cardnews_opened`(files) 또는 `office_object_opened` 이벤트가 있는 학습자 수 | `lt_events.payload.object` | 오브제 ↔ 기능 이름 매핑은 `public/intro/js/office.js` 기준으로 P0에서 확정 |
| K-P6 | (폐지) SOS 이용 | — | — | 기관에 SOS 이용 기록·건수를 제공하지 않는다. K-P5 기능별 이용에서도 `phone`(SOS)을 제외한다. 고민상담소도 기관 공간 비활성이라 지표 없음 |
| K-P7 | AI 시뮬레이션 미완료율 | `incomplete_*` 행 ÷ 전체 행 × 100 | `simulation_attempts.completion_status` | 이탈(행 없음)은 셀 수 없음을 각주로 표시 |

### 5.3 이수 지표 (이수 여부)

| ID | 지표 | 산출식 |
| --- | --- | --- |
| K-C1 | 항목별 충족률 | 항목을 충족한 학습자 ÷ 분모 × 100 (항목 4개 각각) |
| K-C2 | 이수율 | 켜진 항목을 모두 충족한 학습자 ÷ 분모 × 100. 분모: 식별형 = K-P1(등록 인원), 익명형 = K-P2 |
| K-C3 | 미이수 인원 | 분모 − 이수 인원 |
| K-C4 | 평균 이수 소요일 | 이수자의 (이수 시점 − 첫 방문일) 평균 |

**이수 판정 규칙** (`completion_rules.rule`)

```json
{
  "cardnews":   { "enabled": true, "required": ["first-day", "communication"] },
  "quiz":       { "enabled": true, "keys": ["topic-01", "topic-02"], "requireReview": true },
  "simulation": { "enabled": true, "required": ["proc-01"], "minValidTurns": 3 },
  "checklist":  { "enabled": true, "required": ["<record_key>"] }
}
```

| 항목 | 충족 조건 | 충족 시점 |
| --- | --- | --- |
| 필수 카드뉴스 | `required`의 모든 콘텐츠에 `cardnews_viewed`(마지막 장 도달) 이벤트 존재 | 마지막으로 충족된 콘텐츠의 이벤트 시각 |
| 1·2차 퀴즈 | `keys`의 각 주제에 대해, 완료된 전체 응시 A(`mode='full'`, `completed`)가 있고 **A가 만점이거나 A를 출처로 한 오답 재도전(`mode='review'`, `source_attempt_id=A`)이 완료됨**. 점수 무관. `requireReview=false`면 1차만 요구 | 그 주제의 2차 완료 시각 (만점이면 1차 완료 시각) |
| 필수 AI 시뮬레이션 | `required`의 모든 시나리오에 `completion_status in ('completed_goal','completed_turns')` 행이 1건 이상. **`eval_status`는 보지 않음** | 마지막 충족 행의 `created_at` |
| 필수 체크리스트 | `required`의 모든 항목이 `checklist_completions`에 있고 `deleted_at`이 null | 마지막 충족 시각 |

- 퀴즈 1·2차는 카드뉴스 열람 순서와 무관하다 (기존 흐름 그대로).
- 여러 기기를 쓴 교육생은 모든 기기 기록을 합쳐 판정한다. 1차와 2차는 같은 기기에 있어야 한다 (오답 재도전은 출처 응시가 있는 기기에서만 시작되므로).
- AI 평가에 실패한 학습 완료 행도 이수로 인정한다. 평가 요청 전에 이탈하면 행이 없으므로 미이수다.
- `completion_status`가 null인 기존 행(이 기능 이전 기록)은 이수 판정에 쓰지 않는다. 기관 공간은 새 기능 이후에만 생기므로 실제 영향은 없다.
- 수동 이수 인정(`completion_overrides`)이 있는 항목은 기록과 무관하게 충족으로 본다. 화면에 "수동 인정" 표시.
- 체크리스트 `record_key` 형식과 카드뉴스 콘텐츠 ID 목록은 P0·P1에서 확정한다.
- 이수 기준이 바뀌면 이미 이수한 사람도 새 기준으로 다시 판정한다. 변경 이력은 화면에 남긴다.

### 5.4 학습 성취도 지표 (이수와 분리)

| ID | 지표 | 산출식 | 포함 조건 |
| --- | --- | --- | --- |
| K-A1 | 1차 퀴즈 정답률 | 학습자×주제별 **첫 완료 전체 응시**의 Σ 정답 ÷ Σ 문항 × 100 | 테스트 퀴즈 제외 |
| K-A2 | 오답 재도전 회복률 | 2차(1차를 출처로 한 첫 완료 재도전)에서 맞힌 문항 ÷ 2차 문항 수(= 1차 오답 수) × 100 | 2차가 있는 학습자·주제만. 1차 만점은 분모에서 제외 |
| K-A3 | 최종 이해도 | 학습자×주제별 (1차 정답 + 2차 정답) ÷ 전체 문항 × 100. 1차 만점이면 100 | 2차까지 끝낸 학습자, 또는 1차 만점 |
| K-A4 | 카드뉴스 자기평가 변화 | 학습자×카드뉴스별 (마지막 `after` − 첫 `before`) 평균. 범위 −4 ~ +4 | before·after 쌍이 있는 경우만. **퀴즈 지표와 섞지 않음** |
| K-A5 | AI 팀장 평균 점수 | 학습자×시나리오별 첫 대화(`attempt=1`)의 `total_score` 평균 (15점 만점). 재평가 성공 행이 있으면 그 점수 | `eval_status = 'scored'`만. **실패 행 제외** |
| K-A6 | AI 다시 답변 향상폭 | `attempt ≥ 2` 행의 (`total_score − previous_total`) 평균 | 두 점수 모두 있는 `scored` 행 |
| K-A7 | AI 평가 실패율 (운영 지표) | 실패 행(`failed_*`, 재평가로 대체되지 않은 것) ÷ 정상 완료 행 × 100 | 기관 화면에는 숨기고 플랫폼 운영자에게만 |
| K-A8 | 직장 경험별 성취도 | K-A1·K-A5를 `participant_profile` 경험 값별로 | 각 칸 n ≥ 5 |

교육생 상세(ADM-25)에는 그 교육생의 K-A1~K-A6 값만 숫자로 보여 준다. AI 평가가 실패한 시나리오는 점수 대신 "평가 실패(이수 인정)"로 표시한다.

### 5.5 AI 시뮬레이션 학습 완료 판정 (상세)

**입력**: 평가 요청 시 서버가 받은 서명된 세션 토큰 (대화 기록, `ended`, 시나리오 ID). 클라이언트가 보낸 다른 값은 쓰지 않는다.

**1단계 — 종료 방식 (`end_reason`)**

| 조건 | 값 |
| --- | --- |
| `ended = true`이고 사용자 답변 수 < 5 | `goal` (팀장이 학습 목표 충족으로 마무리. 기존 서버가 이미 `minTurns` 이후·질문으로 끝나지 않을 때만 허용) |
| 사용자 답변 수 ≥ 5 | `max_turns` |
| `ended = false` | `user` (사용자가 "대화 끝내고 피드백 받기") |

**2단계 — 유효 답변 판정** (사용자 답변을 순서대로 하나씩, 위에서부터 처음 걸리는 규칙 적용)

| 순서 | 규칙 | 조건 | 결과 | 사유 코드 |
| --- | --- | --- | --- | --- |
| 1 | 의미 없음 | 정규화 후 한글 완성형·영문·숫자가 하나도 없음 (자모·기호·이모티콘만) | **무효 확정** | `noise` |
| 2 | 완전 반복 | 앞선 답변 중 하나와 정규화 후 완전히 같음 | **무효 확정** | `repeat` |
| 3 | 짧아도 유효 · 질문 | 물음표로 끝나거나 의문 어미(~까요, ~나요, ~가요, ~죠, ~인가요, ~ㄹ까요) 또는 의문사(언제, 어디, 누구, 어떻게, 왜, 무엇·뭐) 포함 | **유효** | — |
| 4 | 짧아도 유효 · 확인·보고 | 확인·보고 표현 사전과 일치 (확인했습니다, 완료했습니다, 보고드립니다, 공유드릴게요, 전달했습니다, 정리했습니다, 처리했습니다, 알려드릴게요 등 — P1에서 시나리오별로 보강) | **유효** | — |
| 5 | 짧아도 유효 · 질문에 응답 | 바로 앞 팀장 말이 질문이고, 이 답이 그 질문에 대한 **첫** 응답 | **유효** | — |
| 6 | 거의 반복 | 앞선 유효 답변과 글자 2-gram 자카드 유사도 ≥ 0.8 | 무효 후보 | `near_repeat` |
| 7 | 무작위 입력 | 10자 이상이고 고유 글자 수 ÷ 전체 글자 수 < 0.3 | 무효 후보 | `random` |
| 8 | 팀장 말 따라 쓰기 | 바로 앞 팀장 말과 유사도 ≥ 0.8 | 무효 후보 | `echo` |
| 9 | 짧은 답 | 의미 있는 글자 5자 미만이고 3~5에 해당하지 않음 | 무효 후보 | `short` |
| 10 | 그 외 | — | **유효** | — |

- 정규화: 공백·문장부호 제거, 영문 소문자화, 반복 문자 축약하지 않음.
- 3~5(짧아도 유효)를 6~9(무효 후보)보다 먼저 본다. 그래서 **5자 미만이라는 이유만으로 무효가 되지 않는다.**
- MVP에서는 무효 후보도 유효 답변 수에서 뺀다 (보수적). 사유 코드별 **횟수만** `invalid_reasons`에 저장한다 (예: `{"repeat":2,"short":1}`). 답변 원문은 저장하지 않는다.
- 욕설·비하 답변은 기존 서버가 거절해 대화에 들어오지 않는다. 위기 신호 답변도 대화 기록에 들어가지 않는다.
- `invalid_reasons`는 플랫폼 운영자의 보정 통계에만 쓰고 기관 화면에는 보여 주지 않는다.

**임계값과 보정 계획 (P1)**

| 값 | 초기값 | 보정 방법 |
| --- | --- | --- |
| 유사도 (6·8) | 0.8 | 테스트 대화 세트에서 거짓 무효율 ≤ 5%, 반복 탐지율 ≥ 90%가 되는 값 |
| 고유 글자 비율 (7) | 0.3 | 〃 |
| 짧은 답 기준 (9) | 5자 | 〃 |
| 확인·보고 사전 (4) | 기본 목록 | 시나리오별 `idealBehaviors`에서 표현 추출해 보강 |

- **테스트 대화 세트**: 대화 원문을 서비스에 저장하지 않으므로 운영 데이터를 쓸 수 없다. 팀이 시나리오별로 ① 모범 대화 ② 짧지만 적절한 대화 ③ 반복·무의미 대화 ④ 동문서답 대화를 각 5건 이상 직접 작성해 보정·회귀 테스트에 함께 쓴다 (QA SIM-10f).
- 보정 결과와 바뀐 값은 이 문서에 기록하고, 값이 바뀌어도 기존 행은 다시 계산하지 않는다 (판정 당시 기준 유지).

**3단계 — 학습 완료 상태 (`completion_status`)**

| 순서 | 조건 | 결과 |
| --- | --- | --- |
| 1 | 유효 답변 글자 수 합계 < 30 | `incomplete_invalid` (답변 수가 충분해도) |
| 2 | `end_reason = goal`이고 유효 답변 ≥ 시나리오 `minTurns`(기본 2) | `completed_goal` |
| 3 | `end_reason ∈ {max_turns, user}`이고 유효 답변 ≥ `minValidTurns`(기본 3) | `completed_turns` |
| 4 | 전체 답변 수는 기준 이상이지만 유효 답변이 기준 미만 | `incomplete_invalid` |
| 5 | 그 외 | `incomplete_short` |

- `minValidTurns`는 기수 이수 기준에서 2~5로 조정한다. 판정은 저장 시점의 기본값(3)으로 계산하고, 기수 기준이 다르면 이수 판정 때 `valid_turns`로 다시 비교한다 (그래서 `valid_turns`를 저장).
- `completed_goal`의 최소 답변 수는 시나리오 설계값이라 기수에서 바꾸지 않는다.

**4단계 — 평가** (기존과 같음) → `eval_status`. 학습 완료 상태는 평가 결과로 바뀌지 않는다.

**목표 달성과 답변 유효성의 구분**

| | 목표 달성 | 답변 유효성 |
| --- | --- | --- |
| 묻는 것 | 학습 목표에 맞는 대응을 했는가 | 대화에 실제로 참여했는가 |
| 판단 주체 | 대화 AI (기존 `shouldEnd`) | 서버 규칙 |
| 저장 | `end_reason = goal` | `valid_turns`, `valid_chars`, `invalid_reasons` |
| 학습 완료에서의 역할 | 최소 답변 수를 낮춰 주는 조기 종료 조건 | 모든 종료 방식에 적용되는 하한선 |

목표를 달성해도 유효 답변이 부족하면 완료가 아니고, 유효 답변이 많아도 목표 달성은 아니다 (이 경우 `completed_turns`).

**오판 유형**

| 유형 | 예 | 결과 | 구제·완화 |
| --- | --- | --- | --- |
| 거짓 무효 | 사전에 없는 짧은 보고 "넘겼어요" | 유효 답변 부족 → 미완료 | 사전 보강(P1), "같은 상황 다시하기", 기관 관리자 수동 인정 |
| 거짓 무효 | 같은 내용을 일부러 다시 확인 ("4시까지 맞죠?" 두 번) | 두 번째가 `near_repeat` | 질문형은 3번에서 유효 처리되므로 대부분 구제. 완전히 같은 문장은 무효 |
| 거짓 무효 | 팀장 지시를 복창하며 확인 ("A 먼저 하고 B는 확인 후 시작할게요") | `echo` | 유사도 0.8 보정 시 복창 사례를 테스트 세트에 포함 |
| 거짓 유효 | 길고 서로 다르지만 상황과 무관한 답 | 유효 | MVP 한계. 평가 점수로만 드러남 |
| 거짓 유효 | 모범답안·외부 글 붙여넣기 | 유효 | MVP 한계 |
| 목표 판단 오류 | 대화 AI가 너그럽게 일찍 마무리 | `completed_goal` | 기존 최소 답변 수·질문 종료 금지 규칙 + 유효 답변 하한 |

**MVP 판단 기준으로 가능한 것 / 한계**

| 가능 (서버 규칙으로 판정) | 한계 (MVP에서 판정 불가) | 후속 방안 |
| --- | --- | --- |
| 답변 수와 종료 방식 | "목표 달성 종료"의 타당성은 대화 AI 판단에 의존 | 평가 AI 결과에 학습 포인트별 충족 여부 추가 (평가 성공 시만 보조 지표로 사용) |
| 짧은 답·같은 답 반복·무작위 입력·팀장 말 복사 | 길고 서로 다르지만 상황과 무관한 답 (동문서답) | 대화 AI 응답에 이미 만드는 `userIntent`를 이용한 관련성 표시 |
| 평가 실패와 무관한 일관된 판정 | 모범답안·외부 글 복사·붙여넣기 | 입력 속도·붙여넣기 이벤트 기록 (개인정보 검토 필요) |
| 기존 대화·점수 로직 무변경 | 위기 안내로 대화가 멈춘 학습자는 답변 수가 부족할 수 있음 | 기관 관리자의 수동 이수 인정 (사유는 "기타"로, 위기 안내 여부는 기관에 노출하지 않음) |
| | 한 대화를 다른 기기에서 이어갈 수 없음 (토큰 4시간) | 기기 간 동기화 (후속) | 어떤 문항을 틀렸는지, AI에 무엇이라 답했는지는 보여주지 않는다.

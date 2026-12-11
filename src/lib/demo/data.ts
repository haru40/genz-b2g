// B2G 관리자 프로토타입 — 가상 데이터와 판정 로직
// 실제 인증·DB를 쓰지 않는다. 모든 기관·계정·번호·수치는 가상이다.
// 판정 규칙은 docs/b2g/30-data-kpi.md (이수 판정, KPI) 를 단순화해 옮긴 것이다.

export type Role = 'platform' | 'org_admin' | 'org_viewer';

export const ROLE_LABEL: Record<Role, string> = {
  platform: '플랫폼 운영자',
  org_admin: '기관 관리자',
  org_viewer: '기관 열람자',
};

export type DemoAccount = { email: string; name: string; role: Role; orgIds: string[]; note: string };

export const DEMO_PASSWORD = 'demo1234';
export const DEMO_MFA_CODE = '123456';

export const ACCOUNTS: DemoAccount[] = [
  { email: 'ops@genz-demo.example', name: '운영팀 데모', role: 'platform', orgIds: [], note: '모든 기관 · 공통 콘텐츠 · 감사 로그' },
  { email: 'admin@garam.example', name: '가람시 교육 책임자', role: 'org_admin', orgIds: ['org-garam'], note: '가람시 청년일자리센터 전체 관리' },
  { email: 'viewer@garam.example', name: '가람시 교육 실무자', role: 'org_viewer', orgIds: ['org-garam'], note: '가람시 청년일자리센터 조회 · 보고서만' },
  { email: 'admin@nuri.example', name: '누리군 교육 책임자', role: 'org_admin', orgIds: ['org-nuri'], note: '다른 기관 — 가람시 데이터가 보이지 않는지 확인용' },
];

export type OrgKind = 'gov' | 'public' | 'company' | 'edu';
export const ORG_KIND_LABEL: Record<OrgKind, string> = { gov: '지자체', public: '공공기관', company: '기업', edu: '교육기관' };
export type OrgStatus = 'active' | 'paused' | 'ended';
export const ORG_STATUS_LABEL: Record<OrgStatus, string> = { active: '운영', paused: '일시정지', ended: '종료' };

export type Org = {
  id: string; name: string; kind: OrgKind; status: OrgStatus;
  contractFrom: string; contractTo: string; retentionMonths: number;
  /** 기관 정보(기관명·계약 기간) 변경 이력 — 플랫폼 운영자만 수정 (README §9 #14). id 는 바뀌지 않는다 */
  history?: { at: string; by: string; summary: string }[];
};

export type CompletionRule = {
  cardnews: { enabled: boolean; required: string[] };
  quiz: { enabled: boolean; topics: string[]; requireReview: boolean };
  simulation: { enabled: boolean; required: string[]; minValidTurns: number };
  checklist: { enabled: boolean; required: string[] };
};

export type CohortMode = 'identified' | 'anonymous';
export type Cohort = {
  id: string; orgId: string; name: string; mode: CohortMode;
  startsOn: string; endsOn: string; retentionUntil: string; rule: CompletionRule;
  ruleHistory: { at: string; by: string; summary: string }[];
  /** 교육 취소 (예정 기수만, README §9 #13) — 일정·기록은 그대로 두고 일시·사유·처리자만 남긴다 */
  canceledAt?: string; canceledBy?: string; cancelReason?: string;
  /** 조기 종료 (진행 기수만) — 이 값이 있으면 종료일과 관계없이 즉시 '종료' */
  endedEarlyAt?: string;
};

export type CohortStatus = '예정' | '진행' | '종료' | '취소' | '보존 만료';

export type CodeStatus = 'active' | 'paused' | 'revoked' | 'expired';
export const CODE_STATUS_LABEL: Record<CodeStatus | 'inactive', string> = { active: '사용 중', paused: '정지', revoked: '폐기', expired: '만료', inactive: '비활성' };
export type JoinCode = {
  code: string; cohortId: string; expiresOn: string; maxUses: number | null; uses: number;
  status: CodeStatus; createdOn: string; pausedReason?: string;
};

export type QuizState = { topic: string; first: boolean; second: 'done' | 'exempt' | 'todo'; firstRate: number | null; recovery: number | null; at: string | null };
export type SimStatus = 'complete' | 'complete_eval_failed' | 'incomplete_short' | 'incomplete_invalid' | 'none';
export type SimState = { scenario: string; status: SimStatus; score: number | null; at: string | null };
export type ItemKey = 'cardnews' | 'quiz' | 'simulation' | 'checklist';
export type Override = { item: ItemKey; target: string; reason: string; by: string; at: string };
export type HistoryEntry = { at: string; by: string; action: string; detail: string };
export type Device = { id: string; linked: string; last: string };

export type Trainee = {
  id: string; cohortId: string;
  no: string;              // 식별번호 (익명형 참여는 빈 문자열)
  pin?: string;            // 데모 참여 화면 확인용. 실제 서비스는 해시만 저장하고 어디에도 보여주지 않는다
  joined: boolean;
  devices: Device[];
  lastActive: string | null;
  lock: 'none' | 'temp' | 'reissue';
  cardnews: Record<string, string | null>;
  quiz: QuizState[];
  sim: SimState[];
  checklist: Record<string, string | null>;
  selfCheck: { content: string; before: number; after: number }[];
  experience: 'pre_job' | 'under_1m' | '1m_1y' | 'over_1y' | 'no_answer';
  overrides: Override[];
  history: HistoryEntry[];
};

export type Staff = { email: string; orgId: string; role: 'org_admin' | 'org_viewer'; status: 'active' | 'invited'; lastLogin: string | null; mfa: boolean };

export type ContentKind = 'cardnews' | 'quiz' | 'checklist';
export type ContentItem = {
  id: string; kind: ContentKind; topic: string; title: string; version: number;
  status: 'published' | 'draft'; hidden: boolean; updatedAt: string; body: string;
};

export type AuditEntry = { at: string; actor: string; role: Role; orgId: string | null; action: string; target: string };

export type DemoStore = {
  orgs: Org[]; cohorts: Cohort[]; codes: JoinCode[]; trainees: Trainee[];
  staff: Staff[]; content: ContentItem[]; audit: AuditEntry[]; seq: number;
};

// ---------- 콘텐츠 목록 (기존 서비스의 7개 주제) ----------

export const TOPICS = ['조직 이해·적응', '업무 절차·기준', '질문·소통', '협업·동료 존중', '직장 관계·예절', '근무·재택 수칙', '공용 공간·비품'];

export const CARDNEWS: { id: string; topic: string; title: string }[] = [
  { id: 'first-day', topic: TOPICS[0], title: '첫 출근의 시작' },
  { id: 'org-now', topic: TOPICS[0], title: '현재 조직 이해하기' },
  { id: 'approval-flow', topic: TOPICS[1], title: '권한과 승인 절차' },
  { id: 'read-vs-understand', topic: TOPICS[2], title: '읽음과 이해는 달라요' },
  { id: 'collab-request', topic: TOPICS[3], title: '협업 요청 정리하기' },
  { id: 'peer-basics', topic: TOPICS[4], title: '동료 관계의 기본' },
  { id: 'remote-rules', topic: TOPICS[5], title: '재택근무 기본 수칙' },
  { id: 'shared-items', topic: TOPICS[6], title: '공용 비품 관리' },
];

export const SCENARIOS: { id: string; title: string }[] = [
  { id: 'proc-upload', title: '업로드 권한이 없을 때' },
  { id: 'report-change', title: '보고 기준이 바뀌었을 때' },
  { id: 'extra-task', title: '추가 업무를 받았을 때' },
  { id: 'approval-gap', title: '승인 절차가 다를 때' },
];

export const CHECKLISTS: { id: string; title: string }[] = [
  { id: 'ck-first-week', title: '첫 주 실천 체크리스트' },
  { id: 'ck-meeting', title: '회의 준비 체크리스트' },
  { id: 'ck-remote', title: '재택근무 준비 체크리스트' },
];

export const DEFAULT_RULE: CompletionRule = {
  cardnews: { enabled: true, required: ['first-day', 'org-now', 'approval-flow', 'read-vs-understand', 'peer-basics'] },
  quiz: { enabled: true, topics: [...TOPICS], requireReview: true },
  simulation: { enabled: true, required: ['proc-upload', 'report-change'], minValidTurns: 3 },
  checklist: { enabled: false, required: [] },
};

export const ITEM_LABEL: Record<ItemKey, string> = { cardnews: '필수 카드뉴스', quiz: '퀴즈 1·2차', simulation: 'AI 팀장 시뮬레이션', checklist: '필수 체크리스트' };

export const SIM_STATUS_LABEL: Record<SimStatus, string> = {
  complete: '학습 완료',
  complete_eval_failed: '학습 완료 · 평가 실패',
  incomplete_short: '미완료 (답변 부족)',
  incomplete_invalid: '미완료 (유효 답변 부족)',
  none: '미수행',
};

export const EXPERIENCE_LABEL: Record<Trainee['experience'], string> = {
  pre_job: '취업 전', under_1m: '입사 1개월 이내', '1m_1y': '1개월~1년', over_1y: '1년 초과', no_answer: '응답 안 함',
};

// ---------- 결정적 난수 (새로고침해도 같은 가상 데이터) ----------

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number, w = 4) => String(n).padStart(w, '0');
const day = (base: string, add: number) => {
  const d = new Date(base + 'T00:00:00');
  d.setDate(d.getDate() + add);
  // toISOString()은 UTC 기준이라 한국 시간(UTC+9)에서 하루 앞당겨진다 → 로컬 날짜로 만든다
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
};

function makeTrainee(cohort: Cohort, index: number, prefix: string, r: () => number): Trainee {
  const engaged = r();                          // 0 ~ 1: 높을수록 많이 학습함
  const joined = engaged > 0.16;
  const lastDay = joined ? Math.min(25, Math.floor(4 + engaged * 22)) : -1;
  const cardnews: Record<string, string | null> = {};
  CARDNEWS.forEach((c, i) => { cardnews[c.id] = joined && r() < engaged + 0.25 ? day(cohort.startsOn, 1 + i) : null; });
  const quiz: QuizState[] = TOPICS.map((topic, i): QuizState => {
    const first = joined && r() < engaged + 0.2;
    const firstRate = first ? Math.round((0.45 + r() * 0.55) * 7) / 7 : null;
    const perfect = firstRate === 1;
    const reviewed = first && !perfect && r() < engaged + 0.05;
    const recovery = reviewed ? Math.round((0.3 + r() * 0.7) * 100) / 100 : null;
    return { topic, first, second: !first ? 'todo' : perfect ? 'exempt' : reviewed ? 'done' : 'todo', firstRate, recovery, at: first ? day(cohort.startsOn, 2 + i) : null };
  });
  const sim: SimState[] = SCENARIOS.map((s, i): SimState => {
    if (!joined || r() > engaged + 0.15) return { scenario: s.id, status: 'none', score: null, at: null };
    const roll = r();
    const status: SimStatus = roll < 0.08 ? 'complete_eval_failed' : roll < 0.14 ? 'incomplete_short' : roll < 0.19 ? 'incomplete_invalid' : 'complete';
    const score = status === 'complete_eval_failed' ? null : Math.round(6 + r() * 8);
    return { scenario: s.id, status, score, at: day(cohort.startsOn, 6 + i * 2) };
  });
  const checklist: Record<string, string | null> = {};
  CHECKLISTS.forEach((c, i) => { checklist[c.id] = joined && r() < engaged ? day(cohort.startsOn, 8 + i) : null; });
  const selfCheck = joined ? CARDNEWS.filter(c => cardnews[c.id]).slice(0, 4).map(c => {
    const before = 1 + Math.floor(r() * 3);
    return { content: c.id, before, after: Math.min(5, before + Math.floor(r() * 3)) };
  }) : [];
  const devices: Device[] = joined ? Array.from({ length: engaged > 0.8 ? 2 : 1 }, (_, i) => ({ id: `d${i + 1}`, linked: day(cohort.startsOn, 1 + i * 6), last: day(cohort.startsOn, lastDay - i) })) : [];
  const exp: Trainee['experience'][] = ['pre_job', 'under_1m', 'under_1m', '1m_1y', 'over_1y', 'no_answer'];
  return {
    id: `${cohort.id}-t${pad(index, 3)}`, cohortId: cohort.id,
    no: prefix ? `${prefix}-${pad(index)}` : '',
    pin: prefix ? String(100000 + Math.floor(r() * 899999)) : undefined,
    joined, devices, lastActive: joined ? day(cohort.startsOn, lastDay) : null,
    lock: 'none', cardnews, quiz, sim, checklist, selfCheck,
    experience: exp[Math.floor(r() * exp.length)], overrides: [], history: [],
  };
}

// 포트폴리오 흐름에서 쓰는 교육생 GR27-0012 를 와이어프레임과 같은 상태로 맞춘다
function shapeShowcase(t: Trainee, cohort: Cohort) {
  t.no = 'GR27-0012'; t.pin = '482913'; t.joined = true; t.lock = 'none';
  t.devices = [{ id: 'd1', linked: day(cohort.startsOn, 1), last: day(cohort.startsOn, 10) }, { id: 'd2', linked: day(cohort.startsOn, 8), last: day(cohort.startsOn, 12) }];
  t.lastActive = day(cohort.startsOn, 12);
  CARDNEWS.forEach((c, i) => { t.cardnews[c.id] = day(cohort.startsOn, 1 + i); });
  t.quiz = TOPICS.map((topic, i): QuizState => ({ topic, first: true, second: i === 1 ? 'exempt' : 'done', firstRate: i === 1 ? 1 : 5 / 7, recovery: i === 1 ? null : 0.5, at: day(cohort.startsOn, 2 + i) }));
  t.sim = [
    { scenario: 'proc-upload', status: 'complete_eval_failed', score: null, at: day(cohort.startsOn, 8) },
    { scenario: 'report-change', status: 'incomplete_invalid', score: 8, at: day(cohort.startsOn, 12) },
    { scenario: 'extra-task', status: 'none', score: null, at: null },
    { scenario: 'approval-gap', status: 'none', score: null, at: null },
  ];
  t.selfCheck = [{ content: 'first-day', before: 2, after: 4 }, { content: 'org-now', before: 3, after: 4 }];
  t.experience = 'under_1m';
}

export function createSeed(): DemoStore {
  const orgs: Org[] = [
    { id: 'org-garam', name: '가람시 청년일자리센터', kind: 'gov', status: 'active', contractFrom: '2027-01-01', contractTo: '2027-12-31', retentionMonths: 12 },
    { id: 'org-nuri', name: '누리군 청년센터', kind: 'public', status: 'active', contractFrom: '2027-02-01', contractTo: '2028-01-31', retentionMonths: 12 },
  ];
  const rule = (r: Partial<CompletionRule> = {}): CompletionRule => JSON.parse(JSON.stringify({ ...DEFAULT_RULE, ...r }));
  const cohorts: Cohort[] = [
    { id: 'garam-1', orgId: 'org-garam', name: '2027 상반기 신규 채용 1기', mode: 'identified', startsOn: '2027-03-02', endsOn: '2027-03-27', retentionUntil: '2028-03-27', rule: rule(), ruleHistory: [{ at: '2027-02-20 10:12', by: 'admin@garam.example', summary: '기수 생성 · 기본 이수 기준' }] },
    { id: 'garam-ev', orgId: 'org-garam', name: '청년 직장생활 체험 주간', mode: 'anonymous', startsOn: '2027-03-13', endsOn: '2027-03-20', retentionUntil: '2028-03-20', rule: rule({ simulation: { enabled: false, required: [], minValidTurns: 3 } }), ruleHistory: [{ at: '2027-03-05 15:40', by: 'admin@garam.example', summary: '기수 생성' }] },
    { id: 'garam-2', orgId: 'org-garam', name: '2027 하반기 신규 채용 2기', mode: 'identified', startsOn: '2027-09-01', endsOn: '2027-09-26', retentionUntil: '2028-09-26', rule: rule(), ruleHistory: [{ at: '2027-08-18 09:05', by: 'admin@garam.example', summary: '기수 생성 · 기본 이수 기준' }] },
    { id: 'nuri-1', orgId: 'org-nuri', name: '2027 신규 공무원 과정', mode: 'identified', startsOn: '2027-03-09', endsOn: '2027-04-03', retentionUntil: '2028-04-03', rule: rule(), ruleHistory: [{ at: '2027-02-27 11:30', by: 'admin@nuri.example', summary: '기수 생성' }] },
  ];
  const codes: JoinCode[] = [
    { code: 'K7QM-4XRT', cohortId: 'garam-1', expiresOn: '2027-03-27', maxUses: 60, uses: 41, status: 'active', createdOn: '2027-02-21' },
    { code: 'P2LD-9WCE', cohortId: 'garam-1', expiresOn: '2027-03-27', maxUses: null, uses: 3, status: 'paused', createdOn: '2027-02-25', pausedReason: '입력 실패가 많아 자동 정지되었습니다' },
    { code: 'H3PN-6KWD', cohortId: 'garam-ev', expiresOn: '2027-03-20', maxUses: 200, uses: 38, status: 'active', createdOn: '2027-03-06' },
    { code: 'X4VB-7YQE', cohortId: 'garam-ev', expiresOn: '2027-03-12', maxUses: 50, uses: 0, status: 'expired', createdOn: '2027-03-05' },
    { code: 'Z8RT-2MXB', cohortId: 'nuri-1', expiresOn: '2027-04-03', maxUses: 30, uses: 18, status: 'active', createdOn: '2027-03-01' },
  ];
  const trainees: Trainee[] = [];
  const r1 = rng(2027);
  for (let i = 1; i <= 50; i++) trainees.push(makeTrainee(cohorts[0], i, 'GR27', r1));
  shapeShowcase(trainees[11], cohorts[0]);
  trainees[18].lock = 'temp';
  const r2 = rng(410);
  for (let i = 1; i <= 38; i++) trainees.push(makeTrainee(cohorts[1], i, '', r2));
  const r3 = rng(909);
  for (let i = 1; i <= 22; i++) trainees.push(makeTrainee(cohorts[3], i, 'NR27', r3));
  // 하반기 2기는 아직 명단만 있고 참여 전
  for (let i = 1; i <= 12; i++) {
    const t = makeTrainee(cohorts[2], i, 'GR27B', rng(i));
    Object.assign(t, { joined: false, devices: [], lastActive: null, selfCheck: [] });
    Object.keys(t.cardnews).forEach(k => { t.cardnews[k] = null; });
    Object.keys(t.checklist).forEach(k => { t.checklist[k] = null; });
    t.quiz = t.quiz.map((q): QuizState => ({ ...q, first: false, second: 'todo', firstRate: null, recovery: null, at: null }));
    t.sim = t.sim.map((s): SimState => ({ ...s, status: 'none', score: null, at: null }));
    trainees.push(t);
  }
  const staff: Staff[] = [
    { email: 'admin@garam.example', orgId: 'org-garam', role: 'org_admin', status: 'active', lastLogin: '2027-03-15 09:12', mfa: true },
    { email: 'viewer@garam.example', orgId: 'org-garam', role: 'org_viewer', status: 'active', lastLogin: '2027-03-14 17:40', mfa: true },
    { email: 'trainer@garam.example', orgId: 'org-garam', role: 'org_viewer', status: 'invited', lastLogin: null, mfa: false },
    { email: 'admin@nuri.example', orgId: 'org-nuri', role: 'org_admin', status: 'active', lastLogin: '2027-03-12 10:03', mfa: true },
  ];
  const content: ContentItem[] = [
    ...CARDNEWS.map((c, i) => ({ id: `cn-${c.id}`, kind: 'cardnews' as const, topic: c.topic, title: c.title, version: 1, status: 'published' as const, hidden: false, updatedAt: `2026-10-${pad(10 + i, 2)}`, body: `${c.title} — 슬라이드 6장 (가상 요약)` })),
    ...TOPICS.map((t, i) => ({ id: `qz-${i + 1}`, kind: 'quiz' as const, topic: t, title: `${t} 퀴즈 (7문항)`, version: 1, status: 'published' as const, hidden: false, updatedAt: '2026-10-20', body: '문항 7개 · 해설 포함 (가상 요약)' })),
    ...CHECKLISTS.map((c, i) => ({ id: `ck-${i + 1}`, kind: 'checklist' as const, topic: TOPICS[i], title: c.title, version: 1, status: 'published' as const, hidden: false, updatedAt: '2026-10-15', body: '실천 항목 5개 (가상 요약)' })),
  ];
  content.push({ id: 'qz-draft', kind: 'quiz', topic: TOPICS[2], title: '질문·소통 퀴즈 개정안', version: 2, status: 'draft', hidden: false, updatedAt: '2026-11-20', body: '문항 2개 수정 중 (가상)' });
  const audit: AuditEntry[] = [
    { at: '2027-03-15 09:12', actor: 'admin@garam.example', role: 'org_admin', orgId: 'org-garam', action: '로그인', target: '–' },
    { at: '2027-03-14 17:42', actor: 'viewer@garam.example', role: 'org_viewer', orgId: 'org-garam', action: '보고서 다운로드', target: '이수 현황 · 2027 상반기 신규 채용 1기' },
    { at: '2027-03-11 13:05', actor: 'admin@garam.example', role: 'org_admin', orgId: 'org-garam', action: 'PIN 재발급', target: '교육생 garam-1-t007' },
    { at: '2027-02-21 10:30', actor: 'admin@garam.example', role: 'org_admin', orgId: 'org-garam', action: '참여 코드 발급', target: 'K7QM-4XRT' },
  ];
  return { orgs, cohorts, codes, trainees, staff, content, audit, seq: 1 };
}

// ---------- 이수 판정 ----------

export type ItemResult = { key: ItemKey; label: string; enabled: boolean; done: number; total: number; satisfied: boolean };

export const hasOverride = (t: Trainee, item: ItemKey, target: string) => t.overrides.some(o => o.item === item && o.target === target);

export function targetDone(t: Trainee, rule: CompletionRule, item: ItemKey, target: string): boolean {
  if (hasOverride(t, item, target)) return true;
  if (item === 'cardnews') return !!t.cardnews[target];
  if (item === 'checklist') return !!t.checklist[target];
  if (item === 'quiz') {
    const q = t.quiz.find(x => x.topic === target);
    return !!q && q.first && (!rule.quiz.requireReview || q.second !== 'todo');
  }
  const s = t.sim.find(x => x.scenario === target);
  return !!s && (s.status === 'complete' || s.status === 'complete_eval_failed');
}

export function targetsOf(rule: CompletionRule, item: ItemKey): string[] {
  if (item === 'cardnews') return rule.cardnews.required;
  if (item === 'quiz') return rule.quiz.topics;
  if (item === 'simulation') return rule.simulation.required;
  return rule.checklist.required;
}

export const ITEM_KEYS: ItemKey[] = ['cardnews', 'quiz', 'simulation', 'checklist'];

export function evaluate(t: Trainee, rule: CompletionRule) {
  const items: ItemResult[] = ITEM_KEYS.map(key => {
    const enabled = rule[key].enabled;
    const targets = targetsOf(rule, key);
    const done = targets.filter(x => targetDone(t, rule, key, x)).length;
    return { key, label: ITEM_LABEL[key], enabled, done, total: targets.length, satisfied: !enabled || done === targets.length };
  });
  const active = items.filter(i => i.enabled);
  const complete = active.length > 0 && active.every(i => i.satisfied);
  const remaining = active.reduce((n, i) => n + (i.total - i.done), 0);
  return { items, complete, remaining, usesOverride: t.overrides.length > 0 };
}

// ---------- KPI (30-data-kpi.md §5) ----------

export const MIN_SAMPLE = 5;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function cohortMetrics(cohort: Cohort, all: Trainee[]) {
  const list = all.filter(t => t.cohortId === cohort.id);
  const joined = list.filter(t => t.joined);
  const evals = list.map(t => evaluate(t, cohort.rule));
  const completed = evals.filter(e => e.complete).length;
  const denominator = cohort.mode === 'identified' ? list.length : joined.length;
  const itemRates = ITEM_KEYS.filter(k => cohort.rule[k].enabled).map(k => {
    const ok = list.filter((t, i) => evals[i].items.find(x => x.key === k)!.satisfied).length;
    return { key: k, label: ITEM_LABEL[k], ok, total: denominator };
  });
  const topicRows = TOPICS.map(topic => {
    const qs = joined.map(t => t.quiz.find(q => q.topic === topic)!).filter(q => q.first);
    const first = avg(qs.map(q => q.firstRate ?? 0));
    const rec = avg(qs.filter(q => q.second === 'done' && q.recovery !== null).map(q => q.recovery as number));
    const final = avg(qs.filter(q => q.second !== 'todo').map(q => (q.firstRate ?? 0) + (1 - (q.firstRate ?? 0)) * (q.recovery ?? 1)));
    const card = CARDNEWS.filter(c => c.topic === topic).map(c => c.id);
    const sc = joined.flatMap(t => t.selfCheck.filter(s => card.includes(s.content)));
    return { topic, n: qs.length, first, recovery: rec, final, before: avg(sc.map(s => s.before)), after: avg(sc.map(s => s.after)) };
  });
  const scenarioRows = SCENARIOS.map(s => {
    const rows = joined.map(t => t.sim.find(x => x.scenario === s.id)!).filter(x => x.status !== 'none');
    const complete = rows.filter(x => x.status === 'complete' || x.status === 'complete_eval_failed').length;
    const incomplete = rows.filter(x => x.status.startsWith('incomplete')).length;
    const scores = rows.filter(x => x.status === 'complete' && x.score !== null).map(x => x.score as number);
    return { id: s.id, title: s.title, n: rows.length, complete, incompleteRate: rows.length ? incomplete / rows.length : null, avg: avg(scores) };
  });
  const allFirst = joined.flatMap(t => t.quiz.filter(q => q.first).map(q => q.firstRate ?? 0));
  const allSelf = joined.flatMap(t => t.selfCheck.map(s => s.after - s.before));
  const allSim = joined.flatMap(t => t.sim.filter(x => x.status === 'complete' && x.score !== null).map(x => x.score as number));
  const usage = [
    { label: '카드뉴스', n: joined.filter(t => Object.values(t.cardnews).some(Boolean)).length },
    { label: '퀴즈', n: joined.filter(t => t.quiz.some(q => q.first)).length },
    { label: 'AI 팀장', n: joined.filter(t => t.sim.some(x => x.status !== 'none')).length },
    { label: '체크리스트', n: joined.filter(t => Object.values(t.checklist).some(Boolean)).length },
  ];
  const exp = (Object.keys(EXPERIENCE_LABEL) as Trainee['experience'][]).map(k => ({ label: EXPERIENCE_LABEL[k], n: joined.filter(t => t.experience === k).length }));
  // 일별 활성 학습자 (가상 추이)
  const span = Math.max(1, Math.round((Date.parse(cohort.endsOn) - Date.parse(cohort.startsOn)) / 86400000) + 1);
  const daily = Array.from({ length: Math.min(span, 26) }, (_, i) => joined.filter(t => t.lastActive && t.devices.length && Date.parse(t.lastActive) >= Date.parse(day(cohort.startsOn, i)) && Date.parse(t.devices[0].linked) <= Date.parse(day(cohort.startsOn, i))).length);
  return {
    registered: cohort.mode === 'identified' ? list.length : null,
    participants: joined.length, completed, denominator, itemRates, topicRows, scenarioRows,
    firstRate: avg(allFirst), selfDelta: avg(allSelf), simAvg: avg(allSim), usage, exp, daily,
    small: joined.length < MIN_SAMPLE,
  };
}

// ---------- 표시 형식 (60-admin-wireframe.md §5) ----------

export const pct = (v: number | null | undefined) => (v === null || v === undefined ? '–' : `${Math.round(v * 100)}%`);
export const ratio = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–');
export const signed = (v: number | null) => (v === null ? '–' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}`);
export const one = (v: number | null) => (v === null ? '–' : v.toFixed(1));

export function nowStamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function cohortStatus(c: Cohort, today = new Date().toISOString().slice(0, 10)): CohortStatus {
  // 데모는 2027년 기수를 보여 주므로 "오늘"을 기수 기준일로 고정한다
  const ref = DEMO_TODAY ?? today;
  // 판정 순서: 보존 만료 → 취소 → 조기 종료 → 날짜 (30-data-kpi.md §1.2 cohorts)
  if (ref > c.retentionUntil) return '보존 만료';
  if (c.canceledAt) return '취소';
  if (c.endedEarlyAt) return '종료';
  if (ref < c.startsOn) return '예정';
  if (ref <= c.endsOn) return '진행';
  return '종료';
}

/** 종료·취소·보존 만료 기수 — 기존 참여 코드 비활성, 새 코드 발급·명단 등록·이수 기준 편집 불가 */
export const isClosed = (s: CohortStatus) => s === '종료' || s === '취소' || s === '보존 만료';
export const closedReason = (s: CohortStatus) => (s === '취소' ? '취소된 기수입니다' : s === '보존 만료' ? '보존 기한이 지난 기수입니다' : '종료된 기수입니다');

/** 화면에 보일 코드 상태 — 기수가 종료·취소되면 사용 중·정지 코드는 '비활성' (저장된 status 는 그대로) */
export function codeDisplayStatus(code: JoinCode, cohort: Cohort): CodeStatus | 'inactive' {
  return isClosed(cohortStatus(cohort)) && (code.status === 'active' || code.status === 'paused') ? 'inactive' : code.status;
}

// 데모 기준일: 가람시 1기 진행 중인 날짜
export const DEMO_TODAY: string | null = '2027-03-15';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 0·O·1·I·L 제외
export function newCode() {
  const pick = () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  const part = () => Array.from({ length: 4 }, pick).join('');
  return `${part()}-${part()}`;
}
export const newPin = () => String(Math.floor(100000 + Math.random() * 900000));
export const normalizeCode = (raw: string) => {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length > 4 ? `${s.slice(0, 4)}-${s.slice(4, 8)}` : s;
};

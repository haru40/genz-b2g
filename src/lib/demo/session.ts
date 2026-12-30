// 데모 전용 로그인 상태 — 브라우저 탭의 sessionStorage 에만 저장한다.
// 실제 서비스에서는 이 파일을 쓰지 않는다: Supabase Auth(초대 + MFA) 세션을 서버(proxy.ts·서버 함수)에서 검증하고,
// 권한은 DB 함수(org_role)로 판정한다. 화면에서 숨기는 것은 편의일 뿐 보안 경계가 아니다. (docs/b2g/20-functional-spec.md 참고)

import { ACCOUNTS, createSeed, DEMO_MFA_CODE, DEMO_PASSWORD, type DemoAccount, type DemoStore, type Role } from './data';

export type DemoSession = { email: string; name: string; role: Role; orgIds: string[]; at: string };

const SESSION_KEY = 'genz.demo.session.v1';
const STORE_KEY = 'genz.demo.store.v1';
const ORG_KEY = 'genz.demo.activeOrg.v1';

function storage(): Storage | null {
  try { return typeof window === 'undefined' ? null : window.sessionStorage; } catch { return null; }
}

export function findAccount(email: string, password: string): DemoAccount | null {
  const a = ACCOUNTS.find(x => x.email === email.trim().toLowerCase());
  return a && password === DEMO_PASSWORD ? a : null;
}

export const checkMfa = (code: string) => code.trim() === DEMO_MFA_CODE;

export function readSession(): DemoSession | null {
  try {
    const raw = storage()?.getItem(SESSION_KEY);
    const s = raw ? (JSON.parse(raw) as DemoSession) : null;
    return s && ACCOUNTS.some(a => a.email === s.email && a.role === s.role) ? s : null;
  } catch { return null; }
}

export function writeSession(a: DemoAccount) {
  const s: DemoSession = { email: a.email, name: a.name, role: a.role, orgIds: a.orgIds, at: new Date().toISOString() };
  try { storage()?.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* 저장 불가: 이 탭에서만 유지 안 됨 */ }
  return s;
}

export function clearSession() {
  try { storage()?.removeItem(SESSION_KEY); storage()?.removeItem(ORG_KEY); } catch { /* 무시 */ }
}

export function loadStore(): DemoStore {
  try {
    const raw = storage()?.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw) as DemoStore;
  } catch { /* 손상된 값이면 새로 만든다 */ }
  return createSeed();
}

export function saveStore(s: DemoStore) {
  try { storage()?.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* 용량 초과 등: 메모리에서만 유지 */ }
}

export function resetStore() {
  try { storage()?.removeItem(STORE_KEY); } catch { /* 무시 */ }
}

export function readActiveOrg(): string | null {
  try { return storage()?.getItem(ORG_KEY) ?? null; } catch { return null; }
}

export function writeActiveOrg(id: string | null) {
  try { if (id) storage()?.setItem(ORG_KEY, id); else storage()?.removeItem(ORG_KEY); } catch { /* 무시 */ }
}

// 학습자 기관 공간 (데모) — 인트로 배지가 읽는다. 실제 서비스는 공간별 익명 세션을 따로 만든다 (README §4)
export const SPACE_KEY = 'genz.demo.space.v1';
export type DemoSpace = { orgName: string; cohortName: string; mode: 'identified' | 'anonymous'; traineeNo: string | null; joinedAt: string };

'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { nowStamp, type DemoStore, type Org, type Role } from '@/lib/demo/data';
import { clearSession, loadStore, readActiveOrg, readSession, resetStore, saveStore, writeActiveOrg, type DemoSession } from '@/lib/demo/session';

type Ctx = {
  session: DemoSession;
  store: DemoStore;
  role: Role;
  canManage: boolean;            // 기관 관리자 · 플랫폼 운영자
  isPlatform: boolean;
  orgId: string | null;          // 지금 보고 있는 기관 (기관 담당자는 자기 기관으로 고정)
  org: Org | null;
  setOrg: (id: string | null) => void;
  update: (mutate: (draft: DemoStore) => void, audit?: { action: string; target: string; orgId?: string }) => void;
  logout: () => void;
  resetDemo: () => void;
};

const DemoContext = createContext<Ctx | null>(null);

export function useDemo(): Ctx {
  const v = useContext(DemoContext);
  if (!v) throw new Error('useDemo must be used inside DemoProvider');
  return v;
}

export default function DemoProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<DemoSession | null>(null);
  const [store, setStore] = useState<DemoStore | null>(null);
  const [activeOrg, setActiveOrg] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    // 데모 가드: 로그인하지 않았으면 로그인 화면으로. 실제 서비스는 서버(proxy.ts)에서 먼저 막는다.
    const s = readSession();
    if (!s) { router.replace('/admin/login'); return; }
    Promise.resolve().then(() => {
      setSession(s);
      setStore(loadStore());
      setActiveOrg(s.role === 'platform' ? readActiveOrg() : s.orgIds[0] ?? null);
      setChecked(true);
    });
  }, [router]);

  const update = useCallback((mutate: (draft: DemoStore) => void, audit?: { action: string; target: string; orgId?: string }) => {
    setStore(prev => {
      if (!prev || !session) return prev;
      const next: DemoStore = JSON.parse(JSON.stringify(prev));
      mutate(next);
      // orgId 를 주면 그 기관의 로그로 남긴다 (플랫폼 화면에서 기관 정보를 고칠 때는 기관 콘솔이 열려 있지 않다)
      if (audit) next.audit.unshift({ at: nowStamp(), actor: session.email, role: session.role, orgId: audit.orgId ?? activeOrg, action: audit.action, target: audit.target });
      saveStore(next);
      return next;
    });
  }, [session, activeOrg]);

  const value = useMemo<Ctx | null>(() => {
    if (!session || !store) return null;
    const orgId = session.role === 'platform' ? activeOrg : session.orgIds[0] ?? null;
    return {
      session, store, role: session.role,
      canManage: session.role !== 'org_viewer',
      isPlatform: session.role === 'platform',
      orgId, org: store.orgs.find(o => o.id === orgId) ?? null,
      setOrg: (id) => { writeActiveOrg(id); setActiveOrg(id); },
      update,
      logout: () => { clearSession(); router.replace('/admin/login'); },
      resetDemo: () => { resetStore(); setStore(loadStore()); },
    };
  }, [session, store, activeOrg, update, router]);

  if (!checked || !value) {
    return <div className="ad-loading" role="status">관리자 화면을 준비하고 있어요…</div>;
  }
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ROLE_LABEL, type Role } from '@/lib/demo/data';
import { useDemo } from './DemoProvider';
import { DemoBanner, Empty, Forbidden } from './ui';

type MenuItem = { href: string; label: string; roles: Role[] };

const ORG_MENU: MenuItem[] = [
  // 메뉴 이름 (11-28 사용자 요청): 업무 기준 이름. 화면 제목·브레드크럼도 같은 이름 (12-10)
  { href: '/admin/dashboard', label: '교육현황', roles: ['platform', 'org_admin', 'org_viewer'] },
  { href: '/admin/cohorts', label: '교육과정 관리', roles: ['platform', 'org_admin', 'org_viewer'] },
  { href: '/admin/reports', label: '교육 성과 보고서', roles: ['platform', 'org_admin', 'org_viewer'] },
  { href: '/admin/staff', label: '담당자 관리', roles: ['platform', 'org_admin'] },
  { href: '/admin/settings', label: '기관 설정 및 관리 이력', roles: ['platform', 'org_admin'] },
  { href: '/admin/settings', label: '기관 정보', roles: ['org_viewer'] }, // 열람자: 기관 정보 조회만 (README §9 #14)
];

const PLATFORM_MENU: MenuItem[] = [
  { href: '/admin/platform', label: '전체 현황', roles: ['platform'] },
  { href: '/admin/platform/orgs', label: '기관 관리', roles: ['platform'] },
  { href: '/admin/platform/content', label: '공통 콘텐츠 CMS', roles: ['platform'] },
  { href: '/admin/platform/audit', label: '감사 로그 (전체)', roles: ['platform'] },
];

function NavLink({ item, path, onNav }: { item: MenuItem; path: string; onNav: () => void }) {
  const active = item.href === '/admin/platform' ? path === item.href : path === item.href || path.startsWith(item.href + '/');
  return (
    <Link href={item.href} className={`ad-nav__link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onNav}>
      {item.label}
    </Link>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const { session, role, org, isPlatform, setOrg, logout, resetDemo } = useDemo();
  const path = usePathname() ?? '';
  const [open, setOpen] = useState(false);
  const orgMenu = ORG_MENU.filter(m => m.roles.includes(role));
  const roleBadge = <span className={`ad-badge ad-badge--${role === 'platform' ? 'dark' : role === 'org_admin' ? 'info' : 'neutral'}`}>{ROLE_LABEL[role]}</span>;

  return (
    <div className="ad-root">
      <DemoBanner onReset={resetDemo} />
      <header className="ad-gnb">
        <button type="button" className="ad-gnb__menu" aria-label="메뉴 열기" aria-expanded={open} onClick={() => setOpen(v => !v)}>☰</button>
        <Link href="/admin" className="ad-gnb__brand"><span className="ad-gnb__mark">젠지 표류기</span><span className="ad-gnb__sub">관리자</span></Link>
        {org && <span className="ad-gnb__org">{org.name}</span>}
        <span className="ad-spacer" />
        {/* 메인(인트로)으로 — 12-10 사용자 결정. 좁은 화면에서는 계정·역할·로그아웃과 함께 ☰ 메뉴 안으로 (.ad-nav__me) */}
        <a href="/intro/index.html" className="ad-gnb__home">젠지 표류기 메인</a>
        <span className="ad-gnb__user">{session.email}</span>
        {roleBadge}
        <button type="button" className="ad-btn ad-btn--ghost-light ad-gnb__logout" onClick={logout}>로그아웃</button>
      </header>
      {isPlatform && org && (
        <div className="ad-proxy" role="note">
          <span>플랫폼 운영자로 <strong>{org.name}</strong> 콘솔을 보고 있습니다 · 모든 조회와 조치가 감사 로그에 기록됩니다.</span>
          <button type="button" className="ad-proxy__close" onClick={() => setOrg(null)}>기관 콘솔 닫기</button>
        </div>
      )}
      <div className="ad-body">
        <nav className={`ad-nav${open ? ' is-open' : ''}`} aria-label="관리자 메뉴">
          {isPlatform && (
            <div className="ad-nav__group">
              <span className="ad-nav__title">플랫폼</span>
              {PLATFORM_MENU.map(m => <NavLink key={m.href} item={m} path={path} onNav={() => setOpen(false)} />)}
            </div>
          )}
          {(!isPlatform || org) && (
            <div className="ad-nav__group">
              <span className="ad-nav__title">{isPlatform ? '기관 콘솔' : '기관'}</span>
              {org && <span className="ad-nav__org">{org.name}</span>}
              {orgMenu.map(m => <NavLink key={m.href} item={m} path={path} onNav={() => setOpen(false)} />)}
            </div>
          )}
          {isPlatform && !org && <p className="ad-nav__hint">기관 관리에서 기관을 열면 그 기관의 대시보드·기수·보고서 메뉴가 나타납니다.</p>}
          <div className="ad-nav__me">
            <span className="ad-nav__user">{session.email}</span>
            {roleBadge}
            <a href="/intro/index.html" className="ad-nav__home">젠지 표류기 메인</a>
            <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={logout}>로그아웃</button>
          </div>
        </nav>
        <main className="ad-main" id="admin-main">{children}</main>
      </div>
    </div>
  );
}

/** 역할 제한 — 화면에서 막는 데모용. 실제 서비스는 서버·DB 함수가 다시 확인한다 */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { role } = useDemo();
  return roles.includes(role) ? <>{children}</> : <Forbidden />;
}

/** 기관 화면 — 플랫폼 운영자는 먼저 기관을 골라야 한다 */
export function RequireOrg({ children }: { children: ReactNode }) {
  const { org, isPlatform } = useDemo();
  if (org) return <>{children}</>;
  if (isPlatform) {
    return (
      <Empty title="기관을 먼저 선택하세요">
        <span>플랫폼 운영자는 기관 관리에서 기관 콘솔을 열어야 기관별 화면을 볼 수 있습니다.</span>
        <Link className="ad-btn" href="/admin/platform/orgs">기관 관리로 이동</Link>
      </Empty>
    );
  }
  return <Forbidden message="담당 기관이 없습니다." />;
}

'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';

export function DemoBanner({ onReset }: { onReset?: () => void }) {
  return (
    <div className="ad-demo" role="note">
      <strong>DEMO</strong>
      <span>가상 데이터로 동작하는 프로토타입입니다. 실제 인증·DB 연결이 없고, 변경 내용은 이 브라우저 탭에만 저장됩니다.</span>
      {onReset && <button type="button" className="ad-demo__reset" onClick={onReset}>데모 데이터 초기화</button>}
    </div>
  );
}

type Tone = 'info' | 'ok' | 'warn' | 'danger' | 'neutral' | 'dark';
export function Badge({ tone = 'neutral', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return <span className={`ad-badge ad-badge--${tone}`} title={title}>{children}</span>;
}

export function Kpi({ label, value, sub, tip, href, tone }: { label: string; value: ReactNode; sub?: ReactNode; tip?: string; href?: string; tone?: 'accent' | 'warn' }) {
  const body = (
    <>
      <span className="ad-kpi__label">{label}{tip && <span className="ad-tip" title={tip} aria-label={`산출식: ${tip}`}> ⓘ</span>}</span>
      <strong className={`ad-kpi__value${tone ? ` ad-kpi__value--${tone}` : ''}`}>{value}</strong>
      {sub && <span className="ad-kpi__sub">{sub}</span>}
    </>
  );
  return href ? <Link href={href} className="ad-kpi ad-kpi--link">{body}</Link> : <div className="ad-kpi">{body}</div>;
}

export function Bar({ value, total, label, muted }: { value: number; total: number; label: string; muted?: boolean }) {
  const p = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="ad-bar">
      <span className="ad-bar__label">{label}</span>
      <span className="ad-bar__track" role="img" aria-label={`${label} ${p}%`}><span className={`ad-bar__fill${muted ? ' ad-bar__fill--muted' : ''}`} style={{ width: `${p}%` }} /></span>
      <span className="ad-bar__value">{total ? `${p}% · ${value}/${total}` : '–'}</span>
    </div>
  );
}

export function Modal({ title, onClose, children, footer, danger, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; danger?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);
  return (
    <div className="ad-modal" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={`ad-modal__box${wide ? ' ad-modal__box--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2 className={`ad-modal__title${danger ? ' ad-modal__title--danger' : ''}`}>{title}</h2>
        <div className="ad-modal__body">{children}</div>
        {footer && <div className="ad-modal__foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Forbidden({ message = '이 화면을 볼 수 없습니다.' }: { message?: string }) {
  return (
    <div className="ad-empty">
      <strong className="ad-empty__title">{message}</strong>
      <span>계정 권한으로 열 수 없는 화면이거나, 존재하지 않는 주소입니다.</span>
      <Link className="ad-btn" href="/admin">처음으로</Link>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="ad-empty">
      <strong className="ad-empty__title">{title}</strong>
      {children}
    </div>
  );
}

export function PageHead({ title, crumbs, badges, actions, desc }: { title: string; crumbs?: ReactNode; badges?: ReactNode; actions?: ReactNode; desc?: ReactNode }) {
  return (
    <div className="ad-head">
      {crumbs && <div className="ad-crumbs">{crumbs}</div>}
      <div className="ad-head__row">
        <h1 className="ad-head__title">{title}</h1>
        {badges}
        <span className="ad-spacer" />
        {actions}
      </div>
      {desc && <p className="ad-head__desc">{desc}</p>}
    </div>
  );
}

export function Section({ title, note, children, actions }: { title: string; note?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="ad-section">
      <div className="ad-section__head">
        <h2>{title}</h2>
        {note && <span className="ad-section__note">{note}</span>}
        <span className="ad-spacer" />
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => { const t = setTimeout(() => done.current(), 2600); return () => clearTimeout(t); }, [text]);
  return <div className="ad-toast" role="status">{text}</div>;
}

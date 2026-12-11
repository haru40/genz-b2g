'use client';

import '../admin.css';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ACCOUNTS, DEMO_MFA_CODE, DEMO_PASSWORD, ROLE_LABEL, type DemoAccount } from '@/lib/demo/data';
import { checkMfa, findAccount, readSession, writeSession } from '@/lib/demo/session';
import { DemoBanner } from '@/components/admin/ui';
import { isEmbedded, navigateTop, useEmbed } from '@/lib/demo/embed';

export default function AdminLoginPage() {
  const router = useRouter();
  const embed = useEmbed(); // 인트로 첫 화면 패널 안 (11-28) — 로그인 후 관리자 콘솔은 패널 밖 전체 화면으로
  const [step, setStep] = useState<'password' | 'mfa'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<DemoAccount | null>(null);
  const [error, setError] = useState('');
  const [fails, setFails] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    // 이미 로그인한 탭이면 바로 관리자 화면으로
    if (readSession()) { if (isEmbedded()) navigateTop('/admin'); else router.replace('/admin'); }
  }, [router]);

  useEffect(() => {
    if (!waitUntil) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [waitUntil]);

  const waiting = waitUntil > now && waitUntil - now > 0;
  const remain = Math.ceil((waitUntil - now) / 1000);

  function submitPassword(e: FormEvent) {
    e.preventDefault();
    if (waiting) return;
    const a = findAccount(email, password);
    if (!a) {
      const n = fails + 1;
      setFails(n);
      // 계정이 있는지 없는지 알려 주지 않는다 (50-exceptions.md A-01)
      setError('이메일 또는 비밀번호가 올바르지 않습니다.');
      if (n >= 5) { const until = Date.now() + 30_000; setWaitUntil(until); setNow(Date.now()); setFails(0); }
      return;
    }
    setError(''); setPending(a); setStep('mfa'); setCode('');
  }

  function submitMfa(e: FormEvent) {
    e.preventDefault();
    if (!pending) return;
    if (!checkMfa(code)) { setError('인증 코드가 올바르지 않습니다.'); return; }
    writeSession(pending);
    if (embed) navigateTop('/admin'); else router.replace('/admin');
  }

  function fill(a: DemoAccount) {
    setEmail(a.email); setPassword(DEMO_PASSWORD); setError(''); setStep('password');
  }

  return (
    <div className={`ad-login${embed ? ' ad-login--embed' : ''}`} data-embed-root>
      {!embed && <DemoBanner />}
      <div className="ad-login__wrap">
        <div className="ad-login__card">
          <div className="ad-login__brand">
            <span className="ad-login__k">GEN Z OFFICE GUIDE · ADMIN</span>
            <h1 className="ad-login__t">기관 담당자 로그인</h1>
          </div>

          {step === 'password' ? (
            <form onSubmit={submitPassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label className="ad-field">이메일
                <input className="ad-input" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
              </label>
              <label className="ad-field">비밀번호
                <input className="ad-input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
              </label>
              {error && <p className="ad-error" role="alert">{error}</p>}
              {waiting && <p className="ad-error" role="alert">입력 오류가 반복되어 {remain}초 후에 다시 시도할 수 있습니다.</p>}
              <button className="ad-btn" type="submit" disabled={waiting}>다음</button>
            </form>
          ) : (
            <form onSubmit={submitMfa} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p className="ad-note">2단계 인증 · 인증 앱에 표시된 6자리 코드를 입력하세요.<br /><strong>데모 코드: {DEMO_MFA_CODE}</strong></p>
              <label className="ad-field">인증 코드
                <input className="ad-input ad-mono" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
              </label>
              {error && <p className="ad-error" role="alert">{error}</p>}
              <div className="ad-actions">
                <button className="ad-btn ad-btn--line" type="button" onClick={() => { setStep('password'); setError(''); }}>이전</button>
                <button className="ad-btn" type="submit" style={{ flex: 1 }}>로그인</button>
              </div>
            </form>
          )}

          <p className="ad-note">
            관리자 계정은 회원가입으로 만들 수 없습니다. 플랫폼 운영자가 기관 관리자를, 기관 관리자가 기관 열람자를 <strong>초대</strong>해 발급합니다.
            초대 메일의 링크에서 비밀번호와 2단계 인증을 설정한 뒤 이 화면으로 로그인합니다.
          </p>
        </div>

        <aside className="ad-login__side" aria-label="데모 계정">
          <h2>데모 계정 (가상) · 눌러서 입력</h2>
          {ACCOUNTS.map(a => (
            <button key={a.email} type="button" className="ad-login__acct" onClick={() => fill(a)}>
              <strong>{ROLE_LABEL[a.role]}</strong>
              <span className="ad-mono">{a.email}</span>
              <span>{a.note}</span>
            </button>
          ))}
          <p className="ad-note" style={{ color: 'inherit' }}>모든 계정의 비밀번호는 <strong className="ad-mono">{DEMO_PASSWORD}</strong>, 2단계 인증 코드는 <strong className="ad-mono">{DEMO_MFA_CODE}</strong>입니다.</p>
          {!embed && <a className="ad-login__back" href="/intro/index.html">← 젠지 표류기 처음으로</a>}
        </aside>
      </div>
    </div>
  );
}

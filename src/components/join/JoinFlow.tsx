'use client';

import '@/app/admin/admin.css';
import './join.css';
import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { cohortStatus, DEMO_TODAY, normalizeCode, type Cohort, type DemoStore, type Org } from '@/lib/demo/data';
import { loadStore, saveStore, SPACE_KEY, type DemoSpace } from '@/lib/demo/session';
import { postToHost, useEmbed } from '@/lib/demo/embed';

// 기관 교육생 참여 (데모) — 익명형: 코드 → 공유 범위 확인 → 입장 / 식별형: 코드 → 식별번호·PIN → 공유 범위 확인 → 입장
// 실제 서비스: 코드·PIN 검증은 서버 RPC(org_join)가 하고, 성공하면 이 기관 공간 전용 익명 세션을 새로 만든다 (README §4).

type Step = 'code' | 'identify' | 'consent' | 'done';
const MSG = {
  J01: '사용할 수 없는 코드입니다. 코드를 다시 확인하거나 교육 담당자에게 문의하세요.',
  J02: '지금은 이 코드로 참여할 수 없습니다. 잠시 후 다시 시도하거나 담당자에게 문의하세요.',
  J03: '참여 인원이 모두 찼습니다. 교육 담당자에게 문의하세요.',
  J05: '교육 기간이 끝나 새로 참여할 수 없습니다.',
  P01: '식별번호 또는 PIN이 올바르지 않습니다.',
};

function readSpace(): DemoSpace | null {
  try { const v = localStorage.getItem(SPACE_KEY); return v ? (JSON.parse(v) as DemoSpace) : null; } catch { return null; }
}

export default function JoinFlow({ initialCode = '' }: { initialCode?: string }) {
  const [store, setStore] = useState<DemoStore | null>(null);
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState(normalizeCode(initialCode));
  const [err, setErr] = useState('');
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [org, setOrg] = useState<Org | null>(null);
  const [no, setNo] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [fails, setFails] = useState<Record<string, number>>({});
  const [lockedNo, setLockedNo] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [already, setAlready] = useState(false);
  const embed = useEmbed();
  // 인트로 패널 안에서는 페이지를 옮기지 않고 인트로에 알린다: 개인 학습 = 패널 닫기, 기관 공간 입장 = 닫고 스토리 재생
  const toHost = (type: 'close' | 'enter') => (e: MouseEvent) => { if (embed) { e.preventDefault(); postToHost({ type }); } };

  useEffect(() => {
    const s = loadStore();
    Promise.resolve().then(() => setStore(s));
  }, []);

  useEffect(() => {
    // /join/K7QM4XRT 처럼 링크로 들어오면 바로 확인
    if (store && initialCode && step === 'code' && !cohort) checkCode(normalizeCode(initialCode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  function checkCode(raw: string) {
    if (!store) return;
    const c = normalizeCode(raw);
    if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c)) { setErr('코드는 8자리입니다. (예: K7QM-4XRT)'); return; }
    const jc = store.codes.find(x => x.code === c);
    const ch = jc && store.cohorts.find(x => x.id === jc.cohortId);
    const og = ch && store.orgs.find(x => x.id === ch.orgId);
    // 존재하지 않음·만료·폐기는 같은 문구 (코드 존재 여부를 알리지 않음)
    // 취소된 기수의 코드는 비활성 → 만료·폐기와 같은 J-01 (50-exceptions.md §1)
    if (!jc || !ch || !og || jc.status === 'revoked' || jc.status === 'expired' || jc.expiresOn < (DEMO_TODAY ?? '') || cohortStatus(ch) === '취소') { setErr(MSG.J01); return; }
    const st = cohortStatus(ch);
    // 종료(조기 종료 포함)된 기수의 코드는 비활성 → 정지·정원보다 먼저 J-05
    if (st === '종료' || st === '보존 만료') { setErr(MSG.J05); return; }
    if (jc.status === 'paused' || og.status !== 'active') { setErr(MSG.J02); return; }
    if (jc.maxUses !== null && jc.uses >= jc.maxUses) { setErr(MSG.J03); return; }
    if (st === '예정') { setErr(`${ch.startsOn.slice(5, 7)}월 ${ch.startsOn.slice(8, 10)}일부터 참여할 수 있습니다.`); return; }
    if (st !== '진행') { setErr(MSG.J05); return; }
    setErr(''); setCohort(ch); setOrg(og); setCode(c);
    const sp = readSpace();
    if (sp && sp.cohortName === ch.name && sp.orgName === og.name) { setAlready(true); return; }
    setStep(ch.mode === 'identified' ? 'identify' : 'consent');
  }

  function onCode(e: FormEvent) { e.preventDefault(); checkCode(code); }

  function onIdentify(e: FormEvent) {
    e.preventDefault();
    if (!store || !cohort) return;
    if (!/^\d{6}$/.test(pin)) { setErr('PIN은 숫자 6자리입니다.'); return; }
    const key = no.trim().toUpperCase();
    const t = store.trainees.find(x => x.cohortId === cohort.id && x.no.toUpperCase() === key);
    if (t && (t.lock !== 'none' || lockedNo === key)) { setErr('입력 오류가 반복되어 15분 동안 입력할 수 없습니다. 급하면 담당자에게 잠금 해제를 요청하세요.'); return; }
    if (!t || t.pin !== pin) {
      const n = (fails[key] ?? 0) + 1;
      setFails({ ...fails, [key]: n });
      if (t && n >= 5) { setLockedNo(key); setErr('입력 오류가 반복되어 15분 동안 입력할 수 없습니다.'); return; }
      // 명단에 없는 번호와 틀린 PIN을 같은 문구로 안내 (명단 탐색 방지)
      setErr(`${MSG.P01}${t ? ` (남은 시도 ${5 - n}회)` : ''}`);
      return;
    }
    setErr(''); setNo(t.no); setStep('consent');
  }

  function enter() {
    if (!store || !cohort || !org) return;
    const space: DemoSpace = { orgName: org.name, cohortName: cohort.name, mode: cohort.mode, traineeNo: cohort.mode === 'identified' ? no : null, joinedAt: new Date().toISOString() };
    try { localStorage.setItem(SPACE_KEY, JSON.stringify(space)); } catch { /* 저장 불가 */ }
    const next: DemoStore = JSON.parse(JSON.stringify(store));
    const jc = next.codes.find(x => x.code === code); if (jc) jc.uses += 1;
    const t = next.trainees.find(x => x.cohortId === cohort.id && x.no === no);
    if (t) { t.joined = true; t.devices.push({ id: `d${t.devices.length + 1}`, linked: DEMO_TODAY ?? '', last: DEMO_TODAY ?? '' }); t.lastActive = DEMO_TODAY; }
    saveStore(next);
    setStep('done');
  }

  const steps = cohort?.mode === 'anonymous' ? ['코드', '공유 범위 확인', '입장'] : ['코드', '식별번호 · PIN', '공유 범위 확인', '입장'];
  const idx = step === 'code' ? 0 : step === 'identify' ? 1 : step === 'consent' ? (cohort?.mode === 'anonymous' ? 1 : 2) : steps.length - 1;

  return (
    <div className={`jn-root${embed ? ' jn-root--embed' : ''}`} data-embed-root>
      {!embed && <div className="ad-demo" role="note"><strong>DEMO</strong><span>가상 데이터로 동작하는 참여 화면입니다. 실제 기관·개인정보를 쓰지 않습니다.</span></div>}
      <main className="jn-wrap">
        <div className="jn-card">
          <div className="jn-brand"><span className="jn-k">GEN Z OFFICE GUIDE</span><span className="jn-t">젠지 표류기</span></div>
          <ol className="jn-steps" aria-label="참여 단계">{steps.map((s, i) => <li key={s} className={i < idx ? 'is-done' : i === idx ? 'is-current' : ''}>{s}</li>)}</ol>

          {already && cohort && org && (
            <div className="jn-body">
              <h1 className="jn-h">이미 참여 중인 교육입니다</h1>
              <p className="jn-p">{org.name} · {cohort.name}<br />이어서 학습합니다.</p>
              <a className="jn-primary" href="/intro/index.html" onClick={toHost('enter')}>기관 학습 공간으로 이동</a>
            </div>
          )}

          {!already && step === 'code' && (
            <form className="jn-body" onSubmit={onCode}>
              <h1 className="jn-h">기관 교육 참여</h1>
              <p className="jn-p">교육 담당자에게 받은 참여 코드를 입력하세요.</p>
              <label className="jn-label">참여 코드
                <input className={`jn-code${err ? ' is-invalid' : ''}`} value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={9}
                  onChange={e => { setCode(normalizeCode(e.target.value)); setErr(''); }} placeholder="XXXX-XXXX" aria-describedby={err ? 'jn-err' : undefined} />
              </label>
              {err && <p id="jn-err" className="jn-err" role="alert">{err}</p>}
              <button className="jn-primary" type="submit" disabled={!store || code.replace('-', '').length < 8}>참여하기</button>
              <a className="jn-link jn-link--personal" href="/intro/index.html" onClick={toHost('close')}>개인 학습으로 계속</a>
            </form>
          )}

          {!already && step === 'identify' && cohort && org && (
            <form className="jn-body" onSubmit={onIdentify}>
              <div className="jn-org"><strong>{org.name}</strong><span>{cohort.name}</span></div>
              <label className="jn-label">식별번호
                <input className="jn-input" value={no} autoComplete="off" onChange={e => { setNo(e.target.value); setErr(''); }} placeholder="기관에서 받은 번호" required />
              </label>
              <label className="jn-label">PIN (숫자 6자리)
                <span className="jn-pinrow">
                  <input className={`jn-input jn-pin${err ? ' is-invalid' : ''}`} type={showPin ? 'text' : 'password'} inputMode="numeric" maxLength={6} value={pin} autoComplete="off"
                    onChange={e => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} required />
                  <button type="button" className="jn-eye" aria-label={showPin ? 'PIN 숨기기' : 'PIN 보기'} onClick={() => setShowPin(v => !v)}>{showPin ? '숨김' : '보기'}</button>
                </span>
              </label>
              {err && <p className="jn-err" role="alert">{err}</p>}
              <button type="button" className="jn-link jn-linkbtn" onClick={() => setForgot(true)}>PIN을 잊었어요</button>
              {forgot && <p className="jn-note" role="status">교육 담당자에게 PIN 재발급을 요청하세요. 보안을 위해 직접 재설정할 수는 없어요.</p>}
              <button className="jn-primary" type="submit">확인</button>
              <button type="button" className="jn-link jn-linkbtn" onClick={() => { setStep('code'); setErr(''); setCohort(null); }}>← 코드 다시 입력</button>
            </form>
          )}

          {!already && step === 'consent' && cohort && org && (
            <div className="jn-body">
              <h1 className="jn-h">시작 전에 확인해 주세요</h1>
              <div className="jn-org"><strong>{org.name}</strong><span>{cohort.name} · {cohort.startsOn} ~ {cohort.endsOn}</span></div>
              <div className="jn-box jn-box--see">
                <strong>기관이 볼 수 있는 것</strong>
                {cohort.mode === 'identified'
                  ? <ul><li>식별번호, 이수 여부</li><li>항목별 진행, 점수(숫자)</li></ul>
                  : <ul><li>전체 참여자 통계만 (개인을 구분하지 않아요)</li></ul>}
              </div>
              <div className="jn-box jn-box--hide">
                <strong>기관이 볼 수 없는 것</strong>
                <ul><li>퀴즈에서 고른 답</li><li>AI 팀장과 나눈 대화</li><li>SOS 상담 (저장하지 않아요)</li></ul>
              </div>
              <ul className="jn-notes">
                <li>{cohort.retentionUntil} 이후 이 교육의 기록은 삭제돼요.</li>
                <li>AI 기능을 쓰면 입력 내용이 외부 AI 서비스로 전송돼요. 이름·연락처는 적지 마세요.</li>
                <li>이 공간에서는 고민상담소를 이용할 수 없어요.</li>
                <li>개인 학습 기록과는 따로 저장돼요.</li>
              </ul>
              <label className="jn-check"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> 위 내용을 확인했습니다</label>
              <button type="button" className="jn-primary" disabled={!agree} onClick={enter}>시작하기</button>
              <a className="jn-link" href="/intro/index.html" onClick={toHost('close')}>취소하고 개인 학습으로</a>
            </div>
          )}

          {step === 'done' && cohort && org && (
            <div className="jn-body">
              <h1 className="jn-h">입장 준비가 끝났어요</h1>
              <p className="jn-p"><strong>{org.name}</strong><br />{cohort.name}{cohort.mode === 'identified' ? ` · ${no}` : ''}</p>
              <p className="jn-note">데모: 참여 정보는 이 브라우저에 저장됩니다. 사무실 화면의 기관 공간 표시(배지)는 아직 만들지 않았습니다.</p>
              <a className="jn-primary" href="/intro/index.html" onClick={toHost('enter')}>기관 학습 공간 입장</a>
            </div>
          )}
        </div>

        <details className="jn-demo">
          <summary>데모 참여 정보 (가상)</summary>
          <ul>
            <li>식별형: 코드 <code>K7QM-4XRT</code> · 식별번호 <code>GR27-0012</code> · PIN <code>482913</code></li>
            <li>익명형: 코드 <code>H3PN-6KWD</code></li>
            <li>오류 예시: <code>P2LD-9WCE</code> (정지) · <code>X4VB-7YQE</code> (만료) · 잠긴 교육생 <code>GR27-0019</code></li>
            <li>데모 기준일은 2027-03-15입니다. 참여하면 이 브라우저에 기관 공간 표시가 저장됩니다.</li>
          </ul>
        </details>
      </main>
    </div>
  );
}

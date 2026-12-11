'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg, RequireRole } from '@/components/admin/AdminShell';
import RuleEditor, { ruleErrors } from '@/components/admin/RuleEditor';
import { Modal, PageHead } from '@/components/admin/ui';
import { DEFAULT_RULE, nowStamp, type CohortMode, type CompletionRule } from '@/lib/demo/data';

const addMonths = (date: string, months: number) => {
  const d = new Date(date + 'T00:00:00');
  d.setMonth(d.getMonth() + months);
  // toISOString()은 UTC로 바꿔 한국 시간(UTC+9)에서 하루 앞당겨진다 → 로컬 날짜로 만든다
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function Wizard() {
  const { org, update, session, store } = useDemo();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [startsOn, setStartsOn] = useState('2027-10-05');
  const [endsOn, setEndsOn] = useState('2027-10-30');
  const [mode, setMode] = useState<CohortMode>('identified');
  const [rule, setRule] = useState<CompletionRule>(JSON.parse(JSON.stringify(DEFAULT_RULE)));
  const [retention, setRetention] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const [leave, setLeave] = useState(false);

  const defaultRetention = endsOn ? addMonths(endsOn, org!.retentionMonths) : '';
  const retentionValue = retention || defaultRetention;
  const step1Errors = [
    !name.trim() || name.trim().length > 60 ? '기수 이름을 1~60자로 입력하세요.' : '',
    !startsOn || !endsOn || endsOn < startsOn ? '종료일은 시작일과 같거나 이후여야 합니다.' : '',
  ].filter(Boolean);
  const step2Ok = Object.keys(ruleErrors(rule)).length === 0;
  const step3Errors = [
    retentionValue < endsOn ? '보존 기한은 종료일 이후여야 합니다.' : '',
    retention && retention !== defaultRetention && !reason.trim() ? '기본값과 다르게 정할 때는 사유를 적어 주세요.' : '',
  ].filter(Boolean);

  function next() {
    setTried(true);
    if (step === 1 && step1Errors.length) return;
    if (step === 2 && !step2Ok) return;
    setTried(false); setStep(s => s + 1);
  }

  function create() {
    setTried(true);
    if (step3Errors.length) return;
    const id = `${org!.id}-c${store.seq + 1}`;
    update(d => {
      d.seq += 1;
      d.cohorts.push({ id, orgId: org!.id, name: name.trim(), mode, startsOn, endsOn, retentionUntil: retentionValue, rule,
        ruleHistory: [{ at: nowStamp(), by: session.email, summary: '기수 생성' }] });
    }, { action: '기수 생성', target: name.trim() });
    router.push(`/admin/cohorts/${id}?tab=codes&created=1`);
  }

  return (
    <>
      <PageHead title="새 기수" crumbs={<><Link href="/admin/cohorts">교육과정 관리</Link> › 새 기수</>} />
      <ol className="ad-steps" aria-label="진행 단계">
        {['① 기본 정보', '② 이수 기준', '③ 보존 · 확인'].map((s, i) => (
          <li key={s} className={i + 1 < step ? 'is-done' : i + 1 === step ? 'is-current' : ''} aria-current={i + 1 === step ? 'step' : undefined}>{i + 1 < step ? '✓ ' : ''}{s}</li>
        ))}
      </ol>

      {step === 1 && (
        <div className="ad-card" style={{ gap: 16, maxWidth: 760 }}>
          <label className="ad-field">기수 이름 <input className={`ad-input${tried && (!name.trim() || name.length > 60) ? ' ad-input--invalid' : ''}`} value={name} maxLength={80} placeholder="예: 2027 하반기 신규 채용 3기" onChange={e => setName(e.target.value)} /></label>
          <div className="ad-grid">
            <label className="ad-field">시작일 <input className="ad-input" type="date" value={startsOn} onChange={e => setStartsOn(e.target.value)} /></label>
            <label className="ad-field">종료일 <input className="ad-input" type="date" value={endsOn} onChange={e => setEndsOn(e.target.value)} /></label>
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <legend className="ad-field" style={{ marginBottom: 8 }}>참여 방식 <small>생성 후 변경할 수 없습니다</small></legend>
            <div className="ad-grid ad-grid--2">
              {([['identified', '식별형', '코드 + 식별번호 + PIN · 교육생별 이수 현황 제공'], ['anonymous', '익명형', '코드만 입력 · 집계만 제공 (체험 행사 등)']] as const).map(([v, t, d]) => (
                <label key={v} className={`ad-card${mode === v ? ' ad-card--accent' : ''}`} style={{ cursor: 'pointer' }}>
                  <span className="ad-check" style={{ fontWeight: 700 }}><input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} /> {t}</span>
                  <span className="ad-note">{d}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {tried && step1Errors.map(e => <p key={e} className="ad-error" role="alert">{e}</p>)}
        </div>
      )}

      {step === 2 && (
        <div style={{ maxWidth: 860, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ad-actions">
            <p className="ad-note" style={{ flex: 1 }}>켜진 항목을 모두 끝내면 이수로 판정합니다. 점수는 이수에 영향을 주지 않습니다.</p>
            <button type="button" className="ad-btn ad-btn--line" onClick={() => setRule(JSON.parse(JSON.stringify(DEFAULT_RULE)))}>기본값 불러오기</button>
          </div>
          <RuleEditor rule={rule} onChange={setRule} showErrors={tried} />
        </div>
      )}

      {step === 3 && (
        <div className="ad-card" style={{ gap: 16, maxWidth: 760 }}>
          <label className="ad-field">보존 기한 <small>기본값: 종료일 + {org!.retentionMonths}개월 ({defaultRetention}). 이 날짜가 지나면 식별번호·연결 정보와 이 기수의 개인별 학습 기록이 삭제되고 집계 통계만 남습니다.</small>
            <input className="ad-input" type="date" value={retentionValue} onChange={e => setRetention(e.target.value)} />
          </label>
          {retention && retention !== defaultRetention && (
            <label className="ad-field">변경 사유 <input className="ad-input" value={reason} onChange={e => setReason(e.target.value)} placeholder="예: 기관 내부 규정에 따라 2년 보관" /></label>
          )}
          <div className="ad-callout">
            <strong>설정 요약</strong><br />
            {name || '(이름 없음)'} · {startsOn} ~ {endsOn} · {mode === 'identified' ? '식별형' : '익명형'}<br />
            이수 항목: {[rule.cardnews.enabled && `카드뉴스 ${rule.cardnews.required.length}`, rule.quiz.enabled && `퀴즈 ${rule.quiz.topics.length}주제${rule.quiz.requireReview ? '(2차 포함)' : ''}`, rule.simulation.enabled && `AI 팀장 ${rule.simulation.required.length}`, rule.checklist.enabled && `체크리스트 ${rule.checklist.required.length}`].filter(Boolean).join(' · ')}
          </div>
          {tried && step3Errors.map(e => <p key={e} className="ad-error" role="alert">{e}</p>)}
        </div>
      )}

      <div className="ad-actions" style={{ maxWidth: 860 }}>
        <button type="button" className="ad-btn ad-btn--line" onClick={() => setLeave(true)}>취소</button>
        <span className="ad-spacer" />
        {step > 1 && <button type="button" className="ad-btn ad-btn--line" onClick={() => { setTried(false); setStep(s => s - 1); }}>이전</button>}
        {step < 3 ? <button type="button" className="ad-btn" onClick={next}>다음</button> : <button type="button" className="ad-btn" onClick={create}>만들기</button>}
      </div>

      {leave && (
        <Modal title="작성을 그만둘까요?" onClose={() => setLeave(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setLeave(false)}>계속 작성</button>
          <button type="button" className="ad-btn" onClick={() => router.push('/admin/cohorts')}>나가기</button>
        </>}>작성 중인 내용이 사라집니다.</Modal>
      )}
    </>
  );
}

export default function NewCohortPage() {
  return <RequireRole roles={['platform', 'org_admin']}><RequireOrg><Wizard /></RequireOrg></RequireRole>;
}

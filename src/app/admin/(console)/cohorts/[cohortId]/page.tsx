'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg } from '@/components/admin/AdminShell';
import CohortCodes from '@/components/admin/CohortCodes';
import CohortTrainees from '@/components/admin/CohortTrainees';
import RuleEditor, { ruleErrors } from '@/components/admin/RuleEditor';
import { Badge, Bar, Forbidden, Kpi, Modal, PageHead, Section, Toast } from '@/components/admin/ui';
import { closedReason, codeDisplayStatus, cohortMetrics, cohortStatus, DEMO_TODAY, evaluate, isClosed, nowStamp, ratio, type CompletionRule } from '@/lib/demo/data';

type Tab = 'overview' | 'codes' | 'trainees' | 'settings';
const TAB_LABEL: Record<Tab, string> = { overview: '개요', codes: '참여 코드', trainees: '교육생', settings: '설정' };

function daysBetween(a: string, b: string) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

function CohortDetail() {
  const { cohortId } = useParams<{ cohortId: string }>();
  const { store, org, canManage, update, session } = useDemo();
  const cohort = store.cohorts.find(c => c.id === cohortId && c.orgId === org!.id);
  const [tab, setTab] = useState<Tab>('overview');
  const [initialFilter, setInitialFilter] = useState<'incomplete' | undefined>();
  const [created, setCreated] = useState(false);
  const [draft, setDraft] = useState<CompletionRule | null>(null);
  const [confirmRule, setConfirmRule] = useState(false);
  const [extend, setExtend] = useState(false);
  const [newRetention, setNewRetention] = useState('');
  const [retReason, setRetReason] = useState('');
  const [endEarly, setEndEarly] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    // 대시보드·생성 화면에서 넘어온 탭·필터 (useSearchParams 대신 주소를 직접 읽는다)
    const p = new URLSearchParams(window.location.search);
    const t = p.get('tab') as Tab | null;
    Promise.resolve().then(() => {
      if (t && t in TAB_LABEL) setTab(t);
      if (p.get('filter') === 'incomplete') setInitialFilter('incomplete');
      if (p.get('created') === '1') setCreated(true);
    });
  }, []);

  // 다른 기관의 기수 ID 로 들어오면 존재 여부를 알리지 않고 403 (기관 간 분리)
  if (!cohort) return <Forbidden />;
  const status = cohortStatus(cohort);
  const expired = status === '보존 만료';
  const closed = isClosed(status); // 종료·취소·보존 만료: 이수 기준 편집·코드 발급·명단 등록 불가
  const m = cohortMetrics(cohort, store.trainees);
  const codes = store.codes.filter(c => c.cohortId === cohort.id);
  const liveCodes = codes.filter(c => c.status === 'active' || c.status === 'paused').length; // 취소·종료 시 비활성될 코드 수
  const tabs: Tab[] = ['overview', 'codes', ...(cohort.mode === 'identified' ? ['trainees' as Tab] : []), ...(canManage ? ['settings' as Tab] : [])];
  const today = DEMO_TODAY ?? new Date().toISOString().slice(0, 10);
  const dLeft = daysBetween(today, cohort.retentionUntil);
  const list = store.trainees.filter(t => t.cohortId === cohort.id);

  function saveRule() {
    if (!draft) return;
    update(d => {
      const c = d.cohorts.find(x => x.id === cohort!.id)!;
      c.rule = draft;
      c.ruleHistory.unshift({ at: nowStamp(), by: session.email, summary: '이수 기준 변경 (전원 재판정)' });
    }, { action: '이수 기준 변경', target: cohort!.name });
    setDraft(null); setConfirmRule(false); setToast('이수 기준을 저장하고 전원 다시 판정했습니다.');
  }
  const before = list.filter(t => evaluate(t, cohort.rule).complete).length;
  const after = draft ? list.filter(t => evaluate(t, draft).complete).length : before;
  const lost = draft ? list.filter(t => evaluate(t, cohort.rule).complete && !evaluate(t, draft).complete).length : 0;

  return (
    <>
      <PageHead title={cohort.name} crumbs={<><Link href="/admin/cohorts">교육과정 관리</Link> › {cohort.name}</>}
        badges={<><Badge tone={status === '진행' ? 'info' : status === '보존 만료' ? 'dark' : status === '취소' ? 'danger' : 'neutral'}>{status}</Badge><Badge>{cohort.mode === 'identified' ? '식별형' : '익명형'}</Badge><span className="ad-note">{cohort.startsOn} ~ {cohort.endsOn}</span></>} />
      {status === '취소' && <div className="ad-callout ad-callout--warn">이 교육은 {cohort.canceledAt}에 취소되었습니다 · 사유: {cohort.cancelReason} · 처리: {cohort.canceledBy}. 일정과 기록은 보존 기한({cohort.retentionUntil})까지 유지됩니다.</div>}
      {created && <div className="ad-callout">기수를 만들었습니다. 참여 코드를 발급하고{cohort.mode === 'identified' ? ' 교육생 명단을 등록하세요.' : ' 교육장에 링크·QR을 안내하세요.'}</div>}
      {expired && <div className="ad-callout ad-callout--warn">보존 기한이 지나 개인별 기록이 삭제되었습니다. 집계 통계만 볼 수 있습니다.</div>}
      {!expired && dLeft <= 30 && <div className="ad-callout ad-callout--warn">보존 기한 D-{dLeft}: 만료되면 식별번호·연결 정보와 개인별 학습 기록이 삭제됩니다. 필요한 보고서를 미리 내려받으세요.</div>}

      <div className="ad-tabs" role="tablist">
        {tabs.map(t => (
          <button key={t} type="button" role="tab" className="ad-tab" aria-selected={tab === t} disabled={expired && t !== 'overview'} onClick={() => setTab(t)}>{TAB_LABEL[t]}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="ad-grid">
            <Kpi label={cohort.mode === 'identified' ? '등록 · 참여' : '참여 기기'} value={cohort.mode === 'identified' ? `${m.participants} / ${m.registered}명` : `${m.participants}기기`} />
            <Kpi label="이수율" tone="accent" value={ratio(m.completed, m.denominator)} sub={`${m.completed} / ${m.denominator}`} />
            <Kpi label="참여 코드" value={`${codes.filter(c => codeDisplayStatus(c, cohort) === 'active').length}개 사용 중`}
              sub={closed ? `${closedReason(status)} · 기존 코드 비활성` : codes.some(c => c.status === 'paused') ? `⚠ 정지 ${codes.filter(c => c.status === 'paused').length}개` : '정지된 코드 없음'} />
          </div>
          <div className="ad-grid ad-grid--2">
            <div className="ad-card">
              <h3 className="ad-card__title">이수 항목별 충족률</h3>
              {m.itemRates.map(r => <Bar key={r.key} label={r.label} value={r.ok} total={r.total} />)}
            </div>
            <div className="ad-card">
              <h3 className="ad-card__title">보존</h3>
              <span>보존 기한 <strong>{cohort.retentionUntil}</strong> (D-{Math.max(0, dLeft)})</span>
              <span className="ad-note">만료되면 삭제: 식별번호·PIN, 학습 공간 연결 정보, 이 기수의 개인별 학습 기록 (방문 {list.reduce((n, t) => n + t.devices.length * 6, 0)}건 · 퀴즈 응시 {list.reduce((n, t) => n + t.quiz.filter(q => q.first).length + t.quiz.filter(q => q.second === 'done').length, 0)}건 · AI 팀장 결과 {list.reduce((n, t) => n + t.sim.filter(s => s.status !== 'none').length, 0)}건 — 데모 추정). 집계 통계만 남습니다.</span>
              {canManage && !expired && <button type="button" className="ad-btn ad-btn--line" style={{ alignSelf: 'flex-start' }} onClick={() => { setExtend(true); setNewRetention(cohort.retentionUntil); setRetReason(''); }}>보존 기한 변경</button>}
            </div>
          </div>
        </>
      )}

      {tab === 'codes' && <CohortCodes cohort={cohort} />}
      {tab === 'trainees' && cohort.mode === 'identified' && <CohortTrainees cohort={cohort} initialFilter={initialFilter} />}

      {tab === 'settings' && canManage && (
        <>
          <Section title="이수 기준" actions={draft
            ? <div className="ad-actions"><button type="button" className="ad-btn ad-btn--line" onClick={() => setDraft(null)}>취소</button><button type="button" className="ad-btn" disabled={Object.keys(ruleErrors(draft)).length > 0} onClick={() => setConfirmRule(true)}>저장</button></div>
            : <button type="button" className="ad-btn ad-btn--line" disabled={closed} title={closed ? `${closedReason(status)}. 이수 기준을 바꿀 수 없습니다` : undefined} onClick={() => setDraft(JSON.parse(JSON.stringify(cohort.rule)))}>편집</button>}>
            <RuleEditor rule={draft ?? cohort.rule} onChange={setDraft} readOnly={!draft} showErrors={!!draft} />
          </Section>
          <Section title="기간">
            <div className="ad-actions">
              <span>{cohort.startsOn} ~ {cohort.endsOn}</span>
              {/* 시작 전 = 교육 취소, 진행 중 = 조기 종료. 종료·취소 뒤에는 둘 다 없음 (README §9 #13) */}
              {status === '예정' && <button type="button" className="ad-btn ad-btn--danger" onClick={() => { setCancel(true); setCancelReason(''); }}>교육 취소</button>}
              {status === '진행' && <button type="button" className="ad-btn ad-btn--danger" onClick={() => setEndEarly(true)}>조기 종료</button>}
              {status === '종료' && <span className="ad-note">{cohort.endedEarlyAt ? `${cohort.endedEarlyAt}에 조기 종료됨` : '교육 기간이 끝났습니다'}</span>}
              {status === '취소' && <span className="ad-note">{cohort.canceledAt}에 취소됨 · 사유: {cohort.cancelReason}</span>}
            </div>
          </Section>
          <Section title="변경 이력">
            <div className="ad-table-wrap"><table className="ad-table">
              <thead><tr><th>일시</th><th>변경자</th><th>내용</th></tr></thead>
              <tbody>{cohort.ruleHistory.map((h, i) => <tr key={i}><td>{h.at}</td><td>{h.by}</td><td>{h.summary}</td></tr>)}</tbody>
            </table></div>
          </Section>
        </>
      )}

      {confirmRule && draft && (
        <Modal title="이수 기준을 저장할까요?" onClose={() => setConfirmRule(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setConfirmRule(false)}>돌아가기</button>
          <button type="button" className="ad-btn" onClick={saveRule}>저장하고 다시 판정</button>
        </>}>
          모든 교육생의 이수 상태가 새 기준으로 다시 계산됩니다.
          <div className="ad-callout">이수 {before}명 → {after}명{lost > 0 && <> · <strong>이수 → 미이수로 바뀌는 교육생 {lost}명</strong></>}</div>
        </Modal>
      )}

      {extend && (
        <Modal title="보존 기한 변경" onClose={() => setExtend(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setExtend(false)}>취소</button>
          <button type="button" className={`ad-btn${newRetention < cohort.retentionUntil ? ' ad-btn--danger-solid' : ''}`}
            disabled={!retReason.trim() || newRetention < cohort.endsOn || newRetention === cohort.retentionUntil}
            onClick={() => {
              update(d => { d.cohorts.find(x => x.id === cohort.id)!.retentionUntil = newRetention; d.cohorts.find(x => x.id === cohort.id)!.ruleHistory.unshift({ at: nowStamp(), by: session.email, summary: `보존 기한 ${cohort.retentionUntil} → ${newRetention} (${retReason.trim()})` }); }, { action: '보존 기한 변경', target: `${cohort.name} → ${newRetention}` });
              setExtend(false); setToast('보존 기한을 변경했습니다.');
            }}>{newRetention < cohort.retentionUntil ? '단축' : '변경'}</button>
        </>}>
          <label className="ad-field">새 보존 기한 <input className="ad-input" type="date" min={cohort.endsOn} value={newRetention} onChange={e => setNewRetention(e.target.value)} /></label>
          {newRetention < cohort.retentionUntil && <div className="ad-callout ad-callout--warn">기한을 앞당기면 그날 개인별 기록이 삭제됩니다.</div>}
          <label className="ad-field">사유 <input className="ad-input" value={retReason} onChange={e => setRetReason(e.target.value)} /></label>
        </Modal>
      )}

      {endEarly && status === '진행' && (
        <Modal title="교육을 조기 종료할까요?" danger onClose={() => setEndEarly(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setEndEarly(false)}>돌아가기</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" onClick={() => {
            const at = nowStamp();
            update(d => { const c = d.cohorts.find(x => x.id === cohort.id)!; c.endsOn = today; c.endedEarlyAt = at; c.ruleHistory.unshift({ at, by: session.email, summary: `조기 종료 (종료일 ${cohort.endsOn} → ${today})` }); }, { action: '기수 조기 종료', target: `${cohort.id} · 종료일 ${today}` });
            setEndEarly(false); setToast('교육을 조기 종료했습니다. 상태가 "종료"로 바뀌었습니다.');
          }}>조기 종료</button>
        </>}>
          <span><strong>지금 바로 종료됩니다.</strong> 종료일이 오늘({today})로 바뀝니다.</span>
          <span>참여 코드 {liveCodes}개가 비활성화되고 새 참여와 코드 발급이 막힙니다. 이후 학습 기록은 이수에 반영되지 않습니다.</span>
          <span>되돌릴 수 없습니다.</span>
        </Modal>
      )}

      {cancel && status === '예정' && (
        <Modal title="교육을 취소할까요?" danger onClose={() => setCancel(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setCancel(false)}>돌아가기</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" disabled={!cancelReason.trim()} onClick={() => {
            const at = nowStamp(), reason = cancelReason.trim();
            update(d => { const c = d.cohorts.find(x => x.id === cohort.id)!; c.canceledAt = at; c.canceledBy = session.email; c.cancelReason = reason; c.ruleHistory.unshift({ at, by: session.email, summary: `교육 취소 (사유: ${reason})` }); }, { action: '교육 취소', target: `${cohort.id} · 사유: ${reason}` });
            setCancel(false); setToast('교육을 취소했습니다. 상태가 "취소"로 바뀌었습니다.');
          }}>교육 취소</button>
        </>}>
          <span>시작 전 교육({cohort.startsOn} 시작)을 취소하면 상태가 <strong>&lsquo;취소&rsquo;</strong>로 바뀝니다.</span>
          <span>일정({cohort.startsOn} ~ {cohort.endsOn})과 명단·설정 기록은 보존 기한({cohort.retentionUntil})까지 그대로 남습니다.</span>
          <span>참여 코드 {liveCodes}개가 비활성화되고 새 코드를 발급할 수 없습니다. 되돌릴 수 없습니다.</span>
          <label className="ad-field">취소 사유 <input className="ad-input" value={cancelReason} onChange={e => setCancelReason(e.target.value)} placeholder="예: 채용 일정 연기로 교육 미실시" /></label>
        </Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function CohortDetailPage() {
  return <RequireOrg><CohortDetail /></RequireOrg>;
}

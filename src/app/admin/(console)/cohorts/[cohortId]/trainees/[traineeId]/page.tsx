'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg } from '@/components/admin/AdminShell';
import { Badge, Forbidden, Modal, PageHead, Section, Toast } from '@/components/admin/ui';
import { CARDNEWS, CHECKLISTS, cohortStatus, evaluate, ITEM_LABEL, nowStamp, pct, SCENARIOS, SIM_STATUS_LABEL, targetsOf, type ItemKey, type SimStatus } from '@/lib/demo/data';

const SIM_TONE: Record<SimStatus, 'ok' | 'info' | 'warn' | 'neutral'> = { complete: 'ok', complete_eval_failed: 'info', incomplete_short: 'warn', incomplete_invalid: 'warn', none: 'neutral' };
const SIM_TIP: Partial<Record<SimStatus, string>> = {
  complete_eval_failed: '학습을 끝까지 했지만 AI 평가가 실패했습니다. 이수로 인정되며 점수에서는 제외됩니다.',
  incomplete_short: '답변 수가 기준에 못 미쳤습니다. 교육생은 같은 상황을 다시 할 수 있습니다.',
  incomplete_invalid: '유효 답변 수가 기준에 못 미쳤습니다. 교육생은 같은 상황을 다시 할 수 있습니다.',
};
const REASONS = ['시스템 오류', '기관 내부 대체 교육', '기타'];

function TraineeDetail() {
  const { cohortId, traineeId } = useParams<{ cohortId: string; traineeId: string }>();
  const { store, org, canManage, update, session } = useDemo();
  const cohort = store.cohorts.find(c => c.id === cohortId && c.orgId === org!.id);
  const t = store.trainees.find(x => x.id === traineeId && x.cohortId === cohortId);
  const [target, setTarget] = useState<{ item: ItemKey; id: string; label: string } | null>(null);
  const [reason, setReason] = useState('기타');
  const [memo, setMemo] = useState('');
  const [unlinkId, setUnlinkId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  if (!cohort || !t || cohort.mode !== 'identified') return <Forbidden />;
  // 취소된 기수: 수동 인정·기기 해제 불가 (60-admin-wireframe §6.1 — 취소는 보존 기한 변경·교육생 삭제만)
  const locked = cohortStatus(cohort) === '취소' ? '취소된 기수입니다. 수동 인정·기기 해제를 할 수 없습니다' : '';
  const e = evaluate(t, cohort.rule);
  const titleOf = (item: ItemKey, id: string) =>
    item === 'cardnews' ? CARDNEWS.find(c => c.id === id)?.title ?? id
      : item === 'simulation' ? SCENARIOS.find(s => s.id === id)?.title ?? id
        : item === 'checklist' ? CHECKLISTS.find(c => c.id === id)?.title ?? id : id;

  function grant() {
    if (!target) return;
    const text = reason === '기타' ? `기타: ${memo.trim()}` : reason;
    const at = nowStamp();
    update(d => {
      const x = d.trainees.find(y => y.id === t!.id)!;
      x.overrides.push({ item: target.item, target: target.id, reason: text, by: session.email, at });
      x.history.unshift({ at, by: session.email, action: '수동 이수 인정', detail: `${ITEM_LABEL[target.item]} · ${target.label} · ${text}` });
    }, { action: '수동 이수 인정', target: `교육생 ${t!.id} · ${target.label}` }); // 감사 로그는 내부 ID만 (30-data-kpi.md · RET-07)
    setTarget(null); setMemo(''); setToast('수동 이수 인정을 기록했습니다.');
  }
  function revoke(item: ItemKey, id: string) {
    const at = nowStamp();
    update(d => {
      const x = d.trainees.find(y => y.id === t!.id)!;
      x.overrides = x.overrides.filter(o => !(o.item === item && o.target === id));
      x.history.unshift({ at, by: session.email, action: '수동 인정 취소', detail: `${ITEM_LABEL[item]} · ${titleOf(item, id)}` });
    }, { action: '수동 인정 취소', target: `교육생 ${t!.id} · ${titleOf(item, id)}` });
  }

  const row = (item: ItemKey, id: string, state: ReactNode, done: boolean, at: string | null) => {
    const ov = t.overrides.find(o => o.item === item && o.target === id);
    return (
      <tr key={id}>
        <td>{titleOf(item, id)}</td>
        <td>{state}{ov && <> <Badge tone="dark" title={`${ov.reason} · ${ov.by} · ${ov.at}`}>✓ 수동 인정</Badge></>}</td>
        <td>{at ?? '–'}</td>
        <td>{done || ov ? '✓' : '○'}</td>
        {canManage && <td>{ov
          ? <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => revoke(item, id)}>인정 취소</button>
          : !done && <button type="button" className="ad-btn ad-btn--line ad-btn--sm" disabled={!!locked} title={locked || undefined} onClick={() => setTarget({ item, id, label: titleOf(item, id) })}>수동 인정</button>}</td>}
      </tr>
    );
  };

  const itemTable = (item: ItemKey) => {
    const res = e.items.find(i => i.key === item)!;
    if (!res.enabled) return null;
    const ids = targetsOf(cohort.rule, item);
    return (
      <div key={item} className={`ad-card${res.satisfied ? '' : ' ad-card--warn'}`}>
        <h3 className="ad-card__title">{ITEM_LABEL[item]} <span className="ad-spacer" /><span className={res.satisfied ? '' : 'ad-error'}>{res.satisfied ? '✓' : '○'} {res.done} / {res.total}</span></h3>
        <div className="ad-table-wrap"><table className="ad-table">
          <thead><tr><th>대상</th><th>상태</th><th>일시</th><th>충족</th>{canManage && <th>처리</th>}</tr></thead>
          <tbody>
            {ids.map(id => {
              if (item === 'cardnews') return row(item, id, t.cardnews[id] ? '열람 완료' : '미열람', !!t.cardnews[id], t.cardnews[id]);
              if (item === 'checklist') return row(item, id, t.checklist[id] ? '완료' : '미완료', !!t.checklist[id], t.checklist[id]);
              if (item === 'quiz') {
                const q = t.quiz.find(x => x.topic === id)!;
                const ok = q.first && (!cohort.rule.quiz.requireReview || q.second !== 'todo');
                const state = !q.first ? <Badge>미응시</Badge> : <><Badge tone="info">1차 완료</Badge> {q.second === 'done' ? <Badge tone="info">2차 완료</Badge> : q.second === 'exempt' ? <Badge>2차 면제 (만점)</Badge> : cohort.rule.quiz.requireReview ? <Badge tone="warn">2차 미응시</Badge> : null}</>;
                return row(item, id, state, ok, q.at);
              }
              const s = t.sim.find(x => x.scenario === id)!;
              return row(item, id, <Badge tone={SIM_TONE[s.status]} title={SIM_TIP[s.status]}>{SIM_STATUS_LABEL[s.status]}</Badge>, s.status === 'complete' || s.status === 'complete_eval_failed', s.at);
            })}
          </tbody>
        </table></div>
      </div>
    );
  };

  return (
    <>
      <PageHead title={t.no} crumbs={<><Link href="/admin/cohorts">교육과정 관리</Link> › <Link href={`/admin/cohorts/${cohort.id}?tab=trainees`}>{cohort.name}</Link> › 교육생</>}
        badges={<>{e.complete ? <Badge tone="ok">{e.usesOverride ? '이수 · 수동 인정 포함' : '이수'}</Badge> : <Badge tone="warn">미이수</Badge>}
          <span className="ad-note">{t.joined ? `첫 참여 ${t.devices[0]?.linked ?? '–'} · 마지막 학습 ${t.lastActive ?? '–'}` : '아직 참여하지 않았습니다'}</span></>} />

      <Section title="이수 항목">
        {(['cardnews', 'quiz', 'simulation', 'checklist'] as ItemKey[]).map(itemTable)}
      </Section>

      <Section title="학습 성취도" note="이수 여부와 관계없는 참고 지표">
        <div className="ad-grid ad-grid--2">
          <div className="ad-table-wrap"><table className="ad-table">
            <thead><tr><th>주제</th><th className="num">1차 정답률</th><th className="num">오답 회복률</th><th className="num">최종 이해도</th></tr></thead>
            <tbody>{t.quiz.map(q => (
              <tr key={q.topic}><td>{q.topic}</td><td className="num">{pct(q.firstRate)}</td><td className="num">{q.second === 'exempt' ? '–' : pct(q.recovery)}</td>
                <td className="num">{q.first && q.second !== 'todo' ? pct((q.firstRate ?? 0) + (1 - (q.firstRate ?? 0)) * (q.recovery ?? 1)) : '–'}</td></tr>
            ))}</tbody>
          </table></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="ad-card">
              <h3 className="ad-card__title">카드뉴스 자기평가 (5점)</h3>
              {t.selfCheck.length ? t.selfCheck.map(s => <span key={s.content}>{CARDNEWS.find(c => c.id === s.content)?.title} {s.before} → {s.after}</span>) : <span className="ad-note">기록 없음</span>}
            </div>
            <div className="ad-card">
              <h3 className="ad-card__title">AI 팀장 점수</h3>
              {t.sim.filter(s => s.status !== 'none').map(s => (
                <span key={s.scenario}>{SCENARIOS.find(x => x.id === s.scenario)?.title} — {s.status === 'complete_eval_failed' ? '평가 실패 (점수 제외)' : s.score === null ? '–' : `${s.score} / 15`}</span>
              ))}
              {!t.sim.some(s => s.status !== 'none') && <span className="ad-note">기록 없음</span>}
            </div>
          </div>
        </div>
      </Section>

      <Section title="연결 기기">
        {t.devices.length ? (
          <div className="ad-actions">
            {t.devices.map((d, i) => (
              <div key={d.id} className="ad-card" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <span>기기 {i + 1} · 연결 {d.linked} · 마지막 {d.last}</span>
                {canManage && <button type="button" className="ad-btn ad-btn--line ad-btn--sm" disabled={!!locked} title={locked || undefined} onClick={() => setUnlinkId(d.id)}>해제</button>}
              </div>
            ))}
          </div>
        ) : <span className="ad-note">연결된 기기가 없습니다.</span>}
      </Section>

      <Section title="처리 이력">
        {t.history.length ? (
          <div className="ad-table-wrap"><table className="ad-table">
            <thead><tr><th>일시</th><th>담당자</th><th>처리</th><th>내용</th></tr></thead>
            <tbody>{t.history.map((h, i) => <tr key={i}><td>{h.at}</td><td>{h.by}</td><td>{h.action}</td><td style={{ whiteSpace: 'normal' }}>{h.detail}</td></tr>)}</tbody>
          </table></div>
        ) : <span className="ad-note">아직 처리 이력이 없습니다.</span>}
      </Section>

      <p className="ad-foot">퀴즈에서 고른 답, AI 대화·답변 원문, 유효 답변 판정 사유, SOS 이용 여부는 수집·표시하지 않습니다.</p>

      {target && (
        <Modal title="수동 이수 인정" onClose={() => setTarget(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setTarget(null)}>취소</button>
          <button type="button" className="ad-btn" disabled={reason === '기타' && !memo.trim()} onClick={grant}>인정</button>
        </>}>
          <div className="ad-callout"><strong className="ad-mono">{t.no}</strong> · {ITEM_LABEL[target.item]} · {target.label}<br />기록과 관계없이 이 항목을 충족으로 처리합니다. 성취도 점수는 바뀌지 않습니다.</div>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <legend className="ad-field" style={{ marginBottom: 6 }}>사유</legend>
            {REASONS.map(r => <label key={r} className="ad-check"><input type="radio" name="ov-reason" checked={reason === r} onChange={() => setReason(r)} /> {r}</label>)}
            {reason === '기타' && <textarea className="ad-textarea" rows={2} aria-label="기타 사유" value={memo} onChange={ev => setMemo(ev.target.value)} placeholder="예: 교육장에서 같은 상황을 대면 실습으로 수행함" />}
          </fieldset>
          <span className="ad-note">처리 기록이 감사 로그에 남습니다.</span>
        </Modal>
      )}
      {unlinkId && (
        <Modal title="기기 연결을 해제할까요?" onClose={() => setUnlinkId(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setUnlinkId(null)}>취소</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" onClick={() => {
            const at = nowStamp();
            update(d => { const x = d.trainees.find(y => y.id === t.id)!; x.devices = x.devices.filter(v => v.id !== unlinkId); x.history.unshift({ at, by: session.email, action: '기기 해제', detail: unlinkId }); }, { action: '기기 해제', target: `교육생 ${t.id}` });
            setUnlinkId(null); setToast('기기 연결을 해제했습니다.');
          }}>해제</button>
        </>}>이 기기의 학습 기록은 이수 판정에서 빠집니다. 교육생은 식별번호와 PIN으로 다시 연결할 수 있습니다.</Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function TraineeDetailPage() {
  return <RequireOrg><TraineeDetail /></RequireOrg>;
}

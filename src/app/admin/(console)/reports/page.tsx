'use client';

import { useState } from 'react';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg } from '@/components/admin/AdminShell';
import { PageHead, Toast } from '@/components/admin/ui';
import { downloadCsv } from '@/lib/demo/csv';
import { cohortMetrics, evaluate, MIN_SAMPLE, one, pct, type Cohort, type DemoStore } from '@/lib/demo/data';

type Kind = 'completion' | 'achievement' | 'usage';
const KINDS: { kind: Kind; title: string; desc: string }[] = [
  { kind: 'completion', title: '이수 현황', desc: '교육생별 이수 여부와 항목별 충족 (수동 인정 표시). 식별형 기수만' },
  { kind: 'achievement', title: '성취도 집계', desc: '주제·시나리오별 지표. 5명 미만은 표본 부족' },
  { kind: 'usage', title: '이용 집계', desc: '기능별 이용 인원 (SOS 제외)' },
];

function build(kind: Kind, cohort: Cohort, store: DemoStore): (string | number | null)[][] {
  const m = cohortMetrics(cohort, store.trainees);
  if (kind === 'completion') {
    const rows = store.trainees.filter(t => t.cohortId === cohort.id).map(t => {
      const e = evaluate(t, cohort.rule);
      const cell = (k: string) => {
        const it = e.items.find(i => i.key === k)!;
        if (!it.enabled) return '–'; // 값 없음·대상 아님은 '–' (60-admin-wireframe.md §5). '-'는 수식 방지 규칙에 걸려 엑셀에 '- 로 보인다
        const ov = t.overrides.some(o => o.item === k);
        return it.satisfied ? (ov ? 'Y(수동 인정)' : 'Y') : 'N';
      };
      return [t.no, e.complete ? 'Y' : 'N', cell('cardnews'), cell('quiz'), cell('simulation'), cell('checklist'), t.lastActive ?? '–'];
    });
    return [['식별번호', '이수', '카드뉴스', '퀴즈 1·2차', 'AI 팀장', '체크리스트', '마지막 학습'], ...rows];
  }
  if (kind === 'achievement') {
    return [
      ['구분', '대상', '지표 1', '지표 2', '지표 3', 'n'],
      ...m.topicRows.map(r => r.n < MIN_SAMPLE
        ? ['퀴즈 주제', r.topic, '표본 부족', '', '', r.n]
        : ['퀴즈 주제', r.topic, `1차 정답률 ${pct(r.first)}`, `오답 회복률 ${pct(r.recovery)}`, `자기평가 ${one(r.before)}→${one(r.after)}`, r.n]),
      ...m.scenarioRows.map(r => r.n < MIN_SAMPLE
        ? ['AI 팀장', r.title, '표본 부족', '', '', r.n]
        : ['AI 팀장', r.title, `학습 완료 ${r.complete}`, `미완료율 ${pct(r.incompleteRate)}`, `평균 ${one(r.avg)}/15`, r.n]),
    ];
  }
  return [['기능', cohort.mode === 'anonymous' ? '이용 기기' : '이용 인원', '참여 대비'], ...m.usage.map(u => [u.label, u.n, m.participants ? `${Math.round((u.n / m.participants) * 100)}%` : '–'])];
}

function Reports() {
  const { store, org, update } = useDemo();
  const cohorts = store.cohorts.filter(c => c.orgId === org!.id);
  const [kind, setKind] = useState<Kind>('completion');
  const [cohortId, setCohortId] = useState(cohorts[0]?.id ?? '');
  const [toast, setToast] = useState('');
  const cohort = cohorts.find(c => c.id === cohortId) ?? cohorts[0];
  if (!cohort) return <p className="ad-note">보고서를 만들 기수가 없습니다.</p>;
  const blocked = kind === 'completion' && cohort.mode === 'anonymous';
  const rows = blocked ? [] : build(kind, cohort, store);

  function download() {
    if (blocked) return;
    if (rows.length - 1 > 10000) { setToast('한 번에 10,000건까지 내보낼 수 있습니다. 기간이나 기수를 좁혀 주세요.'); return; }
    downloadCsv(`${kind}-${cohort.id}-demo.csv`, rows);
    update(() => {}, { action: '보고서 다운로드', target: `${KINDS.find(k => k.kind === kind)!.title} · ${cohort.name}` });
    setToast('CSV를 내려받았습니다. 다운로드 기록이 남습니다.');
  }

  return (
    <>
      <PageHead title="교육 성과 보고서" desc="실적 보고용 CSV를 내려받습니다. PDF·XLSX 보고서는 후속 기능입니다." />
      <div className="ad-grid">
        {KINDS.map(k => {
          const disabled = k.kind === 'completion' && cohort.mode === 'anonymous';
          return (
            <button key={k.kind} type="button" aria-pressed={kind === k.kind} onClick={() => setKind(k.kind)}
              className={`ad-card${kind === k.kind ? ' ad-card--accent' : ''}`} style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', opacity: disabled ? 0.6 : 1 }}>
              <strong style={{ fontSize: 16 }}>{k.title}</strong>
              <span className="ad-note">{disabled ? '익명형 기수는 교육생별 보고서가 없습니다' : k.desc}</span>
            </button>
          );
        })}
      </div>
      <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 400 }}>범위
        <select className="ad-select" value={cohort.id} onChange={e => setCohortId(e.target.value)}>
          {cohorts.map(c => <option key={c.id} value={c.id}>{c.name} ({c.mode === 'identified' ? '식별형' : '익명형'})</option>)}
        </select>
      </label>
      {blocked ? (
        <div className="ad-callout ad-callout--warn">익명형 기수는 개인을 식별하지 않으므로 교육생별 이수 현황 보고서를 만들 수 없습니다. 성취도·이용 집계를 이용하세요.</div>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <caption>미리보기 (처음 20행 · 전체 {rows.length - 1}행)</caption>
            <thead><tr>{rows[0].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>{rows.slice(1, 21).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j === 0 && kind === 'completion' ? 'ad-mono' : undefined}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      <div className="ad-actions">
        <button type="button" className="ad-btn" disabled={blocked} onClick={download}>⤓ CSV 다운로드</button>
        <span className="ad-note">다운로드 기록이 남습니다 · 엑셀에서 바로 열 수 있는 형식(UTF-8)</span>
      </div>
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function ReportsPage() {
  return <RequireOrg><Reports /></RequireOrg>;
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg } from '@/components/admin/AdminShell';
import { Bar, Empty, Kpi, PageHead, Section } from '@/components/admin/ui';
import { cohortMetrics, cohortStatus, MIN_SAMPLE, one, pct, ratio, signed } from '@/lib/demo/data';

function Dashboard() {
  const { store, org } = useDemo();
  const cohorts = store.cohorts.filter(c => c.orgId === org!.id);
  const [cohortId, setCohortId] = useState(cohorts.find(c => cohortStatus(c) === '진행')?.id ?? cohorts[0]?.id ?? '');
  const cohort = cohorts.find(c => c.id === cohortId) ?? cohorts[0] ?? null;
  const m = cohort ? cohortMetrics(cohort, store.trainees) : null; // React Compiler가 메모이즈

  if (!cohort || !m) return <Empty title="아직 교육 기수가 없습니다"><Link className="ad-btn" href="/admin/cohorts">교육과정 관리로 이동</Link></Empty>;

  const anon = cohort.mode === 'anonymous';
  const unit = anon ? '기기' : '명';
  const maxDaily = Math.max(1, ...m.daily);
  const points = m.daily.map((v, i) => `${(i / Math.max(1, m.daily.length - 1)) * 400},${130 - (v / maxDaily) * 110}`).join(' ');
  const small = (n: number) => n < MIN_SAMPLE;

  return (
    <>
      <PageHead title="교육현황" actions={
        <div className="ad-actions">
          <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 400 }}>기수
            <select className="ad-select" value={cohort.id} onChange={e => setCohortId(e.target.value)}>
              {cohorts.map(c => <option key={c.id} value={c.id}>{c.name} ({c.mode === 'identified' ? '식별형' : '익명형'})</option>)}
            </select>
          </label>
          <span className="ad-note">{cohort.startsOn} ~ {cohort.endsOn} · 기준 14:05</span>
        </div>
      } />

      {m.participants === 0 && <div className="ad-callout">아직 참여한 학습자가 없습니다. 참여 코드를 배부하면 이곳에 현황이 나타납니다.</div>}

      <Section title="이수 현황">
        <div className="ad-grid ad-grid--2">
          <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {anon
              ? <Kpi label="참여율" value="해당 없음" sub="익명형은 등록 명단이 없어요" />
              : <Kpi label="참여율" tip="1회 이상 접속한 교육생 ÷ 등록 인원" value={ratio(m.participants, m.registered ?? 0)} sub={`${m.participants} / ${m.registered}${unit}`} />}
            <Kpi label="이수율" tone="accent" tip={anon ? '이수 기기 ÷ 참여 기기' : '켜진 이수 항목을 모두 충족한 교육생 ÷ 등록 인원'} value={ratio(m.completed, m.denominator)} sub={`${m.completed} / ${m.denominator}${unit}`} />
            <Kpi label="미이수" tone="warn" value={`${m.denominator - m.completed}${unit}`} sub={anon ? '익명형은 개인 목록 없음' : '목록 보기 →'} href={anon ? undefined : `/admin/cohorts/${cohort.id}?tab=trainees&filter=incomplete`} />
          </div>
          <div className="ad-card">
            <h3 className="ad-card__title">이수 항목별 충족률</h3>
            {m.itemRates.map(r => <Bar key={r.key} label={r.label} value={r.ok} total={r.total} />)}
          </div>
        </div>
      </Section>

      <Section title="학습 성취도" note="이수 여부와 관계없는 참고 지표">
        <div className="ad-grid">
          <Kpi label="1차 퀴즈 정답률" tip="학습자×주제별 첫 완료 전체 응시의 정답 ÷ 문항" value={m.small ? '표본 부족' : pct(m.firstRate)} />
          <Kpi label="카드뉴스 자기평가 변화" tip="학습 후 − 학습 전 (5점 척도)" value={m.small ? '표본 부족' : signed(m.selfDelta)} sub="5점 척도" />
          <Kpi label="AI 팀장 평균 점수" tip="첫 대화 점수 평균, 평가 실패 제외" value={m.small ? '표본 부족' : `${one(m.simAvg)} / 15`} />
        </div>
        <div className="ad-table-wrap">
          <table className="ad-table">
            <caption>주제별</caption>
            <thead><tr><th>주제</th><th className="num">1차 정답률</th><th className="num">오답 재도전 회복률</th><th className="num">최종 이해도</th><th className="num">자기평가 전 → 후</th><th className="num">n</th></tr></thead>
            <tbody>
              {m.topicRows.map(r => small(r.n) ? (
                <tr key={r.topic}><td>{r.topic}</td><td className="num" colSpan={4} title="5명 미만은 개인을 알아볼 수 있어 표시하지 않습니다">표본 부족</td><td className="num">{r.n}</td></tr>
              ) : (
                <tr key={r.topic}><td>{r.topic}</td><td className="num">{pct(r.first)}</td><td className="num">{pct(r.recovery)}</td><td className="num">{pct(r.final)}</td>
                  <td className="num">{r.before === null ? '–' : `${one(r.before)} → ${one(r.after)}`}</td><td className="num">{r.n}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        {cohort.rule.simulation.enabled && (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <caption>AI 팀장 시나리오</caption>
              <thead><tr><th>시나리오</th><th className="num">학습 완료</th><th className="num">미완료율</th><th className="num">평균 점수</th><th className="num">n</th></tr></thead>
              <tbody>
                {m.scenarioRows.map(r => small(r.n) ? (
                  <tr key={r.id}><td>{r.title}</td><td className="num" colSpan={3}>표본 부족</td><td className="num">{r.n}</td></tr>
                ) : (
                  <tr key={r.id}><td>{r.title}</td><td className="num">{r.complete}{unit}</td><td className="num">{pct(r.incompleteRate)}</td><td className="num">{one(r.avg)} / 15</td><td className="num">{r.n}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="이용">
        <div className="ad-grid ad-grid--2">
          <div className="ad-card">
            <h3 className="ad-card__title">일별 활성 학습자</h3>
            <svg className="ad-chart" viewBox="0 0 400 140" role="img" aria-label={`일별 활성 학습자, 최대 ${maxDaily}${unit}`} preserveAspectRatio="none">
              <line x1="0" y1="130" x2="400" y2="130" stroke="#D2CCC2" />
              <polyline fill="none" stroke="#2B729E" strokeWidth="2.5" points={points} />
            </svg>
            <span className="ad-note">{cohort.startsOn} ~ {cohort.endsOn}</span>
          </div>
          <div className="ad-card">
            <h3 className="ad-card__title">기능별 이용 {anon ? '기기' : '인원'}</h3>
            {m.usage.map(u => <Bar key={u.label} label={u.label} value={u.n} total={Math.max(1, m.participants)} muted />)}
          </div>
          <div className="ad-card">
            <h3 className="ad-card__title">참여자 구성 · 직장 경험</h3>
            {m.exp.map(u => small(u.n) && u.n > 0
              ? <div key={u.label} className="ad-bar"><span className="ad-bar__label">{u.label}</span><span className="ad-note">표본 부족</span><span /></div>
              : <Bar key={u.label} label={u.label} value={u.n} total={Math.max(1, m.participants)} muted />)}
          </div>
        </div>
      </Section>

      <p className="ad-foot">
        · 성취도는 이수 여부와 관계없는 참고 지표입니다. · AI 평가가 실패한 대화는 점수에서 제외했습니다. 학습을 완료했다면 이수에는 반영됩니다.<br />
        · 5명 미만 항목은 표시하지 않습니다. · SOS 상담은 저장하지 않으며 이용 여부도 집계하지 않습니다.
        {anon && <> · 익명형 기수는 개인을 구분하지 않아 인원이 참여 기기 수입니다.</>}
      </p>
    </>
  );
}

export default function DashboardPage() {
  return <RequireOrg><Dashboard /></RequireOrg>;
}

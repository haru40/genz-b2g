'use client';

import { useRouter } from 'next/navigation';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireRole } from '@/components/admin/AdminShell';
import { Kpi, PageHead, Section } from '@/components/admin/ui';
import { cohortMetrics, cohortStatus, ratio } from '@/lib/demo/data';

// B2C 수치는 가상 고정값 (실제 서비스: space_sessions 에 없는 사용자 = B2C 로 집계)
const B2C = [120, 138, 131, 150, 162, 158, 171, 180, 176, 190, 204, 198];
const ORG = [0, 0, 12, 25, 31, 40, 52, 61, 58, 66, 71, 79];

function Overview() {
  const { store, setOrg } = useDemo();
  const router = useRouter();
  const rows = store.orgs.map(o => {
    const cs = store.cohorts.filter(c => c.orgId === o.id);
    const ms = cs.map(c => ({ c, m: cohortMetrics(c, store.trainees) }));
    return {
      o, running: cs.filter(c => cohortStatus(c) === '진행').length,
      participants: ms.reduce((n, x) => n + x.m.participants, 0),
      completed: ms.reduce((n, x) => n + x.m.completed, 0),
      denom: ms.reduce((n, x) => n + x.m.denominator, 0),
    };
  });
  const sims = store.trainees.flatMap(t => t.sim.filter(s => s.status === 'complete' || s.status === 'complete_eval_failed'));
  const failRate = sims.length ? sims.filter(s => s.status === 'complete_eval_failed').length / sims.length : 0;
  const max = Math.max(...B2C, ...ORG);
  const line = (xs: number[]) => xs.map((v, i) => `${(i / (xs.length - 1)) * 400},${130 - (v / max) * 110}`).join(' ');

  return (
    <>
      <PageHead title="전체 현황" desc="플랫폼 운영자 전용. 기관 화면에는 이 지표가 나오지 않습니다." />
      <div className="ad-grid">
        <Kpi label="운영 기관" value={`${store.orgs.filter(o => o.status === 'active').length}곳`} sub={`전체 ${store.orgs.length}곳`} />
        <Kpi label="진행 중 기수" value={`${rows.reduce((n, r) => n + r.running, 0)}개`} />
        <Kpi label="기관 학습 공간 참여" value={`${rows.reduce((n, r) => n + r.participants, 0)}`} sub="식별형 교육생 + 익명형 기기" />
        <Kpi label="AI 평가 실패율" tone="warn" tip="학습 완료 대화 중 평가 실패 비율 (운영 지표)" value={`${Math.round(failRate * 100)}%`} sub="기관 화면에는 숨김" />
      </div>
      <Section title="참여 추이 · B2C와 기관 분리" note="최근 12주 · 가상 데이터">
        <div className="ad-card">
          <svg className="ad-chart" viewBox="0 0 400 140" preserveAspectRatio="none" role="img" aria-label="주별 참여 추이: B2C와 기관 학습 공간">
            <line x1="0" y1="130" x2="400" y2="130" stroke="#D2CCC2" />
            <polyline fill="none" stroke="#857F76" strokeWidth="2.5" points={line(B2C)} />
            <polyline fill="none" stroke="#2B729E" strokeWidth="2.5" points={line(ORG)} />
          </svg>
          <div className="ad-actions"><span className="ad-note">— 회색: 일반 사용자(B2C)</span><span className="ad-note" style={{ color: '#1E5A80' }}>— 파랑: 기관 학습 공간</span></div>
        </div>
      </Section>
      <Section title="기관별 요약">
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>기관</th><th className="num">진행 기수</th><th className="num">참여</th><th className="num">이수율</th><th /></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.o.id}><td>{r.o.name}</td><td className="num">{r.running}</td><td className="num">{r.participants}</td><td className="num">{ratio(r.completed, r.denom)}</td>
                <td><button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => { setOrg(r.o.id); router.push('/admin/dashboard'); }}>기관 콘솔 열기</button></td></tr>
            ))}</tbody>
          </table>
        </div>
      </Section>
      <Section title="보존 만료 배치">
        <div className="ad-card">
          <span>최근 실행 2027-03-15 03:00 · 대상 기수 0개 · 삭제 0건</span>
          <span className="ad-note">데모에서는 실제 삭제를 하지 않습니다. 실제 서비스는 매일 03:00 통계 스냅샷 → 원본 기록 → 공간 계정 → 식별·연결 정보 순으로 한 트랜잭션에서 삭제합니다.</span>
        </div>
      </Section>
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform']}><Overview /></RequireRole>;
}

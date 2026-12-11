'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg } from '@/components/admin/AdminShell';
import { Badge, Empty, PageHead } from '@/components/admin/ui';
import { cohortMetrics, cohortStatus, ratio } from '@/lib/demo/data';

const STATUS_TONE: Record<string, 'info' | 'neutral' | 'warn' | 'dark' | 'danger'> = { 진행: 'info', 예정: 'neutral', 종료: 'warn', 취소: 'danger', '보존 만료': 'dark' };
const ORDER = ['진행', '예정', '종료', '취소', '보존 만료'];

function Cohorts() {
  const { store, org, canManage } = useDemo();
  const [filter, setFilter] = useState('전체');
  const [q, setQ] = useState('');
  const all = store.cohorts.filter(c => c.orgId === org!.id)
    .map(c => ({ c, status: cohortStatus(c), m: cohortMetrics(c, store.trainees) }))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.c.startsOn.localeCompare(a.c.startsOn));
  const rows = all.filter(r => (filter === '전체' || r.status === filter) && r.c.name.includes(q.trim()));

  return (
    <>
      <PageHead title="교육과정 관리" desc="기수마다 이수 기준·참여 코드·교육생 명단을 관리합니다."
        actions={canManage && <Link className="ad-btn" href="/admin/cohorts/new">+ 기수 만들기</Link>} />
      <div className="ad-actions">
        <div className="ad-chips" role="group" aria-label="상태 필터">
          {['전체', ...ORDER].map(s => <button key={s} type="button" className="ad-chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>{s}</button>)}
        </div>
        <span className="ad-spacer" />
        <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 400 }}>검색
          <input className="ad-input" type="search" placeholder="기수 이름" value={q} onChange={e => setQ(e.target.value)} />
        </label>
      </div>
      {all.length === 0 ? (
        <Empty title="아직 기수가 없습니다">{canManage ? <Link className="ad-btn" href="/admin/cohorts/new">첫 기수 만들기</Link> : <span>기관 관리자가 기수를 만들면 여기에 표시됩니다.</span>}</Empty>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>기수</th><th>기간</th><th>방식</th><th>상태</th><th className="num">등록</th><th className="num">참여</th><th className="num">이수율</th><th>보존 기한</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8}>조건에 맞는 기수가 없습니다.</td></tr>}
              {rows.map(({ c, status, m }) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/cohorts/${c.id}`}>{c.name}</Link></td>
                  <td>{c.startsOn} ~ {c.endsOn}</td>
                  <td>{c.mode === 'identified' ? '식별형' : '익명형'}</td>
                  <td><Badge tone={STATUS_TONE[status]}>{status}</Badge></td>
                  <td className="num">{m.registered ?? '–'}</td>
                  <td className="num">{m.participants}{c.mode === 'anonymous' ? '기기' : ''}</td>
                  <td className="num">{ratio(m.completed, m.denominator)}</td>
                  <td>{c.retentionUntil}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function CohortsPage() {
  return <RequireOrg><Cohorts /></RequireOrg>;
}

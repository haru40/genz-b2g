'use client';

import { useState } from 'react';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireRole } from '@/components/admin/AdminShell';
import { PageHead } from '@/components/admin/ui';
import { downloadCsv } from '@/lib/demo/csv';
import { ROLE_LABEL } from '@/lib/demo/data';

function Audit() {
  const { store } = useDemo();
  const [orgId, setOrgId] = useState('all');
  const [q, setQ] = useState('');
  const orgName = (id: string | null) => store.orgs.find(o => o.id === id)?.name ?? '플랫폼';
  const rows = store.audit.filter(a => (orgId === 'all' || a.orgId === orgId) && (a.action + a.actor + a.target).includes(q.trim()));
  return (
    <>
      <PageHead title="감사 로그 (전체)" desc="읽기 전용 · 수정·삭제할 수 없습니다. 식별번호 원문은 남기지 않고 내부 ID로만 기록합니다."
        actions={<button type="button" className="ad-btn ad-btn--line" onClick={() => downloadCsv('audit-demo.csv', [['일시', '행위자', '역할', '기관', '행위', '대상'], ...rows.map(a => [a.at, a.actor, ROLE_LABEL[a.role], orgName(a.orgId), a.action, a.target])])}>CSV</button>} />
      <div className="ad-actions">
        <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 400 }}>기관
          <select className="ad-select" value={orgId} onChange={e => setOrgId(e.target.value)}>
            <option value="all">전체</option>
            {store.orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 400 }}>검색 <input className="ad-input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="행위·담당자·대상" /></label>
      </div>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>일시</th><th>행위자</th><th>역할</th><th>기관</th><th>행위</th><th>대상</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6}>기록이 없습니다.</td></tr>}
            {rows.map((a, i) => <tr key={i}><td>{a.at}</td><td className="ad-mono">{a.actor}</td><td>{ROLE_LABEL[a.role]}</td><td>{orgName(a.orgId)}</td><td>{a.action}</td><td style={{ whiteSpace: 'normal' }}>{a.target}</td></tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform']}><Audit /></RequireRole>;
}

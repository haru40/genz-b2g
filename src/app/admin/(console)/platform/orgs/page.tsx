'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireRole } from '@/components/admin/AdminShell';
import { Badge, Modal, PageHead, Toast } from '@/components/admin/ui';
import { ORG_KIND_LABEL, ORG_STATUS_LABEL, type OrgKind } from '@/lib/demo/data';

function Orgs() {
  const { store, update } = useDemo();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<OrgKind>('gov');
  const [from, setFrom] = useState('2027-06-01');
  const [to, setTo] = useState('2028-05-31');
  const [months, setMonths] = useState(12);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');

  function create() {
    if (!name.trim()) { setErr('기관 이름을 입력하세요.'); return; }
    if (to < from) { setErr('계약 종료일은 시작일 이후여야 합니다.'); return; }
    const id = `org-n${store.seq + 1}`;
    update(d => { d.seq += 1; d.orgs.push({ id, name: name.trim(), kind, status: 'active', contractFrom: from, contractTo: to, retentionMonths: months }); }, { action: '기관 생성', target: name.trim() });
    setOpen(false); setName(''); setToast('기관을 만들었습니다. 기관 상세에서 기관 관리자를 초대하세요.');
  }

  return (
    <>
      <PageHead title="기관 관리" actions={<button type="button" className="ad-btn" onClick={() => { setOpen(true); setErr(''); }}>+ 기관 만들기</button>} />
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>기관</th><th>유형</th><th>계약 기간</th><th>상태</th><th className="num">기수</th><th className="num">관리자</th></tr></thead>
          <tbody>{store.orgs.map(o => {
            const admins = store.staff.filter(s => s.orgId === o.id && s.role === 'org_admin').length;
            return (
              <tr key={o.id} className={admins === 0 ? 'is-warn' : undefined}>
                <td><Link href={`/admin/platform/orgs/${o.id}`}>{o.name}</Link></td>
                <td>{ORG_KIND_LABEL[o.kind]}</td>
                <td>{o.contractFrom} ~ {o.contractTo}</td>
                <td><Badge tone={o.status === 'active' ? 'ok' : o.status === 'paused' ? 'warn' : 'neutral'}>{ORG_STATUS_LABEL[o.status]}</Badge></td>
                <td className="num">{store.cohorts.filter(c => c.orgId === o.id).length}</td>
                <td className="num">{admins === 0 ? <Badge tone="warn">⚠ 0명</Badge> : admins}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {open && (
        <Modal title="기관 만들기" onClose={() => setOpen(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setOpen(false)}>취소</button>
          <button type="button" className="ad-btn" onClick={create}>만들기</button>
        </>}>
          <label className="ad-field">기관 이름 <input className="ad-input" value={name} onChange={e => setName(e.target.value)} placeholder="예: 하늘시 일자리지원센터 (가상)" /></label>
          <label className="ad-field">유형 <select className="ad-select" value={kind} onChange={e => setKind(e.target.value as OrgKind)}>
            {(Object.keys(ORG_KIND_LABEL) as OrgKind[]).map(k => <option key={k} value={k}>{ORG_KIND_LABEL[k]}</option>)}
          </select></label>
          <div className="ad-grid">
            <label className="ad-field">계약 시작 <input className="ad-input" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
            <label className="ad-field">계약 종료 <input className="ad-input" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
          </div>
          <label className="ad-field">기본 보존 기간 (개월) <input className="ad-input" type="number" min={1} max={60} value={months} onChange={e => setMonths(Number(e.target.value))} /></label>
          {err && <p className="ad-error" role="alert">{err}</p>}
        </Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform']}><Orgs /></RequireRole>;
}

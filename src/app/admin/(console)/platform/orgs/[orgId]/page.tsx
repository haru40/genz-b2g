'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireRole } from '@/components/admin/AdminShell';
import { Badge, Forbidden, Modal, PageHead, Section, Toast } from '@/components/admin/ui';
import { DEMO_TODAY, nowStamp, ORG_KIND_LABEL, ORG_STATUS_LABEL, ROLE_LABEL, type OrgStatus } from '@/lib/demo/data';

function OrgDetail() {
  const { orgId } = useParams<{ orgId: string }>();
  const { store, update, setOrg, session } = useDemo();
  const router = useRouter();
  const org = store.orgs.find(o => o.id === orgId);
  const [status, setStatus] = useState<OrgStatus | null>(null);
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [purge, setPurge] = useState(false);
  const [doc, setDoc] = useState('');
  const [toast, setToast] = useState('');
  const [edit, setEdit] = useState<{ name: string; from: string; to: string } | null>(null);
  if (!org) return <Forbidden />;
  const staff = store.staff.filter(s => s.orgId === org.id);

  // 기관 정보 수정 — 플랫폼 운영자만, 기관명·계약 기간만. id 는 그대로라 기수·담당자·학습 데이터 연결이 유지된다 (README §9 #14)
  const editErr = !edit ? '' : !edit.name.trim() ? '기관 이름을 입력하세요.' : edit.to < edit.from ? '계약 종료일은 시작일 이후여야 합니다.' : '';
  const editChanged = !!edit && (edit.name.trim() !== org.name || edit.from !== org.contractFrom || edit.to !== org.contractTo);
  function saveInfo() {
    if (!edit || editErr || !editChanged) return;
    const name = edit.name.trim();
    const parts = [
      name !== org!.name && `기관명 ${org!.name} → ${name}`,
      (edit.from !== org!.contractFrom || edit.to !== org!.contractTo) && `계약 기간 ${org!.contractFrom} ~ ${org!.contractTo} → ${edit.from} ~ ${edit.to}`,
    ].filter(Boolean).join(' · ');
    const at = nowStamp();
    update(d => {
      const o = d.orgs.find(x => x.id === org!.id)!;
      o.name = name; o.contractFrom = edit.from; o.contractTo = edit.to;
      o.history = [{ at, by: session.email, summary: parts }, ...(o.history ?? [])];
    }, { action: '기관 정보 수정', target: `${org!.id} · ${parts}`, orgId: org!.id });
    setEdit(null); setToast('기관 정보를 수정했습니다. 기관 ID와 기수·학습 데이터는 그대로입니다.');
  }

  return (
    <>
      <PageHead title={org.name} crumbs={<><Link href="/admin/platform/orgs">기관 관리</Link> › {org.name}</>}
        badges={<Badge tone={org.status === 'active' ? 'ok' : 'warn'}>{ORG_STATUS_LABEL[org.status]}</Badge>}
        actions={<button type="button" className="ad-btn" onClick={() => { setOrg(org.id); router.push('/admin/dashboard'); }}>기관 콘솔 열기</button>} />
      <Section title="기본 정보" actions={<button type="button" className="ad-btn ad-btn--line" onClick={() => setEdit({ name: org.name, from: org.contractFrom, to: org.contractTo })}>기관 정보 수정</button>}>
        <div className="ad-card">
          <span className="ad-note">기관 ID <span className="ad-mono">{org.id}</span></span>
          <span>{ORG_KIND_LABEL[org.kind]} · 계약 {org.contractFrom} ~ {org.contractTo} · 기본 보존 {org.retentionMonths}개월</span>
          <div className="ad-actions">
            <span className="ad-note">상태 변경</span>
            {(['active', 'paused', 'ended'] as OrgStatus[]).filter(s => s !== org.status).map(s => (
              <button key={s} type="button" className={`ad-btn ad-btn--sm ${s === 'active' ? 'ad-btn--line' : 'ad-btn--danger'}`} onClick={() => setStatus(s)}>{ORG_STATUS_LABEL[s]}(으)로</button>
            ))}
          </div>
        </div>
      </Section>
      <Section title="기관 담당자" actions={<button type="button" className="ad-btn ad-btn--line" onClick={() => setInvite(true)}>기관 관리자 초대</button>}>
        <div className="ad-table-wrap"><table className="ad-table">
          <thead><tr><th>이메일</th><th>역할</th><th>상태</th></tr></thead>
          <tbody>
            {staff.length === 0 && <tr><td colSpan={3}>⚠ 담당자가 없습니다. 기관 관리자를 초대하세요.</td></tr>}
            {staff.map(s => <tr key={s.email}><td className="ad-mono">{s.email}</td><td>{ROLE_LABEL[s.role]}</td><td>{s.status === 'active' ? '활성' : '초대 중'}</td></tr>)}
          </tbody>
        </table></div>
      </Section>
      <Section title="기관 정보 변경 이력">
        {org.history?.length ? (
          <div className="ad-table-wrap"><table className="ad-table">
            <thead><tr><th>일시</th><th>변경자</th><th>내용 (이전 → 이후)</th></tr></thead>
            <tbody>{org.history.map((h, i) => <tr key={i}><td>{h.at}</td><td className="ad-mono">{h.by}</td><td style={{ whiteSpace: 'normal' }}>{h.summary}</td></tr>)}</tbody>
          </table></div>
        ) : <span className="ad-note">아직 변경 이력이 없습니다.</span>}
      </Section>
      <Section title="즉시 파기 처리" note="기관이 공식 요청한 경우에만">
        <div className="ad-card">
          <span className="ad-note">이 기관의 모든 기수 보존 기한을 오늘로 앞당겨, 다음 배치에서 개인별 기록과 식별·연결 정보를 삭제합니다.</span>
          <button type="button" className="ad-btn ad-btn--danger" style={{ alignSelf: 'flex-start' }} onClick={() => { setPurge(true); setDoc(''); }}>즉시 파기 요청 처리</button>
        </div>
      </Section>

      {status && (
        <Modal title={`기관 상태를 '${ORG_STATUS_LABEL[status]}'(으)로 바꿀까요?`} danger={status !== 'active'} onClose={() => setStatus(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setStatus(null)}>취소</button>
          <button type="button" className={`ad-btn${status !== 'active' ? ' ad-btn--danger-solid' : ''}`} onClick={() => { update(d => { d.orgs.find(o => o.id === org.id)!.status = status; }, { action: '기관 상태 변경', target: `${org.name} → ${ORG_STATUS_LABEL[status]}` }); setStatus(null); setToast('기관 상태를 변경했습니다.'); }}>변경</button>
        </>}>
          {status === 'paused' && '학습자의 새 참여와 기록 저장이 중단됩니다. 관리자 조회는 계속 가능합니다.'}
          {status === 'ended' && '신규 참여가 중지되고, 각 기수는 원래 보존 기한대로 처리됩니다.'}
          {status === 'active' && '기관 운영을 다시 시작합니다.'}
        </Modal>
      )}
      {invite && (
        <Modal title="기관 관리자 초대" onClose={() => setInvite(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setInvite(false)}>취소</button>
          <button type="button" className="ad-btn" disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())} onClick={() => {
            const e = email.trim().toLowerCase();
            update(d => { d.staff.push({ email: e, orgId: org.id, role: 'org_admin', status: 'invited', lastLogin: null, mfa: false }); }, { action: '기관 관리자 초대', target: `${org.name} · ${e}` });
            setInvite(false); setEmail(''); setToast('초대 메일을 보냈습니다 (데모: 실제 발송 없음).');
          }}>초대 보내기</button>
        </>}>
          <label className="ad-field">이메일 <input className="ad-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="manager@agency.example" /></label>
          <p className="ad-note">초대받은 사람은 메일 링크에서 비밀번호와 2단계 인증을 설정한 뒤, 기관 열람자를 직접 초대할 수 있습니다.</p>
        </Modal>
      )}
      {purge && (
        <Modal title="즉시 파기 요청을 처리할까요?" danger onClose={() => setPurge(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setPurge(false)}>취소</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" disabled={!doc.trim()} onClick={() => {
            const today = DEMO_TODAY ?? new Date().toISOString().slice(0, 10);
            update(d => { d.cohorts.filter(c => c.orgId === org.id).forEach(c => { c.retentionUntil = today; }); }, { action: '즉시 파기 요청 처리', target: `${org.name} · 문서 ${doc.trim()}` });
            setPurge(false); setToast('모든 기수의 보존 기한을 오늘로 바꿨습니다. (데모: 실제 삭제 없음)');
          }}>처리</button>
        </>}>
          되돌릴 수 없습니다. 기관의 공식 요청 문서 번호를 남겨 주세요.
          <label className="ad-field">요청 문서 번호 <input className="ad-input" value={doc} onChange={e => setDoc(e.target.value)} placeholder="예: 가람시-교육-2027-118" /></label>
        </Modal>
      )}
      {edit && (
        <Modal title="기관 정보 수정" onClose={() => setEdit(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setEdit(null)}>취소</button>
          <button type="button" className="ad-btn" disabled={!!editErr || !editChanged} onClick={saveInfo}>저장</button>
        </>}>
          <label className="ad-field">기관 이름 <input className="ad-input" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></label>
          <div className="ad-grid">
            <label className="ad-field">계약 시작 <input className="ad-input" type="date" value={edit.from} onChange={e => setEdit({ ...edit, from: e.target.value })} /></label>
            <label className="ad-field">계약 종료 <input className="ad-input" type="date" value={edit.to} onChange={e => setEdit({ ...edit, to: e.target.value })} /></label>
          </div>
          {editErr && <p className="ad-error" role="alert">{editErr}</p>}
          <p className="ad-note">기관 ID(<span className="ad-mono">{org.id}</span>)와 기수·담당자·학습 데이터는 바뀌지 않습니다. 변경 내용은 이력과 감사 로그에 남습니다.</p>
        </Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform']}><OrgDetail /></RequireRole>;
}

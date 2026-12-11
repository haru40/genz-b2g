'use client';

import { useState } from 'react';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg, RequireRole } from '@/components/admin/AdminShell';
import { Badge, Modal, PageHead, Toast } from '@/components/admin/ui';
import { ROLE_LABEL, type Staff } from '@/lib/demo/data';

function StaffPage() {
  const { store, org, update, session, logout } = useDemo();
  const staff = store.staff.filter(s => s.orgId === org!.id);
  const admins = staff.filter(s => s.role === 'org_admin' && s.status === 'active');
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Staff['role']>('org_viewer');
  const [err, setErr] = useState('');
  const [revoke, setRevoke] = useState<Staff | null>(null);
  const [toast, setToast] = useState('');
  const isLastAdmin = (s: Staff) => s.role === 'org_admin' && admins.length <= 1 && s.status === 'active';

  function send() {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { setErr('이메일 형식을 확인해 주세요.'); return; }
    if (staff.some(s => s.email === e)) { setErr('이미 이 기관의 담당자입니다.'); return; }
    update(d => { d.staff.push({ email: e, orgId: org!.id, role, status: 'invited', lastLogin: null, mfa: false }); }, { action: '담당자 초대', target: `${e} · ${ROLE_LABEL[role]}` });
    setInvite(false); setEmail(''); setToast(`${e}에게 초대 메일을 보냈습니다 (데모: 실제 발송 없음). 7일 안에 수락해야 합니다.`);
  }

  return (
    <>
      <PageHead title="담당자 관리"desc="관리자 계정은 회원가입이 아니라 초대로만 발급됩니다. 초대받은 사람은 메일 링크에서 비밀번호와 2단계 인증을 설정합니다."
        actions={<button type="button" className="ad-btn" onClick={() => { setInvite(true); setErr(''); }}>+ 담당자 초대</button>} />
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>이메일</th><th>역할</th><th>상태</th><th>2단계 인증</th><th>마지막 로그인</th><th>관리</th></tr></thead>
          <tbody>
            {staff.map(s => (
              <tr key={s.email}>
                <td className="ad-mono">{s.email}{s.email === session.email && <span className="ad-note"> (나)</span>}</td>
                <td>
                  <select className="ad-select" aria-label={`${s.email} 역할`} value={s.role} disabled={isLastAdmin(s)} title={isLastAdmin(s) ? '기관에 관리자가 최소 1명 있어야 합니다' : undefined}
                    onChange={e => { const r = e.target.value as Staff['role']; update(d => { d.staff.find(x => x.email === s.email && x.orgId === s.orgId)!.role = r; }, { action: '담당자 역할 변경', target: `${s.email} → ${ROLE_LABEL[r]}` }); setToast('역할을 변경했습니다. 다음 요청부터 적용됩니다.'); }}>
                    <option value="org_admin">기관 관리자</option><option value="org_viewer">기관 열람자</option>
                  </select>
                </td>
                <td>{s.status === 'active' ? <Badge tone="ok">활성</Badge> : <Badge tone="warn">초대 중</Badge>}</td>
                <td>{s.mfa ? '등록' : '미등록'}</td>
                <td>{s.lastLogin ?? '–'}</td>
                <td><div className="ad-actions">
                  {s.status === 'invited' && <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => { update(() => {}, { action: '초대 재발송', target: s.email }); setToast('초대 메일을 다시 보냈습니다 (데모).'); }}>재발송</button>}
                  <button type="button" className="ad-btn ad-btn--danger ad-btn--sm" disabled={isLastAdmin(s)} title={isLastAdmin(s) ? '기관에 관리자가 최소 1명 있어야 합니다' : undefined} onClick={() => setRevoke(s)}>권한 해제</button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {invite && (
        <Modal title="담당자 초대" onClose={() => setInvite(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setInvite(false)}>취소</button>
          <button type="button" className="ad-btn" onClick={send}>초대 보내기</button>
        </>}>
          <label className="ad-field">이메일 <input className={`ad-input${err ? ' ad-input--invalid' : ''}`} type="email" value={email} onChange={e => { setEmail(e.target.value); setErr(''); }} placeholder="name@agency.example" /></label>
          {err && <p className="ad-error" role="alert">{err}</p>}
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <legend className="ad-field" style={{ marginBottom: 6 }}>역할</legend>
            <label className="ad-check"><input type="radio" name="role" checked={role === 'org_admin'} onChange={() => setRole('org_admin')} /> 기관 관리자 — 기수·코드·명단·담당자 관리</label>
            <label className="ad-check"><input type="radio" name="role" checked={role === 'org_viewer'} onChange={() => setRole('org_viewer')} /> 기관 열람자 — 조회와 보고서 다운로드만</label>
          </fieldset>
        </Modal>
      )}
      {revoke && (
        <Modal title="권한을 해제할까요?" danger onClose={() => setRevoke(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setRevoke(null)}>취소</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" onClick={() => {
            const self = revoke.email === session.email;
            update(d => { d.staff = d.staff.filter(x => !(x.email === revoke.email && x.orgId === revoke.orgId)); }, { action: '담당자 권한 해제', target: revoke.email });
            setRevoke(null);
            if (self) logout(); else setToast('권한을 해제했습니다. 진행 중인 세션도 다음 요청부터 거절됩니다.');
          }}>해제</button>
        </>}>
          <span className="ad-mono">{revoke.email}</span>
          {revoke.email === session.email ? '본인 권한을 해제하면 바로 로그아웃됩니다.' : '이 담당자는 더 이상 이 기관 화면에 접근할 수 없습니다.'}
        </Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform', 'org_admin']}><RequireOrg><StaffPage /></RequireOrg></RequireRole>;
}

'use client';

import { useState } from 'react';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireOrg, RequireRole } from '@/components/admin/AdminShell';
import { Badge, PageHead, Section, Toast } from '@/components/admin/ui';
import { ORG_KIND_LABEL, ORG_STATUS_LABEL, ROLE_LABEL } from '@/lib/demo/data';

function OrgInfo() {
  // 기관 정보는 모든 기관 역할이 읽기만 한다. 수정은 플랫폼 운영자가 기관 상세(ADM-51)에서
  const { org } = useDemo();
  return (
    <Section title="기관 정보" note="변경은 운영팀에 요청하세요">
      <div className="ad-card">
        <span><strong>{org!.name}</strong> · {ORG_KIND_LABEL[org!.kind]} · <Badge tone={org!.status === 'active' ? 'ok' : 'warn'}>{ORG_STATUS_LABEL[org!.status]}</Badge></span>
        <span className="ad-note">계약 기간 {org!.contractFrom} ~ {org!.contractTo}</span>
      </div>
    </Section>
  );
}

function Settings() {
  const { store, org, update, role } = useDemo();
  const [months, setMonths] = useState(org!.retentionMonths);
  const [tab, setTab] = useState<'basic' | 'audit'>('basic');
  const [toast, setToast] = useState('');
  const logs = store.audit.filter(a => a.orgId === org!.id);

  // 열람자: 기관 정보만 (탭·보존 설정·감사 로그 없음)
  if (role === 'org_viewer') return <><PageHead title="기관 정보" /><OrgInfo /></>;

  return (
    <>
      <PageHead title="기관 설정 및 관리 이력" />
      <div className="ad-tabs" role="tablist">
        <button type="button" role="tab" className="ad-tab" aria-selected={tab === 'basic'} onClick={() => setTab('basic')}>기본 설정</button>
        <button type="button" role="tab" className="ad-tab" aria-selected={tab === 'audit'} onClick={() => setTab('audit')}>감사 로그</button>
      </div>
      {tab === 'basic' ? (
        <>
          <OrgInfo />
          <Section title="기본 보존 기간">
            <div className="ad-card" style={{ maxWidth: 560 }}>
              <label className="ad-field">교육 종료 후 보존 기간 (개월) <small>새로 만드는 기수부터 적용됩니다. 기수별로 다시 조정할 수 있습니다.</small>
                <input className="ad-input" type="number" min={1} max={60} value={months} onChange={e => setMonths(Number(e.target.value))} />
              </label>
              {(months < 1 || months > 60) && <p className="ad-error">1~60개월로 입력하세요.</p>}
              <button type="button" className="ad-btn" style={{ alignSelf: 'flex-start' }} disabled={months < 1 || months > 60 || months === org!.retentionMonths}
                onClick={() => { update(d => { d.orgs.find(o => o.id === org!.id)!.retentionMonths = months; }, { action: '기본 보존 기간 변경', target: `${months}개월` }); setToast('기본 보존 기간을 저장했습니다.'); }}>저장</button>
            </div>
          </Section>
          <Section title="기관 학습 공간 기능">
            <div className="ad-card">
              <span>고민상담소 — <Badge>사용 안 함</Badge> <span className="ad-note">기관 공간에서는 공용 고민상담소를 비활성화합니다. 기관 전용 상담은 후속 기능입니다.</span></span>
              <span>SOS — <Badge tone="info">이용 가능 · 저장 안 함</Badge> <span className="ad-note">상담 내용과 이용 여부를 저장하거나 기관에 제공하지 않습니다.</span></span>
              <span>보이는 라디오 — <Badge tone="info">재생만</Badge> <span className="ad-note">고민 글로 새 방송을 만들 수 없습니다.</span></span>
            </div>
          </Section>
        </>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>일시</th><th>담당자</th><th>역할</th><th>행위</th><th>대상</th></tr></thead>
            <tbody>
              {logs.length === 0 && <tr><td colSpan={5}>기록이 없습니다.</td></tr>}
              {logs.map((a, i) => <tr key={i}><td>{a.at}</td><td className="ad-mono">{a.role === 'platform' ? '운영팀' : a.actor}</td><td>{ROLE_LABEL[a.role]}</td><td>{a.action}</td><td style={{ whiteSpace: 'normal' }}>{a.target}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform', 'org_admin', 'org_viewer']}><RequireOrg><Settings /></RequireOrg></RequireRole>;
}

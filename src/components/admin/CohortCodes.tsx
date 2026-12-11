'use client';

import { useState } from 'react';
import { useDemo } from './DemoProvider';
import { Badge, Modal, Toast } from './ui';
import { closedReason, CODE_STATUS_LABEL, codeDisplayStatus, cohortStatus, isClosed, newCode, type Cohort, type JoinCode } from '@/lib/demo/data';

const TONE = { active: 'info', paused: 'warn', revoked: 'danger', expired: 'neutral', inactive: 'neutral' } as const;

// 데모용 QR 자리 표시 (실제 QR 인코딩 아님 — 실제 서비스는 QR 라이브러리로 링크를 인코딩)
function FakeQr({ text }: { text: string }) {
  const cells: { x: number; y: number }[] = [];
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    if (finder) continue;
    h = (h * 1103515245 + 12345) >>> 0;
    if ((h >>> 16) % 2) cells.push({ x, y });
  }
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}><rect x={x} y={y} width="7" height="7" fill="#112334" /><rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" /><rect x={x + 2} y={y + 2} width="3" height="3" fill="#112334" /></g>
  );
  return (
    <svg viewBox="-1 -1 23 23" width="180" height="180" role="img" aria-label="참여 링크 QR 코드 (데모 자리 표시)" shapeRendering="crispEdges" style={{ background: '#fff', borderRadius: 8 }}>
      {finder(0, 0)}{finder(14, 0)}{finder(0, 14)}
      {cells.map(c => <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="1" height="1" fill="#112334" />)}
    </svg>
  );
}

export default function CohortCodes({ cohort }: { cohort: Cohort }) {
  const { store, update, canManage } = useDemo();
  // 종료·취소 기수: 기존 코드는 '비활성'으로 보이고 새 코드는 발급할 수 없다 (60-admin-wireframe §6.1·6.2)
  const status = cohortStatus(cohort);
  const closed = isClosed(status);
  const codes = store.codes.filter(c => c.cohortId === cohort.id).sort((a, b) => (codeDisplayStatus(a, cohort) === 'paused' ? -1 : 0) - (codeDisplayStatus(b, cohort) === 'paused' ? -1 : 0));
  const [issue, setIssue] = useState(false);
  const [expires, setExpires] = useState(cohort.endsOn);
  const [max, setMax] = useState('');
  const [qr, setQr] = useState<JoinCode | null>(null);
  const [revoke, setRevoke] = useState<JoinCode | null>(null);
  const [toast, setToast] = useState('');
  const [fresh, setFresh] = useState('');
  const link = (code: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/join/${code.replace('-', '')}`;

  async function copy(code: string) {
    try { await navigator.clipboard.writeText(link(code)); setToast('참여 링크를 복사했습니다.'); }
    catch { setToast(`복사하지 못했습니다. 직접 복사하세요: ${link(code)}`); }
  }

  function create() {
    if (closed) { setIssue(false); return; } // 모달이 열린 채 상태가 바뀐 경우까지 막는다
    const code = newCode();
    const maxUses = max.trim() ? Math.max(1, Number(max)) : null;
    update(d => { d.codes.unshift({ code, cohortId: cohort.id, expiresOn: expires > cohort.endsOn ? cohort.endsOn : expires, maxUses, uses: 0, status: 'active', createdOn: new Date().toISOString().slice(0, 10) }); }, { action: '참여 코드 발급', target: code });
    setIssue(false); setFresh(code); setToast(`새 코드 ${code}를 발급했습니다.`);
  }

  return (
    <>
      <div className="ad-actions">
        <p className="ad-note" style={{ flex: 1 }}>
          {cohort.mode === 'identified' ? '식별형 코드: 교육생은 코드 입력 후 식별번호와 PIN을 확인합니다.' : '익명형 코드: 교육생은 코드만 입력하고, 기관에는 집계만 제공됩니다.'}
        </p>
        {canManage && <button type="button" className="ad-btn" disabled={closed} title={closed ? `${closedReason(status)}. 새 코드를 발급할 수 없습니다` : undefined} onClick={() => setIssue(true)}>+ 코드 발급</button>}
      </div>
      {closed && status !== '보존 만료' && <div className="ad-callout">{closedReason(status)}. 기존 참여 코드는 모두 비활성이며 새 코드를 발급할 수 없습니다.</div>}
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>코드</th><th className="num">사용 / 최대</th><th>만료일</th><th>상태</th><th>관리</th></tr></thead>
          <tbody>
            {codes.length === 0 && <tr><td colSpan={5}>아직 발급한 코드가 없습니다.</td></tr>}
            {codes.flatMap(c => {
              const shown = codeDisplayStatus(c, cohort);
              const row = (
                <tr key={c.code} className={shown === 'paused' ? 'is-warn' : undefined} style={fresh === c.code ? { outline: '2px solid #2B729E' } : undefined}>
                  <td className="ad-mono" style={{ fontSize: 15 }}>{c.code}</td>
                  <td className="num">{c.uses} / {c.maxUses ?? '–'}</td>
                  <td>{c.expiresOn}</td>
                  <td><Badge tone={TONE[shown]} title={shown === 'inactive' ? closedReason(status) : undefined}>{shown === 'paused' ? '⚠ ' : ''}{CODE_STATUS_LABEL[shown]}</Badge></td>
                  <td>
                    <div className="ad-actions">
                      {(shown === 'active' || shown === 'paused') && <>
                        <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => copy(c.code)}>링크 복사</button>
                        <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => setQr(c)}>QR</button>
                      </>}
                      {canManage && shown === 'paused' && <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => update(d => { const x = d.codes.find(y => y.code === c.code)!; x.status = 'active'; delete x.pausedReason; }, { action: '참여 코드 재개', target: c.code })}>재개</button>}
                      {canManage && (shown === 'active' || shown === 'paused') && <button type="button" className="ad-btn ad-btn--danger ad-btn--sm" onClick={() => setRevoke(c)}>폐기</button>}
                    </div>
                  </td>
                </tr>
              );
              return c.pausedReason && shown === 'paused' ? [row, <tr key={c.code + '-r'} className="is-warn"><td colSpan={5} style={{ whiteSpace: 'normal', color: '#8A4A00' }}>{c.pausedReason}. 코드가 외부에 퍼졌다면 폐기하고 새로 발급하세요.</td></tr>] : [row];
            })}
          </tbody>
        </table>
      </div>

      {issue && (
        <Modal title="참여 코드 발급" onClose={() => setIssue(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setIssue(false)}>취소</button>
          <button type="button" className="ad-btn" onClick={create}>발급</button>
        </>}>
          <label className="ad-field">만료일 <small>기수 종료일({cohort.endsOn}) 이후로는 정할 수 없습니다</small>
            <input className="ad-input" type="date" max={cohort.endsOn} value={expires} onChange={e => setExpires(e.target.value)} />
          </label>
          <label className="ad-field">최대 사용 수 <small>비우면 제한 없음</small>
            <input className="ad-input" type="number" min={1} value={max} onChange={e => setMax(e.target.value)} />
          </label>
        </Modal>
      )}

      {qr && (
        <Modal title="참여 QR 코드" onClose={() => setQr(null)} footer={<button type="button" className="ad-btn ad-btn--line" onClick={() => setQr(null)}>닫기</button>}>
          <div className="ad-actions" style={{ alignItems: 'center', gap: 18 }}>
            <FakeQr text={qr.code} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: '1 1 200px' }}>
              <span className="ad-mono" style={{ fontSize: 22 }}>{qr.code}</span>
              <span className="ad-note" style={{ wordBreak: 'break-all' }}>{link(qr.code)}</span>
              <div className="ad-actions">
                <button type="button" className="ad-btn ad-btn--line" onClick={() => copy(qr.code)}>링크 복사</button>
                <button type="button" className="ad-btn" onClick={() => setToast('데모에서는 PNG 저장을 생략합니다.')}>PNG 저장</button>
              </div>
            </div>
          </div>
          <div className="ad-callout"><strong>교육장 안내문 예시</strong><br />젠지 표류기 접속 → &lsquo;기관 코드로 참여하기&rsquo; → 코드 입력{cohort.mode === 'identified' ? ' → 식별번호 · PIN 입력' : ''}</div>
          <p className="ad-note">데모의 QR 그림은 자리 표시입니다. 링크로 참여 화면을 직접 열어 볼 수 있습니다.</p>
        </Modal>
      )}

      {revoke && (
        <Modal title="코드를 폐기할까요?" danger onClose={() => setRevoke(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setRevoke(null)}>취소</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" onClick={() => { update(d => { d.codes.find(y => y.code === revoke.code)!.status = 'revoked'; }, { action: '참여 코드 폐기', target: revoke.code }); setRevoke(null); setToast('코드를 폐기했습니다.'); }}>폐기</button>
        </>}>
          <span className="ad-mono" style={{ fontSize: 18 }}>{revoke.code}</span>
          이 코드로는 더 이상 참여할 수 없습니다. 이미 참여한 학습자는 계속 이용합니다. 되돌릴 수 없습니다.
        </Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

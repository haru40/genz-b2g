'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useDemo } from './DemoProvider';
import { Badge, Modal, Toast } from './ui';
import { downloadCsv, parseRoster } from '@/lib/demo/csv';
import { CARDNEWS, CHECKLISTS, closedReason, cohortStatus, evaluate, isClosed, ITEM_LABEL, newPin, nowStamp, SCENARIOS, TOPICS, type Cohort, type QuizState, type SimState, type Trainee } from '@/lib/demo/data';

type Filter = 'all' | 'complete' | 'incomplete' | 'notjoined' | 'locked';
const FILTERS: [Filter, string][] = [['all', '전체'], ['complete', '이수'], ['incomplete', '미이수'], ['notjoined', '미참여'], ['locked', '잠금']];
const REASONS = ['분실', '잠금', '유출 의심', '기타'];

function blankTrainee(cohortId: string, no: string, id: string, pin: string): Trainee {
  return {
    id, cohortId, no, pin, joined: false, devices: [], lastActive: null, lock: 'none',
    cardnews: Object.fromEntries(CARDNEWS.map(c => [c.id, null])),
    quiz: TOPICS.map((topic): QuizState => ({ topic, first: false, second: 'todo', firstRate: null, recovery: null, at: null })),
    sim: SCENARIOS.map((s): SimState => ({ scenario: s.id, status: 'none', score: null, at: null })),
    checklist: Object.fromEntries(CHECKLISTS.map(c => [c.id, null])),
    selfCheck: [], experience: 'no_answer', overrides: [], history: [],
  };
}

/** PIN 1회 표시 패널 — 실제 서비스는 PIN을 해시로만 저장하므로 이 화면을 닫으면 다시 볼 수 없다 */
function PinPanel({ pins, title, onClose }: { pins: { no: string; pin: string }[]; title: string; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  const [warn, setWarn] = useState(false);
  const tryClose = () => (saved ? onClose() : setWarn(true));
  return (
    <Modal title={title} onClose={tryClose} footer={<>
      {warn && <span className="ad-error" style={{ marginRight: 'auto' }}>파일을 받았는지 확인해 주세요. 닫으면 PIN을 다시 볼 수 없습니다.</span>}
      {warn && <button type="button" className="ad-btn ad-btn--danger" onClick={onClose}>받지 않고 닫기</button>}
      <button type="button" className="ad-btn" disabled={!saved} onClick={onClose}>닫기</button>
    </>}>
      <div className="ad-callout ad-callout--warn">⚠ 이 화면을 벗어나면 다시 받을 수 없습니다. PIN은 암호화해 저장하므로 원문을 다시 보여 드릴 수 없습니다. (데모에서도 같은 규칙을 따릅니다)</div>
      {pins.length === 1 ? (
        <>
          <span className="ad-note">식별번호 <strong className="ad-mono">{pins[0].no}</strong>의 새 PIN</span>
          <div className="ad-secret" aria-label="새 PIN">{pins[0].pin}</div>
          <button type="button" className="ad-btn ad-btn--line" onClick={async () => { try { await navigator.clipboard.writeText(pins[0].pin); } catch { /* 복사 불가 */ } }}>PIN 복사</button>
        </>
      ) : (
        <>
          <span className="ad-note">식별번호와 PIN이 담긴 파일입니다. 교육생에게 개별로 전달하세요.</span>
          <button type="button" className="ad-btn" onClick={() => downloadCsv('pin-distribution-demo.csv', [['식별번호', 'PIN'], ...pins.map(p => [p.no, p.pin])])}>⤓ 배부 파일 다운로드 ({pins.length}명)</button>
        </>
      )}
      <label className="ad-check"><input type="checkbox" checked={saved} onChange={e => { setSaved(e.target.checked); setWarn(false); }} /> {pins.length === 1 ? 'PIN을 교육생에게 전달할 수 있게 보관했습니다' : '파일을 내려받아 안전한 곳에 보관했습니다'}</label>
    </Modal>
  );
}

export default function CohortTrainees({ cohort, initialFilter }: { cohort: Cohort; initialFilter?: Filter }) {
  const { store, update, canManage, session } = useDemo();
  const [filter, setFilter] = useState<Filter>(initialFilter ?? 'all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [upload, setUpload] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState<ReturnType<typeof parseRoster> | null>(null);
  const [add, setAdd] = useState(false);
  const [addNo, setAddNo] = useState('');
  const [addErr, setAddErr] = useState('');
  const [pins, setPins] = useState<{ title: string; list: { no: string; pin: string }[] } | null>(null);
  const [reissue, setReissue] = useState<{ ids: string[] } | null>(null);
  const [reason, setReason] = useState('분실');
  const [unlink, setUnlink] = useState(false);
  const [remove, setRemove] = useState<Trainee | null>(null);
  const [confirmNo, setConfirmNo] = useState('');
  const [removeReason, setRemoveReason] = useState('');
  const [toast, setToast] = useState('');

  // 상태별 제한 (60-admin-wireframe §6.1): 종료·취소 → 명단 등록 불가 / 취소 → PIN 재발급·잠금 해제도 불가 (교육생 삭제는 언제나 가능)
  const status = cohortStatus(cohort);
  const noRoster = isClosed(status) ? `${closedReason(status)}. 명단을 등록할 수 없습니다` : '';
  const noPin = status === '취소' || status === '보존 만료' ? `${closedReason(status)}. PIN 재발급·잠금 해제를 할 수 없습니다` : '';
  const all = store.trainees.filter(t => t.cohortId === cohort.id);
  const rows = useMemo(() => all.map(t => ({ t, e: evaluate(t, cohort.rule) })), [all, cohort.rule]);
  const count = (f: Filter) => rows.filter(r => match(r, f)).length;
  function match(r: { t: Trainee; e: ReturnType<typeof evaluate> }, f: Filter) {
    if (f === 'complete') return r.e.complete;
    if (f === 'incomplete') return !r.e.complete;
    if (f === 'notjoined') return !r.t.joined;
    if (f === 'locked') return r.t.lock !== 'none';
    return true;
  }
  const shown = rows.filter(r => match(r, filter) && r.t.no.toLowerCase().includes(q.trim().toLowerCase()));

  function issuePins(nos: string[]) {
    const list = nos.map(no => ({ no, pin: newPin() }));
    update(d => {
      list.forEach((p, i) => { d.seq += 1; d.trainees.push(blankTrainee(cohort.id, p.no, `${cohort.id}-n${d.seq}-${i}`, p.pin)); });
    }, { action: '명단 등록', target: `${cohort.name} · ${nos.length}명` });
    return list;
  }

  function readFile(f: File | undefined) {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setText(String(r.result ?? ''));
    r.readAsText(f, 'utf-8');
  }

  function doReissue() {
    if (!reissue) return;
    // PIN은 상태 갱신 함수 밖에서 미리 만든다 (개발 모드에서 갱신 함수가 두 번 실행돼도 같은 값)
    const list = reissue.ids.map(id => ({ id, no: all.find(x => x.id === id)?.no ?? id, pin: newPin() }));
    const at = nowStamp();
    update(d => {
      list.forEach(p => {
        const t = d.trainees.find(x => x.id === p.id);
        if (!t) return;
        t.pin = p.pin; t.lock = 'none';
        if (unlink) t.devices = [];
        t.history.unshift({ at, by: session.email, action: 'PIN 재발급', detail: `사유: ${reason}${unlink ? ' · 연결 기기 모두 해제' : ''}` });
      });
    }, { action: 'PIN 재발급', target: `${list.length}명 · 사유 ${reason}` });
    setReissue(null); setUnlink(false); setSelected([]);
    setPins({ title: list.length === 1 ? '새 PIN' : 'PIN 배부 파일', list: list.map(({ no, pin }) => ({ no, pin })) });
  }

  return (
    <>
      {canManage && (
        <div className="ad-actions">
          <button type="button" className="ad-btn" disabled={!!noRoster} title={noRoster || undefined} onClick={() => { setUpload(true); setText(''); setResult(null); }}>CSV 업로드</button>
          <button type="button" className="ad-btn ad-btn--line" disabled={!!noRoster} title={noRoster || undefined} onClick={() => { setAdd(true); setAddNo(''); setAddErr(''); }}>직접 추가</button>
          <button type="button" className="ad-btn ad-btn--line" disabled={!selected.length || !!noPin} title={noPin || (selected.length ? undefined : '표에서 교육생을 선택하세요')} onClick={() => setReissue({ ids: selected })}>선택 PIN 재발급{selected.length ? ` (${selected.length})` : ''}</button>
        </div>
      )}
      <div className="ad-actions">
        <div className="ad-chips" role="group" aria-label="교육생 필터">
          {FILTERS.map(([f, l]) => <button key={f} type="button" className="ad-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{l} {count(f)}</button>)}
        </div>
        <span className="ad-spacer" />
        <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 400 }}>검색
          <input className="ad-input" type="search" placeholder="식별번호" value={q} onChange={e => setQ(e.target.value)} />
        </label>
      </div>

      {all.length === 0 ? (
        <div className="ad-empty"><strong className="ad-empty__title">명단을 등록하면 PIN이 자동으로 만들어집니다</strong>{canManage ? <button type="button" className="ad-btn" disabled={!!noRoster} title={noRoster || undefined} onClick={() => setUpload(true)}>CSV 업로드</button> : <span>기관 관리자가 명단을 등록하면 표시됩니다.</span>}</div>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead><tr>
              {canManage && <th><input type="checkbox" aria-label="보이는 교육생 모두 선택" checked={shown.length > 0 && shown.every(r => selected.includes(r.t.id))} onChange={e => setSelected(e.target.checked ? shown.map(r => r.t.id) : [])} /></th>}
              <th>식별번호</th><th>이수</th><th>남은 항목</th><th className="num">기기</th><th>마지막 학습</th><th>잠금</th>{canManage && <th>관리</th>}
            </tr></thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={8}>조건에 맞는 교육생이 없습니다.</td></tr>}
              {shown.map(({ t, e }) => {
                const left = e.items.filter(i => i.enabled && !i.satisfied).map(i => `${ITEM_LABEL[i.key].replace('필수 ', '').replace(' 시뮬레이션', '')} ${i.total - i.done}`).join(' · ');
                return (
                  <tr key={t.id}>
                    {canManage && <td><input type="checkbox" aria-label={`${t.no} 선택`} checked={selected.includes(t.id)} onChange={ev => setSelected(s => ev.target.checked ? [...s, t.id] : s.filter(x => x !== t.id))} /></td>}
                    <td><Link className="ad-mono" href={`/admin/cohorts/${cohort.id}/trainees/${t.id}`}>{t.no}</Link></td>
                    <td>{e.complete ? <Badge tone="ok">{e.usesOverride ? '이수 · 수동 인정 포함' : '이수'}</Badge> : <Badge tone="warn">미이수</Badge>}</td>
                    <td>{!t.joined ? '전체 (미참여)' : left || '–'}</td>
                    <td className="num">{t.devices.length}</td>
                    <td>{t.lastActive ?? '–'}</td>
                    <td>{t.lock === 'temp' ? <Badge tone="danger">일시 잠금</Badge> : t.lock === 'reissue' ? <Badge tone="danger">재발급 필요</Badge> : '정상'}</td>
                    {canManage && (
                      <td>
                        <div className="ad-actions">
                          <button type="button" className="ad-btn ad-btn--line ad-btn--sm" disabled={!!noPin} title={noPin || undefined} onClick={() => setReissue({ ids: [t.id] })}>PIN 재발급</button>
                          {t.lock !== 'none' && <button type="button" className="ad-btn ad-btn--line ad-btn--sm" disabled={!!noPin} title={noPin || undefined} onClick={() => { update(d => { const x = d.trainees.find(y => y.id === t.id)!; x.lock = 'none'; x.history.unshift({ at: nowStamp(), by: session.email, action: '잠금 해제', detail: '–' }); }, { action: '잠금 해제', target: `교육생 ${t.id}` }); setToast(`${t.no} 잠금을 해제했습니다.`); }}>잠금 해제</button>}
                          <button type="button" className="ad-btn ad-btn--danger ad-btn--sm" onClick={() => { setRemove(t); setConfirmNo(''); setRemoveReason(''); }}>삭제</button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <span className="ad-note" style={{ textAlign: 'right' }}>총 {shown.length}건</span>

      {upload && (
        <Modal title="명단 CSV 업로드" wide onClose={() => setUpload(false)} footer={result && result.ok ? <>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setUpload(false)}>취소</button>
          <button type="button" className="ad-btn" disabled={!result.added.length} onClick={() => { const list = issuePins(result.added); setUpload(false); setPins({ title: 'PIN 배부 파일', list }); }}>{result.added.length}명 등록하고 PIN 만들기</button>
        </> : <>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setUpload(false)}>취소</button>
          <button type="button" className="ad-btn" disabled={!text.trim()} onClick={() => setResult(parseRoster(text, all.map(t => t.no)))}>검사</button>
        </>}>
          <div className="ad-callout">식별번호 <strong>한 열</strong>만 올려 주세요. 이름·연락처·이메일은 넣지 마세요. 한 번에 2,000명까지 올릴 수 있습니다.</div>
          <label className="ad-field">CSV 파일 <input className="ad-input" type="file" accept=".csv,.txt" onChange={e => { readFile(e.target.files?.[0]); setResult(null); }} /></label>
          <label className="ad-field">또는 붙여넣기 <small>예시를 눌러 채워 볼 수 있습니다</small>
            <textarea className="ad-textarea ad-mono" rows={6} value={text} onChange={e => { setText(e.target.value); setResult(null); }} placeholder={'식별번호\nGR27-0051\nGR27-0052'} />
          </label>
          <div className="ad-actions">
            <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => { setText('식별번호\nGR27-0051\nGR27-0052\nGR27-0053\nGR27-0012\n잘못된 번호!'); setResult(null); }}>정상 예시</button>
            <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => { setText('식별번호,성명\nGR27-0054,김가람'); setResult(null); }}>개인정보 열 포함 예시</button>
          </div>
          {result && !result.ok && <p className="ad-error" role="alert">업로드할 수 없습니다 — {result.reason}</p>}
          {result && result.ok && (
            <div className="ad-callout">
              <strong>검사 결과</strong><br />
              ✓ 추가 {result.added.length}명 · – 중복 {result.duplicates.length}명 (건너뜀) · ✕ 형식 오류 {result.invalid.length}건
              {result.invalid.length > 0 && <><br />오류 행: {result.invalid.map(i => `${i.line}행(${i.value})`).join(', ')}</>}
            </div>
          )}
        </Modal>
      )}

      {add && (
        <Modal title="교육생 직접 추가" onClose={() => setAdd(false)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setAdd(false)}>취소</button>
          <button type="button" className="ad-btn" onClick={() => {
            const no = addNo.trim();
            if (!/^[A-Za-z0-9-]{1,40}$/.test(no)) { setAddErr('식별번호는 영문·숫자·하이픈 1~40자입니다.'); return; }
            if (all.some(t => t.no === no)) { setAddErr('이미 등록된 식별번호입니다.'); return; }
            const list = issuePins([no]); setAdd(false); setPins({ title: '새 PIN', list });
          }}>추가</button>
        </>}>
          <label className="ad-field">식별번호 <input className={`ad-input ad-mono${addErr ? ' ad-input--invalid' : ''}`} value={addNo} onChange={e => { setAddNo(e.target.value); setAddErr(''); }} placeholder="GR27-0060" /></label>
          {addErr && <p className="ad-error" role="alert">{addErr}</p>}
        </Modal>
      )}

      {reissue && (
        <Modal title={reissue.ids.length === 1 ? 'PIN 재발급' : `PIN 재발급 (${reissue.ids.length}명)`} onClose={() => setReissue(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setReissue(null)}>취소</button>
          <button type="button" className="ad-btn" onClick={doReissue}>재발급</button>
        </>}>
          <p className="ad-note">이전 PIN은 즉시 무효가 되고 잠금이 풀립니다. 처리 기록이 감사 로그에 남습니다.</p>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            <legend className="ad-field" style={{ marginBottom: 6 }}>사유</legend>
            {REASONS.map(r => <label key={r} className="ad-check"><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} /> {r}</label>)}
          </fieldset>
          <label className="ad-check"><input type="checkbox" checked={unlink} onChange={e => setUnlink(e.target.checked)} /> 연결된 기기 모두 해제 (분실·유출 의심 시 권장)</label>
        </Modal>
      )}

      {remove && (
        <Modal title="교육생을 삭제할까요?" danger onClose={() => setRemove(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setRemove(null)}>취소</button>
          <button type="button" className="ad-btn ad-btn--danger-solid" disabled={confirmNo !== remove.no || !removeReason.trim()} onClick={() => {
            update(d => { d.trainees = d.trainees.filter(x => x.id !== remove.id); }, { action: '교육생 삭제 (원본 기록 즉시 삭제)', target: `${remove.id} · 사유: ${removeReason.trim()}` });
            setRemove(null); setToast('교육생과 학습 기록을 삭제했습니다.');
          }}>삭제</button>
        </>}>
          <div className="ad-callout ad-callout--warn">식별번호와 이 교육생의 <strong>모든 학습 기록이 즉시 삭제</strong>되며 되돌릴 수 없습니다. 기수 집계에서도 빠집니다.</div>
          <label className="ad-field">사유 <input className="ad-input" value={removeReason} onChange={e => setRemoveReason(e.target.value)} placeholder="예: 본인 삭제 요청" /></label>
          <label className="ad-field">확인을 위해 식별번호 <span className="ad-mono">{remove.no}</span>를 입력하세요
            <input className="ad-input ad-mono" value={confirmNo} onChange={e => setConfirmNo(e.target.value)} />
          </label>
        </Modal>
      )}

      {pins && <PinPanel title={pins.title} pins={pins.list} onClose={() => { setPins(null); setToast('PIN 배부를 마쳤습니다.'); }} />}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

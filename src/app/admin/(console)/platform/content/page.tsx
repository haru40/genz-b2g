'use client';

import { useState } from 'react';
import { useDemo } from '@/components/admin/DemoProvider';
import { RequireRole } from '@/components/admin/AdminShell';
import { Badge, Modal, PageHead, Toast } from '@/components/admin/ui';
import { CARDNEWS, nowStamp, TOPICS, type ContentItem, type ContentKind } from '@/lib/demo/data';

const TABS: { kind: ContentKind; label: string; note: string }[] = [
  { kind: 'cardnews', label: '카드뉴스', note: '우선순위 1순위. 현재 서비스는 정적 파일이라 DB 이관 후 실제 편집이 가능합니다 (데모는 화면 흐름만).' },
  { kind: 'quiz', label: '퀴즈', note: '기존 버전 구조 사용: 게시된 버전은 고칠 수 없고, 새 버전으로 게시합니다. 이전 응시 기록은 이전 버전으로 남습니다.' },
  { kind: 'checklist', label: '체크리스트', note: '게시하면 모든 기관의 학습 공간에 반영됩니다.' },
];

function Cms() {
  const { store, update } = useDemo();
  const [kind, setKind] = useState<ContentKind>('cardnews');
  const [edit, setEdit] = useState<ContentItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [publish, setPublish] = useState<ContentItem | null>(null);
  const [toast, setToast] = useState('');
  const items = store.content.filter(c => c.kind === kind);
  // 이수 기준에 쓰인 콘텐츠: 삭제 대신 숨김만 (기관 수 경고)
  const usedBy = (c: ContentItem) => {
    if (c.kind === 'cardnews') { const id = c.id.replace('cn-', ''); return new Set(store.cohorts.filter(h => h.rule.cardnews.enabled && h.rule.cardnews.required.includes(id)).map(h => h.orgId)).size; }
    if (c.kind === 'quiz') return new Set(store.cohorts.filter(h => h.rule.quiz.enabled && h.rule.quiz.topics.includes(c.topic)).map(h => h.orgId)).size;
    return 0;
  };

  function save() {
    if (!edit || !edit.title.trim()) return;
    const at = nowStamp().slice(0, 10);
    update(d => {
      if (isNew) { d.seq += 1; d.content.push({ ...edit, id: `${edit.kind}-n${d.seq}`, status: 'draft', updatedAt: at }); }
      else {
        const x = d.content.find(c => c.id === edit.id)!;
        // 게시본을 고치면 새 버전 초안으로 저장
        if (x.status === 'published') { d.seq += 1; d.content.push({ ...edit, id: `${edit.id}-v${x.version + 1}-${d.seq}`, version: x.version + 1, status: 'draft', updatedAt: at }); }
        else Object.assign(x, { ...edit, updatedAt: at });
      }
    }, { action: isNew ? '콘텐츠 초안 생성' : '콘텐츠 초안 저장', target: edit.title });
    setEdit(null); setToast('초안으로 저장했습니다. 미리보기 후 게시하세요.');
  }

  return (
    <>
      <PageHead title="공통 콘텐츠 CMS" desc="모든 기관과 일반 사용자에게 공통으로 보이는 학습 콘텐츠입니다. 기관별 맞춤 콘텐츠는 후속 기능입니다."
        actions={<button type="button" className="ad-btn" onClick={() => { setIsNew(true); setEdit({ id: '', kind, topic: TOPICS[0], title: '', version: 1, status: 'draft', hidden: false, updatedAt: '', body: '' }); }}>+ 새 초안</button>} />
      <div className="ad-tabs" role="tablist">
        {TABS.map(t => <button key={t.kind} type="button" role="tab" className="ad-tab" aria-selected={kind === t.kind} onClick={() => setKind(t.kind)}>{t.label}</button>)}
      </div>
      <p className="ad-note">{TABS.find(t => t.kind === kind)!.note}</p>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>콘텐츠</th><th>주제</th><th className="num">버전</th><th>상태</th><th className="num">이수 기준 사용 기관</th><th>수정일</th><th>관리</th></tr></thead>
          <tbody>{items.map(c => {
            const used = usedBy(c);
            return (
              <tr key={c.id}>
                <td>{c.title}</td><td>{c.topic}</td><td className="num">v{c.version}</td>
                <td>{c.hidden ? <Badge>숨김</Badge> : c.status === 'published' ? <Badge tone="ok">게시</Badge> : <Badge tone="warn">초안</Badge>}</td>
                <td className="num">{used ? `${used}곳` : '–'}</td><td>{c.updatedAt}</td>
                <td><div className="ad-actions">
                  <button type="button" className="ad-btn ad-btn--line ad-btn--sm" onClick={() => { setIsNew(false); setEdit({ ...c }); }}>편집</button>
                  {c.status === 'draft' && <button type="button" className="ad-btn ad-btn--sm" onClick={() => setPublish(c)}>게시</button>}
                  {c.status === 'published' && <button type="button" className="ad-btn ad-btn--line ad-btn--sm" title={used ? `이수 기준에 쓰는 기관 ${used}곳 — 삭제할 수 없고 숨김만 가능합니다` : undefined}
                    onClick={() => { update(d => { const x = d.content.find(y => y.id === c.id)!; x.hidden = !x.hidden; }, { action: c.hidden ? '콘텐츠 숨김 해제' : '콘텐츠 숨김', target: c.title }); setToast(c.hidden ? '다시 보이게 했습니다.' : used ? `숨겼습니다. 이 콘텐츠를 이수 기준에 쓰는 기관 ${used}곳의 기수 설정에 경고가 표시됩니다.` : '숨겼습니다.'); }}>{c.hidden ? '숨김 해제' : '숨김'}</button>}
                </div></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>

      {edit && (
        <Modal title={isNew ? '새 초안' : `편집 · ${edit.title}`} wide onClose={() => setEdit(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setEdit(null)}>취소</button>
          <button type="button" className="ad-btn" disabled={!edit.title.trim()} onClick={save}>초안 저장</button>
        </>}>
          {!isNew && edit.status === 'published' && <div className="ad-callout">게시된 버전은 직접 고칠 수 없습니다. 저장하면 v{edit.version + 1} 초안이 만들어집니다.</div>}
          <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="ad-field">제목 <input className="ad-input" value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></label>
              <label className="ad-field">주제 <select className="ad-select" value={edit.topic} onChange={e => setEdit({ ...edit, topic: e.target.value })}>{TOPICS.map(t => <option key={t}>{t}</option>)}</select></label>
              <label className="ad-field">{kind === 'quiz' ? '문항 (데모 요약)' : kind === 'cardnews' ? '슬라이드 내용 (데모 요약)' : '실천 항목 (데모 요약)'}
                <textarea className="ad-textarea" rows={6} value={edit.body} onChange={e => setEdit({ ...edit, body: e.target.value })} />
              </label>
            </div>
            <div className="ad-card" aria-label="학습자 화면 미리보기" style={{ background: '#EBE7E0' }}>
              <span className="ad-note">학습자 화면 미리보기</span>
              <strong style={{ fontSize: 18 }}>{edit.title || '(제목)'}</strong>
              <span className="ad-note">{edit.topic}</span>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{edit.body || '(내용)'}</p>
            </div>
          </div>
        </Modal>
      )}
      {publish && (
        <Modal title="게시할까요?" onClose={() => setPublish(null)} footer={<>
          <button type="button" className="ad-btn ad-btn--line" onClick={() => setPublish(null)}>취소</button>
          <button type="button" className="ad-btn" onClick={() => {
            update(d => {
              const x = d.content.find(c => c.id === publish.id)!;
              // 같은 주제·종류의 이전 게시본은 보관(숨김) 처리 — 데모 단순화
              d.content.filter(c => c.kind === x.kind && c.title.split(' ')[0] === x.title.split(' ')[0] && c.status === 'published' && c.id !== x.id && c.topic === x.topic && x.version > c.version).forEach(c => { c.hidden = true; });
              x.status = 'published'; x.updatedAt = nowStamp().slice(0, 10);
            }, { action: '콘텐츠 게시', target: `${publish.title} v${publish.version}` });
            setPublish(null); setToast('게시했습니다. 모든 학습 공간에 반영됩니다.');
          }}>게시</button>
        </>}>
          <strong>{publish.title}</strong> v{publish.version}
          새 버전으로 게시됩니다. 이전 응시·열람 기록은 이전 버전으로 남습니다.
          {publish.kind === 'cardnews' && CARDNEWS.length > 0 && <span className="ad-note">데모: 실제 카드뉴스 화면에는 반영되지 않습니다.</span>}
        </Modal>
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}

export default function Page() {
  return <RequireRole roles={['platform']}><Cms /></RequireRole>;
}

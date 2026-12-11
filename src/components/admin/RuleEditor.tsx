'use client';

import type { ReactNode } from 'react';
import { CARDNEWS, CHECKLISTS, SCENARIOS, TOPICS, type CompletionRule, type ItemKey } from '@/lib/demo/data';

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

export function ruleErrors(rule: CompletionRule): Partial<Record<ItemKey | 'all', string>> {
  const e: Partial<Record<ItemKey | 'all', string>> = {};
  if (!rule.cardnews.enabled && !rule.quiz.enabled && !rule.simulation.enabled && !rule.checklist.enabled) e.all = '이수 항목을 하나 이상 켜 주세요.';
  if (rule.cardnews.enabled && !rule.cardnews.required.length) e.cardnews = '대상을 하나 이상 선택하세요.';
  if (rule.quiz.enabled && !rule.quiz.topics.length) e.quiz = '대상을 하나 이상 선택하세요.';
  if (rule.simulation.enabled && !rule.simulation.required.length) e.simulation = '대상을 하나 이상 선택하세요.';
  if (rule.checklist.enabled && !rule.checklist.required.length) e.checklist = '대상을 하나 이상 선택하세요.';
  return e;
}

export default function RuleEditor({ rule, onChange, readOnly, showErrors }: { rule: CompletionRule; onChange: (r: CompletionRule) => void; readOnly?: boolean; showErrors?: boolean }) {
  const set = (fn: (r: CompletionRule) => void) => {
    if (readOnly) return; // legend 안의 토글은 fieldset disabled 가 막지 못하므로 여기서 막는다
    const n: CompletionRule = JSON.parse(JSON.stringify(rule)); fn(n); onChange(n);
  };
  const err = showErrors ? ruleErrors(rule) : {};
  const card = (key: ItemKey, title: string, count: string, body: ReactNode) => (
    <fieldset className={`ad-card${err[key] ? ' ad-card--warn' : rule[key].enabled ? ' ad-card--accent' : ''}`} disabled={readOnly} style={{ margin: 0 }}>
      <legend className="ad-card__title" style={{ padding: 0, float: 'left', width: '100%' }}>
        <label className="ad-toggle"><input type="checkbox" disabled={readOnly} checked={rule[key].enabled} onChange={() => set(r => { r[key].enabled = !r[key].enabled; })} /> {title}</label>
        <span className="ad-spacer" />
        <span className="ad-note">{rule[key].enabled ? count : '꺼짐'}</span>
      </legend>
      {rule[key].enabled && <div style={{ clear: 'both', display: 'flex', flexDirection: 'column', gap: 12 }}>{body}</div>}
      {err[key] && <p className="ad-error" role="alert">{err[key]}</p>}
    </fieldset>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {err.all && <p className="ad-error" role="alert">{err.all}</p>}
      {card('cardnews', '필수 카드뉴스', `${rule.cardnews.required.length}개 선택`,
        <div className="ad-checks">
          {CARDNEWS.map(c => (
            <label key={c.id} className="ad-check"><input type="checkbox" checked={rule.cardnews.required.includes(c.id)} onChange={() => set(r => { r.cardnews.required = toggle(r.cardnews.required, c.id); })} /> {c.title} <span className="ad-note">· {c.topic}</span></label>
          ))}
        </div>)}
      {card('quiz', '퀴즈', `${rule.quiz.topics.length}개 주제`,
        <>
          <div className="ad-checks">
            {TOPICS.map(t => <label key={t} className="ad-check"><input type="checkbox" checked={rule.quiz.topics.includes(t)} onChange={() => set(r => { r.quiz.topics = toggle(r.quiz.topics, t); })} /> {t}</label>)}
          </div>
          <div className="ad-callout">
            <label className="ad-check" style={{ fontWeight: 600 }}><input type="checkbox" checked={rule.quiz.requireReview} onChange={() => set(r => { r.quiz.requireReview = !r.quiz.requireReview; })} /> 2차 오답 재도전까지 요구</label>
            <div>{rule.quiz.requireReview
              ? '1차: 주제별 7문항 전체 응시 · 2차: 완료 화면의 ‘틀린 문제 다시 풀기’. 1차 만점이면 2차는 면제됩니다.'
              : '1차 전체 응시만 요구합니다.'} 점수는 이수에 영향을 주지 않습니다.</div>
          </div>
        </>)}
      {card('simulation', 'AI 팀장 시뮬레이션', `${rule.simulation.required.length}개 시나리오`,
        <>
          <div className="ad-checks">
            {SCENARIOS.map(s => <label key={s.id} className="ad-check"><input type="checkbox" checked={rule.simulation.required.includes(s.id)} onChange={() => set(r => { r.simulation.required = toggle(r.simulation.required, s.id); })} /> {s.title}</label>)}
          </div>
          <label className="ad-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>최소 유효 답변
            <select className="ad-select" value={rule.simulation.minValidTurns} onChange={e => set(r => { r.simulation.minValidTurns = Number(e.target.value); })}>
              {[2, 3, 4, 5].map(n => <option key={n} value={n}>{n}회</option>)}
            </select>
          </label>
          <div className="ad-callout">
            <strong>ⓘ 학습 완료 기준</strong><br />
            · 팀장이 학습 목표 달성으로 대화를 마무리하면 더 일찍 완료됩니다<br />
            · 짧아도 질문 · 확인 · 보고는 유효 답변으로 인정합니다<br />
            · 같은 답 반복이나 의미 없는 입력은 세지 않습니다<br />
            · AI 평가가 실패해도 학습을 완료했다면 이수로 인정합니다
          </div>
        </>)}
      {card('checklist', '필수 체크리스트', `${rule.checklist.required.length}개 선택`,
        <div className="ad-checks">
          {CHECKLISTS.map(c => <label key={c.id} className="ad-check"><input type="checkbox" checked={rule.checklist.required.includes(c.id)} onChange={() => set(r => { r.checklist.required = toggle(r.checklist.required, c.id); })} /> {c.title}</label>)}
        </div>)}
    </div>
  );
}

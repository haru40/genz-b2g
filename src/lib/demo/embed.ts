'use client';

// 인트로 첫 화면 패널 안에 띄우는 모드 (11-28). 인트로(public/intro/js/entry.js)가 /join?embed=1, /admin/login?embed=1 을 iframe 으로 연다.
// - 배경을 투명하게 하고(유리 패널은 인트로가 그림) 내용 높이를 인트로에 알려 패널 크기를 맞춘다
// - 닫기(ESC 포함)·입장은 인트로에 메시지로 알리고, 관리자 화면 이동은 최상위 창에서 한다
// 같은 주소를 직접 열면(iframe 이 아니면) 기존 단독 화면 그대로다.
import { useEffect, useState } from 'react';

const SOURCE = 'genz-embed';
type EmbedMsg = { type: 'ready' } | { type: 'size'; height: number } | { type: 'close' } | { type: 'enter' };

export function isEmbedded(): boolean {
  if (typeof window === 'undefined') return false;
  try { return window.self !== window.top && new URLSearchParams(window.location.search).get('embed') === '1'; } catch { return false; }
}

export function postToHost(msg: EmbedMsg) {
  try { window.parent.postMessage({ source: SOURCE, ...msg }, window.location.origin); } catch { /* 무시 */ }
}

/** 최상위 창(인트로)을 이동 — 관리자 콘솔은 패널 밖 전체 화면으로 */
export function navigateTop(url: string) {
  try { window.top!.location.assign(url); } catch { window.location.assign(url); }
}

/** 패널 모드면 true. 루트 요소에 data-embed-root 를 달아 두면 그 높이를 인트로에 알린다 */
export function useEmbed(): boolean {
  const [embed, setEmbed] = useState(false);

  useEffect(() => {
    if (!isEmbedded()) return;
    document.documentElement.classList.add('is-embed');
    Promise.resolve().then(() => setEmbed(true));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') postToHost({ type: 'close' }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!embed) return;
    const root = document.querySelector<HTMLElement>('[data-embed-root]');
    if (!root) return;
    const send = () => postToHost({ type: 'size', height: Math.ceil(root.getBoundingClientRect().height) });
    const ro = new ResizeObserver(send);
    ro.observe(root);
    // 글꼴까지 불러온 뒤에 '준비'를 알린다 — 글꼴이 늦게 바뀌면 줄바꿈·높이가 달라져 패널이 움직이므로
    // 단, 글꼴 CDN이 느린 네트워크에서 패널이 오래 "불러오는 중"에 머물지 않게 최대 1.5초만 기다린다 (12-10)
    let raf = 0, alive = true;
    const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise(r => setTimeout(r, 1500))]);
    fontsReady.then(() => { if (alive) raf = requestAnimationFrame(() => { send(); postToHost({ type: 'ready' }); }); });
    return () => { alive = false; ro.disconnect(); cancelAnimationFrame(raf); };
  }, [embed]);

  return embed;
}

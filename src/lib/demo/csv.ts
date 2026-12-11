// CSV 내보내기 (데모) — 엑셀 호환 UTF-8 BOM, 수식 주입 방지 (20-functional-spec.md RPT-04)
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: (string | number | null)[][]) {
  return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(filename: string, rows: (string | number | null)[][]) {
  const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// 명단 CSV 검사: 식별번호 한 열만 허용, 이름·연락처로 보이는 열이 있으면 파일 전체 거절 (TRN-02)
const PERSONAL = /(이름|성명|성함|전화|연락처|휴대폰|핸드폰|이메일|e-?mail|name|phone|생년월일|주민)/i;
const PERSONAL_VALUE = /(@|01[016789][-\s]?\d{3,4}[-\s]?\d{4}|\d{6}-?[1-4]\d{6})/;
const VALID_NO = /^[A-Za-z0-9-]{1,40}$/;

export type RosterResult =
  | { ok: false; reason: string }
  | { ok: true; added: string[]; duplicates: string[]; invalid: { line: number; value: string }[] };

export function parseRoster(text: string, existing: string[]): RosterResult {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return { ok: false, reason: '파일이 비어 있습니다.' };
  if (lines.length > 2001) return { ok: false, reason: '한 번에 2,000명까지 올릴 수 있습니다. 나눠서 올려 주세요.' };
  const header = lines[0].split(/[,\t;]/).map(s => s.trim());
  if (header.some(h => PERSONAL.test(h))) {
    const col = header.findIndex(h => PERSONAL.test(h)) + 1;
    return { ok: false, reason: `파일에 이름·연락처로 보이는 열(${col}열 '${header[col - 1]}')이 있습니다. 식별번호 한 열만 올려 주세요. 아무것도 저장되지 않았습니다.` };
  }
  if (header.length > 1) return { ok: false, reason: '식별번호 한 열만 올려 주세요. 열이 여러 개인 파일은 받지 않습니다. 아무것도 저장되지 않았습니다.' };
  const hasHeader = /식별|번호|id|no/i.test(lines[0]) && !VALID_NO.test(lines[0]) || /식별번호/.test(lines[0]);
  const body = hasHeader ? lines.slice(1) : lines;
  if (body.some(v => PERSONAL_VALUE.test(v))) return { ok: false, reason: '이메일·전화번호·주민등록번호로 보이는 값이 있습니다. 식별번호만 올려 주세요. 아무것도 저장되지 않았습니다.' };
  const seen = new Set(existing);
  const added: string[] = [], duplicates: string[] = [], invalid: { line: number; value: string }[] = [];
  body.forEach((v, i) => {
    if (!VALID_NO.test(v)) invalid.push({ line: i + (hasHeader ? 2 : 1), value: v });
    else if (seen.has(v)) duplicates.push(v);
    else { seen.add(v); added.push(v); }
  });
  return { ok: true, added, duplicates, invalid };
}

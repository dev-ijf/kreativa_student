'use client';

import React, { useMemo } from 'react';
import katex from 'katex';
import { useApp } from '@/lib/theme';
import { MathPlotChart, type MathplotConfig } from './MathPlotChart';

interface MathTextProps {
  text: string;
  style?: React.CSSProperties;
  className?: string;
}

// ─── Placeholder tokens ────────────────────────────────────────────────────
// Using %% delimiters — these are never produced by the markdown patterns
// (which only look for *, _, `, $, \, |) so they survive processPlainText intact.
const CODE_PH = (i: number) => `%%CODE_${i}%%`;
const TABLE_PH = (i: number) => `%%TBL_${i}%%`;
const MPL_PH = (i: number) => `%%MPL_${i}%%`;
const IMG_PH = (i: number) => `%%IMG_${i}%%`;

interface MathTextColors {
  surface2: string;
  border: string;
  text: string;
  textSub: string;
}

// ─── KaTeX ─────────────────────────────────────────────────────────────────
function renderKatex(segment: string, isBlock: boolean): string {
  try {
    return katex.renderToString(segment, {
      throwOnError: false,
      displayMode: isBlock,
      trust: true,
    });
  } catch {
    return escapeHtml(segment);
  }
}

// ─── LaTeX inside a table cell (no block math) ─────────────────────────────
function renderLatexInCell(text: string): string {
  const latexRe = /\$\$([\s\S]*?)\$\$|\$((?:[^$\\]|\\.)+?)\$/g;
  let last = 0;
  let out = '';
  let m: RegExpExecArray | null;
  while ((m = latexRe.exec(text)) !== null) {
    if (m.index > last) out += escapeHtml(text.slice(last, m.index));
    out += m[1] !== undefined ? renderKatex(m[1], false) : renderKatex(m[2], false);
    last = m.index + m[0].length;
  }
  if (last < text.length) out += escapeHtml(text.slice(last));
  return out;
}

// ─── Markdown pipe-table → HTML ────────────────────────────────────────────
function renderMarkdownTable(tableText: string, colors: MathTextColors): string {
  const lines = tableText
    .trim()
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'));
  if (lines.length < 2) return escapeHtml(tableText);

  const sepLine = lines[1];
  const isSep = /^\|[\s|:-]+\|$/.test(sepLine);
  if (!isSep) return escapeHtml(tableText);

  const parseCells = (line: string): string[] =>
    line.split('|').slice(1, -1).map((c) => c.trim());

  const headers = parseCells(lines[0]);
  const dataRows = lines.slice(2).map(parseCells);

  const th = headers
    .map(
      (h) =>
        `<th style="border:1px solid ${colors.border};padding:8px 12px;background:${colors.surface2};font-weight:700;text-align:center;white-space:nowrap;color:${colors.text}">${renderLatexInCell(h)}</th>`
    )
    .join('');

  const rows = dataRows
    .map((row) => {
      const tds = row
        .map(
          (c) =>
            `<td style="border:1px solid ${colors.border};padding:7px 12px;text-align:center;color:${colors.text}">${renderLatexInCell(c)}</td>`
        )
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  return `<div style="overflow-x:auto;margin:12px 0"><table style="border-collapse:collapse;width:100%;font-size:inherit"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

// ─── Mermaid block (static pre) ────────────────────────────────────────────
function renderMermaid(code: string, colors: MathTextColors): string {
  const escaped = code
    .trim()
    .split('\n')
    .map((l) => escapeHtml(l))
    .join('\n');
  return `<pre style="background:${colors.surface2};border:1px solid ${colors.border};border-radius:10px;padding:14px 16px;margin:10px 0;font-family:monospace;font-size:13px;line-height:1.6;color:${colors.textSub};white-space:pre-wrap;overflow-x:auto">${escaped}</pre>`;
}

// ─── Generic code block ────────────────────────────────────────────────────
function renderCodeBlock(lang: string, code: string, colors: MathTextColors): string {
  if (lang === 'mermaid') return renderMermaid(code, colors);
  const escaped = escapeHtml(code.trim());
  return `<pre style="background:${colors.surface2};border:1px solid ${colors.border};border-radius:8px;padding:12px 14px;margin:8px 0;font-family:monospace;font-size:13px;line-height:1.6;color:${colors.textSub};white-space:pre-wrap;overflow-x:auto">${escaped}</pre>`;
}

// ─── Plain text → safe HTML + inline markdown ──────────────────────────────
// Question bank text may include a small set of HTML (<p>, <br>, <img>).
// Those tags are rendered; everything else stays escaped.
function processPlainText(str: string): string {
  const imgStore: string[] = [];
  let working = str.replace(/<img\b[^>]*>/gi, (tag) => {
    const html = sanitizeImg(tag);
    if (!html) return '';
    const i = imgStore.length;
    imgStore.push(html);
    return IMG_PH(i);
  });

  working = working
    .replace(/<p[^>]*>\s*<\/p>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<\/?(?:strong|b)\b[^>]*>/gi, '**')
    .replace(/<\/?(?:em|i)\b[^>]*>/gi, '*');

  let result = escapeHtml(working);
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  result = result.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  result = result.replace(/(?<![a-zA-Z])_([^_]+)_(?![a-zA-Z])/g, '<em>$1</em>');

  for (let i = 0; i < imgStore.length; i++) {
    result = result.replaceAll(IMG_PH(i), imgStore[i]);
  }
  return result;
}

function sanitizeImg(tag: string): string {
  const srcMatch = tag.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const altMatch = tag.match(/\salt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const src = (srcMatch?.[1] ?? srcMatch?.[2] ?? '').trim();
  if (!/^https?:\/\//i.test(src)) return '';
  const alt = escapeAttr(altMatch?.[1] ?? altMatch?.[2] ?? '');
  return `<img src="${escapeAttr(src)}" alt="${alt}" style="display:block;max-width:100%;height:auto;border-radius:12px;margin:12px 0" />`;
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-fA-F]+);)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

// ─── Main component ────────────────────────────────────────────────────────
export function MathText({ text, style, className }: MathTextProps) {
  const { C } = useApp();
  const colors = useMemo<MathTextColors>(
    () => ({
      surface2: C.surface2,
      border: C.border,
      text: C.text,
      textSub: C.textSub,
    }),
    [C.surface2, C.border, C.text, C.textSub]
  );

  if (!text) return null;

  // Step 0: normalise escaped newlines
  let normalized = text.replace(/\\n/g, '\n');

  // Step 1: extract fenced code blocks (including inline ``` ``` ```)
  // mathplot blocks are separated into their own store for React rendering.
  const codeHtmlStore: string[] = [];
  const mathplotGroupStore: MathplotConfig[][] = [];

  const codeBlockRe =
    /```(\w*(?:\{[^}]*\})?(?:[^\n`]*)?)\n([\s\S]*?)```|```(\w*(?:\{[^}]*\})?)```/g;

  normalized = normalized.replace(codeBlockRe, (_match, lang1, code1, langOnly) => {
    const lang = (lang1 ?? langOnly ?? '').trim();
    const code = (code1 ?? '').trim();

    if (lang.startsWith('mathplot')) {
      const jsonPart = lang.replace(/^mathplot/, '').trim() || code;
      let cfg: MathplotConfig = { fn: '' };
      try {
        cfg = JSON.parse(jsonPart);
      } catch {
        cfg = { fn: jsonPart };
      }
      const idx = mathplotGroupStore.length;
      mathplotGroupStore.push([cfg]);
      return MPL_PH(idx);
    }

    const idx = codeHtmlStore.length;
    codeHtmlStore.push(renderCodeBlock(lang, code, colors));
    return CODE_PH(idx);
  });

  // Merge consecutive mathplot placeholders that are separated only by whitespace
  // so that multiple functions appear on one shared chart.
  normalized = normalized.replace(/(%%MPL_\d+%%)([ \t\r\n]+%%MPL_\d+%%)+/g, (match) => {
    const indices = [...match.matchAll(/%%MPL_(\d+)%%/g)].map((m) => parseInt(m[1], 10));
    const firstIdx = indices[0];
    const allCfgs = indices.flatMap((i) => mathplotGroupStore[i]);
    mathplotGroupStore[firstIdx] = allCfgs;
    indices.slice(1).forEach((i) => {
      mathplotGroupStore[i] = [];
    });
    return MPL_PH(firstIdx);
  });

  // Step 2: extract markdown pipe tables
  const tableHtmlStore: string[] = [];
  const tableBlockRe = /\|[^\n]+\n\|[ \t:|−-]+\|[ \t:|−-]*\n(?:\|[^\n]+(?:\n|$))*/g;
  normalized = normalized.replace(tableBlockRe, (match) => {
    const idx = tableHtmlStore.length;
    tableHtmlStore.push(renderMarkdownTable(match, colors));
    return TABLE_PH(idx);
  });

  // Step 3: process LaTeX + markdown → html string
  const latexRe =
    /\$\$([\s\S]*?)\$\$|\$((?:[^$\\]|\\.)+?)\$|\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g;
  const parts: string[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = latexRe.exec(normalized)) !== null) {
    if (m.index > lastIdx) {
      parts.push(processPlainText(normalized.slice(lastIdx, m.index)));
    }
    if (m[1] !== undefined) parts.push(renderKatex(m[1], true));
    else if (m[2] !== undefined) parts.push(renderKatex(m[2], false));
    else if (m[3] !== undefined) parts.push(renderKatex(m[3], true));
    else if (m[4] !== undefined) parts.push(renderKatex(m[4], false));
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < normalized.length) {
    parts.push(processPlainText(normalized.slice(lastIdx)));
  }

  let html = parts.join('');

  // Re-insert code + table HTML (these are pure HTML strings, safe for dangerouslySetInnerHTML)
  for (let i = 0; i < codeHtmlStore.length; i++) {
    html = html.replaceAll(CODE_PH(i), codeHtmlStore[i]);
  }
  for (let i = 0; i < tableHtmlStore.length; i++) {
    html = html.replaceAll(TABLE_PH(i), tableHtmlStore[i]);
  }

  // Inline backtick code
  html = html.replace(
    /`([^`]+)`/g,
    `<code style="background:${C.surface2};padding:2px 5px;border-radius:4px;font-size:0.9em;color:${C.text}">$1</code>`
  );

  // Step 4: if no mathplot blocks, return simple dangerouslySetInnerHTML span
  if (mathplotGroupStore.length === 0) {
    return (
      <span
        className={className}
        style={style}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  // Step 5: split HTML on mathplot placeholders and interleave React components
  type Seg = { type: 'html'; html: string } | { type: 'mathplot'; idx: number };
  const segments: Seg[] = [];
  let remaining = html;

  for (let i = 0; i < mathplotGroupStore.length; i++) {
    if (mathplotGroupStore[i].length === 0) continue; // merged into another group
    const ph = MPL_PH(i);
    const pos = remaining.indexOf(ph);
    if (pos === -1) continue;
    if (pos > 0) segments.push({ type: 'html', html: remaining.slice(0, pos) });
    segments.push({ type: 'mathplot', idx: i });
    remaining = remaining.slice(pos + ph.length);
  }
  if (remaining.length > 0) segments.push({ type: 'html', html: remaining });

  return (
    <span className={className} style={style}>
      {segments.map((seg, i) =>
        seg.type === 'html' ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: seg.html }} />
        ) : (
          <MathPlotChart key={i} configs={mathplotGroupStore[seg.idx]} />
        )
      )}
    </span>
  );
}

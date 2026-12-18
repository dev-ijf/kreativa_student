'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';

interface ReviewItem {
  itemId: string;
  code?: string | null;
  sortOrder: number;
  itemType: string;
  stemHtml: string;
  options: { key: string; textHtml: string }[];
  correctAnswer: unknown;
  steps: ({ step?: string; html?: string; content?: string } | string)[];
  studentAnswer: unknown;
  isCorrect: boolean | null;
  points: number | null;
}

/** Render answer_json into a human-readable string */
function formatAnswer(
  raw: unknown,
  itemType: string,
  options: { key: string; textHtml: string }[],
  tx: ReturnType<typeof useStudentCopy>
): string {
  if (raw === null || raw === undefined) return '-';

  // Plain string key (e.g. "A", "B")
  if (typeof raw === 'string') {
    if (raw === '') return '-';
    // Try to find the matching option label
    const opt = options.find((o) => o.key === raw);
    return opt ? `${raw}` : raw;
  }

  if (typeof raw === 'number') return String(raw);

  // Array of keys (multi)
  if (Array.isArray(raw)) {
    if (raw.length === 0) return '-';
    return (raw as string[]).join(', ');
  }

  // Object: check common shapes
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;

    // {key: "C"} shape
    if (typeof obj.key === 'string') return obj.key;
    // {value: 110} shape
    if (obj.value !== undefined) return String(obj.value);
    // {answer: "C"} shape
    if (typeof obj.answer === 'string') return obj.answer;

    // tf_multi: {"1": true, "2": false, ...}
    const keys = Object.keys(obj);
    if (keys.length > 0 && (obj[keys[0]] === true || obj[keys[0]] === false)) {
      if (itemType === 'tf_multi') {
        return keys.map((k) => `${k}: ${obj[k] ? tx.trueLabel : tx.falseLabel}`).join(' · ');
      }
    }

    // Fallback: JSON
    return JSON.stringify(raw);
  }

  return String(raw);
}

function ReviewContent({ scheduleId }: { scheduleId: string }) {
  void scheduleId;
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session');
  const { C, t, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    scorePct: number | null;
    stars: number;
    correctItems: number;
    totalItems: number;
    items: ReviewItem[];
  } | null>(null);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'wrong' | 'correct'>('all');

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      try {
        const res = await fetch(`/api/tka/tryouts/${sessionId}/review`);
        if (!res.ok) {
          alert(tx.reviewUnavailable);
          router.back();
          return;
        }
        setData(await res.json() as typeof data);
      } catch {
        router.back();
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  if (loading || !data) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(16) }}>
        {t.loading}
      </div>
    );
  }

  const wrongCount  = data.items.filter((i) => i.isCorrect === false).length;
  const scorePct    = data.scorePct ?? 0;
  const starsFull   = data.stars;

  const filteredItems = data.items.filter((item) => {
    if (filter === 'correct') return item.isCorrect === true;
    if (filter === 'wrong')   return item.isCorrect === false;
    return true;
  });

  const FilterBtn = ({ val, label }: { val: typeof filter; label: string }) => (
    <button
      onClick={() => setFilter(val)}
      style={{
        padding: '6px 14px',
        borderRadius: 20,
        border: `1.5px solid ${filter === val ? '#6366f1' : C.border}`,
        background: filter === val ? C.brandLight : C.surface2,
        color: filter === val ? '#6366f1' : C.textSub,
        fontSize: fs(14),
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ padding: bp.isMobile ? '12px 10px 24px' : '24px 32px', maxWidth: 760, margin: '0 auto' }}>
      <button
        onClick={() => router.push('/tka')}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSub, fontSize: fs(15), marginBottom: 20 }}
      >
        ← {tx.backToMap}
      </button>

      {/* Score summary card */}
      <div
        style={{
          background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
          borderRadius: 16,
          padding: bp.isMobile ? '20px 16px' : '24px 28px',
          color: '#fff',
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: fs(15), opacity: 0.8, marginBottom: 4 }}>{tx.finalScore}</div>
          <div style={{ fontSize: fs(36), fontWeight: 900, lineHeight: 1 }}>
            {scorePct.toFixed(1)}
            <span style={{ fontSize: fs(18), fontWeight: 500, opacity: 0.8 }}>%</span>
          </div>
          <div style={{ marginTop: 8, fontSize: fs(15), opacity: 0.9 }}>
            {'★'.repeat(starsFull)}{'☆'.repeat(3 - starsFull)}
          </div>
        </div>

        <div style={{ display: 'flex', gap: bp.isMobile ? 12 : 24, flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: fs(28), fontWeight: 900, color: '#6ee7b7' }}>
              {data.correctItems}
            </div>
            <div style={{ fontSize: fs(13), opacity: 0.8 }}>{tx.correct}</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: fs(28), fontWeight: 900, color: '#fca5a5' }}>
              {wrongCount}
            </div>
            <div style={{ fontSize: fs(13), opacity: 0.8 }}>{tx.wrong}</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: fs(28), fontWeight: 900 }}>
              {data.totalItems}
            </div>
            <div style={{ fontSize: fs(13), opacity: 0.8 }}>{tx.total}</div>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ width: '100%', marginTop: 8 }}>
          <div style={{ height: 8, background: 'rgba(255,255,255,0.2)', borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${scorePct}%`,
                background: '#6ee7b7',
                borderRadius: 4,
                transition: 'width 0.5s',
              }}
            />
          </div>
        </div>
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <FilterBtn val="all"     label={`${tx.all} (${data.totalItems})`} />
        <FilterBtn val="correct" label={`${tx.correct} (${data.correctItems})`} />
        <FilterBtn val="wrong"   label={`${tx.wrong} (${wrongCount})`} />
      </div>

      {/* Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filteredItems.map((item, idx) => {
          const isExpanded   = expandedItem === item.itemId;
          const correctLabel = formatAnswer(item.correctAnswer, item.itemType, item.options, tx);
          const studentLabel = formatAnswer(item.studentAnswer, item.itemType, item.options, tx);
          const isTf         = item.itemType === 'tf_multi';

          return (
            <div
              key={item.itemId}
              style={{
                background: item.isCorrect === true ? C.greenLight : item.isCorrect === false ? C.redLight : C.surface2,
                border: `1.5px solid ${item.isCorrect === true ? '#6ee7b7' : item.isCorrect === false ? '#fca5a5' : C.border}`,
                borderRadius: 14,
                overflow: 'hidden',
              }}
            >
              <div style={{ padding: '14px 18px' }}>
                {/* Header row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span
                    style={{
                      fontSize: fs(15),
                      fontWeight: 800,
                      color: item.isCorrect === true ? C.green : item.isCorrect === false ? C.red : C.textSub,
                    }}
                  >
                    {item.isCorrect === true ? '✓' : item.isCorrect === false ? '✗' : '–'} {tx.questionNo(item.sortOrder + 1)}{item.code ? ` · ${item.code}` : ''}
                  </span>
                  {item.points !== null && (
                    <span
                      style={{
                        fontSize: fs(13),
                        color: '#fff',
                        background: item.points > 0 ? C.green : C.red,
                        borderRadius: 20,
                        padding: '2px 8px',
                        fontWeight: 700,
                      }}
                    >
                      {item.points.toFixed(0)} {t.pts}
                    </span>
                  )}
                  <span style={{ fontSize: fs(13), color: C.textSub, marginLeft: 'auto' }}>
                    #{idx + 1}
                  </span>
                </div>

                {/* Stem */}
                <div
                  style={{
                    background: 'rgba(0,0,0,0.03)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    marginBottom: 12,
                  }}
                >
                  <span
                    dangerouslySetInnerHTML={{ __html: item.stemHtml }}
                    style={{ fontSize: fs(16), color: C.text, lineHeight: 1.7 }}
                  />
                </div>

                {/* Options (MC) */}
                {!isTf && item.options.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {item.options.map((opt) => {
                      const ca = item.correctAnswer;
                      const sa = item.studentAnswer;

                      // Resolve correct answer to a key or text string for comparison
                      const resolveKey = (raw: unknown): string | string[] | null => {
                        if (raw === null || raw === undefined) return null;
                        if (typeof raw === 'string') return raw;
                        if (typeof raw === 'number') return String(raw);
                        if (Array.isArray(raw)) return raw.map(String);
                        if (typeof raw === 'object') {
                          const o = raw as Record<string, unknown>;
                          if (typeof o.key === 'string') return o.key;
                          if (typeof o.value === 'string') {
                            const matched = item.options.find((x) => x.textHtml === o.value);
                            return matched ? matched.key : null;
                          }
                          if (typeof o.index === 'number') {
                            return item.options[o.index as number]?.key ?? null;
                          }
                        }
                        return null;
                      };

                      const caKey = resolveKey(ca);
                      const saKey = resolveKey(sa);

                      const isCorrectOpt = typeof caKey === 'string'
                        ? caKey === opt.key || item.options.find((x) => x.key === opt.key)?.textHtml === caKey
                        : Array.isArray(caKey) && caKey.includes(opt.key);
                      const isStudentOpt = typeof saKey === 'string'
                        ? saKey === opt.key
                        : Array.isArray(saKey) && (saKey as string[]).includes(opt.key);

                      let bg = 'transparent';
                      let border = C.border;
                      let badge = '';
                      if (isCorrectOpt) { bg = C.greenLight; border = '#6ee7b7'; badge = '✓'; }
                      else if (isStudentOpt) { bg = C.redLight; border = '#fca5a5'; badge = '✗'; }

                      return (
                        <div
                          key={opt.key}
                          style={{
                            background: bg,
                            border: `1.5px solid ${border}`,
                            borderRadius: 8,
                            padding: '8px 12px',
                            display: 'flex',
                            gap: 8,
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ fontWeight: 700, color: isCorrectOpt ? C.green : isStudentOpt ? C.red : C.textSub, fontSize: fs(15), flexShrink: 0 }}>
                            {opt.key}.
                          </span>
                          <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ fontSize: fs(15), color: C.text, flex: 1 }} />
                          {badge && (
                            <span style={{ fontSize: fs(14), fontWeight: 800, color: isCorrectOpt ? C.green : C.red, flexShrink: 0 }}>
                              {badge}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TF multi options */}
                {isTf && item.options.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {item.options.map((opt, oi) => {
                      const ca = item.correctAnswer as Record<string, boolean> | null;
                      const sa = item.studentAnswer as Record<string, boolean> | null;
                      const correctVal = ca?.[String(oi + 1)];
                      const studentVal = sa?.[String(oi + 1)];
                      const isRowCorrect = correctVal === studentVal;

                      return (
                        <div
                          key={opt.key}
                          style={{
                            background: isRowCorrect ? C.greenLight : C.redLight,
                            border: `1px solid ${isRowCorrect ? '#6ee7b7' : '#fca5a5'}`,
                            borderRadius: 8,
                            padding: '8px 12px',
                            display: 'flex',
                            gap: 10,
                            alignItems: 'center',
                          }}
                        >
                          <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ flex: 1, fontSize: fs(15), color: C.text }} />
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                            {studentVal !== undefined && (
                              <span style={{ fontSize: fs(14), color: isRowCorrect ? C.green : C.red, fontWeight: 700 }}>
                                {tx.answer}: {studentVal ? tx.trueLabel : tx.falseLabel}
                              </span>
                            )}
                            {!isRowCorrect && correctVal !== undefined && (
                              <span style={{ fontSize: fs(13), color: C.green, fontWeight: 600 }}>
                                ({tx.shouldBe}: {correctVal ? tx.trueLabel : tx.falseLabel})
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Answer summary (non-MC non-TF) */}
                {item.options.length === 0 && (
                  <div style={{ fontSize: fs(14), display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div>
                      <span style={{ color: C.textSub }}>{tx.yourAnswer}: </span>
                      <span style={{ color: item.isCorrect ? C.green : C.red, fontWeight: 700 }}>
                        {studentLabel}
                      </span>
                    </div>
                    {!item.isCorrect && (
                      <div>
                        <span style={{ color: C.textSub }}>{tx.correctAnswer}: </span>
                        <span style={{ color: C.green, fontWeight: 700 }}>{correctLabel}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Steps */}
              {item.steps.length > 0 && (
                <>
                  <button
                    onClick={() => setExpandedItem(isExpanded ? null : item.itemId)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      borderTop: `1px solid ${C.border}`,
                      cursor: 'pointer',
                      padding: '10px 18px',
                      textAlign: 'left',
                      fontSize: fs(14),
                      color: '#6366f1',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    {isExpanded ? `▲ ${tx.hideSolution}` : `▼ ${tx.showSolution}`}
                  </button>
                  {isExpanded && (
                    <div style={{ padding: '14px 18px', borderTop: `1px solid ${C.border}`, background: C.surface }}>
                      {item.steps.map((s, si) => {
                        const stepObj = typeof s === 'string' ? { step: tx.stepNo(si + 1), html: s } : s;
                        const title = stepObj.step || tx.stepNo(si + 1);
                        const html  = stepObj.html || (stepObj as { content?: string }).content || '';
                        return (
                          <div key={si} style={{ marginBottom: 12 }}>
                            {title && (
                              <div style={{ fontSize: fs(13), fontWeight: 700, color: '#6366f1', marginBottom: 4 }}>
                                {title}
                              </div>
                            )}
                            <span dangerouslySetInnerHTML={{ __html: html }} style={{ fontSize: fs(15), color: C.text, lineHeight: 1.7 }} />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function TryoutReviewPage({ params }: { params: Promise<{ scheduleId: string }> }) {
  const { scheduleId } = use(params);
  return (
    <Suspense fallback={null}>
      <ReviewContent scheduleId={scheduleId} />
    </Suspense>
  );
}

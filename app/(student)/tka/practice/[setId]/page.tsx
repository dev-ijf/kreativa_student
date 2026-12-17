'use client';

import React, { useState, useCallback, useContext, use } from 'react';
import { useRouter } from 'next/navigation';
import { LeaveSessionContext, useHeaderNote } from '@/lib/header-note';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';

import confetti from 'canvas-confetti';

interface ClientItem {
  id: string;
  itemType: 'mc' | 'multi' | 'tf_multi' | 'numeric' | 'short_text';
  stemHtml: string;
  options: { key: string; textHtml: string }[];
  cognitiveLevel: string;
  skillId: number;
  estSeconds: number;
}

interface FeedbackState {
  isCorrect: boolean;
  points: number;
  correctAnswer: unknown;
  steps: (string | { step?: string; html?: string; content?: string })[];
  streak: number;
}

type LoadPhase = 'loading' | 'quiz' | 'done';

export default function TkaPracticePage({ params }: { params: Promise<{ setId: string }> }) {
  const { setId } = use(params);
  const { C, t, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();
  const leaveSession = useContext(LeaveSessionContext);

  const [loadPhase, setLoadPhase] = useState<LoadPhase>('loading');
  const [sessionId, setSessionId] = useState('');
  const [setName, setSetName] = useState('');
  const [items, setItems] = useState<ClientItem[]>([]);
  const [result, setResult] = useState<{ stars: number; scorePct: number; correctItems: number; totalItems: number } | null>(null);

  // Per-item state
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [submitted, setSubmitted] = useState<Set<string>>(new Set());
  const [feedbacks, setFeedbacks] = useState<Record<string, FeedbackState>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});
  const [showSteps, setShowSteps] = useState<Record<string, boolean>>({});
  const [ending, setEnding] = useState(false);

  // Start session on mount
  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/tka/practice/${setId}/start`, { method: 'POST' });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json() as { sessionId: string; setName: string; items: ClientItem[] };
        setSessionId(data.sessionId);
        setSetName(data.setName);
        setItems(data.items);
        setLoadPhase('quiz');
      } catch (e) {
        console.error(e);
        setLoadPhase('done');
      }
    })();
  }, [setId]);

  const handleSubmitItem = useCallback(async (itemId: string) => {
    if (submitted.has(itemId) || submitting[itemId]) return;
    setSubmitting((s) => ({ ...s, [itemId]: true }));

    try {
      const item = items.find((it) => it.id === itemId);
      if (!item) return;
      const res = await fetch('/api/tka/practice/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          itemId,
          answer: answers[itemId] ?? null,
          responseMs: item.estSeconds * 1000,
        }),
      });
      const data = await res.json() as FeedbackState;
      setFeedbacks((f) => ({ ...f, [itemId]: data }));
      setSubmitted((s) => new Set([...s, itemId]));
      if (data.isCorrect) {
        confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 }, zIndex: 9999 });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting((s) => ({ ...s, [itemId]: false }));
    }
  }, [submitted, submitting, items, sessionId, answers]);

  const handleEnd = useCallback(async () => {
    if (ending) return;
    setEnding(true);
    try {
      const res = await fetch(`/api/tka/practice/${setId}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json() as { stars: number; scorePct: number; correctItems: number; totalItems: number };
      setResult(data);
      if (data.stars >= 2) {
        setTimeout(() => confetti({ particleCount: 120, spread: 90, origin: { y: 0.5 }, zIndex: 9999 }), 300);
      }
    } catch (e) {
      console.error(e);
    }
    setLoadPhase('done');
  }, [ending, setId, sessionId]);

  const submittedCount = submitted.size;
  const totalCount = items.length;
  const allSubmitted = totalCount > 0 && submittedCount >= totalCount;
  const progressPct = totalCount > 0 ? (submittedCount / totalCount) * 100 : 0;
  useHeaderNote(loadPhase === 'quiz' ? `${submittedCount}/${totalCount} ${tx.answered}` : null);

  if (loadPhase === 'loading') {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(16) }}>
        {t.loading}
      </div>
    );
  }

  if (loadPhase === 'done' && result) {
    const starEmojis = ['', '⭐', '⭐⭐', '⭐⭐⭐'];
    return (
      <div
        style={{
          padding: bp.isMobile ? '24px 16px' : '48px 32px',
          maxWidth: 600,
          margin: '0 auto',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 64, marginBottom: 16 }}>{starEmojis[result.stars] || '🎯'}</div>
        <h2 style={{ fontSize: fs(24), fontWeight: 800, color: C.text, marginBottom: 8 }}>
          {t.tkaSessionDone}
        </h2>
        <div style={{ fontSize: fs(16), color: C.textSub, marginBottom: 24 }}>
          {result.correctItems} / {result.totalItems} {tx.correctCount} · {result.scorePct.toFixed(1)}%
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => router.push(`/tka/practice/${setId}`)}
            style={{
              background: C.surface2,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '10px 20px',
              fontSize: fs(15),
              fontWeight: 600,
              cursor: 'pointer',
              color: C.text,
            }}
          >
            {t.tkaRetrySet}
          </button>
          <button
            onClick={() => router.back()}
            style={{
              background: '#6366f1',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              padding: '10px 20px',
              fontSize: fs(15),
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {t.backBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: bp.isMobile ? '12px 10px' : '24px 32px',
        maxWidth: bp.isDesktop ? 1100 : 800,
        margin: '0 auto',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Header: progress bar. On mobile the top bar has the back button and the progress */}
      {!bp.isMobile && <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, position: 'sticky', top: 0, background: C.bg, zIndex: 10, padding: '8px 0' }}>
        <button
          onClick={() => leaveSession()}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSub, fontSize: fs(15) }}
        >
          ✕
        </button>
        <div style={{ flex: 1, height: 6, background: C.border, borderRadius: 3, overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background: '#6366f1',
              borderRadius: 3,
              transition: 'width 0.3s',
            }}
          />
        </div>
        <div style={{ fontSize: fs(14), color: C.textSub, flexShrink: 0 }}>
          {submittedCount}/{totalCount} {tx.answered}
        </div>
      </div>}

      {/* Set name */}
      <div style={{ fontSize: fs(16), fontWeight: 700, color: C.textSub, marginBottom: bp.isMobile ? 12 : 20 }}>
        {setName}
      </div>

      {/* All questions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {items.map((item, idx) => {
          const ans = answers[item.id];
          const fb = feedbacks[item.id];
          const isSubmitted = submitted.has(item.id);
          const isSubmittingThis = !!submitting[item.id];
          const isMulti = item.itemType === 'multi';
          const isTf = item.itemType === 'tf_multi';
          const isText = item.itemType === 'short_text' || item.itemType === 'numeric';

          return (
            <div
              key={item.id}
              style={{
                background: C.surface,
                border: `1.5px solid ${isSubmitted ? (fb?.isCorrect ? '#6ee7b7' : '#fca5a5') : C.border}`,
                borderRadius: 14,
                padding: bp.isMobile ? '14px 12px' : '20px 24px',
              }}
            >
              {/* Question number */}
              <div style={{ fontSize: fs(14), color: C.textMuted, fontWeight: 600, marginBottom: 8 }}>
                {tx.questionNo(idx + 1)}
              </div>

              {/* Stem */}
              <div
                style={{
                  background: C.bg,
                  borderRadius: 10,
                  padding: '12px 16px',
                  marginBottom: 14,
                }}
              >
                <span dangerouslySetInnerHTML={{ __html: item.stemHtml }} style={{ fontSize: fs(17), color: C.text, lineHeight: 1.7 }} />
              </div>

              {/* MC / multi options */}
              {!isText && !isTf && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  {item.options.map((opt) => {
                    const selected = isMulti
                      ? Array.isArray(ans) && (ans as string[]).includes(opt.key)
                      : ans === opt.key;

                    let bg = C.surface2;
                    let border = C.border;
                    let textColor = C.text;

                    if (isSubmitted && fb) {
                      const ca = fb.correctAnswer;
                      const isCorrectOpt = Array.isArray(ca)
                        ? (ca as string[]).includes(opt.key)
                        : ca === opt.key;
                      if (isCorrectOpt) { bg = C.greenLight; border = '#6ee7b7'; textColor = C.green; }
                      else if (selected) { bg = C.redLight; border = '#fca5a5'; textColor = C.red; }
                    } else if (selected) {
                      bg = C.brandLight; border = '#a78bfa';
                    }

                    return (
                      <button
                        key={opt.key}
                        disabled={isSubmitted}
                        onClick={() => {
                          if (isMulti) {
                            const prev = Array.isArray(ans) ? (ans as string[]) : [];
                            setAnswers((a) => ({
                              ...a,
                              [item.id]: prev.includes(opt.key) ? prev.filter((k) => k !== opt.key) : [...prev, opt.key],
                            }));
                          } else {
                            setAnswers((a) => ({ ...a, [item.id]: opt.key }));
                          }
                        }}
                        style={{
                          background: bg,
                          border: `2px solid ${border}`,
                          borderRadius: 10,
                          padding: '10px 12px',
                          minHeight: 44,
                          cursor: isSubmitted ? 'default' : 'pointer',
                          textAlign: 'left',
                          display: 'flex',
                          gap: 10,
                          alignItems: 'center',
                        }}
                      >
                        <span style={{ fontWeight: 700, color: textColor, flexShrink: 0, fontSize: fs(16) }}>
                          {opt.key}.
                        </span>
                        <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ fontSize: fs(16), color: textColor, lineHeight: 1.5 }} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Text/numeric input */}
              {isText && (
                <input
                  type={item.itemType === 'numeric' ? 'number' : 'text'}
                  value={typeof ans === 'string' || typeof ans === 'number' ? String(ans) : ''}
                  onChange={(e) => setAnswers((a) => ({ ...a, [item.id]: e.target.value }))}
                  disabled={isSubmitted}
                  placeholder={t.typePlaceholder}
                  style={{
                    width: '100%',
                    border: `1.5px solid ${C.border}`,
                    borderRadius: 10,
                    padding: '12px 16px',
                    fontSize: fs(17),
                    color: C.text,
                    background: C.surface2,
                    marginBottom: 14,
                    boxSizing: 'border-box',
                  }}
                />
              )}

              {/* TF multi */}
              {isTf && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  {item.options.map((opt, oi) => {
                    const tfAns = typeof ans === 'object' && ans !== null
                      ? (ans as Record<string, boolean>)[String(oi + 1)]
                      : undefined;
                    return (
                      <div
                        key={opt.key}
                        style={{
                          background: C.surface2,
                          border: `1px solid ${C.border}`,
                          borderRadius: 10,
                          padding: '12px 14px',
                          display: 'flex',
                          gap: 10,
                          alignItems: 'center',
                        }}
                      >
                        <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ flex: 1, fontSize: fs(16), color: C.text }} />
                        <div style={{ display: 'flex', gap: 6 }}>
                          {(['true', 'false'] as const).map((val) => {
                            const isVal = val === 'true';
                            const sel = tfAns === isVal;
                            return (
                              <button
                                key={val}
                                disabled={isSubmitted}
                                onClick={() => {
                                  const prev = typeof ans === 'object' && ans !== null
                                    ? { ...(ans as Record<string, boolean>) }
                                    : {};
                                  setAnswers((a) => ({ ...a, [item.id]: { ...prev, [String(oi + 1)]: isVal } }));
                                }}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: 6,
                                  border: `1.5px solid ${sel ? '#6366f1' : C.border}`,
                                  background: sel ? C.brandLight : C.surface,
                                  color: sel ? '#6366f1' : C.textSub,
                                  fontWeight: 700,
                                  fontSize: fs(14),
                                  cursor: isSubmitted ? 'default' : 'pointer',
                                }}
                              >
                                {isVal ? tx.trueShort : tx.falseShort}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Feedback */}
              {isSubmitted && fb && (
                <div
                  style={{
                    background: fb.isCorrect ? C.greenLight : C.redLight,
                    border: `1.5px solid ${fb.isCorrect ? '#6ee7b7' : '#fca5a5'}`,
                    borderRadius: 10,
                    padding: '12px 14px',
                    marginBottom: 12,
                  }}
                >
                  <div style={{ fontSize: fs(16), fontWeight: 800, color: fb.isCorrect ? C.green : C.red, marginBottom: 4 }}>
                    {fb.isCorrect ? t.tkaCorrect : t.tkaWrong}
                  </div>
                  {!fb.isCorrect && (() => {
                    const ca = fb.correctAnswer;
                    let displayKey = '';
                    if (typeof ca === 'string') displayKey = ca;
                    else if (typeof ca === 'number') displayKey = String.fromCharCode(65 + ca);
                    else if (ca && typeof ca === 'object' && 'index' in (ca as Record<string, unknown>)) {
                      displayKey = String.fromCharCode(65 + (ca as { index: number }).index);
                    }
                    const correctOpt = displayKey
                      ? item.options.find((o) => o.key.toUpperCase() === displayKey.toUpperCase())
                      : null;
                    return (
                      <div style={{ fontSize: fs(15), color: C.text, marginBottom: 6 }}>
                        {tx.correctAnswer}: <strong>{displayKey}</strong>
                        {correctOpt?.textHtml && (
                          <span>. <span dangerouslySetInnerHTML={{ __html: correctOpt.textHtml }} /></span>
                        )}
                      </div>
                    );
                  })()}
                  {fb.steps.length > 0 && (
                    <>
                      <button
                        onClick={() => setShowSteps((s) => ({ ...s, [item.id]: !s[item.id] }))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6366f1', fontSize: fs(14), fontWeight: 600, padding: 0 }}
                      >
                        {showSteps[item.id] ? `▲ ${tx.hideSolution}` : `▼ ${tx.showSolution}`}
                      </button>
                      {showSteps[item.id] && (
                        <div style={{ marginTop: 10 }}>
                          {fb.steps.map((s, si) => {
                            const text = typeof s === 'string' ? s : (s.html || s.content || s.step || '');
                            return (
                              <div key={si} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                                <span style={{ fontSize: fs(13), fontWeight: 700, color: C.textSub, flexShrink: 0, minWidth: 20 }}>
                                  {si + 1}.
                                </span>
                                <span dangerouslySetInnerHTML={{ __html: text }} style={{ fontSize: fs(15), color: C.text, lineHeight: 1.6 }} />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Per-item submit button */}
              {!isSubmitted && (
                <button
                  onClick={() => handleSubmitItem(item.id)}
                  disabled={isSubmittingThis || ans === undefined || ans === null || (Array.isArray(ans) && (ans as string[]).length === 0)}
                  style={{
                    padding: '10px 20px',
                    background: (ans === undefined || ans === null) ? C.surface2 : '#6366f1',
                    color: (ans === undefined || ans === null) ? C.textSub : '#fff',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: fs(15),
                    fontWeight: 700,
                    cursor: (ans === undefined || ans === null) ? 'default' : 'pointer',
                  }}
                >
                  {isSubmittingThis ? '...' : tx.check}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* End session button */}
      <div style={{ marginTop: 24, paddingBottom: bp.isMobile ? 12 : 24 }}>
        <button
          onClick={handleEnd}
          disabled={!allSubmitted || ending}
          style={{
            width: '100%',
            background: allSubmitted ? '#6366f1' : C.surface2,
            color: allSubmitted ? '#fff' : C.textSub,
            border: 'none',
            borderRadius: 12,
            padding: '16px',
            fontSize: fs(18),
            fontWeight: 700,
            cursor: allSubmitted ? 'pointer' : 'default',
            transition: 'background 0.2s',
          }}
        >
          {ending ? tx.processing : allSubmitted ? tx.finishAndView : tx.answerAllFirst(submittedCount, totalCount)}
        </button>
      </div>
    </div>
  );
}

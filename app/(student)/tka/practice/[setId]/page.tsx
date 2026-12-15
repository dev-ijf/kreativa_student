'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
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

type PhaseType = 'loading' | 'quiz' | 'feedback' | 'done';

export default function TkaPracticePage({ params }: { params: Promise<{ setId: string }> }) {
  const { setId } = use(params);
  const { C, t, fs } = useApp();
  const bp = useBreakpoint();
  const router = useRouter();

  const [phase, setPhase] = useState<PhaseType>('loading');
  const [sessionId, setSessionId] = useState('');
  const [setName, setSetName] = useState('');
  const [items, setItems] = useState<ClientItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ stars: number; scorePct: number; correctItems: number; totalItems: number } | null>(null);

  // Start session on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/tka/practice/${setId}/start`, { method: 'POST' });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json() as { sessionId: string; setName: string; items: ClientItem[] };
        setSessionId(data.sessionId);
        setSetName(data.setName);
        setItems(data.items);
        setTimeLeft(data.items[0]?.estSeconds ?? 60);
        setPhase('quiz');
      } catch (e) {
        console.error(e);
        setPhase('done');
      }
    })();
  }, [setId]);

  // Timer
  useEffect(() => {
    if (phase !== 'quiz') return;
    if (timeLeft <= 0) {
      handleSubmit();
      return;
    }
    const tid = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(tid);
  }, [phase, timeLeft]);

  const handleSubmit = useCallback(async () => {
    if (phase !== 'quiz' || submitting) return;
    const item = items[currentIdx];
    if (!item) return;
    setSubmitting(true);

    try {
      const res = await fetch('/api/tka/practice/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          itemId: item.id,
          answer: selectedAnswer,
          responseMs: (item.estSeconds - timeLeft) * 1000,
        }),
      });
      const data = await res.json() as FeedbackState;
      setFeedback(data);
      setShowSteps(false);
      setPhase('feedback');

      if (data.isCorrect) {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 }, zIndex: 9999 });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  }, [phase, submitting, items, currentIdx, sessionId, selectedAnswer, timeLeft]);

  const handleNext = useCallback(async () => {
    const nextIdx = currentIdx + 1;
    if (nextIdx >= items.length) {
      // End session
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
      setPhase('done');
    } else {
      setCurrentIdx(nextIdx);
      setSelectedAnswer(null);
      setFeedback(null);
      setTimeLeft(items[nextIdx]?.estSeconds ?? 60);
      setPhase('quiz');
    }
  }, [currentIdx, items, setId, sessionId]);

  const item = items[currentIdx];
  const progress = items.length > 0 ? ((currentIdx + (phase === 'done' ? 1 : 0)) / items.length) * 100 : 0;

  if (phase === 'loading') {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(14) }}>
        {t.loading}
      </div>
    );
  }

  if (phase === 'done' && result) {
    const starEmojis = ['', '⭐', '⭐⭐', '⭐⭐⭐'];
    return (
      <div
        style={{
          padding: bp.isMobile ? '12px 10px' : '32px 32px',
          maxWidth: bp.isDesktop ? 1100 : 800,
          margin: '0 auto',
          width: '100%',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 64, marginBottom: 16 }}>{starEmojis[result.stars] || '🎯'}</div>
        <h2 style={{ fontSize: fs(22), fontWeight: 800, color: C.text, marginBottom: 8 }}>
          {t.tkaSessionDone}
        </h2>
        <div style={{ fontSize: fs(14), color: C.textSub, marginBottom: 24 }}>
          {result.correctItems} / {result.totalItems} benar · {result.scorePct.toFixed(1)}%
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => router.push(`/tka/practice/${setId}`)}
            style={{
              background: C.surface2,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '10px 20px',
              fontSize: fs(13),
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
              fontSize: fs(13),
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

  if (!item) return null;

  const isMulti = item.itemType === 'multi';
  const isTf = item.itemType === 'tf_multi';
  const isText = item.itemType === 'short_text' || item.itemType === 'numeric';

  return (
    <div
      style={{
        padding: bp.isMobile ? '12px 10px' : '32px 32px',
        maxWidth: bp.isDesktop ? 1100 : 800,
        margin: '0 auto',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Header: progress + timer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <button
          onClick={() => router.back()}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSub, fontSize: fs(13) }}
        >
          ✕
        </button>
        <div style={{ flex: 1, height: 6, background: C.border, borderRadius: 3, overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              background: '#6366f1',
              borderRadius: 3,
              transition: 'width 0.3s',
            }}
          />
        </div>
        <div style={{ fontSize: fs(12), color: C.textSub, flexShrink: 0 }}>
          {currentIdx + 1}/{items.length}
        </div>
        <div
          style={{
            fontSize: fs(13),
            fontWeight: 700,
            color: timeLeft <= 10 ? '#dc2626' : C.text,
            minWidth: 36,
            textAlign: 'right',
          }}
        >
          {timeLeft}s
        </div>
      </div>

      {/* Set name */}
      <div style={{ fontSize: fs(11), color: C.textSub, marginBottom: 10, fontWeight: 600 }}>
        {setName} · Soal {currentIdx + 1}
      </div>

      {/* Stem */}
      <div
        style={{
          background: C.surface2,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: '16px 20px',
          marginBottom: 16,
        }}
      >
        <span dangerouslySetInnerHTML={{ __html: item.stemHtml }} style={{ fontSize: fs(15), color: C.text, lineHeight: 1.7 }} />
      </div>

      {/* Answer options */}
      {!isText && !isTf && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
            gap: 8,
            marginBottom: 16,
          }}
        >
          {item.options.map((opt) => {
            const selected = isMulti
              ? Array.isArray(selectedAnswer) && (selectedAnswer as string[]).includes(opt.key)
              : selectedAnswer === opt.key;
            let bg = C.surface2;
            let border = C.border;
            let textColor = C.text;

            if (phase === 'feedback' && feedback) {
              const correctAns = feedback.correctAnswer;
              const isCorrectOpt = Array.isArray(correctAns)
                ? (correctAns as string[]).includes(opt.key)
                : correctAns === opt.key;
              if (isCorrectOpt) {
                bg = '#ecfdf5'; border = '#6ee7b7'; textColor = '#059669';
              } else if (selected) {
                bg = '#fef2f2'; border = '#fca5a5'; textColor = '#dc2626';
              }
            } else if (selected) {
              bg = '#ede9fe'; border = '#a78bfa';
            }

            return (
              <button
                key={opt.key}
                disabled={phase === 'feedback'}
                onClick={() => {
                  if (isMulti) {
                    const prev = Array.isArray(selectedAnswer) ? (selectedAnswer as string[]) : [];
                    if (prev.includes(opt.key)) {
                      setSelectedAnswer(prev.filter((k) => k !== opt.key));
                    } else {
                      setSelectedAnswer([...prev, opt.key]);
                    }
                  } else {
                    setSelectedAnswer(opt.key);
                  }
                }}
                style={{
                  background: bg,
                  border: `2px solid ${border}`,
                  borderRadius: 12,
                  padding: '10px 12px',
                  minHeight: 46,
                  cursor: phase === 'feedback' ? 'default' : 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'center',
                }}
              >
                <span style={{ fontWeight: 700, color: textColor, flexShrink: 0, fontSize: fs(14) }}>
                  {opt.key}.
                </span>
                <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ fontSize: fs(14), color: textColor, lineHeight: 1.5 }} />
              </button>
            );
          })}
        </div>
      )}

      {/* Text/numeric input */}
      {isText && (
        <input
          type={item.itemType === 'numeric' ? 'number' : 'text'}
          value={typeof selectedAnswer === 'string' || typeof selectedAnswer === 'number' ? String(selectedAnswer) : ''}
          onChange={(e) => setSelectedAnswer(e.target.value)}
          disabled={phase === 'feedback'}
          placeholder={t.typePlaceholder}
          style={{
            width: '100%',
            border: `1.5px solid ${C.border}`,
            borderRadius: 10,
            padding: '12px 16px',
            fontSize: fs(15),
            color: C.text,
            background: C.surface2,
            marginBottom: 16,
            boxSizing: 'border-box',
          }}
        />
      )}

      {/* TF multi */}
      {isTf && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          {item.options.map((opt, oi) => {
            const ans = typeof selectedAnswer === 'object' && selectedAnswer !== null
              ? (selectedAnswer as Record<string, boolean>)[String(oi + 1)]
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
                <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ flex: 1, fontSize: fs(14), color: C.text }} />
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['true', 'false'] as const).map((val) => {
                    const isVal = val === 'true';
                    const sel = ans === isVal;
                    return (
                      <button
                        key={val}
                        disabled={phase === 'feedback'}
                        onClick={() => {
                          const prev = typeof selectedAnswer === 'object' && selectedAnswer !== null
                            ? { ...(selectedAnswer as Record<string, boolean>) }
                            : {};
                          setSelectedAnswer({ ...prev, [String(oi + 1)]: isVal });
                        }}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 6,
                          border: `1.5px solid ${sel ? '#6366f1' : C.border}`,
                          background: sel ? '#ede9fe' : C.surface,
                          color: sel ? '#6366f1' : C.textSub,
                          fontWeight: 700,
                          fontSize: fs(12),
                          cursor: phase === 'feedback' ? 'default' : 'pointer',
                        }}
                      >
                        {isVal ? 'B' : 'S'}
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
      {phase === 'feedback' && feedback && (
        <div
          style={{
            background: feedback.isCorrect ? '#ecfdf5' : '#fef2f2',
            border: `1.5px solid ${feedback.isCorrect ? '#6ee7b7' : '#fca5a5'}`,
            borderRadius: 12,
            padding: '14px 16px',
            marginBottom: 16,
          }}
        >
          <div style={{ fontSize: fs(15), fontWeight: 800, color: feedback.isCorrect ? '#059669' : '#dc2626', marginBottom: 4 }}>
            {feedback.isCorrect ? t.tkaCorrect : t.tkaWrong}
          </div>
          {!feedback.isCorrect && (() => {
            // Resolve the correct answer key to display text
            const ca = feedback.correctAnswer;
            let displayKey = '';
            if (typeof ca === 'string') displayKey = ca;
            else if (typeof ca === 'number') displayKey = String.fromCharCode(65 + ca);
            else if (ca && typeof ca === 'object' && 'index' in (ca as Record<string,unknown>)) {
              displayKey = String.fromCharCode(65 + (ca as {index:number}).index);
            }
            const correctOpt = displayKey
              ? item.options.find((o) => o.key.toUpperCase() === displayKey.toUpperCase())
              : null;
            return (
              <div style={{ fontSize: fs(13), color: C.text, marginBottom: 6 }}>
                Jawaban benar:{' '}
                <strong>{displayKey}</strong>
                {correctOpt?.textHtml && (
                  <span>
                    {'. '}
                    <span dangerouslySetInnerHTML={{ __html: correctOpt.textHtml }} />
                  </span>
                )}
              </div>
            );
          })()}
          {feedback.steps.length > 0 && (
            <>
              <button
                onClick={() => setShowSteps((s) => !s)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#6366f1',
                  fontSize: fs(12),
                  fontWeight: 600,
                  padding: 0,
                }}
              >
                {showSteps ? '▲ Sembunyikan pembahasan' : '▼ Lihat pembahasan'}
              </button>
              {showSteps && (
                <div style={{ marginTop: 10 }}>
                  {feedback.steps.map((s, si) => {
                    const text = typeof s === 'string' ? s : (s.html || s.content || s.step || '');
                    return (
                      <div key={si} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: fs(11), fontWeight: 700, color: C.textSub, flexShrink: 0, minWidth: 20 }}>
                          {si + 1}.
                        </span>
                        <span dangerouslySetInnerHTML={{ __html: text }} style={{ fontSize: fs(13), color: C.text, lineHeight: 1.6 }} />
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Submit / Next button */}
      {phase === 'quiz' && (
        <button
          onClick={handleSubmit}
          disabled={submitting || selectedAnswer === null}
          style={{
            width: '100%',
            background: selectedAnswer === null ? C.surface2 : '#6366f1',
            color: selectedAnswer === null ? C.textSub : '#fff',
            border: 'none',
            borderRadius: 12,
            padding: '14px',
            fontSize: fs(15),
            fontWeight: 700,
            cursor: selectedAnswer === null ? 'default' : 'pointer',
          }}
        >
          {t.tkaSubmit}
        </button>
      )}
      {phase === 'feedback' && (
        <button
          onClick={handleNext}
          style={{
            width: '100%',
            background: '#6366f1',
            color: '#fff',
            border: 'none',
            borderRadius: 12,
            padding: '14px',
            fontSize: fs(15),
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {currentIdx + 1 < items.length ? 'Soal Berikutnya →' : 'Selesai'}
        </button>
      )}
    </div>
  );
}

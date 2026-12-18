'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useHeaderNote } from '@/lib/header-note';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { isAnswered } from '@/lib/tka/core';

interface ClientItem {
  id: string;
  itemType: 'mc' | 'multi' | 'tf_multi' | 'numeric' | 'short_text';
  stemHtml: string;
  options: { key: string; textHtml: string }[];
  estSeconds: number;
  /** Short question code (shown small, so a report can name the exact question) */
  code?: string;
}

export interface TryoutRunnerProps {
  /** POST endpoint that starts or resumes the session */
  startUrl: string;
  /** Where "back" buttons lead after finishing */
  backHref: string;
  /** Review page for a finished session */
  reviewHref: (sessionId: string) => string;
}

export default function TryoutRunner({ startUrl, backHref, reviewHref }: TryoutRunnerProps) {
  const { C, t, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState('');
  const [items, setItems] = useState<ClientItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [saved, setSaved] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState<{ stars: number; scorePct: number; correctItems: number; totalItems: number; sessionId: string } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Latest answers for the countdown, which would otherwise submit the ones from when it started
  const answersRef = useRef<Record<string, unknown>>({});
  const unsaved = useRef(new Map<string, unknown>());
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const started = useRef(false);
  const autoSubmitted = useRef(false);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // prevent double-submit from timer
  const submitted = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const res = await fetch(startUrl, { method: 'POST' });
        if (!res.ok) {
          const err = await res.json() as { error: string };
          alert(err.error);
          router.back();
          return;
        }
        const data = await res.json() as {
          sessionId: string;
          items: ClientItem[];
          answers: Record<string, unknown>;
          deadline: string;
        };
        setSessionId(data.sessionId);
        setItems(data.items);
        answersRef.current = data.answers ?? {};
        setAnswers(answersRef.current);
        const dl = new Date(data.deadline);
        setDeadline(dl);
        setTimeLeft(Math.max(0, Math.round((dl.getTime() - Date.now()) / 1000)));
      } catch (e) {
        console.error(e);
        router.back();
      } finally {
        setLoading(false);
      }
    })();
  }, [startUrl]);

  const sendAnswer = useCallback(async (itemId: string, answer: unknown) => {
    try {
      const res = await fetch(`/api/tka/tryouts/${sessionId}/answers`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, answer }),
        keepalive: true, // still goes out when the page is being closed
      });
      if (res.ok) return;
    } catch {
      // handled below
    }
    // Try again with the next save, unless the student has changed this answer since
    if (!unsaved.current.has(itemId)) unsaved.current.set(itemId, answer);
  }, [sessionId]);

  const takeUnsaved = () => {
    const batch = [...unsaved.current];
    unsaved.current.clear();
    return batch;
  };

  const setAnswer = useCallback((itemId: string, answer: unknown) => {
    answersRef.current = { ...answersRef.current, [itemId]: answer };
    setAnswers(answersRef.current);
    if (!sessionId) return;
    unsaved.current.set(itemId, answer);
    setSaved(false);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      // One batch after another, so an older answer never lands after a newer one
      saveQueue.current = saveQueue.current.then(async () => {
        await Promise.all(takeUnsaved().map(([id, a]) => sendAnswer(id, a)));
        setSaved(unsaved.current.size === 0);
      });
    }, 400);
  }, [sessionId, sendAnswer]);

  // Leaving the page within the save delay must not drop the last answer
  useEffect(() => {
    if (!sessionId) return;
    const saveNow = () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (submitted.current) return;
      takeUnsaved().forEach(([id, a]) => void sendAnswer(id, a));
    };
    window.addEventListener('pagehide', saveNow);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      saveNow();
    };
  }, [sessionId, sendAnswer]);

  const handleSubmit = useCallback(async () => {
    if (!sessionId || submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/tka/tryouts/${sessionId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: answersRef.current }),
      });
      if (!res.ok) {
        submitted.current = false;
        setSubmitError(res.status === 404 ? tx.sessionExpired : tx.submitFailed);
        return;
      }
      const data = await res.json() as { stars: number; scorePct: number; correctItems: number; totalItems: number; sessionId: string };
      setResult(data);
    } catch {
      submitted.current = false;
      setSubmitError(tx.submitFailed);
    } finally {
      setSubmitting(false);
      setShowConfirm(false);
    }
  }, [sessionId, tx]);

  // Countdown timer
  useEffect(() => {
    if (!deadline) return;
    const tid = setInterval(() => {
      const left = Math.max(0, Math.round((deadline.getTime() - Date.now()) / 1000));
      setTimeLeft(left);
      // Only once: after a failed attempt the student sends it again with the button
      if (left === 0 && !submitted.current && !autoSubmitted.current) {
        autoSubmitted.current = true;
        handleSubmit();
      }
    }, 1000);
    return () => clearInterval(tid);
  }, [deadline, handleSubmit]);

  const scrollToItem = (id: string) => {
    itemRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  const answeredCount = Object.values(answers).filter(isAnswered).length;
  useHeaderNote(!loading && !result ? `${answeredCount}/${items.length} ${tx.answered}` : null);

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(16) }}>
        {t.loading}
      </div>
    );
  }

  if (result) {
    const pct = result.scorePct;
    const wrongCount = result.totalItems - result.correctItems;
    return (
      <div style={{ padding: bp.isMobile ? '24px 16px' : '48px 32px', maxWidth: 520, margin: '0 auto' }}>
        {/* Stars */}
        <div style={{ textAlign: 'center', fontSize: 48, marginBottom: 12 }}>
          {['', '⭐', '⭐⭐', '⭐⭐⭐'][result.stars] || '🎯'}
        </div>
        <h2 style={{ textAlign: 'center', fontSize: fs(24), fontWeight: 900, color: C.text, marginBottom: 4 }}>
          {t.tkaSessionDone}
        </h2>
        <p style={{ textAlign: 'center', fontSize: fs(15), color: C.textSub, marginBottom: 24 }}>
          {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}
        </p>

        {/* Score card */}
        <div
          style={{
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            borderRadius: 20,
            padding: '28px 24px',
            color: '#fff',
            marginBottom: 20,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: fs(48), fontWeight: 900, lineHeight: 1 }}>
            {pct.toFixed(1)}<span style={{ fontSize: fs(24), opacity: 0.8 }}>%</span>
          </div>
          <div style={{ marginTop: 16, height: 10, background: 'rgba(255,255,255,0.2)', borderRadius: 5, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: '#6ee7b7', borderRadius: 5 }} />
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 24 }}>
          {[
            { label: tx.correct, value: result.correctItems, color: C.green, bg: C.greenLight, border: '#6ee7b7' },
            { label: tx.wrong, value: wrongCount,          color: C.red, bg: C.redLight, border: '#fca5a5' },
            { label: tx.total, value: result.totalItems,   color: C.text,   bg: C.surface2, border: C.border },
          ].map(({ label, value, color, bg, border }) => (
            <div
              key={label}
              style={{
                background: bg,
                border: `1.5px solid ${border}`,
                borderRadius: 14,
                padding: '14px 10px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: fs(28), fontWeight: 900, color }}>{value}</div>
              <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 2 }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => router.push(backHref)}
            style={{
              flex: 1,
              background: C.surface2,
              border: `1px solid ${C.border}`,
              borderRadius: 12,
              padding: '12px',
              fontSize: fs(15),
              fontWeight: 600,
              color: C.text,
              cursor: 'pointer',
            }}
          >
            {tx.back}
          </button>
          <button
            onClick={() => router.push(reviewHref(result.sessionId))}
            style={{
              flex: 2,
              background: '#6366f1',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              padding: '12px',
              fontSize: fs(15),
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {t.tkaViewReview}
          </button>
        </div>
      </div>
    );
  }

  return (
    // On mobile the top bar takes 56px
    <div style={{ display: 'flex', height: bp.isMobile ? 'calc(100dvh - 56px)' : '100vh', overflow: 'hidden' }}>

      {/* Sidebar: question navigator */}
      {!bp.isMobile && (
        <div
          style={{
            width: 160,
            borderRight: `1px solid ${C.border}`,
            padding: '16px 10px',
            overflowY: 'auto',
            flexShrink: 0,
            background: C.surface2,
          }}
        >
          <div style={{ fontSize: fs(13), fontWeight: 700, color: C.textSub, marginBottom: 10 }}>
            {tx.questions} ({answeredCount}/{items.length})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {items.map((it, idx) => {
              const ans = answers[it.id];
              const filled = isAnswered(ans);
              return (
                <button
                  key={it.id}
                  onClick={() => scrollToItem(it.id)}
                  style={{
                    width: 28, height: 28,
                    borderRadius: 6,
                    border: `1px solid ${C.border}`,
                    background: filled ? C.greenLight : C.surface,
                    color: filled ? C.green : C.textSub,
                    fontSize: fs(13),
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main scrollable area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: bp.isMobile ? '12px 10px' : '20px 24px' }}>

        {/* Sticky header */}
        <div
          style={{
            position: 'sticky', top: 0, zIndex: 10,
            background: C.surface,
            borderBottom: `1px solid ${C.border}`,
            padding: '10px 0',
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          {/* Mobile navigator strip */}
          {bp.isMobile && (
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', flex: 1 }}>
              {items.map((it, idx) => {
                const ans = answers[it.id];
                const filled = isAnswered(ans);
                return (
                  <button
                    key={it.id}
                    onClick={() => scrollToItem(it.id)}
                    style={{
                      width: 28, height: 28, borderRadius: 6, flexShrink: 0,
                      border: `1px solid ${C.border}`,
                      background: filled ? C.greenLight : C.surface2,
                      color: filled ? C.green : C.textSub,
                      fontSize: fs(13), fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          )}

          {/* Timer */}
          <div
            style={{
              fontSize: fs(17),
              fontWeight: 800,
              color: timeLeft < 300 ? C.red : C.text,
              flexShrink: 0,
            }}
          >
            ⏱ {formatTime(timeLeft)}
          </div>

          {!bp.isMobile && (
            <div style={{ flex: 1, fontSize: fs(14), color: C.textSub }}>
              {answeredCount}/{items.length} {tx.answered} · {saved ? `✓ ${tx.saved}` : tx.saving}
            </div>
          )}

          <button
            onClick={() => setShowConfirm(true)}
            style={{
              background: '#6366f1', color: '#fff', border: 'none',
              borderRadius: 8, padding: '8px 16px',
              fontSize: fs(15), fontWeight: 700, cursor: 'pointer', flexShrink: 0,
            }}
          >
            {t.tkaSubmit}
          </button>
        </div>

        {/* All questions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {items.map((item, idx) => {
            const ans = answers[item.id];
            const isTf = item.itemType === 'tf_multi';
            const isText = item.itemType === 'short_text' || item.itemType === 'numeric';
            const isMulti = item.itemType === 'multi';

            return (
              <div
                key={item.id}
                ref={(el) => { itemRefs.current[item.id] = el; }}
                style={{
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  borderRadius: 14,
                  padding: '20px',
                  scrollMarginTop: 70,
                }}
              >
                <div style={{ fontSize: fs(13), fontWeight: 700, color: C.textSub, marginBottom: 8 }}>
                  {tx.questionNo(idx + 1)}
                  {item.code && (
                    <span style={{ marginLeft: 8, fontWeight: 500, fontSize: fs(11), opacity: 0.7 }}>{item.code}</span>
                  )}
                </div>

                <span
                  dangerouslySetInnerHTML={{ __html: item.stemHtml }}
                  style={{ fontSize: fs(17), color: C.text, lineHeight: 1.7, display: 'block', marginBottom: 16 }}
                />

                {/* MC / multi */}
                {!isTf && !isText && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {item.options.map((opt) => {
                      const sel = isMulti
                        ? Array.isArray(ans) && (ans as string[]).includes(opt.key)
                        : ans === opt.key;
                      return (
                        <button
                          key={opt.key}
                          onClick={() => {
                            if (isMulti) {
                              const prev = Array.isArray(ans) ? (ans as string[]) : [];
                              setAnswer(item.id, sel ? prev.filter((k) => k !== opt.key) : [...prev, opt.key]);
                            } else {
                              setAnswer(item.id, opt.key);
                            }
                          }}
                          style={{
                            background: sel ? C.brandLight : C.surface,
                            border: `1.5px solid ${sel ? '#a78bfa' : C.border}`,
                            borderRadius: 10,
                            padding: '12px 16px',
                            cursor: 'pointer',
                            textAlign: 'left',
                            display: 'flex',
                            gap: 10,
                            alignItems: 'flex-start',
                          }}
                        >
                          <span style={{ fontWeight: 700, color: sel ? '#6366f1' : C.textSub, flexShrink: 0 }}>
                            {opt.key}.
                          </span>
                          <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ fontSize: fs(16), color: C.text }} />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* TF multi — Benar/Salah per pernyataan */}
                {isTf && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {item.options.map((opt, oi) => {
                      const tfAns = typeof ans === 'object' && ans !== null
                        ? (ans as Record<string, boolean>)[String(oi + 1)]
                        : undefined;
                      return (
                        <div
                          key={opt.key}
                          style={{
                            background: C.surface,
                            border: `1px solid ${C.border}`,
                            borderRadius: 10,
                            padding: '12px 14px',
                            display: 'flex',
                            gap: 10,
                            alignItems: 'center',
                          }}
                        >
                          <span
                            dangerouslySetInnerHTML={{ __html: opt.textHtml }}
                            style={{ flex: 1, fontSize: fs(16), color: C.text }}
                          />
                          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                            {(['true', 'false'] as const).map((val) => {
                              const isVal = val === 'true';
                              const sel = tfAns === isVal;
                              return (
                                <button
                                  key={val}
                                  onClick={() => {
                                    const prev = typeof ans === 'object' && ans !== null
                                      ? { ...(ans as Record<string, boolean>) }
                                      : {};
                                    setAnswer(item.id, { ...prev, [String(oi + 1)]: isVal });
                                  }}
                                  style={{
                                    padding: '5px 12px',
                                    borderRadius: 6,
                                    border: `1.5px solid ${sel ? '#6366f1' : C.border}`,
                                    background: sel ? C.brandLight : C.surface2,
                                    color: sel ? '#6366f1' : C.textSub,
                                    fontWeight: 700,
                                    fontSize: fs(14),
                                    cursor: 'pointer',
                                  }}
                                >
                                  {isVal ? tx.trueLabel : tx.falseLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Text / numeric */}
                {isText && (
                  <input
                    type={item.itemType === 'numeric' ? 'number' : 'text'}
                    value={typeof ans === 'string' || typeof ans === 'number' ? String(ans) : ''}
                    onChange={(e) => setAnswer(item.id, e.target.value)}
                    placeholder={t.typePlaceholder}
                    style={{
                      width: '100%',
                      border: `1.5px solid ${C.border}`,
                      borderRadius: 10,
                      padding: '12px 16px',
                      fontSize: fs(17),
                      color: C.text,
                      background: C.surface,
                      boxSizing: 'border-box',
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom submit */}
        <div style={{ marginTop: 32, marginBottom: 24, textAlign: 'center' }}>
          <button
            onClick={() => setShowConfirm(true)}
            style={{
              background: '#6366f1', color: '#fff', border: 'none',
              borderRadius: 10, padding: '14px 40px',
              fontSize: fs(17), fontWeight: 700, cursor: 'pointer',
            }}
          >
            {t.tkaSubmit}
          </button>
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          style={{
            position: 'fixed', left: 16, right: 16, bottom: 'calc(20px + env(safe-area-inset-bottom))', zIndex: 900,
            maxWidth: 520, margin: '0 auto',
            background: `linear-gradient(${C.redLight}, ${C.redLight}), ${C.surface}`, color: C.red, border: `1px solid ${C.red}`,
            borderRadius: 10, padding: '12px 16px',
            fontSize: fs(15), lineHeight: 1.45,
          }}
        >
          {submitError}
        </div>
      )}

      {/* Confirm submit modal */}
      {showConfirm && (
        <div
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setShowConfirm(false)}
        >
          <div
            style={{
              background: C.surface, borderRadius: 16, padding: 28,
              maxWidth: 360, width: '90%', textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: fs(20), fontWeight: 800, color: C.text, marginBottom: 10 }}>
              {tx.submitTitle}
            </div>
            <div style={{ fontSize: fs(15), color: C.textSub, marginBottom: 20 }}>
              {tx.submitDesc(answeredCount, items.length)}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setShowConfirm(false)}
                style={{
                  flex: 1, background: C.surface2, border: `1px solid ${C.border}`,
                  borderRadius: 10, padding: '10px', fontSize: fs(15), color: C.text, cursor: 'pointer',
                }}
              >
                {t.cancel}
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                style={{
                  flex: 1, background: '#6366f1', color: '#fff', border: 'none',
                  borderRadius: 10, padding: '10px', fontSize: fs(15), fontWeight: 700, cursor: 'pointer',
                }}
              >
                {submitting ? '...' : tx.submitYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

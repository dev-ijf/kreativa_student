'use client';

import React, { useState, useEffect, useCallback, use, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';

interface ClientItem {
  id: string;
  itemType: 'mc' | 'multi' | 'tf_multi' | 'numeric' | 'short_text';
  stemHtml: string;
  options: { key: string; textHtml: string }[];
  estSeconds: number;
}

export default function TkaTryoutPage({ params }: { params: Promise<{ scheduleId: string }> }) {
  const { scheduleId } = use(params);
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
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState<{ stars: number; scorePct: number; correctItems: number; totalItems: number; sessionId: string } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // prevent double-submit from timer
  const submitted = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/tka/tryouts/${scheduleId}/start`, { method: 'POST' });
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
        setAnswers(data.answers ?? {});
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
  }, [scheduleId]);

  // Countdown timer
  useEffect(() => {
    if (!deadline) return;
    const tid = setInterval(() => {
      const left = Math.max(0, Math.round((deadline.getTime() - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0 && !submitted.current) handleSubmit();
    }, 1000);
    return () => clearInterval(tid);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);

  const autosave = useCallback(async (itemId: string, answer: unknown) => {
    if (!sessionId) return;
    setSaved(false);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await fetch(`/api/tka/tryouts/${sessionId}/answers`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId, answer }),
        });
        setSaved(true);
      } catch {
        // silent
      }
    }, 400);
  }, [sessionId]);

  const setAnswer = useCallback((itemId: string, answer: unknown) => {
    setAnswers((prev) => ({ ...prev, [itemId]: answer }));
    autosave(itemId, answer);
  }, [autosave]);

  const handleSubmit = useCallback(async () => {
    if (!sessionId || submitting || submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tka/tryouts/${sessionId}/submit`, { method: 'POST' });
      const data = await res.json() as { stars: number; scorePct: number; correctItems: number; totalItems: number; sessionId: string };
      setResult(data);
    } catch (e) {
      console.error(e);
      submitted.current = false;
    } finally {
      setSubmitting(false);
      setShowConfirm(false);
    }
  }, [sessionId, submitting]);

  const scrollToItem = (id: string) => {
    itemRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  const answeredCount = Object.values(answers).filter((a) => {
    if (a === null || a === undefined) return false;
    if (Array.isArray(a)) return a.length > 0;
    if (typeof a === 'object') return Object.keys(a as object).length > 0;
    return true;
  }).length;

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
            onClick={() => router.push('/tka')}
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
            onClick={() => router.push(`/tka/tryout/${scheduleId}/review?session=${result.sessionId}`)}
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
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>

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
              const isAnswered = ans !== null && ans !== undefined
                && !(Array.isArray(ans) && (ans as unknown[]).length === 0)
                && !(typeof ans === 'object' && !Array.isArray(ans) && Object.keys(ans as object).length === 0);
              return (
                <button
                  key={it.id}
                  onClick={() => scrollToItem(it.id)}
                  style={{
                    width: 28, height: 28,
                    borderRadius: 6,
                    border: `1px solid ${C.border}`,
                    background: isAnswered ? C.greenLight : C.surface,
                    color: isAnswered ? C.green : C.textSub,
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
                const isAnswered = ans !== null && ans !== undefined
                  && !(Array.isArray(ans) && (ans as unknown[]).length === 0)
                  && !(typeof ans === 'object' && !Array.isArray(ans) && Object.keys(ans as object).length === 0);
                return (
                  <button
                    key={it.id}
                    onClick={() => scrollToItem(it.id)}
                    style={{
                      width: 28, height: 28, borderRadius: 6, flexShrink: 0,
                      border: `1px solid ${C.border}`,
                      background: isAnswered ? C.greenLight : C.surface2,
                      color: isAnswered ? C.green : C.textSub,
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

'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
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
}

type Phase = 'loading' | 'quiz' | 'done';

export default function TkaDiagnosticPage() {
  const { C, t, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>('loading');
  const [sessionId, setSessionId] = useState('');
  const [items, setItems] = useState<ClientItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const started = useRef(false);
  // Saves go out one after another, so an older answer never lands after a newer one
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [result, setResult] = useState<{
    scorePct: number;
    correctItems: number;
    totalItems: number;
    weakestGroups: { id: number; name: string }[];
  } | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const res = await fetch('/api/tka/diagnostic/start', { method: 'POST' });
        if (!res.ok) {
          const err = await res.json() as { error: string };
          alert(err.error);
          router.back();
          return;
        }
        const data = await res.json() as { sessionId: string; items: ClientItem[]; answers?: Record<string, unknown> };
        const saved = data.answers ?? {};
        setSessionId(data.sessionId);
        setItems(data.items);
        setAnswers(saved);
        // A resumed test opens at the first question still to be answered
        const next = data.items.findIndex((i) => !isAnswered(saved[i.id]));
        setCurrentIdx(next === -1 ? data.items.length - 1 : next);
        setPhase('quiz');
      } catch {
        router.back();
      }
    })();
  }, []);

  const setAnswer = useCallback((itemId: string, answer: unknown) => {
    setAnswers((prev) => ({ ...prev, [itemId]: answer }));
    // Autosave
    if (!sessionId) return;
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        await fetch('/api/tka/diagnostic/answer', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, itemId, answer }),
          keepalive: true, // still goes out when the page is being closed
        });
      } catch {
        // Submitting sends every answer again, so a failed save loses nothing
      }
    });
  }, [sessionId]);

  const handleSubmit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/tka/diagnostic/end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, answers }),
      });
      if (!res.ok) {
        setSubmitError(res.status === 404 ? tx.sessionExpired : tx.submitFailed);
        return;
      }
      const data = await res.json() as typeof result;
      setResult(data);
      setPhase('done');
    } catch {
      setSubmitError(tx.submitFailed);
    } finally {
      setSubmitting(false);
    }
  }, [sessionId, submitting, answers, tx]);

  const item = items[currentIdx];
  const answeredCount = Object.values(answers).filter(isAnswered).length;

  if (phase === 'loading') {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(16) }}>
        {t.loading}
      </div>
    );
  }

  if (phase === 'done' && result) {
    return (
      <div style={{ padding: 32, maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🧪</div>
        <h2 style={{ fontSize: fs(24), fontWeight: 800, color: C.text, marginBottom: 8 }}>
          {tx.diagnosticDone}
        </h2>
        <div style={{ fontSize: fs(16), color: C.textSub, marginBottom: 20 }}>
          {result.correctItems}/{result.totalItems} {tx.correctCount} · {result.scorePct.toFixed(1)}%
        </div>
        {result.weakestGroups.length > 0 && (
          <div
            style={{
              background: C.amberLight,
              border: '1.5px solid #fde68a',
              borderRadius: 12,
              padding: '14px 16px',
              marginBottom: 20,
              textAlign: 'left',
            }}
          >
            <div style={{ fontSize: fs(15), fontWeight: 700, color: C.amber, marginBottom: 8 }}>
              {t.tkaWeakSkills}:
            </div>
            {result.weakestGroups.map((g) => (
              <div key={g.id} style={{ fontSize: fs(15), color: C.text, marginBottom: 4 }}>
                • {g.name}
              </div>
            ))}
          </div>
        )}
        <button
          onClick={() => router.push('/tka')}
          style={{
            background: '#6366f1',
            color: '#fff',
            border: 'none',
            borderRadius: 10,
            padding: '12px 24px',
            fontSize: fs(16),
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {tx.backToMap}
        </button>
      </div>
    );
  }

  if (!item) return null;

  return (
    <div style={{ padding: bp.isMobile ? '12px 10px 24px' : '24px 24px', maxWidth: 680, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: fs(22), fontWeight: 800, color: C.text, margin: '0 0 4px' }}>
          {t.tkaDiagnostic}
        </h1>
        <div style={{ fontSize: fs(14), color: C.textSub }}>
          {tx.questionOf(currentIdx + 1, items.length)} · {answeredCount} {tx.answered}
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height: 4, background: C.border, borderRadius: 2, marginBottom: 20, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${((currentIdx + 1) / items.length) * 100}%`,
            background: '#6366f1',
            borderRadius: 2,
            transition: 'width 0.3s',
          }}
        />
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
        <span dangerouslySetInnerHTML={{ __html: item.stemHtml }} style={{ fontSize: fs(17), color: C.text, lineHeight: 1.7 }} />
      </div>

      {/* Options */}
      {(item.itemType === 'mc' || item.itemType === 'multi') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          {item.options.map((opt) => {
            const sel = item.itemType === 'multi'
              ? Array.isArray(answers[item.id]) && (answers[item.id] as string[]).includes(opt.key)
              : answers[item.id] === opt.key;
            return (
              <button
                key={opt.key}
                onClick={() => {
                  if (item.itemType === 'multi') {
                    const prev = Array.isArray(answers[item.id]) ? (answers[item.id] as string[]) : [];
                    const next = sel ? prev.filter((k) => k !== opt.key) : [...prev, opt.key];
                    setAnswer(item.id, next);
                  } else {
                    setAnswer(item.id, opt.key);
                  }
                }}
                style={{
                  background: sel ? C.brandLight : C.surface2,
                  border: `1.5px solid ${sel ? '#a78bfa' : C.border}`,
                  borderRadius: 10,
                  padding: '12px 16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  gap: 10,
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

      {(item.itemType === 'short_text' || item.itemType === 'numeric') && (
        <input
          type={item.itemType === 'numeric' ? 'number' : 'text'}
          value={typeof answers[item.id] === 'string' || typeof answers[item.id] === 'number' ? String(answers[item.id]) : ''}
          onChange={(e) => setAnswer(item.id, e.target.value)}
          placeholder={t.typePlaceholder}
          style={{
            width: '100%',
            border: `1.5px solid ${C.border}`,
            borderRadius: 10,
            padding: '12px 16px',
            fontSize: fs(17),
            color: C.text,
            background: C.surface2,
            marginBottom: 16,
            boxSizing: 'border-box',
          }}
        />
      )}

      {/* Nav */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button
          disabled={currentIdx === 0}
          onClick={() => setCurrentIdx((i) => i - 1)}
          style={{
            flex: 1,
            background: C.surface2,
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            padding: '10px',
            fontSize: fs(15),
            color: C.textSub,
            cursor: currentIdx === 0 ? 'default' : 'pointer',
          }}
        >
          ← {tx.previous}
        </button>
        {currentIdx < items.length - 1 ? (
          <button
            onClick={() => setCurrentIdx((i) => i + 1)}
            style={{
              flex: 1,
              background: '#6366f1',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              padding: '10px',
              fontSize: fs(15),
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {tx.next} →
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            style={{
              flex: 1,
              background: '#059669',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              padding: '10px',
              fontSize: fs(15),
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {submitting ? '...' : tx.finishAndSubmit}
          </button>
        )}
      </div>

      {submitError && (
        <div
          role="alert"
          style={{
            background: C.redLight,
            color: C.red,
            borderRadius: 10,
            padding: '12px 16px',
            marginBottom: 16,
            fontSize: fs(15),
            lineHeight: 1.45,
          }}
        >
          {submitError}
        </div>
      )}

      {/* Quick submit button when all answered */}
      {answeredCount >= items.length && currentIdx < items.length - 1 && (
        <button
          onClick={handleSubmit}
          disabled={submitting}
          style={{
            width: '100%',
            background: '#059669',
            color: '#fff',
            border: 'none',
            borderRadius: 10,
            padding: '12px',
            fontSize: fs(16),
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {tx.allAnsweredSubmit}
        </button>
      )}
    </div>
  );
}

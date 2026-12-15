'use client';

import React, { useState, useEffect, useCallback, use, useRef } from 'react';
import { useRouter } from 'next/navigation';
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
  const bp = useBreakpoint();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState('');
  const [items, setItems] = useState<ClientItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [saved, setSaved] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState<{ stars: number; scorePct: number; correctItems: number; totalItems: number; sessionId: string } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      if (left === 0) handleSubmit();
    }, 1000);
    return () => clearInterval(tid);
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
    if (!sessionId || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tka/tryouts/${sessionId}/submit`, { method: 'POST' });
      const data = await res.json() as { stars: number; scorePct: number; correctItems: number; totalItems: number; sessionId: string };
      setResult(data);
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
      setShowConfirm(false);
    }
  }, [sessionId, submitting]);

  const item = items[currentIdx];
  const answeredCount = Object.values(answers).filter((a) => a !== null && a !== undefined).length;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(14) }}>
        {t.loading}
      </div>
    );
  }

  if (result) {
    return (
      <div style={{ padding: 32, maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>
          {['', '⭐', '⭐⭐', '⭐⭐⭐'][result.stars] || '🎯'}
        </div>
        <h2 style={{ fontSize: fs(20), fontWeight: 800, color: C.text, marginBottom: 8 }}>
          {t.tkaSessionDone}
        </h2>
        <div style={{ fontSize: fs(14), color: C.textSub, marginBottom: 24 }}>
          {result.correctItems} / {result.totalItems} benar · {result.scorePct.toFixed(1)}%
        </div>
        <button
          onClick={() => router.push(`/tka/tryout/${scheduleId}/review?session=${result.sessionId}`)}
          style={{
            background: '#6366f1',
            color: '#fff',
            border: 'none',
            borderRadius: 10,
            padding: '12px 24px',
            fontSize: fs(14),
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {t.tkaViewReview}
        </button>
      </div>
    );
  }

  if (!item) return null;

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Left panel: question navigator */}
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
          <div style={{ fontSize: fs(11), fontWeight: 700, color: C.textSub, marginBottom: 10 }}>
            Soal ({answeredCount}/{items.length})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {items.map((it, idx) => {
              const isAnswered = answers[it.id] !== undefined && answers[it.id] !== null;
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={it.id}
                  onClick={() => setCurrentIdx(idx)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    border: isCurrent ? '2px solid #6366f1' : `1px solid ${C.border}`,
                    background: isCurrent ? '#6366f1' : isAnswered ? '#ecfdf5' : C.surface,
                    color: isCurrent ? '#fff' : isAnswered ? '#059669' : C.textSub,
                    fontSize: fs(11),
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

      {/* Main question area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: bp.isMobile ? '12px 10px' : '20px 24px' }}>
        {/* Header: timer + autosave + submit */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 20,
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              fontSize: fs(16),
              fontWeight: 800,
              color: timeLeft < 300 ? '#dc2626' : C.text,
            }}
          >
            ⏱ {formatTime(timeLeft)}
          </div>
          <div style={{ flex: 1, fontSize: fs(11), color: C.textSub }}>
            {saved ? t.tkaAutoSaved : 'Menyimpan...'}
          </div>
          <div style={{ fontSize: fs(12), color: C.textSub }}>
            {currentIdx + 1}/{items.length}
          </div>
          <button
            onClick={() => setShowConfirm(true)}
            style={{
              background: '#6366f1',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              padding: '8px 16px',
              fontSize: fs(13),
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {t.tkaSubmit}
          </button>
        </div>

        {/* Mobile question grid */}
        {bp.isMobile && (
          <div style={{ display: 'flex', gap: 4, marginBottom: 12, overflowX: 'auto' }}>
            {items.map((it, idx) => {
              const isAnswered = answers[it.id] !== undefined && answers[it.id] !== null;
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={it.id}
                  onClick={() => setCurrentIdx(idx)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    border: isCurrent ? '2px solid #6366f1' : `1px solid ${C.border}`,
                    background: isCurrent ? '#6366f1' : isAnswered ? '#ecfdf5' : C.surface,
                    color: isCurrent ? '#fff' : isAnswered ? '#059669' : C.textSub,
                    fontSize: fs(10),
                    fontWeight: 700,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        )}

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
          <div style={{ fontSize: fs(11), color: C.textSub, marginBottom: 6, fontWeight: 600 }}>
            Soal {currentIdx + 1}
          </div>
          <span dangerouslySetInnerHTML={{ __html: item.stemHtml }} style={{ fontSize: fs(15), color: C.text, lineHeight: 1.7 }} />
        </div>

        {/* MC options */}
        {(item.itemType === 'mc' || item.itemType === 'multi') && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                    background: sel ? '#ede9fe' : C.surface2,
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
                  <span dangerouslySetInnerHTML={{ __html: opt.textHtml }} style={{ fontSize: fs(14), color: C.text }} />
                </button>
              );
            })}
          </div>
        )}

        {/* Text/numeric */}
        {(item.itemType === 'short_text' || item.itemType === 'numeric') && (
          <input
            type={item.itemType === 'numeric' ? 'number' : 'text'}
            value={typeof answers[item.id] === 'string' || typeof answers[item.id] === 'number'
              ? String(answers[item.id]) : ''}
            onChange={(e) => setAnswer(item.id, e.target.value)}
            placeholder={t.typePlaceholder}
            style={{
              width: '100%',
              border: `1.5px solid ${C.border}`,
              borderRadius: 10,
              padding: '12px 16px',
              fontSize: fs(15),
              color: C.text,
              background: C.surface2,
              boxSizing: 'border-box',
            }}
          />
        )}

        {/* Navigation */}
        <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
          <button
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => i - 1)}
            style={{
              flex: 1,
              background: C.surface2,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '10px',
              fontSize: fs(13),
              color: C.textSub,
              cursor: currentIdx === 0 ? 'default' : 'pointer',
              fontWeight: 600,
            }}
          >
            ← Sebelumnya
          </button>
          <button
            disabled={currentIdx === items.length - 1}
            onClick={() => setCurrentIdx((i) => i + 1)}
            style={{
              flex: 1,
              background: C.surface2,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '10px',
              fontSize: fs(13),
              color: C.textSub,
              cursor: currentIdx === items.length - 1 ? 'default' : 'pointer',
              fontWeight: 600,
            }}
          >
            Berikutnya →
          </button>
        </div>
      </div>

      {/* Confirm submit modal */}
      {showConfirm && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setShowConfirm(false)}
        >
          <div
            style={{
              background: C.surface,
              borderRadius: 16,
              padding: 28,
              maxWidth: 360,
              width: '90%',
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: fs(18), fontWeight: 800, color: C.text, marginBottom: 10 }}>
              Kirim Jawaban?
            </div>
            <div style={{ fontSize: fs(13), color: C.textSub, marginBottom: 20 }}>
              {answeredCount} dari {items.length} soal dijawab. Pastikan sudah memeriksa semua jawaban.
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setShowConfirm(false)}
                style={{
                  flex: 1,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: '10px',
                  fontSize: fs(13),
                  color: C.text,
                  cursor: 'pointer',
                }}
              >
                {t.cancel}
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                style={{
                  flex: 1,
                  background: '#6366f1',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 10,
                  padding: '10px',
                  fontSize: fs(13),
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {submitting ? '...' : 'Ya, Kirim'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

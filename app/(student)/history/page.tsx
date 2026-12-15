'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Badge } from '@/components/ui';
import { MathText } from '@/components/ui/MathText';
import { getSubjectMeta, getSubjectBg, localizedSubjectName } from '@/lib/subjects';
import { masteryToPct } from '@/lib/irt/engine';
import { useCachedFetch } from '@/hooks/useCachedFetch';

interface HistoryItem {
  id: number;
  subjectId: number;
  subjectName: string;
  nameEn?: string;
  nameId?: string;
  score: number;
  mastery: number;
  endedAt: string | null;
  startedAt: string | null;
  total: number;
  correct: number;
}

interface AnswerItem {
  id: number;
  bankQuestionId: number | null;
  text: string;
  options: string[] | unknown;
  correctAnswer: string;
  studentAnswer: string;
  isCorrect: boolean;
  scoreGained: number;
  difficulty: number;
  bloomsTaxonomy: string;
  questionType: 'multiple_choice' | 'true_false' | 'short_answer' | string;
  chartType: string | null;
  chartData: unknown;
  illustrationUrl: string | null;
  hints: string[] | unknown;
  explanation: string;
  subTopic: string | null;
  answeredAt: string | null;
}

interface TestDetail {
  id: number;
  subjectId: number;
  subjectName: string;
  nameEn?: string;
  nameId?: string;
  score: number;
  mastery: number;
  startedAt: string | null;
  endedAt: string | null;
  total: number;
  correct: number;
  maxStreak: number;
  durationSeconds: number;
}

function formatDate(d: string | null | undefined, lang: string): string {
  if (!d) return '–';
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '–';
  }
}

function asOptions(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x));
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      if (Array.isArray(p)) return p.map((x) => String(x));
    } catch {
      // ignore
    }
  }
  return [];
}

export default function HistoryPage() {
  const { C, t, lang, fs, dark } = useApp();
  const bp = useBreakpoint();

  const { data: historyData, loading, error: listError, refetch } = useCachedFetch<{ history: HistoryItem[] }>('/api/history?limit=50');
  const items: HistoryItem[] = historyData?.history ?? [];

  const [detail, setDetail] = useState<TestDetail | null>(null);
  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [expandedExpl, setExpandedExpl] = useState<Set<number>>(new Set());

  const openDetail = async (id: number) => {
    setOpeningId(id);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const r = await fetch(`/api/history/${id}`);
      const d = await r.json();
      if (!r.ok) {
        setDetailError(d?.error || 'Failed to load detail');
        setDetailLoading(false);
        return;
      }
      if (d?.test) setDetail(d.test as TestDetail);
      setAnswers((d?.answers ?? []) as AnswerItem[]);
    } catch (e) {
      console.error('detail', e);
      setDetailError('Network error');
    } finally {
      setDetailLoading(false);
      setOpeningId(null);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setAnswers([]);
    setExpandedExpl(new Set());
  };

  const toggleExpl = (id: number) => {
    setExpandedExpl((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const p = bp.isMobile ? 14 : bp.isTablet ? 20 : 28;

  if (detail) {
    const meta = getSubjectMeta(detail.subjectName);
    const masteryPct = masteryToPct(detail.mastery);
    const masteryStartGuess = Math.max(0, masteryPct - 5);
    return (
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          paddingBottom: bp.isMobile ? 80 : 0,
        }}
      >
        <div style={{ padding: `${p}px ${p}px 0` }}>
          <button
            onClick={closeDetail}
            style={{
              background: 'none',
              border: 'none',
              color: C.textSub,
              fontSize: fs(16),
              cursor: 'pointer',
              fontFamily: 'inherit',
              marginBottom: 4,
            }}
          >
            ← {t.history}
          </button>
        </div>
        <div style={{ padding: bp.isMobile ? 14 : p }}>
          {!bp.isMobile && (
          <h1
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: C.text,
              marginBottom: 14,
            }}
          >
            {localizedSubjectName(detail, lang)} — {formatDate(detail.endedAt, lang)}
            </h1>
          )}

          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 13,
              padding: bp.isMobile ? '13px' : '18px 22px',
              marginBottom: 14,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', gap: bp.isMobile ? 14 : 20 }}>
              {(
                [
                  [t.score, String(detail.score)],
                  [t.correct, `${detail.correct}/${detail.total}`],
                  [t.masteryLabel, `${masteryPct}%`],
                ] as [string, string][]
              ).map(([l, v]) => (
                <div key={l}>
                  <div
                    style={{ fontSize: fs(13), color: C.textMuted, marginBottom: 2 }}
                  >
                    {l}
                  </div>
                  <div
                    style={{
                      fontSize: bp.isMobile ? 20 : 22,
                      fontWeight: 800,
                      color: C.text,
                    }}
                  >
                    {v}
                  </div>
                </div>
              ))}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: C.greenLight,
                borderRadius: 9,
                padding: '9px 13px',
              }}
            >
              <span style={{ fontSize: fs(14), fontWeight: 700, color: C.textSub }}>
                {masteryStartGuess}%
              </span>
              <span style={{ color: C.green }}>→</span>
              <span style={{ fontSize: fs(17), fontWeight: 800, color: C.green }}>
                {masteryPct}%
              </span>
            </div>
          </div>

          {detailLoading && (
            <div style={{ color: C.textSub, padding: 16 }}>{t.loading}</div>
          )}
          {!detailLoading && detailError && (
            <div style={{ background: C.redLight, border: `1px solid ${C.red}`, borderRadius: 10, padding: '12px 16px', marginBottom: 12, color: C.red, fontSize: fs(15) }}>
              {detailError}
            </div>
          )}

          {answers.map((a, qi) => {
            const ok = !!a.isCorrect;
            const opts = asOptions(a.options);
            const correctIdx = (() => {
              const n = parseInt(a.correctAnswer, 10);
              if (!Number.isNaN(n) && opts[n] != null) return n;
              const idx = opts.findIndex(
                (o) => o.toLowerCase() === String(a.correctAnswer).toLowerCase()
              );
              return idx >= 0 ? idx : -1;
            })();
            const studentIdx = (() => {
              const n = parseInt(a.studentAnswer, 10);
              if (!Number.isNaN(n) && opts[n] != null) return n;
              const idx = opts.findIndex(
                (o) => o.toLowerCase() === String(a.studentAnswer).toLowerCase()
              );
              return idx >= 0 ? idx : -1;
            })();
            const studentDisplay =
              a.questionType === 'multiple_choice' && studentIdx >= 0
                ? opts[studentIdx]
                : a.questionType === 'true_false'
                ? (a.studentAnswer || '').toUpperCase()
                : a.studentAnswer || '—';
            const correctDisplay =
              a.questionType === 'multiple_choice' && correctIdx >= 0
                ? opts[correctIdx]
                : a.questionType === 'true_false'
                ? (a.correctAnswer || '').toUpperCase()
                : a.correctAnswer || '—';
            return (
              <div
                key={a.id}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: bp.isMobile ? '13px' : '18px 22px',
                  marginBottom: 9,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div
                    style={{
                      width: 25,
                      height: 25,
                      borderRadius: '50%',
                      background: ok ? C.greenLight : C.redLight,
                      color: ok ? C.green : C.red,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: 11,
                      flexShrink: 0,
                    }}
                  >
                    {qi + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                    style={{
                      fontSize: bp.isMobile ? fs(16) : fs(17),
                      color: C.text,
                      lineHeight: 1.7,
                    }}
                  >
                    <MathText text={a.text} />
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        gap: 6,
                        marginTop: 4,
                        flexWrap: 'wrap',
                      }}
                    >
                      <Badge bg={C.brandLight} color={C.brand}>
                        {a.subTopic || a.bloomsTaxonomy || '—'}
                      </Badge>
                      {ok ? (
                        <Badge bg={C.greenLight} color={C.green}>
                          +{a.scoreGained} {t.pts}
                        </Badge>
                      ) : (
                        <Badge bg={C.redLight} color={C.red}>
                          +0 {t.pts}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: ok ? '1fr' : '1fr 1fr',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <div>
                    <div
                      style={{ fontSize: fs(13), color: C.textMuted, marginBottom: 3 }}
                    >
                      {t.yourAnswer}
                    </div>
                    <div
                      style={{
                    padding: '9px 12px',
                      borderRadius: 8,
                      fontSize: fs(15),
                      background: ok ? C.greenLight : C.redLight,
                        border: `1px solid ${ok ? C.green : C.red}`,
                        color: ok ? C.green : C.red,
                      }}
                    >
                      {ok ? '✓' : '✗'} <MathText text={studentDisplay} />
                    </div>
                  </div>
                  {!ok && (
                    <div>
                      <div
                        style={{
                          fontSize: fs(13),
                          color: C.textMuted,
                          marginBottom: 3,
                        }}
                      >
                        {t.correctAnswer}
                      </div>
                      <div
                        style={{
                          padding: '9px 12px',
                          borderRadius: 8,
                          fontSize: fs(15),
                          background: C.greenLight,
                          border: `1px solid ${C.green}`,
                          color: C.green,
                        }}
                      >
                        ✓ <MathText text={correctDisplay} />
                      </div>
                    </div>
                  )}
                </div>
                {a.explanation && (
                  <div
                    style={{
                      background: C.bg,
                      borderRadius: 9,
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      onClick={() => toggleExpl(a.id)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 13px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      <span style={{ fontSize: fs(15), fontWeight: 700, color: C.text }}>
                        💡 {t.explanation}
                      </span>
                      <span
                        style={{
                          fontSize: fs(13),
                          color: C.textSub,
                          transition: 'transform .2s',
                          transform: expandedExpl.has(a.id) ? 'rotate(180deg)' : 'rotate(0deg)',
                        }}
                      >
                        ▼
                      </span>
                    </button>
                    {expandedExpl.has(a.id) && (
                      <div style={{ padding: '0 13px 10px' }}>
                        <div
                          style={{
                            fontSize: fs(15),
                            color: C.textSub,
                            lineHeight: 1.7,
                          }}
                        >
                          <MathText text={a.explanation} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {!detailLoading && answers.length === 0 && (
            <div
              style={{
                color: C.textMuted,
                textAlign: 'center',
                padding: 20,
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 12,
              }}
            >
              {t.notStarted}
            </div>
          )}
          {/* meta color used for accent on subject icon could go here */}
          <span style={{ display: 'none' }}>{meta.color}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        flex: 1,
        padding: p,
        overflowY: 'auto',
        paddingBottom: bp.isMobile ? 86 : p,
      }}
    >
      {!bp.isMobile && (
        <>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: C.text,
              marginBottom: 4,
            }}
          >
            {t.testHistory}
          </h1>
          <p style={{ fontSize: fs(15), color: C.textSub, marginBottom: 16 }}>
            {t.testHistoryDesc}
          </p>
        </>
      )}

      {listError && !loading && (
        <div style={{ background: C.redLight, border: `1px solid ${C.red}`, borderRadius: 10, padding: '12px 16px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: fs(14), color: C.red }}>
          <span>{listError}</span>
          <button onClick={refetch} style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: fs(14), padding: '2px 8px' }}>
            Retry
          </button>
        </div>
      )}
      {loading ? (
        <div style={{ color: C.textSub, padding: 16 }}>{t.loading}</div>
      ) : items.length === 0 ? (
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 12,
            padding: 24,
            color: C.textSub,
            textAlign: 'center',
          }}
        >
          {t.notStarted}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map((h) => {
            const meta = getSubjectMeta(h.subjectName);
            const masteryPct = masteryToPct(h.mastery);
            return (
              <button
                key={h.id}
                onClick={() => openDetail(h.id)}
                disabled={openingId !== null}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: bp.isMobile ? '12px 13px' : '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  textAlign: 'left',
                  width: '100%',
                  transition: 'border-color .15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = C.brand;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = C.border;
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 9,
                      background: getSubjectBg(meta, dark),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 16,
                      color: meta.color,
                      flexShrink: 0,
                    }}
                  >
                    {meta.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                      {localizedSubjectName(h, lang)}
                    </div>
                    <div style={{ fontSize: fs(13), color: C.textMuted }}>
                      {formatDate(h.endedAt, lang)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: fs(17), fontWeight: 800, color: C.text }}>
                      {h.score}
                    </div>
                    <Badge bg={C.greenLight} color={C.green}>
                      {t.masteryLabel} {masteryPct}%
                    </Badge>
                  </div>
                  <span style={{ color: C.textMuted }}>›</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

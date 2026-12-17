'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Badge, Btn } from '@/components/ui';
import { MathText } from '@/components/ui/MathText';
import { getSubjectMeta, getSubjectBg, localizedSubjectName } from '@/lib/subjects';
import { masteryToPct } from '@/lib/irt/engine';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useStudentCopy } from '@/lib/student-copy';
import { mcOptionMatches } from '@/lib/quiz/answer-match';
import { ArrowLeft, ChevronDown, ChevronRight, ClipboardList } from 'lucide-react';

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
  otherGrade?: number | null;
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
  otherGrade?: number | null;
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
  const tx = useStudentCopy();
  const bp = useBreakpoint();

  const { data: historyData, loading, error: listError, refetch } = useCachedFetch<{ history: HistoryItem[] }>('/api/history?limit=50', { staleMs: 0 });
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
        setDetailError(tx.errorRetry);
        setDetailLoading(false);
        return;
      }
      if (d?.test) setDetail({ ...(d.test as TestDetail), otherGrade: items.find((h) => h.id === id)?.otherGrade });
      setAnswers((d?.answers ?? []) as AnswerItem[]);
    } catch (e) {
      console.error('detail', e);
      setDetailError(tx.errorRetry);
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
    const masteryPct = masteryToPct(detail.mastery);
    return (
      <div
        style={{
          width: '100%',
          maxWidth: 824,
          boxSizing: 'border-box',
          margin: '0 auto',
          paddingBottom: bp.isMobile ? 100 : 0,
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
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <ArrowLeft size={16} aria-hidden /> {t.history}
          </button>
        </div>
        <div style={{ padding: bp.isMobile ? 14 : p }}>
          <h1
            style={{
              fontSize: fs(22),
              fontWeight: 800,
              color: C.text,
              marginBottom: 14,
            }}
          >
            {localizedSubjectName(detail, lang)}{detail.otherGrade != null ? ` · ${tx.gradeNo(detail.otherGrade)}` : ''} — {formatDate(detail.endedAt, lang)}
          </h1>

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
            const correctIdx = opts.findIndex((o, i) => mcOptionMatches(o, i, a.correctAnswer, opts));
            const studentIdx = opts.findIndex((o, i) => mcOptionMatches(o, i, a.studentAnswer, opts));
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
                        {t.explanation}
                      </span>
                      <ChevronDown
                        size={16}
                        color={C.textSub}
                        aria-hidden
                        style={{ transition: 'transform .2s', transform: expandedExpl.has(a.id) ? 'rotate(180deg)' : 'none' }}
                      />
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

          {!detailLoading && !detailError && answers.length === 0 && (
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
              {tx.noAnswers}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: bp.isMobile ? '16px 12px 100px' : '24px 32px',
        width: '100%',
        maxWidth: 824,
        boxSizing: 'border-box',
        margin: '0 auto',
      }}
    >
      {!bp.isMobile && (
        <h1 style={{ fontSize: fs(24), fontWeight: 900, color: C.text, margin: '0 0 4px' }}>{t.history}</h1>
      )}
      <p style={{ fontSize: fs(15), color: C.textSub, margin: '0 0 16px' }}>{tx.practiceHistoryDesc}</p>

      {(listError || detailError) && !loading && (
        <div
          role="alert"
          style={{
            background: C.redLight, border: `1px solid ${C.red}`, borderRadius: 10, padding: '12px 16px', marginBottom: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: fs(14), color: C.red,
          }}
        >
          <span>{tx.errorRetry}</span>
          {listError && <Btn ghost sm onClick={refetch}>{tx.tryAgain}</Btn>}
        </div>
      )}
      {loading ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{tx.loading}</div>
      ) : items.length === 0 ? (
        !listError && (
          <div style={{ padding: '48px 24px', textAlign: 'center', background: C.surface, borderRadius: 16, border: `1px solid ${C.border}` }}>
            <ClipboardList size={40} color={C.textSub} aria-hidden style={{ margin: '0 auto 12px', display: 'block' }} />
            <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>{tx.noPracticeSessions}</div>
            <div style={{ fontSize: fs(14), color: C.textSub, marginTop: 4 }}>{tx.noPracticeSessionsDesc}</div>
          </div>
        )
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((h) => {
            const meta = getSubjectMeta(h.subjectName);
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => openDetail(h.id)}
                disabled={openingId !== null}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 14,
                  padding: bp.isMobile ? '14px 12px' : '16px 20px',
                  color: C.text,
                  fontFamily: 'inherit',
                  textAlign: 'left',
                  cursor: openingId !== null ? 'wait' : 'pointer',
                  opacity: openingId === h.id ? 0.55 : 1,
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 46, height: 46, borderRadius: 14, flexShrink: 0, fontSize: 20, fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: getSubjectBg(meta, dark), color: dark ? C.text : meta.color,
                  }}
                >
                  {meta.icon}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: fs(16), fontWeight: 700 }}>{localizedSubjectName(h, lang)}{h.otherGrade != null ? ` · ${tx.gradeNo(h.otherGrade)}` : ''}</span>
                  <span style={{ display: 'block', fontSize: fs(13), color: C.textSub, marginTop: 2 }}>
                    {formatDate(h.endedAt, lang)} · {h.correct}/{h.total} {tx.correctCount}
                  </span>
                </span>
                <span style={{ textAlign: 'right', flexShrink: 0 }}>
                  <span style={{ display: 'block', fontSize: fs(18), fontWeight: 800 }}>{h.score}</span>
                  <span style={{ display: 'block', fontSize: fs(12), color: C.textSub }}>{tx.points}</span>
                </span>
                <ChevronRight size={18} color={C.textSub} aria-hidden style={{ flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

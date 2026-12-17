'use client';

import React, { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { useHeaderNote } from '@/lib/header-note';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp, type Dictionary } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';


type Tab = 'goals' | 'schedule' | 'lessons' | 'examples' | 'practice' | 'tryout';

const TABS: { key: Tab; labelKey: string }[] = [
  { key: 'practice', labelKey: 'tkaPractice' },
  { key: 'goals', labelKey: 'tkaGoals' },
  { key: 'schedule', labelKey: 'tkaSchedule' },
  { key: 'lessons', labelKey: 'tkaLesson' },
  { key: 'examples', labelKey: 'tkaExample' },
  { key: 'tryout', labelKey: 'tkaTryout' },
];

function StarDisplay({ stars }: { stars: number | null }) {
  return (
    <span>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ color: i < (stars ?? 0) ? '#f59e0b' : 'rgba(148,163,184,.45)', fontSize: 18 }}>
          ★
        </span>
      ))}
    </span>
  );
}

function TryoutStatusBadge({ status, t }: { status: string; t: Dictionary }) {
  const cfg: Record<string, { label: string; bg: string; color: string }> = {
    open: { label: t.tkaTryoutOpen, bg: '#ecfdf5', color: '#059669' },
    upcoming: { label: t.tkaTryoutUpcoming, bg: '#eff6ff', color: '#3b82f6' },
    closed: { label: t.tkaTryoutClosed, bg: '#f3f4f6', color: '#6b7280' },
  };
  const c = cfg[status] ?? cfg.closed;
  return (
    <span
      style={{
        fontSize: 13,
        background: c.bg,
        color: c.color,
        borderRadius: 6,
        padding: '2px 8px',
        fontWeight: 700,
      }}
    >
      {c.label}
    </span>
  );
}

export default function WeekDetailPage({ params }: { params: Promise<{ weekNo: string }> }) {
  const { weekNo } = use(params);
  const { C, t, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('practice');
  const [expandedExample, setExpandedExample] = useState<number | null>(null);

  const { data, loading } = useCachedFetch<{
    week: {
      weekNo: number;
      title: string;
      goals: string[];
      overviewHtml: string | null;
      schedule: [string, string][];
      datesLabel: string | null;
    };
    lessons: { id: number; title: string; body_html: string; est_minutes: number | null }[];
    examples: { id: number; stem_html: string; steps_json: (string | { step?: string; html?: string; content?: string })[]; final_answer: string }[];
    practiceSets: {
      id: number;
      dayNo: number;
      name: string;
      targetMinutes: number | null;
      totalItems: number;
      bestStars: number | null;
      attempts: number;
      completedOn: string | null;
    }[];
    tryouts: {
      scheduleId: number;
      opensAt: string;
      closesAt: string;
      durationMin: number;
      totalItems: number;
      status: string;
      stars: number | null;
      scorePct: number | null;
      attemptNo: number | null;
      sessionStatus: string | null;
    }[];
  }>(`/api/tka/weeks/${weekNo}`);
  useHeaderNote(data?.week.datesLabel);

  if (loading) {
    return (
      <div style={{ padding: 32, color: C.textSub, textAlign: 'center', fontSize: fs(16) }}>
        {t.loading}
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: 32, color: C.textSub, textAlign: 'center', fontSize: fs(16) }}>
        {tx.weekNotFound}
      </div>
    );
  }

  const { week, lessons, examples, practiceSets, tryouts } = data;

  return (
    <div style={{ padding: bp.isMobile ? '12px 10px 24px' : '32px 32px', maxWidth: bp.isDesktop ? 1100 : 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      {/* Back + header. On mobile the top bar already has the back button, the week number and the dates */}
      {!bp.isMobile && (
        <button
          onClick={() => router.push('/tka')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: C.textSub,
            fontSize: fs(15),
            marginBottom: 12,
            padding: 0,
          }}
        >
          {t.backBtn}
        </button>
      )}
      <h1 style={{ fontSize: fs(22), fontWeight: 800, color: C.text, margin: bp.isMobile ? '0 0 12px' : '0 0 4px' }}>
        {bp.isMobile ? week.title : `${tx.weekNo(week.weekNo)}: ${week.title}`}
      </h1>
      {!bp.isMobile && week.datesLabel && (
        <div style={{ fontSize: fs(14), color: C.textSub, marginBottom: 16 }}>{week.datesLabel}</div>
      )}

      {/* Tab bar */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 20,
          overflowX: 'auto',
          borderBottom: `2px solid ${C.border}`,
        }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '8px 14px',
                fontSize: fs(15),
                fontWeight: isActive ? 700 : 500,
                color: isActive ? C.text : C.textSub,
                borderBottom: isActive ? `2px solid ${C.text}` : '2px solid transparent',
                marginBottom: -2,
                whiteSpace: 'nowrap',
              }}
            >
              {t[tab.labelKey as keyof typeof t] ?? tab.key}
            </button>
          );
        })}
      </div>

      {/* Goals tab */}
      {activeTab === 'goals' && (
        <div>
          {week.overviewHtml && (
            <div
              style={{ fontSize: fs(15), color: C.textSub, marginBottom: 16 }}
              dangerouslySetInnerHTML={{ __html: week.overviewHtml }}
            />
          )}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {week.goals.map((g, i) => (
              <li
                key={i}
                style={{
                  display: 'flex',
                  gap: 10,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: '10px 14px',
                  fontSize: fs(15),
                  color: C.text,
                }}
              >
                <span style={{ color: '#6366f1', fontWeight: 700, flexShrink: 0 }}>{i + 1}.</span>
                <span dangerouslySetInnerHTML={{ __html: String(g) }} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Schedule tab */}
      {activeTab === 'schedule' && (
        <div>
          {(!week.schedule || week.schedule.length === 0) ? (
            <div style={{ color: C.textSub, fontSize: fs(15) }}>{tx.noSchedule}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {week.schedule.map((row, i) => {
                const day = Array.isArray(row) ? row[0] : (row as Record<string, string>).day ?? '';
                const activity = Array.isArray(row) ? row[1] : (row as Record<string, string>).activity ?? '';
                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      gap: 12,
                      background: C.surface2,
                      border: `1px solid ${C.border}`,
                      borderRadius: 10,
                      padding: '12px 16px',
                      alignItems: 'flex-start',
                    }}
                  >
                    <div style={{ minWidth: 72, fontWeight: 700, fontSize: fs(15), color: '#6366f1' }}>
                      {day}
                    </div>
                    <div style={{ fontSize: fs(15), color: C.text, lineHeight: 1.5 }}>
                      {activity}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Lessons tab */}
      {activeTab === 'lessons' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {lessons.length === 0 && (
            <div style={{ color: C.textSub, fontSize: fs(15) }}>{tx.noLessons}</div>
          )}
          {lessons.map((lesson) => (
            <div
              key={lesson.id}
              style={{
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 12,
                padding: '16px 20px',
              }}
            >
              <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 10 }}>
                {lesson.title}
                {lesson.est_minutes && (
                  <span style={{ fontSize: fs(13), color: C.textSub, marginLeft: 8, fontWeight: 400 }}>
                    ~{lesson.est_minutes} {tx.minutesShort}
                  </span>
                )}
              </div>
              <div
                style={{ fontSize: fs(15), color: C.text, lineHeight: 1.7 }}
                dangerouslySetInnerHTML={{ __html: lesson.body_html }}
              />
            </div>
          ))}
        </div>
      )}

      {/* Worked examples tab */}
      {activeTab === 'examples' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: fs(15), color: C.textSub }}>
            {tx.examplesIntro}
          </div>
          {examples.length === 0 && (
            <div style={{ color: C.textSub, fontSize: fs(15) }}>{tx.noExamples}</div>
          )}
          {examples.map((ex, idx) => {
            const isOpen = expandedExample === ex.id;
            const steps = Array.isArray(ex.steps_json) ? ex.steps_json : [];
            return (
              <div
                key={ex.id}
                style={{
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  overflow: 'hidden',
                }}
              >
                <div style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: '#3A3391',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: fs(15),
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span style={{ fontSize: fs(14), color: C.textSub, fontWeight: 600 }}>
                      {tx.exampleNo(idx + 1)}
                    </span>
                  </div>
                  <span dangerouslySetInnerHTML={{ __html: ex.stem_html }} style={{ fontSize: fs(17), color: C.text, fontWeight: 500 }} />
                </div>
                <button
                  onClick={() => setExpandedExample(isOpen ? null : ex.id)}
                  style={{
                    width: '100%',
                    background: C.surface,
                    border: 'none',
                    borderTop: `1px solid ${C.border}`,
                    cursor: 'pointer',
                    padding: '8px 16px',
                    textAlign: 'left',
                    fontSize: fs(14),
                    color: '#6366f1',
                    fontWeight: 600,
                  }}
                >
                  {isOpen ? `▼ ${tx.hideSteps}` : `▶ ${tx.showSteps}`}
                </button>
                {isOpen && (
                  <div style={{ padding: '12px 16px', borderTop: `1px solid ${C.border}` }}>
                    {steps.map((step, si) => {
                      const text = typeof step === 'string' ? step : (step.html || step.content || step.step || '');
                      return (
                        <div key={si} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                          <span style={{ fontSize: fs(13), fontWeight: 700, color: C.textSub, flexShrink: 0, minWidth: 20 }}>
                            {si + 1}.
                          </span>
                          <span dangerouslySetInnerHTML={{ __html: text }} style={{ fontSize: fs(15), color: C.text, lineHeight: 1.6 }} />
                        </div>
                      );
                    })}
                    <div
                      style={{
                        marginTop: 10,
                        background: C.greenLight,
                        borderRadius: 8,
                        padding: '8px 12px',
                        fontSize: fs(15),
                        fontWeight: 700,
                        color: C.green,
                      }}
                    >
                      {tx.answer}: {ex.final_answer}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Practice sets tab */}
      {activeTab === 'practice' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {practiceSets.length === 0 && (
            <div style={{ color: C.textSub, fontSize: fs(15) }}>{tx.noPractice}</div>
          )}
          {practiceSets.map((ps) => {
            const done = !!ps.completedOn;
            return (
              <div
                key={ps.id}
                style={{
                  background: done ? C.greenLight : C.surface2,
                  border: `1.5px solid ${done ? '#6ee7b7' : C.border}`,
                  borderRadius: 12,
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                    {tx.dayNo(ps.dayNo)}: {ps.name}
                  </div>
                  <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 2 }}>
                    {tx.questionCount(ps.totalItems)}
                    {ps.targetMinutes ? ` · ~${ps.targetMinutes} ${tx.minutesShort}` : ''}
                    {ps.attempts > 0 ? ` · ${tx.attempted(ps.attempts)}` : ''}
                  </div>
                </div>
                {done && <StarDisplay stars={ps.bestStars} />}
                <button
                  onClick={() => router.push(`/tka/practice/${ps.id}`)}
                  style={{
                    background: done ? '#6ee7b7' : '#6366f1',
                    color: done ? '#065f46' : '#fff',
                    border: 'none',
                    borderRadius: 8,
                    padding: '8px 14px',
                    fontSize: fs(15),
                    fontWeight: 700,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {done ? t.tkaRetrySet : t.tkaStartSet}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Try Out tab */}
      {activeTab === 'tryout' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tryouts.length === 0 && (
            <div style={{ color: C.textSub, fontSize: fs(15) }}>{tx.noTryouts}</div>
          )}
          {tryouts.map((to) => (
            <div
              key={to.scheduleId}
              style={{
                background: C.surface2,
                border: `1.5px solid ${C.border}`,
                borderRadius: 12,
                padding: '16px 20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <TryoutStatusBadge status={to.status} t={t} />
                {to.stars !== null && <StarDisplay stars={to.stars} />}
              </div>
              <div style={{ fontSize: fs(15), color: C.textSub, marginBottom: 4 }}>
                {tx.questionCount(to.totalItems)} · {to.durationMin} {tx.minutes}
              </div>
              <div style={{ fontSize: fs(13), color: C.textSub }}>
                {tx.opens}: {new Date(to.opensAt).toLocaleString(tx.dateLocale)}
              </div>
              <div style={{ fontSize: fs(13), color: C.textSub, marginBottom: 12 }}>
                {tx.closes}: {new Date(to.closesAt).toLocaleString(tx.dateLocale)}
              </div>
              {to.scorePct !== null && (
                <div style={{ fontSize: fs(15), color: C.green, fontWeight: 700, marginBottom: 8 }}>
                  {tx.score}: {to.scorePct.toFixed(1)}%
                </div>
              )}
              {to.status === 'open' && (
                <button
                  onClick={() => router.push(`/tka/tryout/${to.scheduleId}`)}
                  style={{
                    background: '#6366f1',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 8,
                    padding: '10px 20px',
                    fontSize: fs(15),
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {to.attemptNo ? tx.continueOrRetry : tx.startTryout}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

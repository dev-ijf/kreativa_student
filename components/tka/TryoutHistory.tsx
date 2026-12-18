'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';

interface TryoutSession {
  sessionId: string;
  scheduleId: number | null;
  formId: number | null;
  blueprintName: string;
  attemptNo: number;
  isOfficial: boolean;
  status: string;
  startedAt: string;
  submittedAt: string | null;
  totalItems: number;
  correctItems: number | null;
  scorePct: number | null;
  stars: number | null;
  durationSec: number | null;
}

function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function formatDuration(sec: number | null): string {
  if (!sec) return '-';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

/** General (package) sessions have no schedule; they run under /tryout/[formId] */
function runPath(s: TryoutSession): string {
  return s.scheduleId === null ? `/tryout/${s.formId}` : `/tka/tryout/${s.scheduleId}`;
}
function reviewPath(s: TryoutSession): string {
  return `${runPath(s)}/review?session=${s.sessionId}`;
}

function Stars({ count }: { count: number | null }) {
  if (count === null) return <span style={{ color: '#94a3b8' }}>–</span>;
  return (
    <span>
      {'★'.repeat(count)}<span style={{ opacity: 0.3 }}>{'★'.repeat(3 - count)}</span>
    </span>
  );
}

export default function TryoutHistory({ showTitle = true }: { showTitle?: boolean }) {
  const { C, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();

  const [sessions, setSessions] = useState<TryoutSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | 'submitted' | 'in_progress'>('all');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/tka/tryouts/history');
        const data = await res.json() as { sessions: TryoutSession[] };
        setSessions(data.sessions);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = sessions.filter((s) => {
    if (filterStatus === 'submitted')   return s.status === 'submitted';
    if (filterStatus === 'in_progress') return s.status === 'in_progress';
    return true;
  });

  const submittedCount   = sessions.filter((s) => s.status === 'submitted').length;
  const inProgressCount  = sessions.filter((s) => s.status === 'in_progress').length;
  const avgScore         = sessions.filter((s) => s.scorePct !== null).length > 0
    ? sessions.filter((s) => s.scorePct !== null).reduce((sum, s) => sum + (s.scorePct ?? 0), 0)
      / sessions.filter((s) => s.scorePct !== null).length
    : null;

  const filterBtn = (val: typeof filterStatus, label: string) => (
    <button key={val}
      onClick={() => setFilterStatus(val)}
      style={{
        padding: '6px 14px',
        borderRadius: 20,
        border: `1.5px solid ${filterStatus === val ? '#6366f1' : C.border}`,
        background: filterStatus === val ? C.brandLight : C.surface2,
        color: filterStatus === val ? '#6366f1' : C.textSub,
        fontSize: fs(14),
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ padding: showTitle ? (bp.isMobile ? '12px 10px 24px' : '24px 32px') : '8px 0 24px', width: '100%', maxWidth: 760, margin: '0 auto' }}>
      {showTitle && (
        <>
          <h1 style={{ fontSize: fs(24), fontWeight: 900, color: C.text, marginBottom: 4 }}>
            {tx.tryoutHistory}
          </h1>
          <p style={{ fontSize: fs(15), color: C.textSub, marginBottom: 20 }}>
            {tx.historyDesc}
          </p>
        </>
      )}

      {/* Summary stats */}
      {(loading || sessions.length > 0) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr 1fr' : 'repeat(4, 1fr)',
            gap: 10,
            marginBottom: 20,
          }}
        >
          {[
            { label: tx.totalSessions,    value: sessions.length,            color: C.text   },
            { label: tx.finished,       value: submittedCount,             color: C.green },
            { label: tx.unfinished, value: inProgressCount,            color: '#d97706' },
            { label: tx.average,     value: avgScore !== null ? `${avgScore.toFixed(1)}%` : '-', color: '#6366f1' },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              style={{
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 14,
                padding: '14px 16px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: fs(24), fontWeight: 900, color }}>{loading ? '–' : value}</div>
              <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 2 }}>{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {filterBtn('all', `${tx.all} (${loading ? '–' : sessions.length})`)}
        {filterBtn('submitted', `${tx.finished} (${loading ? '–' : submittedCount})`)}
        {filterBtn('in_progress', `${tx.unfinished} (${loading ? '–' : inProgressCount})`)}
      </div>

      {/* List */}
      {loading ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{tx.loading}</div>
      ) : filtered.length === 0 ? (
        <div
          style={{
            padding: '48px 24px',
            textAlign: 'center',
            color: C.textSub,
            background: C.surface2,
            borderRadius: 16,
            border: `1px solid ${C.border}`,
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
          <div style={{ fontSize: fs(16), fontWeight: 600 }}>{tx.noSessions}</div>
          <div style={{ fontSize: fs(14), marginTop: 4 }}>{tx.noSessionsDesc}</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map((s) => {
            const isDone = s.status === 'submitted';
            const pct    = s.scorePct ?? 0;

            return (
              <div
                key={s.sessionId}
                style={{
                  background: C.surface,
                  border: `1.5px solid ${isDone ? C.border : '#fde68a'}`,
                  borderRadius: 14,
                  padding: bp.isMobile ? '14px 12px' : '16px 20px',
                  display: 'flex',
                  gap: 14,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                {/* Score circle */}
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isDone
                      ? pct >= 70 ? C.greenLight : pct >= 50 ? C.amberLight : C.redLight
                      : C.amberLight,
                    border: `2px solid ${isDone
                      ? pct >= 70 ? '#6ee7b7' : pct >= 50 ? '#fde68a' : '#fca5a5'
                      : '#fde68a'}`,
                  }}
                >
                  {isDone ? (
                    <>
                      <div style={{ fontSize: fs(16), fontWeight: 900, color: pct >= 70 ? C.green : pct >= 50 ? '#d97706' : C.red, lineHeight: 1 }}>
                        {pct.toFixed(0)}
                      </div>
                      <div style={{ fontSize: fs(12), color: C.textSub }}>%</div>
                    </>
                  ) : (
                    <div style={{ fontSize: 20 }}>⏳</div>
                  )}
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {s.blueprintName}
                  </div>
                  <div style={{ fontSize: fs(13), color: C.textSub, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span>{formatDate(s.startedAt, tx.dateLocale)}</span>
                    {isDone && s.correctItems !== null && (
                      <span>· {s.correctItems}/{s.totalItems} {tx.correctCount}</span>
                    )}
                    {isDone && <span>· <Stars count={s.stars} /></span>}
                    {s.durationSec && isDone && <span>· {formatDuration(s.durationSec)}</span>}
                    {s.isOfficial && (
                      <span
                        style={{
                          background: '#6366f1',
                          color: '#fff',
                          borderRadius: 10,
                          padding: '1px 7px',
                          fontSize: fs(13),
                          fontWeight: 700,
                        }}
                      >
                        {tx.official}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {isDone ? (
                    <button
                      onClick={() => router.push(reviewPath(s))}
                      style={{
                        background: '#6366f1',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 8,
                        padding: '7px 14px',
                        fontSize: fs(14),
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {tx.viewReview}
                    </button>
                  ) : (
                    <button
                      onClick={() => router.push(runPath(s))}
                      style={{
                        background: '#d97706',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 8,
                        padding: '7px 14px',
                        fontSize: fs(14),
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {tx.resume}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

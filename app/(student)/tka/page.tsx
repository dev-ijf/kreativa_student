'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { TREND_MIN_POINTS, TryoutTrendChart } from '@/components/ui/TryoutTrendChart';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp, type ColorTokens } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { usePortalTheme } from '@/lib/portal-theme';
import { darkenHex, isLightColor, tintHex } from '@/lib/color-utils';

const TARGET_PCT = 90;
const TREND_LIMIT = 8;

interface TkaMeData {
  enrolled: boolean;
  enrollmentId?: number;
  xp?: number;
  streakCurrent?: number;
  diagnosticStatus?: string;
  programName?: string;
  lbPosition?: number | null;
}

interface WeekStatus {
  weekNo: number;
  title: string;
  datesLabel: string | null;
  totalSets: number;
  doneSets: number;
  bestStars: number | null;
  hasTryout: boolean;
  tryoutOpen: boolean;
}

interface TkaMapData {
  enrolled: boolean;
  weeks: WeekStatus[];
}

interface TryoutHistoryData {
  sessions: { sessionId: string; blueprintName: string; startedAt: string; scorePct: number | null }[];
}

function WeekCard({
  week,
  onClick,
  accent,
  showTryout,
  C,
  fs,
}: {
  week: WeekStatus;
  onClick: () => void;
  accent: string;
  showTryout: boolean;
  C: ColorTokens;
  fs: (n: number) => number;
}) {
  const tx = useStudentCopy();
  const isComplete = week.totalSets > 0 && week.doneSets >= week.totalSets;
  const hasStarted = week.doneSets > 0;
  const pct = week.totalSets > 0 ? Math.min(100, (week.doneSets / week.totalSets) * 100) : 0;

  return (
    <button
      onClick={onClick}
      style={{
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 16,
        padding: 16,
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 10 }}>
        <span
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 17,
            fontWeight: 800,
            background: isComplete ? '#0D9B6C' : hasStarted ? accent : C.surface2,
            color: hasStarted ? '#fff' : C.textSub,
          }}
        >
          {week.weekNo}
        </span>
        {showTryout && (
          <span
            style={{
              fontSize: fs(12),
              background: C.redLight,
              color: C.red,
              borderRadius: 6,
              padding: '2px 8px',
              fontWeight: 700,
            }}
          >
            Try Out
          </span>
        )}
      </div>
      {week.datesLabel && (
        <div style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub, marginBottom: 4 }}>
          {week.datesLabel}
        </div>
      )}
      <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, lineHeight: 1.3, marginBottom: 12 }}>
        {week.title}
      </div>
      {/* Pinned to the bottom so the bars line up when titles wrap differently */}
      <div
        role="img"
        aria-label={`${week.doneSets}/${week.totalSets} ${tx.sets}`}
        style={{ width: '100%', height: 8, marginTop: 'auto', background: C.border, borderRadius: 4, overflow: 'hidden' }}
      >
        <div style={{ height: '100%', width: `${pct}%`, background: isComplete ? C.green : C.brand, borderRadius: 4 }} />
      </div>
    </button>
  );
}

export default function TkaMapPage() {
  const { C, t, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();
  const { primaryColor, secondaryColor } = usePortalTheme();

  const { data: meData, loading: meLoading } = useCachedFetch<TkaMeData>('/api/tka/me');
  const { data: mapData, loading: mapLoading } = useCachedFetch<TkaMapData>('/api/tka/map');
  const { data: historyData } = useCachedFetch<TryoutHistoryData>('/api/tka/tryouts/history');

  if (meLoading || mapLoading) {
    return (
      <div style={{ padding: 32, color: C.textSub, textAlign: 'center', fontSize: fs(16) }}>
        {t.loading}
      </div>
    );
  }

  if (!meData?.enrolled) {
    return (
      <div style={{ padding: 32, color: C.textSub, textAlign: 'center', fontSize: fs(16) }}>
        {t.tkaNotEnrolled}
      </div>
    );
  }

  const weeks = mapData?.weeks ?? [];
  const completedWeeks = weeks.filter((w) => w.doneSets >= w.totalSets && w.totalSets > 0).length;
  // When every level has an open try out the label tells students nothing, so leave it off
  const allTryoutsOpen = weeks.every((w) => w.tryoutOpen);
  const cols = bp.isDesktop ? 4 : bp.isTablet ? 3 : 2;

  // School colour that always stays dark enough for white text
  const school = isLightColor(primaryColor) ? secondaryColor || '#4B3FD8' : primaryColor;
  const accent = isLightColor(school) ? darkenHex(school, 0.5) : school;

  // Sessions come newest first; unfinished ones have no score yet
  const lastScore = historyData?.sessions?.find((s) => s.scorePct !== null)?.scorePct ?? null;
  const trend = (historyData?.sessions ?? [])
    .flatMap((s) =>
      s.scorePct === null
        ? []
        : [{
            id: s.sessionId,
            name: s.blueprintName,
            score: s.scorePct,
            // The database stores UTC without an offset
            date: new Date(`${s.startedAt.replace(' ', 'T')}Z`).toLocaleDateString(tx.dateLocale, { day: 'numeric', month: 'short' }),
          }]
    )
    .slice(0, TREND_LIMIT)
    .reverse();
  const targetReached = lastScore !== null && lastScore >= TARGET_PCT;

  const chartColor = dark ? tintHex(accent, 0.55) : accent;
  const panelStyle: React.CSSProperties = {
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 16,
    padding: bp.isMobile ? 16 : '16px 20px',
    display: 'flex',
    flexDirection: 'column',
  };
  const panelTitle: React.CSSProperties = { fontSize: fs(18), fontWeight: 700, color: C.text, margin: 0 };

  const stats = [
    { label: tx.totalXp, value: String(meData.xp ?? 0) },
    { label: tx.leaderboard, value: meData.lbPosition != null ? `#${meData.lbPosition}` : '–' },
    { label: tx.studyStreak, value: `${meData.streakCurrent ?? 0} ${tx.days}` },
  ];

  return (
    <div
      style={{
        padding: bp.isMobile ? '16px 12px 24px' : '24px',
        maxWidth: 1100,
        width: '100%',
        boxSizing: 'border-box',
        margin: '0 auto',
      }}
    >
      {/* Hero */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: dark ? darkenHex(accent, 0.65) : accent,
          color: '#fff',
          borderRadius: 16,
          padding: bp.isMobile ? 18 : 28,
          marginBottom: 16,
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: -90,
            right: -60,
            width: 220,
            height: 220,
            borderRadius: '50%',
            background: 'rgba(255,255,255,.07)',
            pointerEvents: 'none',
          }}
        />
        <div style={{ position: 'relative' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: bp.isMobile ? 'column' : 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: bp.isMobile ? 14 : 24,
              marginBottom: 18,
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <h1 style={{ fontSize: fs(bp.isMobile ? 22 : 28), fontWeight: 800, margin: 0, lineHeight: 1.25 }}>
                {meData.programName ?? 'Misi 90: TKA Matematika'}
              </h1>
              <p style={{ fontSize: fs(16), lineHeight: 1.5, margin: '6px 0 0', color: 'rgba(255,255,255,.85)' }}>
                {tx.mapIntro}
              </p>
            </div>
            {meData.diagnosticStatus === 'pending' && (
              <button
                onClick={() => router.push('/tka/diagnostic')}
                title={tx.diagnosticDesc}
                style={{
                  flexShrink: 0,
                  background: '#fff',
                  color: accent,
                  border: 'none',
                  borderRadius: 10,
                  padding: '10px 16px',
                  fontSize: fs(15),
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {t.tkaDiagnostic} →
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: bp.isMobile ? 8 : 12 }}>
            {stats.map(({ label, value }) => (
              <div
                key={label}
                style={{ background: 'rgba(255,255,255,.12)', borderRadius: 12, padding: bp.isMobile ? '10px 10px' : '12px 16px' }}
              >
                <div style={{ fontSize: fs(bp.isMobile ? 18 : 24), fontWeight: 800, lineHeight: 1.2 }}>{value}</div>
                <div style={{ fontSize: fs(13), color: 'rgba(255,255,255,.85)', marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Where the latest try out stands, and how the scores have moved */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: bp.isMobile ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
          gap: bp.isMobile ? 12 : 16,
          marginBottom: 24,
        }}
      >
        <section style={panelStyle}>
          <h2 style={panelTitle}>{tx.towardTarget(TARGET_PCT)}</h2>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', marginTop: 8 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10, marginBottom: 10 }}>
              {lastScore !== null && (
                <span
                  style={{
                    fontSize: fs(30),
                    fontWeight: 800,
                    lineHeight: 1.1,
                    color: targetReached ? C.green : dark ? C.text : C.brand,
                  }}
                >
                  {Math.floor(lastScore)}%
                </span>
              )}
              {historyData && (
                <span style={{ fontSize: fs(15), color: C.textSub }}>
                  {lastScore === null
                    ? tx.noScoreYet
                    : targetReached
                      ? tx.targetReached
                      : tx.pointsToGo(TARGET_PCT - Math.floor(lastScore))}
                </span>
              )}
            </div>
            <div style={{ position: 'relative', height: 10, background: C.border, borderRadius: 5 }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, lastScore ?? 0)}%`,
                  background: targetReached ? C.green : C.brand,
                  borderRadius: 5,
                  transition: 'width 0.5s ease',
                }}
              />
              <div
                aria-hidden
                style={{ position: 'absolute', top: -3, bottom: -3, left: `${TARGET_PCT}%`, width: 2, background: C.text }}
              />
            </div>
          </div>
        </section>

        <section style={panelStyle}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
            <h2 style={panelTitle}>{tx.scoreTrend}</h2>
            {trend.length >= TREND_MIN_POINTS && (
              <div style={{ display: 'flex', gap: 12, fontSize: fs(12), color: C.textSub }}>
                {[
                  { name: tx.scoreLine, color: chartColor },
                  { name: tx.trendLine, color: C.amber },
                ].map((s) => (
                  <span key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span aria-hidden style={{ width: 14, height: 3, borderRadius: 2, background: s.color }} />
                    {s.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div style={{ minHeight: 76, marginTop: 4, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {/* A line needs at least two scores */}
            {trend.length >= 2 ? (
              <TryoutTrendChart
                points={trend}
                target={TARGET_PCT}
                targetLabel="Target"
                color={chartColor}
                trendColor={C.amber}
                label={tx.scoreTrend}
              />
            ) : (
              historyData && (
                <div style={{ textAlign: 'center', fontSize: fs(15), color: C.textSub }}>{tx.trendEmpty}</div>
              )
            )}
          </div>
        </section>
      </div>

      {/* Level map */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}>
          <h2 style={{ fontSize: fs(20), fontWeight: 800, color: C.text, margin: 0 }}>{tx.levelMap}</h2>
          <span style={{ fontSize: fs(14), color: C.textSub }}>{tx.weeksDone(completedWeeks, weeks.length)}</span>
        </div>
        {/* On desktop the sidebar already links here; tablet and mobile have no other way in */}
        {!bp.isDesktop && (
          <button
            onClick={() => router.push('/tryout?tab=riwayat')}
            style={{
              flexShrink: 0,
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '8px 14px',
              fontSize: fs(14),
              fontWeight: 700,
              color: C.textSub,
              cursor: 'pointer',
            }}
          >
            {tx.tryoutHistory}
          </button>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: bp.isMobile ? 10 : 14 }}>
        {weeks.map((week) => (
          <WeekCard
            key={week.weekNo}
            week={week}
            onClick={() => router.push(`/tka/${week.weekNo}`)}
            accent={accent}
            showTryout={week.tryoutOpen && !allTryoutsOpen}
            C={C}
            fs={fs}
          />
        ))}
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useSession } from 'next-auth/react';
import { Av, Badge, Btn, Ring } from '@/components/ui';
import { RadarChart, BarChart7, Sparkline } from '@/components/dashboard/Charts';
import { getSubjectMeta, getSubjectBg, localizedSubjectName } from '@/lib/subjects';
import { getMasteryLabelLocalized, masteryToPct } from '@/lib/irt/engine';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useLevelName } from '@/hooks/useLevelName';
import { usePortalTheme } from '@/lib/portal-theme';
import { darkenHex, hexToRgba, isLightColor } from '@/lib/color-utils';

interface SubjectInfo {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
  mastery: number; // 0..1
  theta: number;
  recentTests: { date: string; score: number; mastery: number }[];
  blooms: Record<string, number>;
}

interface DashboardStats {
  totalTests: number;
  totalScore: number;
  totalQAnswered: number;
  weekScore: number;
  avgScore: number;
  bestStreak: number;
  ovr: number;
}

interface ActivityItem {
  day: string;
  score: number;
  questions: number;
}

interface TrendItem {
  subjectId: number;
  subjectName: string;
  nameEn?: string;
  nameId?: string;
  points: number[];
}

interface LeaderboardItem {
  rank: number;
  studentId: number;
  name: string;
  score: number;
  isCurrentUser: boolean;
}

interface MeRank {
  rank: number;
  studentId: number;
  name: string;
  score: number;
  isCurrentUser: boolean;
}

interface HistoryItem {
  id: number;
  subjectId: number;
  subjectName: string;
  nameEn?: string;
  nameId?: string;
  score: number;
  mastery: number;
  endedAt: string | null;
  total: number;
  correct: number;
}

function Skeleton({ w = '100%', h = 18, r = 8, dark }: { w?: string | number; h?: number; r?: number; dark: boolean }) {
  return (
    <div
      style={{
        width: w,
        height: h,
        borderRadius: r,
        background: dark
          ? 'linear-gradient(90deg,rgba(255,255,255,.06) 25%,rgba(255,255,255,.1) 50%,rgba(255,255,255,.06) 75%)'
          : 'linear-gradient(90deg,#f0f0f0 25%,#e8e8e8 50%,#f0f0f0 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s infinite',
        flexShrink: 0,
      }}
    />
  );
}

const BLOOM_LABELS = [
  'C1 Remember',
  'C2 Understand',
  'C3 Apply',
  'C4 Analyze',
  'C5 Evaluate',
  'C6 Create',
];
const BLOOM_KEYS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];

function initials(name: string | undefined | null): string {
  if (!name) return 'S';
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('') || 'S'
  ).toUpperCase();
}

function formatDateShort(d: string | null | undefined, lang: string): string {
  if (!d) return '–';
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: '2-digit', month: 'short' });
  } catch {
    return '–';
  }
}

export default function DashboardPage() {
  const { C, t, lang, fs, dark } = useApp();
  const bp = useBreakpoint();
  const { data: authSession } = useSession();
  const router = useRouter();
  const { primaryColor, secondaryColor } = usePortalTheme();
  const avColor = isLightColor(primaryColor) ? (secondaryColor || '#4B3FD8') : primaryColor;
  const levelName = useLevelName();
  const fullName = authSession?.user?.fullName || authSession?.user?.name || 'Siswa';
  const ini = initials(fullName);

  const heroDark = darkenHex(primaryColor, 0.22);
  const heroMid = darkenHex(primaryColor, 0.38);
  const heroAccent = hexToRgba(primaryColor, 0.12);

  const [selSubjId, setSelSubjId] = useState<number | null>(null);
  const [activePracticeId, setActivePracticeId] = useState<number | null>(null);

  const { data: fetched, loading, error: fetchError, refetch } = useCachedFetch<{
    subjects: { subjects: SubjectInfo[] };
    stats: DashboardStats;
    activity: { activity: ActivityItem[] };
    trend: { trend: TrendItem[] };
    history: { history: HistoryItem[] };
    leaderboard: { leaderboard: LeaderboardItem[]; myRank: MeRank | null };
  }>('/api/dashboard/all');

  const subjects: SubjectInfo[] = fetched?.subjects?.subjects ?? [];
  const stats: DashboardStats | null = fetched?.stats ?? null;
  const activity: ActivityItem[] = fetched?.activity?.activity ?? [];
  const trend: TrendItem[] = fetched?.trend?.trend ?? [];
  const recent: HistoryItem[] = fetched?.history?.history ?? [];
  const leaders: LeaderboardItem[] = fetched?.leaderboard?.leaderboard ?? [];
  const me: MeRank | null = fetched?.leaderboard?.myRank ?? null;

  useEffect(() => {
    if (subjects.length > 0 && selSubjId === null) setSelSubjId(subjects[0].id);
  }, [subjects, selSubjId]);

  const selSubj = useMemo(
    () => subjects.find((s) => s.id === selSubjId) ?? subjects[0] ?? null,
    [subjects, selSubjId]
  );
  const selMeta = selSubj ? getSubjectMeta(selSubj.name) : null;
  const ovr = stats?.ovr ?? 0;

  const weekTotalDays = activity.reduce((acc, d) => acc + (d.score > 0 ? 1 : 0), 0);
  const weekScore = activity.reduce((acc, d) => acc + d.score, 0);
  const weekBest = activity.reduce((acc, d) => Math.max(acc, d.score), 0);

  const trendBySubject = useMemo(() => {
    const m = new Map<number, TrendItem>();
    for (const tt of trend) m.set(tt.subjectId, tt);
    return m;
  }, [trend]);

  const startQuiz = (subjectId: number) => {
    setActivePracticeId(subjectId);
    router.push(`/practice/${subjectId}`);
  };

  const p = bp.isMobile ? 14 : bp.isTablet ? 20 : 28;

  const masteryLabel = selSubj ? getMasteryLabelLocalized(selSubj.theta, t) : t.levelFoundational;

  return (
    <div style={{ flex: 1, paddingBottom: bp.isMobile ? 86 : 0 }}>
      <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
      {fetchError && !loading && (
        <div style={{ background: C.redLight, border: `1px solid ${C.red}`, borderRadius: 9, padding: '10px 16px', margin: bp.isMobile ? '10px 14px 0' : `10px ${p}px 0`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: fs(14), color: C.red }}>
          <span>Failed to load data</span>
          <button onClick={refetch} style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: fs(14), padding: '2px 8px' }}>
            Retry
          </button>
        </div>
      )}
      {/* HERO BAND */}
      <div
        style={{
          background: dark
            ? `linear-gradient(135deg,${heroDark} 0%,${heroMid} 50%,${heroDark} 100%)`
            : C.surface,
          borderBottom: dark ? 'none' : `1px solid ${C.border}`,
          padding: bp.isMobile ? '20px 14px 20px' : '28px 28px 28px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {dark && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                `radial-gradient(circle,${heroAccent} 1px,transparent 1px)`,
              backgroundSize: '24px 24px',
              pointerEvents: 'none',
            }}
          />
        )}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ position: 'relative' }}>
              <Av
                ini={ini}
                size={bp.isMobile ? 46 : 58}
                bg={`linear-gradient(135deg,${avColor},${darkenHex(avColor, 0.75)})`}
                style={{
                  fontSize: bp.isMobile ? 17 : 22,
                  boxShadow: `0 0 0 3px ${hexToRgba(avColor, 0.35)}`,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: -2,
                  right: -2,
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: '#34D399',
                  border: `2px solid ${dark ? heroMid : C.surface}`,
                }}
              />
            </div>
            <div>
              <div
                style={{
                  fontSize: fs(12),
                  color: dark ? 'rgba(255,255,255,.4)' : C.textMuted,
                  letterSpacing: '1px',
                  textTransform: 'uppercase',
                  marginBottom: 2,
                }}
              >
                {levelName ? `${t.gradeBand} ${levelName} · ` : ''}{t.nis} {authSession?.user?.studentId ?? '—'}
              </div>
              <div
                style={{ fontSize: bp.isMobile ? 19 : 24, fontWeight: 800, color: dark ? '#fff' : C.text }}
              >
                {fullName}
              </div>
              <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                <Badge
                  bg={hexToRgba(primaryColor, dark ? 0.3 : 0.12)}
                  color={dark ? '#A5B4FC' : C.brand}
                  style={{ border: `1px solid ${hexToRgba(primaryColor, dark ? 0.4 : 0.25)}` }}
                >
                  ⚡ {masteryLabel}
                </Badge>
                {me && (
                  <Badge
                    bg={dark ? 'rgba(255,255,255,.08)' : hexToRgba(primaryColor, 0.08)}
                    color={dark ? 'rgba(255,255,255,.6)' : C.textSub}
                  >
                    {t.rankLabel} #{me.rank}
                  </Badge>
                )}
                {(stats?.bestStreak ?? 0) > 0 && (
                  <Badge bg={dark ? 'rgba(245,158,11,.2)' : C.amberLight} color={dark ? '#FCD34D' : C.amber}>
                    🔥 {stats?.bestStreak}×
                  </Badge>
                )}
              </div>
            </div>
          </div>
          {/* OVR */}
          <div
            style={{
              background: dark ? 'rgba(255,255,255,.05)' : hexToRgba(primaryColor, 0.06),
              border: `1px solid ${dark ? 'rgba(255,255,255,.1)' : C.border}`,
              borderRadius: 12,
              padding: bp.isMobile ? '9px 13px' : '13px 18px',
              textAlign: 'center',
              minWidth: bp.isMobile ? 70 : 90,
            }}
          >
            <div
              style={{
                fontSize: fs(12),
                color: dark ? 'rgba(255,255,255,.4)' : C.textMuted,
                letterSpacing: '1.5px',
                textTransform: 'uppercase',
                marginBottom: 2,
              }}
            >
              {t.ovrLbl}
            </div>
            <div
              style={{
                fontSize: bp.isMobile ? 30 : 42,
                fontWeight: 900,
                color: dark ? '#fff' : C.brand,
                lineHeight: 1,
                letterSpacing: '-2px',
              }}
            >
              {ovr}
            </div>
            <div style={{ fontSize: fs(12), color: dark ? 'rgba(255,255,255,.4)' : C.textMuted, marginTop: 2 }}>
              {t.overallLbl}
            </div>
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr 1fr',
            gap: bp.isMobile ? 5 : 8,
          }}
        >
          {[
            [String(stats?.totalTests ?? 0), t.totalTests],
            [String(stats?.totalQAnswered ?? 0), t.totalQAnswered],
            [String(stats?.weekScore ?? 0), t.thisWeek],
            [String(stats?.avgScore ?? 0), t.avgScore],
          ].map(([v, l]) => (
            <div
              key={l}
              style={{
                background: dark ? 'rgba(255,255,255,.05)' : hexToRgba(primaryColor, 0.06),
                border: `1px solid ${dark ? 'rgba(255,255,255,.07)' : C.border}`,
                borderRadius: 9,
                padding: bp.isMobile ? '8px 4px' : '11px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: bp.isMobile ? 18 : 22, fontWeight: 800, color: dark ? '#fff' : C.text }}>
                {v}
              </div>
              <div
                style={{
                  fontSize: fs(12),
                  color: dark ? 'rgba(255,255,255,.4)' : C.textMuted,
                  marginTop: 2,
                  lineHeight: 1.2,
                }}
              >
                {l}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MAIN BODY */}
      <div
        style={{
          padding: bp.isMobile ? '12px 14px' : `${p}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: bp.isMobile ? 12 : 16,
        }}
      >
        {/* ROW 1 — Skill radar + Mastery rings/IRT panel */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile
              ? '1fr'
              : bp.isTablet
              ? '1fr 1fr'
              : '320px 1fr',
            gap: bp.isMobile ? 12 : 16,
            alignItems: 'start',
          }}
        >
          {/* Skill radar card */}
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 14 : 20,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <div>
                <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                  {t.skillMap}
                </div>
                <div style={{ fontSize: fs(13), color: C.textMuted }}>
                  {t.bloomsTitle}
                  {selSubj ? ` · ${localizedSubjectName(selSubj, lang)}` : ''}
                </div>
              </div>
              {selSubj && selMeta && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: selMeta.color,
                    }}
                  />
                  <span style={{ fontSize: fs(13), color: C.textSub, fontWeight: 600 }}>
                    {localizedSubjectName(selSubj, lang)}
                  </span>
                </div>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              {loading && !selSubj ? (
                <Skeleton dark={dark} w={bp.isMobile ? 148 : 165} h={bp.isMobile ? 148 : 165} r={999} />
              ) : selSubj && selMeta ? (
                <RadarChart
                  data={selSubj.blooms}
                  size={bp.isMobile ? 148 : 165}
                  color={selMeta.color}
                />
              ) : null}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {BLOOM_LABELS.map((lbl, i) => {
                  const key = BLOOM_KEYS[i];
                  const val = selSubj?.blooms[key] ?? 0;
                  const color = selMeta?.color ?? C.brand;
                  return (
                    <div
                      key={lbl}
                      style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 108 }}
                    >
                      <div style={{ fontSize: fs(13), color: C.textSub, width: 70 }}>{lbl}</div>
                      <div
                        style={{
                          flex: 1,
                          height: 4,
                          background: C.border,
                          borderRadius: 99,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: 4,
                            width: `${val}%`,
                            background: color,
                            borderRadius: 99,
                          }}
                        />
                      </div>
                      <div
                        style={{
                          fontSize: fs(13),
                          fontWeight: 700,
                          color: C.text,
                          width: 26,
                          textAlign: 'right',
                        }}
                      >
                        {val}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mastery rings + IRT panel */}
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 14 : 20,
            }}
          >
            <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 14 }}>
              {t.masteryPerSubject}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: bp.isMobile ? 'repeat(3,1fr)' : 'repeat(5,1fr)',
                gap: bp.isMobile ? 8 : 10,
                marginBottom: 14,
              }}
            >
              {loading && subjects.length === 0
                ? [1, 2, 3].map((i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '9px 4px' }}>
                      <Skeleton dark={dark} w={bp.isMobile ? 54 : 64} h={bp.isMobile ? 54 : 64} r={999} />
                      <Skeleton dark={dark} w={60} h={12} />
                    </div>
                  ))
                : subjects.slice(0, 5).map((s) => {
                    const meta = getSubjectMeta(s.name);
                    const isSel = selSubj?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => setSelSubjId(s.id)}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 5,
                          padding: '9px 4px',
                          border: `1.5px solid ${isSel ? meta.color : C.border}`,
                          borderRadius: 11,
                          background: isSel ? getSubjectBg(meta, dark) : C.bg,
                          cursor: 'pointer',
                        }}
                      >
                        <Ring pct={masteryToPct(s.theta)} color={meta.color} size={bp.isMobile ? 54 : 64} />
                        <div style={{ fontSize: fs(13), fontWeight: 700, color: isSel ? meta.color : C.textSub }}>
                          {localizedSubjectName(s, lang)}
                        </div>
                      </button>
                    );
                  })}
            </div>
            {selSubj && selMeta && (
              <div style={{ background: getSubjectBg(selMeta, dark), borderRadius: 11, padding: '12px 14px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6,
                  }}
                >
                  <div>
                    <div style={{ fontSize: fs(15), fontWeight: 700, color: selMeta.color }}>
                      {t.irtAbility} · {localizedSubjectName(selSubj, lang)}
                    </div>
                    <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 1 }}>
                      {t.irtLabel} {selSubj.theta.toFixed(2)} ·{' '}
                      {getMasteryLabelLocalized(selSubj.theta, t)}
                    </div>
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: selMeta.color }}>
                    {masteryToPct(selSubj.theta)}
                  </div>
                </div>
                <div
                  style={{
                    height: 6,
                    background: C.borderMid,
                    borderRadius: 99,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: 6,
                      width: `${masteryToPct(selSubj.theta)}%`,
                      background: selMeta.color,
                      borderRadius: 99,
                    }}
                  />
                </div>
                <Btn
                  onClick={() => startQuiz(selSubj.id)}
                  full
                  disabled={activePracticeId === selSubj.id}
                  style={{ marginTop: 10, background: selMeta.color, opacity: activePracticeId === selSubj.id ? 0.75 : 1, transition: 'opacity 0.15s' }}
                >
                  {activePracticeId === selSubj.id ? '...' : `${t.practice} ${localizedSubjectName(selSubj, lang)} →`}
                </Btn>
              </div>
            )}
          </div>
        </div>

        {/* ROW 2 — Activity + Trend */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
            gap: bp.isMobile ? 12 : 16,
          }}
        >
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 16 : 22,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
              }}
            >
              <div>
                <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                  {t.weeklyActivity}
                </div>
                <div style={{ fontSize: fs(13), color: C.textMuted, marginTop: 2 }}>
                  {t.last7days}
                </div>
              </div>
              <Badge bg={C.greenLight} color={C.green}>
                {weekTotalDays} {t.activeDays}
              </Badge>
            </div>
            {loading && activity.length === 0
              ? <Skeleton dark={dark} w="100%" h={80} r={8} />
              : <BarChart7
                  data={
                    activity.length > 0
                      ? activity
                      : Array.from({ length: 7 }, (_, i) => ({
                          day: [t.dayMon, t.dayTue, t.dayWed, t.dayThu, t.dayFri, t.daySat, t.daySun][i],
                          score: 0,
                        }))
                  }
                  color={C.brand}
                />
            }
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 8,
                marginTop: 14,
                padding: '10px 0 0',
                borderTop: `1px solid ${C.border}`,
              }}
            >
              {[
                [String(weekScore), t.totalScore, C.brand],
                [String(weekBest), t.bestScore, C.green],
                [`${weekTotalDays}/7`, t.activeDaysLabel, C.amber],
              ].map(([v, l, c]) => (
                <div
                  key={l as string}
                  style={{
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 800, color: c as string }}>{v}</div>
                  <div style={{ fontSize: fs(13), color: C.textMuted, marginTop: 2 }}>{l}</div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 14 : 20,
            }}
          >
            <div style={{ fontSize: fs(15), fontWeight: 700, color: C.text, marginBottom: 3 }}>
              {t.masteryTrend}
            </div>
                <div style={{ fontSize: fs(13), color: C.textMuted, marginBottom: 12 }}>
                  {t.last5weeks}
                </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {loading && subjects.length === 0
                ? [1, 2, 3].map((i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Skeleton dark={dark} w={100} h={14} />
                        <Skeleton dark={dark} w={36} h={14} />
                      </div>
                      <Skeleton dark={dark} w="100%" h={34} />
                    </div>
                  ))
                : subjects.slice(0, 3).map((s) => {
                    const meta = getSubjectMeta(s.name);
                    const series = trendBySubject.get(s.id)?.points ?? [s.theta, s.theta, s.theta, s.theta, s.theta];
                    const latest = series[series.length - 1] ?? s.theta;
                    return (
                      <div key={s.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                          <div style={{ fontSize: fs(14), color: C.textSub, fontWeight: 500 }}>
                            {meta.icon} {localizedSubjectName(s, lang)}
                          </div>
                          <div style={{ fontSize: fs(14), fontWeight: 800, color: meta.color }}>
                            {Math.round(latest * 100)}%
                          </div>
                        </div>
                        <Sparkline points={series} color={meta.color} h={34} />
                      </div>
                    );
                  })}
              {!loading && subjects.length === 0 && (
                <div style={{ color: C.textMuted, fontSize: fs(14) }}>{t.noDataYet}</div>
              )}
            </div>
          </div>
        </div>

        {/* ROW 3 — Recent + Quick start + Leaderboard mini */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
            gap: bp.isMobile ? 12 : 16,
          }}
        >
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 14 : 20,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                {t.recentSessions}
              </div>
              <Link
                href="/history"
                style={{
                  fontSize: fs(14),
                  color: C.brand,
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                {t.viewAll} →
              </Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {recent.slice(0, 4).map((h) => {
                const meta = getSubjectMeta(h.subjectName);
                const pct = Math.round(h.mastery * 100);
                return (
                  <Link
                    key={h.id}
                    href={`/history`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '9px 11px',
                      background: C.bg,
                      borderRadius: 9,
                      textDecoration: 'none',
                    }}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        background: getSubjectBg(meta, dark),
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 13,
                        color: meta.color,
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {meta.icon}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: fs(15), fontWeight: 600, color: C.text }}>
                        {localizedSubjectName(h, lang)}
                      </div>
                      <div style={{ fontSize: fs(13), color: C.textMuted }}>
                        {formatDateShort(h.endedAt, lang)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div
                        style={{
                          fontSize: fs(16),
                          fontWeight: 800,
                          color: h.score > 0 ? C.text : C.textMuted,
                        }}
                      >
                        {h.score > 0 ? h.score : '–'}
                      </div>
                      <Badge
                        bg={pct > 45 ? C.greenLight : C.brandLight}
                        color={pct > 45 ? C.green : C.brand}
                        style={{ fontSize: 10 }}
                      >
                        {pct}%
                      </Badge>
                    </div>
                  </Link>
                );
              })}
              {recent.length === 0 && (
                <div style={{ color: C.textMuted, fontSize: fs(14), textAlign: 'center', padding: 12 }}>
                  {t.noSessionHistory}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 16,
                padding: bp.isMobile ? 14 : 20,
                flex: 1,
              }}
            >
              <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 12 }}>
                {t.startPractice}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {subjects.slice(0, 4).map((s) => {
                  const meta = getSubjectMeta(s.name);
                  const isActive = activePracticeId === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => startQuiz(s.id)}
                      disabled={isActive}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '10px 11px',
                        background: getSubjectBg(meta, dark),
                        border: `1px solid ${meta.color}20`,
                        borderRadius: 9,
                        cursor: isActive ? 'default' : 'pointer',
                        textAlign: 'left',
                        opacity: isActive ? 0.7 : 1,
                        transition: 'opacity 0.15s',
                      }}
                    >
                      <span style={{ fontSize: 17, color: meta.color }}>
                        {isActive ? '⏳' : meta.icon}
                      </span>
                      <div>
                        <div style={{ fontSize: fs(14), fontWeight: 700, color: C.text }}>
                          {localizedSubjectName(s, lang)}
                        </div>
                        <div style={{ fontSize: fs(13), color: C.textMuted }}>
                          {masteryToPct(s.theta)}%
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            {/* Mini leaderboard */}
            <div
              style={{
                background: dark ? `linear-gradient(135deg,${heroDark},${heroMid})` : C.surface,
                border: `1px solid ${dark ? 'rgba(255,255,255,.07)' : C.border}`,
                borderRadius: 16,
                padding: bp.isMobile ? 12 : 16,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 9,
                }}
              >
                <div style={{ fontSize: fs(15), fontWeight: 700, color: dark ? '#fff' : C.text }}>{t.top3}</div>
                <span style={{ fontSize: fs(13), color: dark ? 'rgba(255,255,255,.35)' : C.textMuted }}>
                  {t.allSubjects}
                </span>
              </div>
              {leaders.slice(0, 3).map((r, i) => {
                const ringColor =
                  r.rank === 1 ? C.gold : r.rank === 2 ? C.silver : C.bronze;
                return (
                  <div
                    key={r.studentId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '6px 0',
                      borderBottom: i < Math.min(2, leaders.length - 1)
                        ? `1px solid ${dark ? 'rgba(255,255,255,.05)' : C.border}`
                        : 'none',
                    }}
                  >
                    <div style={{ fontSize: 15, width: 22 }}>
                      {r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : '🥉'}
                    </div>
                    <Av ini={initials(r.name)} size={24} bg={ringColor} />
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          fontSize: fs(14),
                          fontWeight: 600,
                          color: dark ? 'rgba(255,255,255,.85)' : C.text,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: 130,
                        }}
                      >
                        {r.name}
                      </div>
                    </div>
                    <div style={{ fontSize: fs(15), fontWeight: 800, color: dark ? '#fff' : C.text }}>{r.score}</div>
                  </div>
                );
              })}
              {me && (
                <div
                  style={{
                    marginTop: 7,
                    paddingTop: 7,
                    borderTop: `1px dashed ${dark ? 'rgba(255,255,255,.1)' : C.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: fs(14),
                      color: dark ? 'rgba(255,255,255,.35)' : C.textMuted,
                      width: 22,
                    }}
                  >
                    #{me.rank}
                  </span>
                  <Av ini={ini} size={22} bg={C.brand} />
                  <span
                    style={{
                      flex: 1,
                      fontSize: fs(14),
                      color: dark ? 'rgba(255,255,255,.55)' : C.textSub,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {fullName}
                  </span>
                  <span style={{ fontSize: fs(14), fontWeight: 800, color: C.brand }}>
                    {me.score}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

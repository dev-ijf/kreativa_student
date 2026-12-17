'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { BookOpen, ChevronRight, Play } from 'lucide-react';
import { BarChart7, RadarChart, Sparkline } from '@/components/dashboard/Charts';
import { Av, Badge, Btn, MasteryBar, Ring } from '@/components/ui';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useLevelName } from '@/hooks/useLevelName';
import { darkenHex, hexToRgba, isLightColor } from '@/lib/color-utils';
import { getMasteryLabelLocalized, masteryToPct } from '@/lib/irt/engine';
import { useNavPending } from '@/lib/nav-pending';
import { usePortalTheme } from '@/lib/portal-theme';
import { useStudentCopy } from '@/lib/student-copy';
import { getSubjectBg, getSubjectMeta, localizedSubjectName } from '@/lib/subjects';
import { useApp } from '@/lib/theme';

interface SubjectInfo {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
  theta: number;
  blooms: Record<string, number>;
}

interface Stats {
  totalTests: number;
  totalQAnswered: number;
  weekScore: number;
  avgScore: number;
  bestStreak: number;
  ovr: number;
}

interface HistoryItem {
  id: number;
  subjectName: string;
  nameEn?: string;
  nameId?: string;
  score: number;
  endedAt: string | null;
  total: number;
  correct: number;
  otherGrade?: number | null;
}

interface RankItem {
  rank: number;
  studentId: number;
  name: string;
  score: number;
  isCurrentUser: boolean;
}

// Always refresh, so the numbers are current after a session
const FRESH = { staleMs: 0 };

function initials(name: string): string {
  return (name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || 'S').toUpperCase();
}

export default function AdaptiveDashboardPage() {
  const { C, t, lang, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();
  const { pendingHref, begin } = useNavPending();
  const { data: session } = useSession();
  const { primaryColor, secondaryColor } = usePortalTheme();
  const levelName = useLevelName();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const subjectData = useCachedFetch<{ subjects: SubjectInfo[]; hasClass: boolean }>('/api/subjects', FRESH);
  const statsData = useCachedFetch<Stats>('/api/dashboard/stats', FRESH);
  const activityData = useCachedFetch<{ activity: { day: string; score: number }[] }>('/api/dashboard/activity', FRESH);
  const trendData = useCachedFetch<{ trend: { subjectId: number; points: number[] }[] }>('/api/dashboard/trend', FRESH);
  const historyData = useCachedFetch<{ history: HistoryItem[] }>('/api/history?limit=4', FRESH);
  const boardData = useCachedFetch<{ leaderboard: RankItem[]; myRank: RankItem | null }>('/api/leaderboard?limit=3', FRESH);

  const requests = [subjectData, statsData, activityData, trendData, historyData, boardData];
  const failed = requests.filter((r) => r.error && !r.data && !r.loading);

  const subjects = subjectData.data?.subjects ?? [];
  const selected = subjects.find((s) => s.id === selectedId) ?? subjects[0];
  const stats = statsData.data;
  const activity = activityData.data?.activity ?? [];
  const trend = trendData.data?.trend ?? [];
  const recent = historyData.data?.history ?? [];
  const leaders = boardData.data?.leaderboard ?? [];
  const me = boardData.data?.myRank ?? null;
  const board = me && !leaders.some((r) => r.isCurrentUser) ? [...leaders, me] : leaders;

  const fullName = session?.user?.fullName || session?.user?.name || tx.student;
  const avColor = isLightColor(primaryColor) ? secondaryColor || '#4B3FD8' : primaryColor;
  const accentText = dark ? C.text : C.brand;
  const activeDays = activity.filter((d) => d.score > 0).length;
  const number = (n: number | undefined) => (n == null ? '–' : n.toLocaleString(tx.dateLocale));

  const go = (href: string) => {
    begin(href);
    router.push(href);
  };

  const p = bp.isMobile ? 14 : bp.isTablet ? 20 : 28;
  const gap = bp.isMobile ? 12 : 16;
  const card: React.CSSProperties = {
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 16,
    padding: bp.isMobile ? 14 : 20,
    minWidth: 0,
  };
  const heading = (title: string, desc?: string, href?: string) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
      <div>
        <h2 style={{ fontSize: fs(18), fontWeight: 700, color: C.text, margin: 0 }}>{title}</h2>
        {desc && <div style={{ fontSize: fs(14), color: C.textSub, marginTop: 2 }}>{desc}</div>}
      </div>
      {href && (
        <button
          type="button"
          disabled={!!pendingHref}
          onClick={() => go(href)}
          style={{
            display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0, padding: '4px 0', border: 'none', background: 'none',
            color: accentText, fontFamily: 'inherit', fontSize: fs(14), fontWeight: 600, cursor: 'pointer',
          }}
        >
          {t.viewAll} <ChevronRight size={16} aria-hidden />
        </button>
      )}
    </div>
  );
  const note = (text: string) => (
    <div style={{ padding: '20px 8px', textAlign: 'center', fontSize: fs(14), color: C.textSub }}>{text}</div>
  );

  return (
    <div style={{ flex: 1, paddingBottom: bp.isMobile ? 12 : 0 }}>
      {/* Student */}
      <div style={{ padding: bp.isMobile ? '20px 14px 8px' : `${p}px ${p}px 4px`, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Av
          ini={initials(fullName)}
          size={bp.isMobile ? 46 : 58}
          bg={`linear-gradient(135deg,${avColor},${darkenHex(avColor, 0.75)})`}
          style={{ fontSize: bp.isMobile ? 17 : 22, boxShadow: `0 0 0 3px ${hexToRgba(avColor, 0.35)}` }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: fs(14), color: C.textSub, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 2 }}>
            {levelName ?? 'Adaptive Learning'}
          </div>
          <h1 style={{ fontSize: bp.isMobile ? 19 : 24, fontWeight: 800, color: C.text, margin: 0 }}>{fullName}</h1>
          <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
            {me && <Badge bg={C.surface2} color={C.textSub}>🏆 #{me.rank}</Badge>}
            {(stats?.bestStreak ?? 0) > 0 && (
              <Badge bg={C.amberLight} color={C.amber}>🔥 {stats?.bestStreak}×</Badge>
            )}
            {stats && (
              <Badge bg={C.brandLight} color={accentText}>⚡ {getMasteryLabelLocalized(stats.ovr / 100, t)}</Badge>
            )}
          </div>
        </div>
      </div>

      <div style={{ padding: bp.isMobile ? '12px 14px' : p, display: 'flex', flexDirection: 'column', gap }}>
        {failed.length > 0 && (
          <div role="alert" style={{ ...card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: fs(15), color: C.text }}>
            {tx.errorGeneric}
            <Btn ghost sm onClick={() => failed.forEach((r) => r.refetch())}>{tx.tryAgain}</Btn>
          </div>
        )}

        {/* Numbers */}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${bp.isMobile ? 2 : 5}, minmax(0, 1fr))`, gap: 10 }}>
          {[
            { label: tx.overall, value: stats ? `${stats.ovr}%` : '–', color: accentText, wide: bp.isMobile },
            { label: tx.sessionsDone, value: number(stats?.totalTests), color: C.text },
            { label: tx.questionsDone, value: number(stats?.totalQAnswered), color: C.text },
            { label: tx.pointsThisWeek, value: number(stats?.weekScore), color: C.text },
            { label: tx.avgPoints, value: number(stats?.avgScore), color: C.text },
          ].map(({ label, value, color, wide }) => (
            <div
              key={label}
              style={{ ...card, borderRadius: 12, padding: bp.isMobile ? '12px 8px' : '16px 12px', textAlign: 'center', gridColumn: wide ? '1 / -1' : undefined }}
            >
              <div style={{ fontSize: fs(bp.isMobile ? 22 : 26), fontWeight: 900, color, lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 6, lineHeight: 1.3 }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Mastery per subject + thinking skills */}
        {selected ? (
          <div style={{ display: 'grid', gridTemplateColumns: bp.isDesktop ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)', gap }}>
            <section style={{ ...card, display: 'flex', flexDirection: 'column' }}>
              {heading(t.masteryPerSubject, subjects.length > 1 ? tx.chooseSubject : undefined)}
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${bp.isMobile ? 96 : 120}px, 1fr))`, gap: 10, marginBottom: 14 }}>
                {subjects.map((s) => {
                  const current = s.id === selected.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={current}
                      onClick={() => setSelectedId(s.id)}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px 6px',
                        border: `2px solid ${current ? C.brand : C.border}`, borderRadius: 12,
                        background: current ? C.brandLight : C.surface, color: current ? accentText : C.text,
                        fontFamily: 'inherit', fontSize: fs(14), fontWeight: 700, lineHeight: 1.25, cursor: 'pointer',
                      }}
                    >
                      <Ring pct={masteryToPct(s.theta)} color={C.brand} size={76} />
                      {localizedSubjectName(s, lang)}
                    </button>
                  );
                })}
              </div>
              <div style={{ background: C.surface2, borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>{tx.abilityIn(localizedSubjectName(selected, lang))}</div>
                    <div style={{ fontSize: fs(14), color: C.textSub }}>{getMasteryLabelLocalized(selected.theta, t)}</div>
                  </div>
                  <div style={{ fontSize: fs(22), fontWeight: 900, color: accentText }}>{masteryToPct(selected.theta)}%</div>
                </div>
                <div style={{ margin: '6px 0 14px' }}>
                  <MasteryBar pct={masteryToPct(selected.theta)} h={8} />
                </div>
                <Btn full disabled={!!pendingHref} onClick={() => go(`/adaptive/${selected.id}`)}>
                  <Play size={15} fill="currentColor" aria-hidden />
                  {tx.practiceSubject(localizedSubjectName(selected, lang))}
                </Btn>
              </div>
            </section>

            <section style={card}>
              {heading(tx.thinkingSkills, tx.thinkingSkillsDesc)}
              <div style={{ display: 'flex', flexDirection: bp.isTablet ? 'row' : 'column', alignItems: 'center', gap: 18 }}>
                <div aria-hidden style={{ flexShrink: 0, padding: '4px 12px' }}>
                  <RadarChart data={selected.blooms} size={180} color={C.brand} />
                </div>
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {tx.thinkingLevels.map((label, i) => {
                    const value = selected.blooms[`C${i + 1}`] ?? 0;
                    return (
                      <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: fs(14) }}>
                        <span style={{ width: fs(122), flexShrink: 0, color: C.textSub }}>C{i + 1} {label}</span>
                        <span style={{ flex: 1, height: 6, borderRadius: 3, background: C.border, overflow: 'hidden' }}>
                          <span style={{ display: 'block', height: '100%', width: `${value}%`, borderRadius: 3, background: C.brand }} />
                        </span>
                        <span style={{ width: fs(40), textAlign: 'right', fontWeight: 700, color: C.text }}>{value}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        ) : (
          <section style={{ ...card, padding: '36px 24px', textAlign: 'center' }}>
            {subjectData.loading ? (
              <span style={{ color: C.textSub }}>{tx.loading}</span>
            ) : (
              <>
                <BookOpen size={40} color={C.textSub} aria-hidden style={{ margin: '0 auto 12px', display: 'block' }} />
                <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>{subjectData.data ? tx.noSubjectsTitle : tx.errorGeneric}</div>
                {subjectData.data && (
                  <div style={{ fontSize: fs(14), color: C.textSub, marginTop: 4 }}>
                    {subjectData.data.hasClass ? tx.noSubjectsDesc : tx.noClassDesc}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Activity + trend */}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${bp.isMobile ? 1 : 2}, minmax(0, 1fr))`, gap }}>
          <section style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              {heading(t.weeklyActivity, t.last7days)}
              <Badge bg={C.greenLight} color={C.green} style={{ alignSelf: 'flex-start', whiteSpace: 'nowrap' }}>
                {activeDays} {t.activeDays}
              </Badge>
            </div>
            <BarChart7
              color={C.brand}
              data={activity.map((d) => ({
                day: new Date(`${d.day}T00:00:00`).toLocaleDateString(tx.dateLocale, { weekday: 'short' }),
                score: d.score,
              }))}
            />
          </section>

          <section style={card}>
            {heading(t.masteryTrend, t.last5weeks)}
            {trend.length === 0 ? note(trendData.loading ? tx.loading : t.noDataYet) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {subjects.filter((s) => trend.some((x) => x.subjectId === s.id)).slice(0, 3).map((s) => {
                  const points = trend.find((x) => x.subjectId === s.id)!.points;
                  return (
                    <div key={s.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: fs(14) }}>
                        <span style={{ color: C.textSub }}>{localizedSubjectName(s, lang)}</span>
                        <span style={{ fontWeight: 800, color: C.text }}>{masteryToPct(points[points.length - 1])}%</span>
                      </div>
                      <Sparkline points={points} color={C.brand} h={40} />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Latest sessions + leaderboard */}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${bp.isMobile ? 1 : 2}, minmax(0, 1fr))`, gap, alignItems: 'start' }}>
          <section style={card}>
            {heading(t.recentSessions, undefined, '/adaptive/history')}
            {recent.length === 0 ? note(historyData.loading ? tx.loading : t.noSessionHistory) : recent.map((h) => {
              const meta = getSubjectMeta(h.subjectName);
              return (
                <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0' }}>
                  <span
                    aria-hidden
                    style={{
                      width: 38, height: 38, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: getSubjectBg(meta, dark), color: dark ? C.text : meta.color, fontSize: 17, fontWeight: 700,
                    }}
                  >
                    {meta.icon}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: fs(15), fontWeight: 700, color: C.text }}>{localizedSubjectName(h, lang)}{h.otherGrade != null ? ` · ${tx.gradeNo(h.otherGrade)}` : ''}</div>
                    <div style={{ fontSize: fs(13), color: C.textSub }}>
                      {h.endedAt && new Date(h.endedAt).toLocaleDateString(tx.dateLocale, { day: 'numeric', month: 'short' })} · {h.correct}/{h.total} {tx.correctCount}
                    </div>
                  </div>
                  <span style={{ fontSize: fs(15), fontWeight: 800, color: C.text }}>{number(h.score)} {tx.points}</span>
                </div>
              );
            })}
          </section>

          <section style={card}>
            {heading(`🏆 ${tx.leaderboard}`, undefined, '/adaptive/leaderboard')}
            {board.length === 0 ? note(boardData.loading ? tx.loading : tx.noLeaderboard) : board.map((r) => (
              <div
                key={r.studentId}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px', margin: '0 -8px', borderRadius: 12,
                  background: r.isCurrentUser ? C.brandLight : 'transparent',
                }}
              >
                <span style={{ minWidth: 28, textAlign: 'center', fontSize: r.rank <= 3 ? 18 : fs(14), fontWeight: 700, color: C.textSub }}>
                  {['🥇', '🥈', '🥉'][r.rank - 1] ?? `#${r.rank}`}
                </span>
                <Av ini={initials(r.name)} size={32} bg={[C.gold, C.silver, C.bronze][r.rank - 1] ?? C.brand} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: fs(15), fontWeight: 600, color: C.text }}>
                  {r.name}{r.isCurrentUser && ` (${tx.you})`}
                </span>
                <span style={{ fontSize: fs(14), fontWeight: 700, color: C.textSub, whiteSpace: 'nowrap' }}>{number(r.score)} {tx.points}</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

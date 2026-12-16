'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useSession } from 'next-auth/react';
import { Av, Badge, Btn } from '@/components/ui';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { usePortalTheme } from '@/lib/portal-theme';
import { darkenHex, hexToRgba, isLightColor } from '@/lib/color-utils';

interface TkaMeData {
  enrolled: boolean;
  xp?: number;
  streakCurrent?: number;
  programName?: string;
  lbPosition?: number | null;
}

interface WeekStatus {
  weekNo: number;
  title: string;
  totalSets: number;
  doneSets: number;
  hasTryout: boolean;
  tryoutOpen: boolean;
}

interface TkaMapData {
  enrolled: boolean;
  weeks: WeekStatus[];
}

interface LeaderboardEntry {
  rank: number;
  enrollmentId: number;
  name: string;
  xp: number;
  isMe: boolean;
}

interface MasteryGroup {
  groupId: number;
  name: string;
  totalSkills: number;
  kuasai: number;
  cakap: number;
  berkembang: number;
  belum: number;
  avgAccuracy: number | null;
}

function initials(name: string | undefined | null): string {
  if (!name) return 'S';
  return (
    name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || 'S'
  ).toUpperCase();
}

function XPBar({ xp, color }: { xp: number; color: string }) {
  const milestone = Math.ceil((xp + 1) / 500) * 500;
  const prev = milestone - 500;
  const pct = Math.min(100, ((xp - prev) / 500) * 100);
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,.9)' }}>{xp} XP</span>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,.5)' }}>→ {milestone}</span>
      </div>
      <div style={{ height: 6, background: 'rgba(255,255,255,.15)', borderRadius: 3, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: hexToRgba(color, 0.9),
            borderRadius: 3,
            transition: 'width 0.5s ease',
          }}
        />
      </div>
    </div>
  );
}

function SkillGroupCard({
  group,
  C,
  fs,
}: {
  group: MasteryGroup;
  C: ReturnType<typeof useApp>['C'];
  fs: ReturnType<typeof useApp>['fs'];
}) {
  const tx = useStudentCopy();
  const kuasaiPct = group.totalSkills > 0 ? Math.round((group.kuasai / group.totalSkills) * 100) : 0;
  const color =
    kuasaiPct >= 70 ? '#10b981' : kuasaiPct >= 40 ? '#f59e0b' : '#6366f1';
  return (
    <div
      style={{
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        padding: '12px 14px',
      }}
    >
      <div style={{ fontSize: fs(13), fontWeight: 700, color: C.text, marginBottom: 8 }}>
        {group.name}
      </div>
      <div style={{ height: 5, background: C.border, borderRadius: 3, overflow: 'hidden', marginBottom: 6 }}>
        <div
          style={{
            height: '100%',
            width: `${kuasaiPct}%`,
            background: color,
            borderRadius: 3,
          }}
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: fs(12), color: C.textSub }}>
          {group.kuasai}/{group.totalSkills} {tx.mastered}
        </span>
        <span style={{ fontSize: fs(13), fontWeight: 800, color }}>
          {kuasaiPct}%
        </span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { C, t, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const { data: authSession } = useSession();
  const router = useRouter();
  const { primaryColor, secondaryColor } = usePortalTheme();

  const avColor = isLightColor(primaryColor) ? (secondaryColor || '#4B3FD8') : primaryColor;
  const heroDark = darkenHex(primaryColor, 0.22);
  const heroMid = darkenHex(primaryColor, 0.38);
  const heroAccent = hexToRgba(primaryColor, 0.12);

  const fullName = authSession?.user?.fullName || authSession?.user?.name || tx.student;
  const ini = initials(fullName);

  const { data: meData } = useCachedFetch<TkaMeData>('/api/tka/me');
  const { data: mapData } = useCachedFetch<TkaMapData>('/api/tka/map');
  const { data: lbData } = useCachedFetch<{ enrolled: boolean; entries: LeaderboardEntry[] }>('/api/tka/leaderboard');
  const { data: masteryData } = useCachedFetch<{ enrolled: boolean; groups: MasteryGroup[] }>('/api/tka/mastery');

  const weeks = mapData?.weeks ?? [];
  const completedWeeks = weeks.filter((w) => w.doneSets >= w.totalSets && w.totalSets > 0).length;
  const totalWeeks = weeks.length;
  const progressPct = totalWeeks > 0 ? Math.round((completedWeeks / totalWeeks) * 100) : 0;

  const nextWeek = weeks.find((w) => w.doneSets < w.totalSets || w.totalSets === 0);

  const groups = masteryData?.groups ?? [];
  const totalSkills = groups.reduce((s, g) => s + g.totalSkills, 0);
  const kuasaiTotal = groups.reduce((s, g) => s + g.kuasai, 0);
  const avgAccuracy = groups.length > 0
    ? groups.filter((g) => g.avgAccuracy !== null).reduce((s, g) => s + (g.avgAccuracy ?? 0), 0) /
      Math.max(1, groups.filter((g) => g.avgAccuracy !== null).length)
    : null;

  const top3 = (lbData?.entries ?? []).filter((e) => e.rank <= 3);
  const meEntry = (lbData?.entries ?? []).find((e) => e.isMe);

  const p = bp.isMobile ? 14 : bp.isTablet ? 20 : 28;

  return (
    <div style={{ flex: 1, paddingBottom: bp.isMobile ? 86 : 0 }}>
      {/* HERO BAND */}
      <div
        style={{
          background: dark
            ? `linear-gradient(135deg,${heroDark} 0%,${heroMid} 50%,${heroDark} 100%)`
            : C.surface,
          borderBottom: dark ? 'none' : `1px solid ${C.border}`,
          padding: bp.isMobile ? '20px 14px' : '28px 28px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {dark && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `radial-gradient(circle,${heroAccent} 1px,transparent 1px)`,
              backgroundSize: '24px 24px',
              pointerEvents: 'none',
            }}
          />
        )}

        <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          {/* Avatar + name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ position: 'relative' }}>
              <Av
                ini={ini}
                size={bp.isMobile ? 46 : 58}
                bg={`linear-gradient(135deg,${avColor},${darkenHex(avColor, 0.75)})`}
                style={{ fontSize: bp.isMobile ? 17 : 22, boxShadow: `0 0 0 3px ${hexToRgba(avColor, 0.35)}` }}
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
              <div style={{ fontSize: fs(12), color: dark ? 'rgba(255,255,255,.4)' : C.textMuted, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 2 }}>
                {meData?.programName ?? 'Misi 90: TKA'}
              </div>
              <div style={{ fontSize: bp.isMobile ? 19 : 24, fontWeight: 800, color: dark ? '#fff' : C.text }}>
                {fullName}
              </div>
              <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                {meEntry && (
                  <Badge
                    bg={dark ? 'rgba(255,255,255,.08)' : hexToRgba(primaryColor, 0.08)}
                    color={dark ? 'rgba(255,255,255,.6)' : C.textSub}
                  >
                    🏆 #{meEntry.rank}
                  </Badge>
                )}
                {(meData?.streakCurrent ?? 0) > 0 && (
                  <Badge bg={dark ? 'rgba(245,158,11,.2)' : C.amberLight} color={dark ? '#FCD34D' : C.amber}>
                    🔥 {meData?.streakCurrent}×
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* XP */}
          {meData?.enrolled && (
            <div
              style={{
                background: dark ? 'rgba(255,255,255,.05)' : hexToRgba(primaryColor, 0.06),
                border: `1px solid ${dark ? 'rgba(255,255,255,.1)' : C.border}`,
                borderRadius: 12,
                padding: bp.isMobile ? '10px 14px' : '14px 20px',
                minWidth: bp.isMobile ? 160 : 200,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <XPBar xp={meData?.xp ?? 0} color={primaryColor} />
            </div>
          )}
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
        {/* Not enrolled banner */}
        {meData && !meData.enrolled && (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: '20px 24px', textAlign: 'center' }}>
            <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 6 }}>{tx.notEnrolledTitle}</div>
            <div style={{ fontSize: fs(14), color: C.textMuted }}>{tx.notEnrolledDesc}</div>
          </div>
        )}

        {/* ROW 1 — Progress + Stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
            gap: bp.isMobile ? 12 : 16,
          }}
        >
          {/* Progress card */}
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 14 : 20,
            }}
          >
            <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 4 }}>
              {tx.programProgress}
            </div>
            <div style={{ fontSize: fs(13), color: C.textMuted, marginBottom: 14 }}>
              {meData?.programName ?? 'TKA'}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8 }}>
              <div>
                <span style={{ fontSize: bp.isMobile ? 32 : 40, fontWeight: 900, color: C.brand, lineHeight: 1 }}>
                  {completedWeeks}
                </span>
                <span style={{ fontSize: fs(16), color: C.textMuted, marginLeft: 4 }}>/ {totalWeeks} {tx.weeks}</span>
              </div>
              <span style={{ fontSize: fs(14), fontWeight: 700, color: C.brand }}>{progressPct}%</span>
            </div>

            <div style={{ height: 8, background: C.border, borderRadius: 4, overflow: 'hidden', marginBottom: 14 }}>
              <div
                style={{
                  height: '100%',
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #10b981, #6ee7b7)',
                  borderRadius: 4,
                  transition: 'width 0.5s ease',
                }}
              />
            </div>

            {nextWeek && (
              <Btn
                full
                onClick={() => router.push(`/tka/${nextWeek.weekNo}`)}
                style={{ background: C.brand }}
              >
                {tx.continueToWeek(nextWeek.weekNo, nextWeek.title)} →
              </Btn>
            )}
            {!nextWeek && completedWeeks > 0 && (
              <div style={{ textAlign: 'center', fontSize: fs(14), color: '#10b981', fontWeight: 700 }}>
                🎉 {tx.allWeeksDone}
              </div>
            )}
          </div>

          {/* Stat tiles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: bp.isMobile ? 10 : 12 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 10,
              }}
            >
              {[
                { label: tx.skillsMastered, value: `${kuasaiTotal}/${totalSkills}`, color: '#10b981' },
                { label: tx.avgAccuracy, value: avgAccuracy !== null ? `${Math.round(avgAccuracy * 100)}%` : '–', color: '#6366f1' },
                { label: tx.streak, value: `${meData?.streakCurrent ?? 0}×`, color: '#f59e0b' },
              ].map(({ label, value, color }) => (
                <div
                  key={label}
                  style={{
                    background: C.surface,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: bp.isMobile ? '12px 8px' : '16px 12px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: bp.isMobile ? 20 : 26, fontWeight: 900, color, lineHeight: 1 }}>
                    {value}
                  </div>
                  <div style={{ fontSize: fs(11), color: C.textMuted, marginTop: 4, lineHeight: 1.3 }}>
                    {label}
                  </div>
                </div>
              ))}
            </div>

            {/* Diagnostic or TKA button */}
            <button
              onClick={() => router.push('/tka')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                width: '100%',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: '#fff',
                border: 'none',
                borderRadius: 12,
                padding: '14px 20px',
                cursor: 'pointer',
                textAlign: 'left',
                flex: 1,
              }}
            >
              <span style={{ fontSize: 24 }}>🎯</span>
              <div>
                <div style={{ fontSize: fs(14), fontWeight: 700 }}>{tx.viewProgramMap}</div>
                <div style={{ fontSize: fs(11), opacity: 0.8 }}>{tx.programMapDesc}</div>
              </div>
              <span style={{ marginLeft: 'auto', fontSize: fs(18) }}>→</span>
            </button>
          </div>
        </div>

        {/* ROW 2 — Skill groups + Leaderboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 320px',
            gap: bp.isMobile ? 12 : 16,
            alignItems: 'start',
          }}
        >
          {/* Skill groups */}
          {groups.length > 0 && (
            <div
              style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 16,
                padding: bp.isMobile ? 14 : 20,
              }}
            >
              <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text, marginBottom: 14 }}>
                {tx.topicMastery}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: bp.isMobile ? '1fr 1fr' : 'repeat(3, 1fr)',
                  gap: 10,
                }}
              >
                {groups.map((g) => (
                  <SkillGroupCard key={g.groupId} group={g} C={C} fs={fs} />
                ))}
              </div>
            </div>
          )}

          {/* Mini leaderboard */}
          <div
            style={{
              background: dark ? `linear-gradient(135deg,${darkenHex(primaryColor, 0.22)},${darkenHex(primaryColor, 0.38)})` : C.surface,
              border: `1px solid ${dark ? 'rgba(255,255,255,.07)' : C.border}`,
              borderRadius: 16,
              padding: bp.isMobile ? 14 : 20,
            }}
          >
            <div style={{ fontSize: fs(16), fontWeight: 700, color: dark ? '#fff' : C.text, marginBottom: 14 }}>
              🏆 {tx.leaderboard}
            </div>
            {top3.map((r, i) => (
              <div
                key={r.enrollmentId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '8px 0',
                  borderBottom: i < top3.length - 1
                    ? `1px solid ${dark ? 'rgba(255,255,255,.06)' : C.border}`
                    : 'none',
                }}
              >
                <span style={{ fontSize: 16, width: 22 }}>
                  {r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : '🥉'}
                </span>
                <Av ini={initials(r.name)} size={26} bg={r.rank === 1 ? C.gold : r.rank === 2 ? C.silver : C.bronze} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: fs(14),
                      fontWeight: 600,
                      color: dark ? 'rgba(255,255,255,.85)' : C.text,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {r.name}
                  </div>
                </div>
                <span style={{ fontSize: fs(14), fontWeight: 800, color: dark ? '#fff' : C.text }}>
                  {r.xp} XP
                </span>
              </div>
            ))}
            {meEntry && !meEntry.isMe && top3.some((e) => e.isMe) ? null : meEntry && (
              <div
                style={{
                  marginTop: 8,
                  paddingTop: 8,
                  borderTop: `1px dashed ${dark ? 'rgba(255,255,255,.1)' : C.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: fs(13), color: dark ? 'rgba(255,255,255,.4)' : C.textMuted, width: 22 }}>
                  #{meEntry.rank}
                </span>
                <Av ini={ini} size={22} bg={C.brand} />
                <span style={{ flex: 1, fontSize: fs(13), color: dark ? 'rgba(255,255,255,.55)' : C.textSub }}>
                  {tx.you}
                </span>
                <span style={{ fontSize: fs(13), fontWeight: 800, color: C.brand }}>{meEntry.xp} XP</span>
              </div>
            )}
            {top3.length === 0 && (
              <div style={{ color: C.textMuted, fontSize: fs(14), textAlign: 'center', padding: 12 }}>
                {tx.noLeaderboard}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

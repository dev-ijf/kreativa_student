'use client';

import React, { useMemo, useState } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Av, Badge, ConfirmDialog, MasteryBar, Ring } from '@/components/ui';
import { getSubjectMeta, localizedSubjectName } from '@/lib/subjects';
import { getMasteryLabel, getMasteryLabelLocalized, masteryToPct } from '@/lib/irt/engine';
import { useCachedFetchAll } from '@/hooks/useCachedFetch';
import { usePortalTheme } from '@/lib/portal-theme';
import { darkenHex, hexToRgba, isLightColor } from '@/lib/color-utils';

interface ProfileSubject {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
  mastery: number;
  theta: number;
}

interface ProfileStats {
  totalTests: number;
  totalScore: number;
  totalQAnswered: number;
  bestStreak: number;
  avgScore: number;
  ovr: number;
}

interface ProfileStudent {
  id: number;
  name: string;
  nis: string;
  program: string;
  curriculum: string;
  email: string;
  className: string | null;
  levelName: string | null;
}

interface ProfileResponse {
  student: ProfileStudent;
  subjects: ProfileSubject[];
  stats: ProfileStats;
}

interface MeRank {
  rank: number;
  studentId: number;
  name: string;
  score: number;
  isCurrentUser: boolean;
}

const LEVEL_ICON: Record<string, string> = {
  Foundational: '🌱',
  Basic: '⭐',
  Menengah: '🔥',
  Mahir: '⚡',
  Expert: '👑',
};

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

export default function ProfilePage() {
  const { C, t, lang, fs, dark } = useApp();
  const bp = useBreakpoint();
  const { data: authSession } = useSession();
  const { primaryColor, secondaryColor } = usePortalTheme();
  const avColor = isLightColor(primaryColor) ? (secondaryColor || '#4B3FD8') : primaryColor;
  const heroDark = darkenHex(primaryColor, 0.22);
  const heroMid = darkenHex(primaryColor, 0.38);
  const heroAccent = hexToRgba(primaryColor, 0.12);

  const { data: fetched, loading, error: fetchError } = useCachedFetchAll<{
    profile: ProfileResponse;
    leaderboard: { myRank: MeRank | null };
  }>({
    profile: '/api/profile',
    leaderboard: '/api/leaderboard?limit=1',
  });

  const profile: ProfileResponse | null = fetched.profile ?? null;
  const me: MeRank | null = fetched.leaderboard?.myRank ?? null;

  const fullName = profile?.student?.name || authSession?.user?.fullName || authSession?.user?.name || 'Student';
  const ini = initials(fullName);

  const overallPct = profile?.stats?.ovr ?? 0;
  const overallLabel = useMemo(
    () => getMasteryLabel(overallPct / 100),
    [overallPct]
  );
  const overallLabelLocalized = getMasteryLabelLocalized(overallPct / 100, t);

  const p = bp.isMobile ? 14 : bp.isTablet ? 20 : 28;

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await signOut({ callbackUrl: '/login' });
  };

  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        paddingBottom: bp.isMobile ? 86 : 0,
      }}
    >
      {/* Hero Band */}
      <div
        style={{
          background: dark
            ? `linear-gradient(135deg,${heroDark},${heroMid})`
            : C.surface,
          borderBottom: dark ? 'none' : `1px solid ${C.border}`,
          padding: bp.isMobile ? '20px 14px 26px' : '28px 28px 34px',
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
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <Av
            ini={ini}
            size={bp.isMobile ? 52 : 68}
            bg={`linear-gradient(135deg,${avColor},${darkenHex(avColor, 0.75)})`}
            style={{
              fontSize: bp.isMobile ? 20 : 26,
              boxShadow: `0 0 0 3px ${hexToRgba(avColor, 0.35)}`,
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: fs(12),
                color: dark ? 'rgba(255,255,255,.4)' : C.textMuted,
                letterSpacing: '1px',
                textTransform: 'uppercase',
                marginBottom: 2,
              }}
            >
              {profile?.student?.levelName ? `${t.gradeBand} ${profile.student.levelName} · ` : ''}
              {t.nis} {profile?.student?.nis ?? '–'}
            </div>
            <div
              style={{
                fontSize: bp.isMobile ? 19 : 24,
                fontWeight: 800,
                color: dark ? '#fff' : C.text,
              }}
            >
              {fullName}
            </div>
            <div style={{ fontSize: fs(14), color: dark ? 'rgba(255,255,255,.45)' : C.textSub, marginTop: 2 }}>
              {profile?.student?.email ?? authSession?.user?.email ?? ''}
            </div>
            <div
              style={{
                display: 'flex',
                gap: 7,
                marginTop: 7,
                flexWrap: 'wrap',
              }}
            >
              <Badge
                bg={hexToRgba(primaryColor, dark ? 0.3 : 0.12)}
                color={dark ? '#A5B4FC' : C.brand}
                style={{ border: `1px solid ${hexToRgba(primaryColor, dark ? 0.4 : 0.25)}` }}
              >
                {LEVEL_ICON[overallLabel]} {overallLabelLocalized}
              </Badge>
              {me && (
                <Badge
                  bg={dark ? 'rgba(255,255,255,.07)' : hexToRgba(primaryColor, 0.08)}
                  color={dark ? 'rgba(255,255,255,.6)' : C.textSub}
                >
                  {t.rankLabel} #{me.rank}
                </Badge>
              )}
              <Badge bg={dark ? 'rgba(245,158,11,.2)' : C.amberLight} color={dark ? '#FCD34D' : C.amber}>
                {t.ovrLbl} {overallPct}
              </Badge>
            </div>
          </div>
          <button
            onClick={() => setLogoutOpen(true)}
            disabled={isLoggingOut}
            style={{
              padding: '7px 15px',
              border: `1px solid ${dark ? 'rgba(255,255,255,.2)' : C.border}`,
              borderRadius: 9,
              background: dark ? 'rgba(255,255,255,.05)' : hexToRgba(primaryColor, 0.06),
              color: dark ? 'rgba(255,255,255,.7)' : C.textSub,
              fontFamily: 'inherit',
              fontSize: fs(15),
              cursor: isLoggingOut ? 'default' : 'pointer',
              opacity: isLoggingOut ? 0.6 : 1,
              transition: 'opacity 0.15s',
            }}
          >
            {isLoggingOut ? '...' : t.logout}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title={t.logoutConfirmTitle}
        description={t.logoutConfirmDesc}
        cancelLabel={t.cancel}
        confirmLabel={t.confirmLogout}
        confirmDanger
        loading={isLoggingOut}
        onCancel={() => {
          if (!isLoggingOut) setLogoutOpen(false);
        }}
        onConfirm={() => void handleConfirmLogout()}
      />

      <div
        style={{
          padding: bp.isMobile ? '14px' : `${p}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {/* 4 stat tiles */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr 1fr' : 'repeat(4,1fr)',
            gap: 9,
          }}
        >
          {[
            [String(profile?.stats?.totalTests ?? 0), t.totalTests, C.brand],
            [
              String(profile?.stats?.totalQAnswered ?? 0),
              t.totalQAnswered,
              C.green,
            ],
            [`${profile?.stats?.bestStreak ?? 0}×`, t.streak, C.amber],
            [`${overallPct}%`, t.avgScore, C.brand],
          ].map(([v, l, c]) => (
            <div
              key={l}
              style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 11,
                padding: '13px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: bp.isMobile ? 22 : 24,
                  fontWeight: 800,
                  color: c,
                }}
              >
                {v}
              </div>
              <div style={{ fontSize: fs(13), color: C.textMuted, marginTop: 2 }}>
                {l}
              </div>
            </div>
          ))}
        </div>

        {/* Skill overview rings + per-subject mastery bars */}
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 14,
            padding: bp.isMobile ? '15px' : '20px 24px',
          }}
        >
          <div
            style={{
              fontSize: fs(16),
              fontWeight: 700,
              color: C.text,
              marginBottom: 14,
            }}
          >
            {t.skillOverview}
          </div>
          <div
            style={{
              display: 'flex',
              gap: bp.isMobile ? 10 : 18,
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            {(profile?.subjects ?? [])
              .filter((s) => s.mastery > 0)
              .map((s) => {
                const meta = getSubjectMeta(s.name);
                return (
                  <Ring
                    key={s.id}
                    pct={masteryToPct(s.theta)}
                    color={meta.color}
                    size={bp.isMobile ? 58 : 68}
                    label={localizedSubjectName(s, lang)}
                  />
                );
              })}
            {(profile?.subjects ?? []).filter((s) => s.mastery > 0).length === 0 && (
              <div style={{ color: C.textMuted, fontSize: fs(15) }}>
                {t.notStarted}
              </div>
            )}
          </div>
          {(profile?.subjects ?? []).map((s) => {
            const meta = getSubjectMeta(s.name);
            const pct = masteryToPct(s.theta);
            return (
              <div key={s.id} style={{ marginBottom: 11 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 3,
                  }}
                >
                  <span
                    style={{
                      fontSize: fs(16),
                      color: C.text,
                      fontWeight: 500,
                    }}
                  >
                    {meta.icon} {localizedSubjectName(s, lang)}
                  </span>
                  <span
                    style={{
                      fontSize: fs(16),
                      fontWeight: 700,
                      color: meta.color,
                    }}
                  >
                    {pct}%
                  </span>
                </div>
                <MasteryBar pct={pct} color={meta.color} h={6} />
              </div>
            );
          })}
        </div>

        {loading && (
          <div style={{ color: C.textSub, padding: 8, textAlign: 'center' }}>{t.loading}</div>
        )}
        {fetchError && !loading && (
          <div style={{ background: C.redLight, border: `1px solid ${C.red}`, borderRadius: 9, padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: fs(14), color: C.red }}>
            <span>Failed to load profile data</span>
          </div>
        )}
      </div>
    </div>
  );
}

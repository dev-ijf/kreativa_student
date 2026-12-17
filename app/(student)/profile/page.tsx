'use client';

import React, { useMemo, useState } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Av, Badge, ConfirmDialog, MasteryBar } from '@/components/ui';
import { getSubjectMeta, localizedSubjectName } from '@/lib/subjects';
import { useStudentCopy } from '@/lib/student-copy';
import { getMasteryLabel, getMasteryLabelLocalized } from '@/lib/irt/engine';
import { useCachedFetchAll } from '@/hooks/useCachedFetch';
import { usePortalTheme } from '@/lib/portal-theme';
import { darkenHex, hexToRgba, isLightColor } from '@/lib/color-utils';

interface ProfileStats {
  totalSessions: number;
  totalAnswered: number;
  avgScore: number | null;
  xp: number;
  /** Accuracy in the TKA subject, 0-100; null before the first practice. */
  ovr: number | null;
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
  /** Subject of the student's TKA program; null when not enrolled. */
  subject: { nameEn: string; nameId: string } | null;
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
  const { C, t, lang, fs } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const { data: authSession } = useSession();
  const { primaryColor, secondaryColor } = usePortalTheme();
  const avColor = isLightColor(primaryColor) ? (secondaryColor || '#4B3FD8') : primaryColor;

  const { data: fetched, loading, error: fetchError } = useCachedFetchAll<{
    profile: ProfileResponse;
  }>({
    profile: '/api/profile',
  });

  const profile: ProfileResponse | null = fetched.profile ?? null;
  const me: MeRank | null = null;

  const fullName = profile?.student?.name || authSession?.user?.fullName || authSession?.user?.name || 'Student';
  const ini = initials(fullName);

  const ovr = profile?.stats.ovr ?? null;
  const overallPct = ovr ?? 0;
  const subject = profile?.subject ?? null;
  const subjectMeta = getSubjectMeta(subject?.nameEn);
  const overallLabel = useMemo(
    () => getMasteryLabel(overallPct / 100),
    [overallPct]
  );
  const overallLabelLocalized = getMasteryLabelLocalized(overallPct / 100, t);

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await signOut({ callbackUrl: '/login' });
  };

  const logoutButton = (
    <button
      onClick={() => setLogoutOpen(true)}
      disabled={isLoggingOut}
      style={{
        width: bp.isMobile ? '100%' : undefined,
        minHeight: bp.isMobile ? 44 : undefined,
        padding: '7px 15px',
        border: `1px solid ${C.border}`,
        borderRadius: 9,
        background: bp.isMobile ? C.surface : C.surface2,
        color: C.textSub,
        fontFamily: 'inherit',
        fontSize: fs(15),
        cursor: isLoggingOut ? 'default' : 'pointer',
        opacity: isLoggingOut ? 0.6 : 1,
        transition: 'opacity 0.15s',
      }}
    >
      {isLoggingOut ? '...' : t.logout}
    </button>
  );

  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        paddingBottom: bp.isMobile ? 12 : 0,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 760,
          margin: '0 auto',
          padding: bp.isMobile ? '12px 10px' : '24px 32px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {/* Student card */}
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
                  color: C.textMuted,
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
                  color: C.text,
                }}
              >
                {fullName}
              </div>
              <div style={{ fontSize: fs(14), color: C.textSub, marginTop: 2 }}>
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
                  bg={C.brandLight}
                  color={C.brand}
                  style={{ border: `1px solid ${C.border}` }}
                >
                  {ovr === null ? t.notStarted : `${LEVEL_ICON[overallLabel]} ${overallLabelLocalized}`}
                </Badge>
                {me !== null && (
                  <Badge
                    bg={C.surface2}
                    color={C.textSub}
                  >
                    {t.rankLabel} #{(me as MeRank).rank}
                  </Badge>
                )}
                <Badge bg={C.amberLight} color={C.amber}>
                  {t.ovrLbl} {ovr ?? '–'}
                </Badge>
              </div>
            </div>
            {!bp.isMobile && logoutButton}
          </div>
        </div>

        {/* 4 stat tiles */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr 1fr' : 'repeat(4,1fr)',
            gap: 9,
          }}
        >
          {[
            [String(profile?.stats.totalSessions ?? '–'), tx.totalSessions, C.brand],
            [String(profile?.stats.totalAnswered ?? '–'), t.totalQAnswered, C.green],
            [profile ? profile.stats.xp.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US') : '–', tx.totalXp, C.amber],
            [profile?.stats.avgScore != null ? `${profile.stats.avgScore}%` : '–', t.avgScore, C.brand],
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

        {/* Accuracy in the TKA subject; topic detail is on the dashboard */}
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
          {profile && !subject && (
            <div style={{ color: C.textMuted, fontSize: fs(15) }}>{t.tkaNotEnrolled}</div>
          )}
          {subject && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 3 }}>
                <span style={{ fontSize: fs(16), color: C.text, fontWeight: 500 }}>
                  {subjectMeta.icon} {localizedSubjectName(subject, lang)}
                </span>
                <span
                  style={{
                    fontSize: fs(16),
                    fontWeight: ovr !== null ? 700 : 400,
                    color: ovr !== null ? C.brand : C.textMuted,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {ovr !== null ? `${ovr}%` : t.notStarted}
                </span>
              </div>
              <MasteryBar pct={overallPct} color={C.brand} h={6} />
            </>
          )}
        </div>

        {loading && (
          <div style={{ color: C.textSub, padding: 8, textAlign: 'center' }}>{t.loading}</div>
        )}
        {fetchError && !loading && (
          <div style={{ background: C.redLight, border: `1px solid ${C.red}`, borderRadius: 9, padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: fs(14), color: C.red }}>
            <span>Failed to load profile data</span>
          </div>
        )}

        {bp.isMobile && logoutButton}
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
    </div>
  );
}

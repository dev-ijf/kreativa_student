'use client';

import React, { useMemo, useState } from 'react';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Av, Badge } from '@/components/ui';
import { useSession } from 'next-auth/react';
import { localizedSubjectName } from '@/lib/subjects';
import { useCachedFetch } from '@/hooks/useCachedFetch';

type Period = 'alltime' | 'weekly' | 'monthly';

interface SubjectInfo {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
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

function levelFromScore(score: number): string {
  if (score >= 400) return 'Expert';
  if (score >= 200) return 'Mahir';
  if (score >= 100) return 'Menengah';
  if (score >= 30) return 'Basic';
  return 'Foundational';
}

function localizeLevel(lvl: string, t: Record<string, string>): string {
  const map: Record<string, string> = {
    Foundational: t.levelFoundational,
    Basic: t.levelBasic,
    Menengah: t.levelIntermediate,
    Mahir: t.levelAdvanced,
    Expert: t.levelExpert,
  };
  return map[lvl] ?? lvl;
}

const MEDAL_BORDER: Record<number, string> = {
  1: '#F59E0B',
  2: '#94A3B8',
  3: '#CD7C3A',
};
const MEDAL_AV: Record<number, string> = {
  1: '#F59E0B',
  2: '#94A3B8',
  3: '#CD7C3A',
};

function medalBg(rank: number) {
  if (rank === 1) return 'rgba(245,158,11,.12)';
  if (rank === 2) return 'rgba(148,163,184,.1)';
  return 'rgba(205,124,58,.1)';
}

export default function LeaderboardPage() {
  const { C, t, lang, fs } = useApp();
  const bp = useBreakpoint();
  const { data: authSession } = useSession();
  const studentId = (authSession?.user as { studentId?: number } | undefined)?.studentId;

  const [subj, setSubj] = useState<string>('all');
  const [period, setPeriod] = useState<Period>('alltime');
  const [search, setSearch] = useState('');

  const { data: subjectsData } = useCachedFetch<{ subjects: SubjectInfo[] }>('/api/subjects');
  const subjects: SubjectInfo[] = subjectsData?.subjects ?? [];

  const lbUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('limit', '50');
    if (subj !== 'all') params.set('subject', subj);
    if (period !== 'alltime') params.set('period', period);
    return `/api/leaderboard?${params.toString()}`;
  }, [subj, period]);

  const { data: lbData, loading, error: lbError, refetch: refetchLb } = useCachedFetch<{ leaderboard: LeaderboardItem[]; myRank: MeRank | null }>(
    lbUrl,
    { staleMs: 15_000 }
  );
  const items: LeaderboardItem[] = useMemo(() => lbData?.leaderboard ?? [], [lbData]);
  const me: MeRank | null = lbData?.myRank ?? null;

  const filtered = useMemo(
    () =>
      items.filter((r) =>
        r.name.toLowerCase().includes(search.trim().toLowerCase())
      ),
    [items, search]
  );

  const podium = useMemo(() => {
    const r1 = items.find((x) => x.rank === 1);
    const r2 = items.find((x) => x.rank === 2);
    const r3 = items.find((x) => x.rank === 3);
    return [r2, r1, r3].filter(Boolean) as LeaderboardItem[];
  }, [items]);

  const rest = useMemo(
    () =>
      filtered.filter(
        (r) => r.rank > 3 && Number(r.studentId) !== Number(studentId)
      ),
    [filtered, studentId]
  );

  const p = bp.isMobile ? 14 : bp.isTablet ? 20 : 28;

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
            {t.leaderboard}
          </h1>
          <p style={{ fontSize: fs(15), color: C.textSub, marginBottom: 14 }}>
            {t.myPosition}
          </p>
        </>
      )}

      {/* Filters */}
      <div
        style={{
          display: 'flex',
          gap: 7,
          marginBottom: 14,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 9,
            padding: 3,
            gap: 2,
            overflowX: 'auto',
            maxWidth: '100%',
          }}
        >
          <button
            onClick={() => setSubj('all')}
            style={{
              padding: bp.isMobile ? '5px 9px' : '6px 13px',
              border: 'none',
              borderRadius: 7,
              background: subj === 'all' ? C.brand : 'transparent',
              color: subj === 'all' ? '#fff' : C.textSub,
              fontFamily: 'inherit',
              fontSize: bp.isMobile ? fs(14) : fs(15),
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {t.allSubjectsTab}
          </button>
          {subjects.map((s) => (
            <button
              key={s.id}
              onClick={() => setSubj(String(s.id))}
              style={{
                padding: bp.isMobile ? '5px 9px' : '6px 13px',
                border: 'none',
                borderRadius: 7,
                background: subj === String(s.id) ? C.brand : 'transparent',
                color: subj === String(s.id) ? '#fff' : C.textSub,
                fontFamily: 'inherit',
                fontSize: bp.isMobile ? fs(14) : fs(15),
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {localizedSubjectName(s, lang)}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 9,
            padding: 3,
            gap: 2,
            overflowX: 'auto',
            maxWidth: '100%',
          }}
        >
          {(
            [
              ['alltime', t.allTime],
              ['weekly', t.weekly],
              ['monthly', t.monthly],
            ] as [Period, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => setPeriod(id)}
              style={{
                padding: bp.isMobile ? '5px 9px' : '6px 13px',
                border: 'none',
                borderRadius: 7,
                background: period === id ? C.brand : 'transparent',
                color: period === id ? '#fff' : C.textSub,
                fontFamily: 'inherit',
                fontSize: fs(14),
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          style={{
            padding: '7px 12px',
            border: `1px solid ${C.border}`,
            borderRadius: 9,
            background: C.surface,
            fontFamily: 'inherit',
            fontSize: fs(15),
            color: C.text,
            outline: 'none',
            width: bp.isMobile ? '100%' : 200,
            minWidth: bp.isMobile ? 0 : 160,
            flex: bp.isMobile ? '1 1 140px' : undefined,
            marginLeft: bp.isMobile ? 0 : 'auto',
          }}
        />
      </div>

      {/* Error banner */}
      {lbError && !loading && (
        <div style={{ background: '#FEE2E2', border: '1px solid #F87171', borderRadius: 9, padding: '10px 16px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: fs(14), color: '#DC2626' }}>
          <span>{lbError}</span>
          <button onClick={refetchLb} style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit', fontSize: fs(14), padding: '2px 8px' }}>
            Retry
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={{ color: C.textSub, padding: 16 }}>{t.loading}</div>
      )}

      {/* Podium */}
      {!loading && podium.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1.08fr 1fr',
            gap: bp.isMobile ? 6 : 10,
            marginBottom: 14,
          }}
        >
          {podium.map((r) => {
            const lvl = levelFromScore(r.score);
            return (
              <div
                key={r.rank}
                style={{
                  background: medalBg(r.rank),
                  border: `1.5px solid ${MEDAL_BORDER[r.rank]}`,
                  borderRadius: 12,
                  padding: bp.isMobile ? '10px 6px' : '14px 10px',
                  textAlign: 'center',
                  paddingTop:
                    r.rank === 1 ? (bp.isMobile ? 14 : 18) : bp.isMobile ? 10 : 14,
                }}
              >
                <div style={{ fontSize: bp.isMobile ? 18 : 22, marginBottom: 4 }}>
                  {r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : '🥉'}
                </div>
                <Av
                  ini={initials(r.name)}
                  size={bp.isMobile ? 28 : 36}
                  bg={MEDAL_AV[r.rank]}
                  style={{ margin: '0 auto 5px' }}
                />
                <div
                  style={{
                    fontSize: bp.isMobile ? fs(14) : fs(15),
                    fontWeight: 700,
                    color: C.text,
                    marginBottom: 2,
                  }}
                >
                  {r.name}
                </div>
                {!bp.isMobile && (
                  <Badge bg={C.brandLight} color={C.brand} style={{ marginBottom: 4 }}>
                    {LEVEL_ICON[lvl]} {localizeLevel(lvl, t)}
                  </Badge>
                )}
                <div
                  style={{
                    fontSize: bp.isMobile ? 17 : 21,
                    fontWeight: 900,
                    color: C.text,
                  }}
                >
                  {r.score}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rank 4+ */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          marginBottom: 10,
        }}
      >
        {rest.map((r) => {
          const lvl = levelFromScore(r.score);
          return (
            <div
              key={r.rank}
              style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 10,
                padding: '10px 13px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span
                style={{
                  fontSize: fs(15),
                  fontWeight: 700,
                  color: C.textMuted,
                  width: 26,
                  flexShrink: 0,
                }}
              >
                #{r.rank}
              </span>
              <Av ini={initials(r.name)} size={28} bg={C.bg} fgColor={C.brand} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: fs(16), fontWeight: 600, color: C.text }}>
                  {r.name}
                </span>
                {!bp.isMobile && (
                  <Badge
                    bg={C.brandLight}
                    color={C.brand}
                    style={{ marginLeft: 8 }}
                  >
                    {LEVEL_ICON[lvl]} {localizeLevel(lvl, t)}
                  </Badge>
                )}
              </div>
              <span style={{ fontSize: fs(17), fontWeight: 800, color: C.text }}>
                {r.score}
              </span>
            </div>
          );
        })}
        {!loading && rest.length === 0 && podium.length === 0 && (
          <div style={{ color: C.textMuted, padding: 16, textAlign: 'center' }}>
            {t.notStarted}
          </div>
        )}
      </div>

      {me && (
        <div
          style={{
            borderTop: `1px dashed ${C.borderMid}`,
            paddingTop: 10,
          }}
        >
          <div style={{ fontSize: fs(14), color: C.textMuted, marginBottom: 7 }}>
            {t.myPosition}
          </div>
          <div
            style={{
              background: C.brandLight,
              border: `1.5px solid ${C.brand}`,
              borderRadius: 10,
              padding: '11px 13px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span
              style={{
                fontSize: fs(16),
                fontWeight: 800,
                color: C.brand,
                width: 28,
                flexShrink: 0,
              }}
            >
              #{me.rank}
            </span>
            <Av ini={initials(me.name)} size={28} bg={C.brand} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                {me.name}
              </span>
              <Badge
                bg={C.brand}
                color="#fff"
                style={{ marginLeft: 6, fontSize: 10 }}
              >
                {t.youBadge}
              </Badge>
            </div>
            <span style={{ fontSize: fs(17), fontWeight: 900, color: C.brand }}>
              {me.score}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

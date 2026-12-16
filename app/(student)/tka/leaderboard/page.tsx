'use client';

import React from 'react';
import { Trophy } from 'lucide-react';
import { Av } from '@/components/ui';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';

interface LeaderboardEntry {
  rank: number;
  enrollmentId: number;
  name: string;
  xp: number;
  isMe: boolean;
}

interface LeaderboardData {
  enrolled: boolean;
  entries: LeaderboardEntry[];
}

function initials(name: string): string {
  return (name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || 'S').toUpperCase();
}

// Medal colours for the top three
const MEDALS: Record<number, { fill: string; rim: string }> = {
  1: { fill: '#FFC800', rim: '#D99A00' },
  2: { fill: '#B8C4D0', rim: '#8594A3' },
  3: { fill: '#D9935A', rim: '#AB6630' },
};

const AVATAR_COLORS = ['#1B7FC4', '#B0459E', '#2F8A3B', '#C2571A', '#6D4FC4', '#C43D55', '#0E7F86'];

function RankMark({ rank, color, size }: { rank: number; color: string; size: number }) {
  const medal = MEDALS[rank];
  if (!medal) return <span style={{ fontSize: size, fontWeight: 800, color }}>{rank}</span>;
  return (
    <svg width={32} height={38} viewBox="0 0 32 38" role="img" aria-label={String(rank)}>
      <path d="M8 20 L5 37 L11 34 L16 37 L21 34 L27 37 L24 20 Z" fill={medal.rim} />
      <circle cx={16} cy={15} r={14} fill={medal.rim} />
      <circle cx={16} cy={14} r={12} fill={medal.fill} />
      <text x={16} y={19} textAnchor="middle" fontSize={14} fontWeight={800} fill="#3B2A00">
        {rank}
      </text>
    </svg>
  );
}

export default function TkaLeaderboardPage() {
  const { C, t, fs, lang, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const { data, loading, error, refetch } = useCachedFetch<LeaderboardData>('/api/tka/leaderboard');

  const entries = data?.entries ?? [];
  const ownColor = dark ? C.text : C.brand;
  const me = entries.find((e) => e.isMe);

  const message = loading
    ? tx.loading
    : !data && error
      ? tx.errorGeneric
      : data && !data.enrolled
        ? t.tkaNotEnrolled
        : entries.length === 0
          ? tx.noLeaderboard
          : null;

  return (
    <div
      style={{
        padding: bp.isMobile ? '16px 12px 100px' : bp.isDesktop ? '24px 32px' : '24px',
        maxWidth: bp.isDesktop ? 760 : 640,
        width: '100%',
        boxSizing: 'border-box',
        margin: '0 auto',
      }}
    >
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <div
          aria-hidden
          style={{
            width: 88,
            height: 88,
            margin: '0 auto 12px',
            borderRadius: 26,
            background: '#FFC800',
            boxShadow: '0 6px 0 #D99A00',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trophy size={48} color="#fff" strokeWidth={2.4} />
        </div>
        <h1 style={{ fontSize: fs(26), fontWeight: 800, color: C.text, margin: '18px 0 0' }}>{tx.leaderboard}</h1>
        {data?.enrolled && (
          <p style={{ fontSize: fs(16), color: C.textSub, margin: '4px 0 0' }}>
            {me ? tx.yourRank(me.rank) : tx.noRankYet}
          </p>
        )}
      </div>

      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, overflow: 'hidden' }}>
        {message ? (
          <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(16) }}>
            {message}
            {!loading && !data && error && (
              <div style={{ marginTop: 12 }}>
                <button
                  onClick={refetch}
                  style={{
                    background: C.surface2,
                    color: C.text,
                    border: `1px solid ${C.border}`,
                    borderRadius: 10,
                    padding: '8px 16px',
                    fontSize: fs(14),
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {tx.tryAgain}
                </button>
              </div>
            )}
          </div>
        ) : (
          <ol style={{ listStyle: 'none', margin: 0, padding: 8 }}>
            {entries.map((e, i) => {
              // The API appends the student's own row when they are outside the top 20
              const afterGap = i > 0 && e.rank > entries[i - 1].rank + 1;
              return (
                <React.Fragment key={e.enrollmentId}>
                  {afterGap && (
                    <li aria-hidden style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '10px 0' }}>
                      {[0, 1, 2].map((d) => (
                        <span key={d} style={{ width: 6, height: 6, borderRadius: '50%', background: C.borderMid }} />
                      ))}
                    </li>
                  )}
                  <li
                    aria-current={e.isMe ? 'true' : undefined}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: bp.isMobile ? 10 : 16,
                      padding: bp.isMobile ? '10px 8px' : '10px 16px',
                      borderRadius: 14,
                      background: e.isMe ? C.brandLight : 'transparent',
                    }}
                  >
                    <span style={{ minWidth: 36, display: 'flex', justifyContent: 'center' }}>
                      <RankMark rank={e.rank} color={e.isMe ? ownColor : C.textSub} size={fs(17)} />
                    </span>
                    <Av ini={initials(e.name)} size={46} bg={AVATAR_COLORS[e.enrollmentId % AVATAR_COLORS.length]} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span
                        style={{
                          display: 'block',
                          fontSize: fs(17),
                          fontWeight: 700,
                          color: e.isMe ? ownColor : C.text,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {e.name}
                      </span>
                      {e.isMe && <span style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub }}>{tx.you}</span>}
                    </span>
                    <span style={{ fontSize: fs(16), fontWeight: 700, color: e.isMe ? ownColor : C.textSub, whiteSpace: 'nowrap' }}>
                      {e.xp.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')} XP
                    </span>
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

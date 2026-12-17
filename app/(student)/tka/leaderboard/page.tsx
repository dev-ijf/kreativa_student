'use client';

import React from 'react';
import { LeaderboardView } from '@/components/leaderboard/LeaderboardView';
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

export default function TkaLeaderboardPage() {
  const { t } = useApp();
  const tx = useStudentCopy();
  const { data, loading, error, refetch } = useCachedFetch<LeaderboardData>('/api/tka/leaderboard');

  const entries = data?.entries ?? [];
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
    <LeaderboardView
      rows={entries.map((e) => ({ id: e.enrollmentId, rank: e.rank, name: e.name, points: e.xp, isMe: e.isMe }))}
      subtitle={data?.enrolled ? (me ? tx.yourRank(me.rank) : tx.noRankYet) : undefined}
      message={message}
      unit="XP"
      onRetry={!loading && !data && error ? refetch : undefined}
    />
  );
}

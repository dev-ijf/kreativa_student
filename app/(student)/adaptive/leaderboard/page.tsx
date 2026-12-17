'use client';

import React, { useState } from 'react';
import { LeaderboardView } from '@/components/leaderboard/LeaderboardView';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useStudentCopy } from '@/lib/student-copy';
import { localizedSubjectName } from '@/lib/subjects';
import { useApp } from '@/lib/theme';

type Period = 'alltime' | 'weekly' | 'monthly';

interface Entry {
  rank: number;
  studentId: number;
  name: string;
  score: number;
  isCurrentUser: boolean;
}

interface SubjectInfo {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
}

export default function AdaptiveLeaderboardPage() {
  const { C, t, lang, fs } = useApp();
  const tx = useStudentCopy();
  const [subject, setSubject] = useState('all');
  const [period, setPeriod] = useState<Period>('alltime');

  const { data: subjectData } = useCachedFetch<{ subjects: SubjectInfo[] }>('/api/subjects');
  const url = `/api/leaderboard?limit=20&subject=${subject}&period=${period}`;

  const select = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    options: { value: string; label: string }[]
  ) => (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        flex: 1,
        minWidth: 0,
        padding: '10px 12px',
        borderRadius: 10,
        border: `1px solid ${C.border}`,
        background: C.surface,
        color: C.text,
        fontFamily: 'inherit',
        fontSize: fs(14),
        fontWeight: 600,
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} style={{ color: '#1E1B2E', background: '#fff' }}>{o.label}</option>
      ))}
    </select>
  );

  const filters = (
    <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
      {select(t.allSubjects, subject, setSubject, [
        { value: 'all', label: t.allSubjects },
        ...(subjectData?.subjects ?? []).map((s) => ({ value: String(s.id), label: localizedSubjectName(s, lang) })),
      ])}
      {select(t.allTime, period, (v) => setPeriod(v as Period), [
        { value: 'alltime', label: t.allTime },
        { value: 'weekly', label: t.last7days },
        { value: 'monthly', label: tx.last30days },
      ])}
    </div>
  );

  // A new key per filter, so the previous ranking never shows under the new one
  return <Ranking key={url} url={url} filters={filters} />;
}

function Ranking({ url, filters }: { url: string; filters: React.ReactNode }) {
  const tx = useStudentCopy();
  const { data, loading, error, refetch } = useCachedFetch<{ leaderboard: Entry[]; myRank: Entry | null }>(url, { staleMs: 0 });

  const me = data?.myRank ?? null;
  const entries = [...(data?.leaderboard ?? [])];
  if (me && !entries.some((e) => e.isCurrentUser)) entries.push(me);

  return (
    <LeaderboardView
      rows={entries.map((e) => ({ id: e.studentId, rank: e.rank, name: e.name, points: e.score, isMe: e.isCurrentUser }))}
      subtitle={data ? (me ? tx.yourRank(me.rank) : tx.noRankYet) : undefined}
      message={loading ? tx.loading : !data && error ? tx.errorGeneric : entries.length === 0 ? tx.noLeaderboard : null}
      unit={tx.points}
      filters={filters}
      onRetry={!loading && !data && error ? refetch : undefined}
    />
  );
}

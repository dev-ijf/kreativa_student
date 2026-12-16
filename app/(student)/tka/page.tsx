'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp, type ColorTokens } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';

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

function StarDisplay({ stars, max = 3 }: { stars: number | null; max?: number }) { // eslint-disable-line
  return (
    <span style={{ letterSpacing: 1 }}>
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} style={{ color: i < (stars ?? 0) ? '#f59e0b' : '#d1d5db', fontSize: 12 }}>
          ★
        </span>
      ))}
    </span>
  );
}

function WeekCard({
  week,
  onClick,
  C,
  fs,
}: {
  week: WeekStatus;
  onClick: () => void;
  C: ColorTokens;
  fs: (n: number) => number;
}) {
  const isComplete = week.doneSets > 0 && week.doneSets >= week.totalSets;
  const hasStarted = week.doneSets > 0;

  let bgColor = C.surface2;
  let borderColor = C.border;
  let statusDot = '#9ca3af';

  if (isComplete) {
    bgColor = '#ecfdf5';
    borderColor = '#6ee7b7';
    statusDot = '#10b981';
  } else if (hasStarted) {
    bgColor = '#eff6ff';
    borderColor = '#93c5fd';
    statusDot = '#3b82f6';
  }

  return (
    <button
      onClick={onClick}
      style={{
        background: bgColor,
        border: `1.5px solid ${borderColor}`,
        borderRadius: 12,
        padding: '12px 10px',
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        transition: 'transform 0.1s',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: statusDot,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: fs(10), color: C.textSub, fontWeight: 600 }}>
          Minggu {week.weekNo}
        </span>
        {week.tryoutOpen && (
          <span
            style={{
              marginLeft: 'auto',
              fontSize: fs(9),
              background: '#fee2e2',
              color: '#dc2626',
              borderRadius: 4,
              padding: '1px 4px',
              fontWeight: 700,
            }}
          >
            TO
          </span>
        )}
      </div>
      <div style={{ fontSize: fs(12), fontWeight: 700, color: C.text, lineHeight: 1.3, marginBottom: 4 }}>
        {week.title}
      </div>
      {week.datesLabel && (
        <div style={{ fontSize: fs(10), color: C.textSub, marginBottom: 4 }}>
          {week.datesLabel}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: fs(10), color: C.textSub }}>
          {week.doneSets}/{week.totalSets} set
        </span>
        <StarDisplay stars={week.bestStars} />
      </div>
    </button>
  );
}

function XPBar({ xp, C, fs }: { xp: number; C: ColorTokens; fs: (n: number) => number }) {
  // Simple XP display — progress toward next 1000 XP milestone
  const milestone = Math.ceil((xp + 1) / 500) * 500;
  const prev = milestone - 500;
  const pct = Math.min(100, ((xp - prev) / 500) * 100);

  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
        <span style={{ fontSize: fs(11), fontWeight: 700, color: C.text }}>{xp} XP</span>
        <span style={{ fontSize: fs(10), color: C.textSub }}>→ {milestone}</span>
      </div>
      <div style={{ height: 6, background: C.border, borderRadius: 3, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
            borderRadius: 3,
            transition: 'width 0.5s ease',
          }}
        />
      </div>
    </div>
  );
}

export default function TkaMapPage() {
  const { C, t, fs } = useApp();
  const bp = useBreakpoint();
  const router = useRouter();

  const { data: meData, loading: meLoading } = useCachedFetch<TkaMeData>('/api/tka/me');
  const { data: mapData, loading: mapLoading } = useCachedFetch<TkaMapData>('/api/tka/map');

  const loading = meLoading || mapLoading;

  useEffect(() => {
    if (!meLoading && meData && !meData.enrolled) {
      // Stay on page, show not-enrolled message
    }
  }, [meData, meLoading]);

  if (loading) {
    return (
      <div style={{ padding: 32, color: C.textSub, textAlign: 'center', fontSize: fs(14) }}>
        {t.loading}
      </div>
    );
  }

  if (!meData?.enrolled) {
    return (
      <div style={{ padding: 32, color: C.textSub, textAlign: 'center', fontSize: fs(14) }}>
        {t.tkaNotEnrolled}
      </div>
    );
  }

  const weeks = mapData?.weeks ?? [];
  const completedWeeks = weeks.filter((w) => w.doneSets >= w.totalSets && w.totalSets > 0).length;
  const totalWeeks = weeks.length;

  const cols = bp.isDesktop ? 4 : bp.isTablet ? 3 : 2;

  return (
    <div
      style={{
        padding: bp.isMobile ? '16px 12px' : '24px 24px',
        maxWidth: 960,
        margin: '0 auto',
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: fs(22), fontWeight: 800, color: C.text, margin: 0 }}>
              {meData.programName ?? 'Misi 90: TKA Matematika'}
            </h1>
            <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 6, lineHeight: 1.5 }}>
              16 minggu, 16 level, satu misi: nilai 90%. Kerjakan 10 soal setiap hari, kumpulkan XP, dan taklukkan try out mingguan.
            </div>
            <div style={{ fontSize: fs(12), color: C.textSub, marginTop: 4, fontWeight: 600 }}>
              {t.tkaMap} · {completedWeeks}/{totalWeeks} minggu selesai
            </div>
          </div>
          <button
            onClick={() => router.push('/tka/history')}
            style={{
              flexShrink: 0,
              background: C.surface2,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '8px 14px',
              fontSize: fs(12),
              fontWeight: 700,
              color: C.textSub,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            📋 Riwayat Tryout
          </button>
        </div>
      </div>

      {/* Gamification strip */}
      <div
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          background: C.surface2,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: '12px 16px',
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        {/* XP bar */}
        <XPBar xp={meData.xp ?? 0} C={C} fs={fs} />

        {/* Streak */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: '4px 10px',
          }}
        >
          <span style={{ fontSize: fs(16) }}>🔥</span>
          <span style={{ fontSize: fs(13), fontWeight: 700, color: C.text }}>
            {meData.streakCurrent ?? 0}
          </span>
          <span style={{ fontSize: fs(10), color: C.textSub }}>hari</span>
        </div>

        {/* LB position */}
        {meData.lbPosition !== null && meData.lbPosition !== undefined && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              flexShrink: 0,
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 8,
              padding: '4px 10px',
            }}
          >
            <span style={{ fontSize: fs(16) }}>🏆</span>
            <span style={{ fontSize: fs(13), fontWeight: 700, color: C.text }}>
              #{meData.lbPosition}
            </span>
          </div>
        )}
      </div>

      {/* Diagnostic banner */}
      {meData.diagnosticStatus === 'pending' && (
        <button
          onClick={() => router.push('/tka/diagnostic')}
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
            marginBottom: 20,
            textAlign: 'left',
          }}
        >
          <span style={{ fontSize: 24 }}>🧪</span>
          <div>
            <div style={{ fontSize: fs(14), fontWeight: 700 }}>{t.tkaDiagnostic}</div>
            <div style={{ fontSize: fs(11), opacity: 0.85 }}>
              Ikuti tes awal untuk menemukan area yang perlu diperkuat
            </div>
          </div>
          <span style={{ marginLeft: 'auto', fontSize: fs(18) }}>→</span>
        </button>
      )}

      {/* 16-week grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: 10,
        }}
      >
        {weeks.map((week) => (
          <WeekCard
            key={week.weekNo}
            week={week}
            onClick={() => router.push(`/tka/${week.weekNo}`)}
            C={C}
            fs={fs}
          />
        ))}
      </div>

      {/* Overall progress */}
      {totalWeeks > 0 && (
        <div style={{ marginTop: 20, textAlign: 'center', color: C.textSub, fontSize: fs(12) }}>
          <div
            style={{
              height: 8,
              background: C.border,
              borderRadius: 4,
              overflow: 'hidden',
              marginBottom: 6,
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${(completedWeeks / totalWeeks) * 100}%`,
                background: 'linear-gradient(90deg, #10b981, #6ee7b7)',
                borderRadius: 4,
                transition: 'width 0.5s ease',
              }}
            />
          </div>
          {completedWeeks} dari {totalWeeks} minggu selesai
        </div>
      )}
    </div>
  );
}

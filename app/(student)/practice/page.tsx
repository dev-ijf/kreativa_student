'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Badge, Ring } from '@/components/ui';
import { getSubjectMeta, getSubjectBg, localizedSubjectName } from '@/lib/subjects';
import { getMasteryLabel, getMasteryLabelLocalized, masteryToPct } from '@/lib/irt/engine';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useLevelName } from '@/hooks/useLevelName';

interface SubjectInfo {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
  mastery: number;
  theta: number;
  recentTests: { date: string; score: number; mastery: number }[];
  blooms: Record<string, number>;
}

const LEVEL_ICON: Record<string, string> = {
  Foundational: '🌱',
  Basic: '⭐',
  Menengah: '🔥',
  Mahir: '⚡',
  Expert: '👑',
};

function formatDateShort(d: string | null | undefined, lang: string): string {
  if (!d) return '–';
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '–';
  }
}

export default function PracticePage() {
  const { C, t, lang, fs, dark } = useApp();
  const bp = useBreakpoint();
  const router = useRouter();

  const levelName = useLevelName();
  const [goingId, setGoingId] = useState<number | null>(null);
  const { data: subjectsData, loading } = useCachedFetch<{ subjects: SubjectInfo[] }>('/api/subjects');
  const subjects: SubjectInfo[] = subjectsData?.subjects ?? [];

  // Prefetch quiz routes as soon as subjects load
  useEffect(() => {
    for (const s of subjects) {
      router.prefetch(`/practice/${s.id}`);
    }
  }, [subjects, router]);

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
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ fontSize: fs(23), fontWeight: 800, color: C.text, margin: 0 }}>
            {t.practice}
          </h1>
          <p style={{ fontSize: fs(15), color: C.textSub, marginTop: 2 }}>
            {t.continueLearning}
          </p>
        </div>
      )}

      {loading ? (
        <div style={{ color: C.textSub, padding: 16 }}>{t.loading}</div>
      ) : subjects.length === 0 ? (
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 16,
            padding: 24,
            color: C.textSub,
            textAlign: 'center',
          }}
        >
          {t.notStarted}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
            gap: bp.isMobile ? 10 : 14,
          }}
        >
          {subjects.map((s) => {
            const meta = getSubjectMeta(s.name);
            const displayName = localizedSubjectName(s, lang);
            const pct = masteryToPct(s.theta);
            const lvl = getMasteryLabel(s.theta);
            const recent = (s.recentTests ?? []).slice(0, 3);
            return (
              <div
                key={s.id}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 16,
                  padding: bp.isMobile ? 14 : 20,
                  cursor: 'pointer',
                  transition: 'border-color .15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = meta.color;
                  router.prefetch(`/practice/${s.id}`);
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = C.border;
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 12,
                      background: getSubjectBg(meta, dark),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 20,
                      color: meta.color,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {meta.icon}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        marginBottom: 2,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: fs(18), fontWeight: 800, color: C.text }}>
                        {displayName}
                      </div>
                      <Badge bg={getSubjectBg(meta, dark)} color={meta.color}>
                        {LEVEL_ICON[lvl]} {getMasteryLabelLocalized(s.theta, t)}
                      </Badge>
                    </div>
                    {levelName && (
                      <div style={{ fontSize: fs(14), color: C.textMuted }}>{t.gradeBand} {levelName}</div>
                    )}
                  </div>
                  <Ring pct={pct} color={meta.color} size={50} />
                </div>

                {/* Mastery bar with IRT label */}
                <div style={{ marginBottom: 10 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 3,
                    }}
                  >
                    <span style={{ fontSize: fs(14), color: C.textSub }}>
                      {t.irtLabel} {Number(s.theta).toFixed(2)}
                    </span>
                    <span style={{ fontSize: fs(14), fontWeight: 700, color: meta.color }}>
                      {pct}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 5,
                      background: C.bg,
                      borderRadius: 99,
                      overflow: 'hidden',
                      border: `1px solid ${C.border}`,
                    }}
                  >
                    <div
                      style={{
                        height: 5,
                        width: `${pct}%`,
                        background: meta.color,
                        borderRadius: 99,
                      }}
                    />
                  </div>
                  <div style={{ fontSize: fs(13), color: C.textMuted, marginTop: 3 }}>
                    {pct === 0 ? t.notStarted : `${100 - pct}% ${t.nextLevel}`}
                  </div>
                </div>

                {/* Bloom's mini bars */}
                <div style={{ display: 'flex', gap: 3, marginBottom: 12 }}>
                  {(['C1', 'C2', 'C3', 'C4', 'C5', 'C6'] as const).map((k) => {
                    const v = pct === 0 ? 0 : Number(s.blooms?.[k] ?? 0);
                    return (
                      <div key={k} style={{ flex: 1, textAlign: 'center' }}>
                        <div
                          style={{
                            height: 18,
                            background: C.bg,
                            borderRadius: 3,
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'flex-end',
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              height: `${v}%`,
                              background:
                                v > 60 ? meta.color : v > 30 ? meta.color + '80' : C.border,
                              borderRadius: 3,
                            }}
                          />
                        </div>
                        <div
                          style={{ fontSize: fs(11), color: C.textMuted, marginTop: 2 }}
                        >
                          {k}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Recent test chips */}
                {recent.length > 0 && (
                  <div style={{ display: 'flex', gap: 5, marginBottom: 12 }}>
                    {recent.map((rt, i) => (
                      <div
                        key={i}
                        style={{
                          flex: 1,
                          background: C.bg,
                          borderRadius: 7,
                          padding: '6px 7px',
                          textAlign: 'center',
                        }}
                      >
                        <div
                          style={{
                            fontSize: fs(15),
                            fontWeight: 800,
                            color: rt.score > 0 ? C.text : C.textMuted,
                          }}
                        >
                          {rt.score > 0 ? rt.score : '–'}
                        </div>
                        <div style={{ fontSize: fs(12), color: C.textMuted }}>
                          {formatDateShort(rt.date, lang)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={goingId !== null}
                  onClick={() => {
                    setGoingId(s.id);
                    router.push(`/practice/${s.id}`);
                  }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'center',
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: meta.color,
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: fs(15),
                    fontFamily: 'inherit',
                    cursor: goingId !== null ? 'wait' : 'pointer',
                    opacity: goingId === s.id ? 0.7 : 1,
                  }}
                >
                  {goingId === s.id ? t.loading : `${pct === 0 ? t.startBtn : t.continueBtn} ${displayName} →`}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Play } from 'lucide-react';
import { Badge, Btn, MasteryBar } from '@/components/ui';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { getMasteryLabelLocalized, masteryToPct } from '@/lib/irt/engine';
import { useNavPending } from '@/lib/nav-pending';
import { useStudentCopy } from '@/lib/student-copy';
import { getSubjectBg, getSubjectMeta, localizedSubjectName } from '@/lib/subjects';
import { useApp } from '@/lib/theme';

interface SubjectInfo {
  id: number;
  name: string;
  nameEn?: string;
  nameId?: string;
  theta: number;
  recentTests: { date: string; score: number; mastery: number }[];
}

export default function AdaptivePracticePage() {
  const { C, t, lang, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();
  const { pendingHref, begin } = useNavPending();
  // Always refresh, so mastery is current after a session
  const { data, loading, error, refetch } = useCachedFetch<{ subjects: SubjectInfo[]; hasClass: boolean }>(
    '/api/subjects',
    { staleMs: 0 }
  );
  const subjects = data?.subjects ?? [];

  const open = (id: number) => {
    begin(`/adaptive/${id}`);
    router.push(`/adaptive/${id}`);
  };

  const notice = (title: string, desc?: string, action?: React.ReactNode) => (
    <div style={{ padding: '48px 24px', textAlign: 'center', background: C.surface, borderRadius: 16, border: `1px solid ${C.border}` }}>
      <BookOpen size={40} color={C.textSub} aria-hidden style={{ margin: '0 auto 12px', display: 'block' }} />
      <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>{title}</div>
      {desc && <div style={{ fontSize: fs(14), color: C.textSub, marginTop: 4 }}>{desc}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );

  return (
    <div
      style={{
        padding: bp.isMobile ? '16px 12px 100px' : bp.isDesktop ? '24px 32px' : '24px',
        maxWidth: 1100,
        width: '100%',
        boxSizing: 'border-box',
        margin: '0 auto',
      }}
    >
      {!bp.isMobile && (
        <h1 style={{ fontSize: fs(24), fontWeight: 900, color: C.text, margin: '0 0 4px' }}>{t.practice}</h1>
      )}
      <p style={{ fontSize: fs(15), color: C.textSub, margin: '0 0 16px' }}>{tx.adaptiveIntro}</p>

      {loading && !data ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{tx.loading}</div>
      ) : !data && error ? (
        notice(tx.errorGeneric, undefined, <Btn ghost sm onClick={refetch}>{tx.tryAgain}</Btn>)
      ) : subjects.length === 0 ? (
        notice(tx.noSubjectsTitle, data?.hasClass === false ? tx.noClassDesc : tx.noSubjectsDesc)
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(auto-fill, minmax(${bp.isMobile ? '100%' : '300px'}, 1fr))`,
            gap: bp.isMobile ? 12 : 14,
          }}
        >
          {subjects.map((s) => {
            const meta = getSubjectMeta(s.name);
            const pct = masteryToPct(s.theta);
            const recent = s.recentTests ?? [];
            const started = recent.length > 0;
            return (
              <section
                key={s.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 16,
                  padding: 16,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <span
                    aria-hidden
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 14,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: getSubjectBg(meta, dark),
                      color: dark ? C.text : meta.color,
                      fontSize: 22,
                      fontWeight: 700,
                    }}
                  >
                    {meta.icon}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h2 style={{ fontSize: fs(17), fontWeight: 800, color: C.text, margin: '0 0 4px', lineHeight: 1.25 }}>
                      {localizedSubjectName(s, lang)}
                    </h2>
                    <Badge bg={C.surface2} color={C.textSub}>
                      {started ? getMasteryLabelLocalized(s.theta, t) : t.notStarted}
                    </Badge>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: fs(14), color: C.textSub }}>
                  <span>{t.masteryLabel}</span>
                  <span style={{ fontWeight: 800, color: C.text }}>{pct}%</span>
                </div>
                <MasteryBar pct={pct} h={8} />

                <div style={{ flex: 1, margin: '14px 0' }}>
                  <div style={{ fontSize: fs(13), color: C.textSub, marginBottom: started ? 6 : 0 }}>
                    {started ? tx.recentScores : tx.firstSession}
                  </div>
                  {started && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                      {recent.slice(0, 3).map((r, i) => (
                        <div key={i} style={{ background: C.surface2, borderRadius: 10, padding: '7px 6px', textAlign: 'center' }}>
                          <div style={{ fontSize: fs(15), fontWeight: 800, color: C.text }}>{r.score}</div>
                          <div style={{ fontSize: fs(12), color: C.textSub }}>
                            {new Date(r.date).toLocaleDateString(tx.dateLocale, { day: 'numeric', month: 'short' })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Btn full disabled={!!pendingHref} onClick={() => open(s.id)}>
                  <Play size={15} fill="currentColor" aria-hidden />
                  {started ? t.continueBtn : t.startBtn}
                </Btn>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

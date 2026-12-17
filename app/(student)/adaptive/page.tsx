'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, BrainCircuit, Play } from 'lucide-react';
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
  stage?: string;
  /** Class of the questions, when it is not the student's own */
  otherGrade?: number | null;
  langs?: string[];
  recentTests: { date: string; score: number; mastery: number }[];
}

type Filter = 'all' | 'tried' | 'untried';

const isTried = (s: SubjectInfo) => (s.recentTests ?? []).length > 0;

export default function AdaptivePracticePage() {
  const { C, t, lang, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const router = useRouter();
  const { pendingHref, begin } = useNavPending();
  // Always refresh, so mastery is current after a session
  const { data, loading, error, refetch } = useCachedFetch<{ subjects: SubjectInfo[]; others?: SubjectInfo[]; hasClass: boolean }>(
    '/api/subjects',
    { staleMs: 0 }
  );
  const [filter, setFilter] = useState<Filter>('all');
  // The student's own school level comes first, then the other levels
  const items = [
    ...(data?.subjects ?? []).map((subject) => ({ subject, isOther: false })),
    ...(data?.others ?? []).map((subject) => ({ subject, isOther: true })),
  ];
  const triedCount = items.filter((i) => isTried(i.subject)).length;
  const visible = items.filter((i) => filter === 'all' || isTried(i.subject) === (filter === 'tried'));
  const filters: { value: Filter; label: string; count: number }[] = [
    { value: 'all', label: tx.all, count: items.length },
    { value: 'tried', label: tx.tried, count: triedCount },
    { value: 'untried', label: tx.untried, count: items.length - triedCount },
  ];

  const open = (id: number, stage?: string) => {
    const href = stage ? `/adaptive/${id}?stage=${stage}` : `/adaptive/${id}`;
    begin(href);
    router.push(href);
  };

  const notice = (title: string, desc?: string, action?: React.ReactNode) => (
    <div style={{ padding: '48px 24px', textAlign: 'center', background: C.surface, borderRadius: 16, border: `1px solid ${C.border}` }}>
      <BookOpen size={40} color={C.textSub} aria-hidden style={{ margin: '0 auto 12px', display: 'block' }} />
      <div style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>{title}</div>
      {desc && <div style={{ fontSize: fs(14), color: C.textSub, marginTop: 4 }}>{desc}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );

  const subjectCard = (s: SubjectInfo, isOther: boolean) => {
    const meta = getSubjectMeta(s.name);
    const pct = masteryToPct(s.theta);
    const recent = s.recentTests ?? [];
    const started = isTried(s);
    return (
      <section
        key={`${s.id}-${s.stage ?? ''}`}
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
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {s.otherGrade != null && (
                <Badge bg={C.brandLight} color={dark ? C.text : C.brand}>
                  {isOther && s.stage ? `${tx.stageName[s.stage]} · ` : ''}{tx.gradeNo(s.otherGrade)}
                </Badge>
              )}
              <Badge bg={C.surface2} color={C.textSub}>
                {started ? getMasteryLabelLocalized(s.theta, t) : t.notStarted}
              </Badge>
            </div>
          </div>
        </div>
        {s.otherGrade != null && s.langs?.length === 1 && tx.questionLang[s.langs[0]] && (
          <div style={{ fontSize: fs(13), color: C.textSub, margin: '-4px 0 12px' }}>{tx.questionLang[s.langs[0]]}</div>
        )}
        {isOther && (
          <div style={{ fontSize: fs(13), color: C.textSub, margin: '-4px 0 12px' }}>{tx.otherStageNote}</div>
        )}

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

        <Btn full disabled={!!pendingHref} onClick={() => open(s.id, isOther ? s.stage : undefined)}>
          <Play size={15} fill="currentColor" aria-hidden />
          {started ? t.continueBtn : t.startBtn}
        </Btn>
      </section>
    );
  };

  return (
    <div
      style={{
        padding: bp.isMobile ? '16px 12px 24px' : bp.isDesktop ? '24px 32px' : '24px',
        maxWidth: 1100,
        width: '100%',
        boxSizing: 'border-box',
        margin: '0 auto',
      }}
    >
      {!bp.isMobile && (
        <h1 style={{ fontSize: fs(24), fontWeight: 900, color: C.text, margin: '0 0 4px' }}>{t.practice}</h1>
      )}
      <section
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 14,
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          padding: 16,
          margin: bp.isMobile ? '0 0 18px' : '12px 0 22px',
        }}
      >
        <span
          aria-hidden
          style={{ width: 44, height: 44, borderRadius: 14, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#7c3aed', color: '#fff' }}
        >
          <BrainCircuit size={23} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: fs(16), fontWeight: 800, color: C.text, margin: '0 0 4px' }}>{tx.adaptiveWhat}</h2>
          <p style={{ fontSize: fs(14), lineHeight: 1.55, color: C.textSub, margin: 0 }}>{tx.adaptiveIntro}</p>
        </div>
      </section>

      {items.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            margin: '0 0 12px',
          }}
        >
          <h2 id="subject-list-title" style={{ fontSize: fs(15), fontWeight: 700, color: C.text, margin: 0 }}>{tx.chooseToStart}</h2>
          <div role="group" aria-labelledby="subject-list-title" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {filters.map((f) => {
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.value)}
                  style={{
                    minHeight: 40,
                    padding: '0 12px',
                    borderRadius: 20,
                    border: `1px solid ${active ? C.brand : C.border}`,
                    background: active ? C.brandLight : C.surface,
                    color: active ? (dark ? C.text : C.brand) : C.textSub,
                    fontSize: fs(13),
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  {f.label} ({f.count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading && !data ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{tx.loading}</div>
      ) : !data && error ? (
        notice(tx.errorGeneric, undefined, <Btn ghost sm onClick={refetch}>{tx.tryAgain}</Btn>)
      ) : items.length === 0 ? (
        notice(tx.noSubjectsTitle, data?.hasClass === false ? tx.noClassDesc : tx.noSubjectsDesc)
      ) : visible.length === 0 ? (
        notice(filter === 'tried' ? tx.noTried : tx.noUntried)
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(auto-fill, minmax(${bp.isMobile ? '100%' : '300px'}, 1fr))`,
            gap: bp.isMobile ? 12 : 14,
          }}
        >
          {visible.map((i) => subjectCard(i.subject, i.isOther))}
        </div>
      )}
    </div>
  );
}

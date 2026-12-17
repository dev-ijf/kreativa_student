'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ChevronRight, Flame, LayoutGrid, Play, TrendingDown, TrendingUp, Trophy, UserRound, Zap } from 'lucide-react';
import { useApp } from '@/lib/theme';
import { useAppModules, type AppModule } from '@/lib/app-modules';
import { motivationFor } from '@/lib/motivation';
import { useStudentCopy } from '@/lib/student-copy';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useCachedFetch } from '@/hooks/useCachedFetch';
import { useNavPending } from '@/lib/nav-pending';
import { usePortalTheme } from '@/lib/portal-theme';
import { darkenHex, isLightColor } from '@/lib/color-utils';

interface TkaMeData {
  enrolled: boolean;
  xp?: number;
  streakCurrent?: number;
  lbPosition?: number | null;
}

interface TkaMapData {
  weeks: { weekNo: number; title: string; totalSets: number; doneSets: number }[];
}

interface TryoutHistoryData {
  sessions: { scorePct: number | null }[];
}

interface LeaderboardData {
  entries: { rank: number; enrollmentId: number; name: string; xp: number; isMe: boolean }[];
}

const RANK_COLORS = ['#f59e0b', '#94a3b8', '#b45309'];

const noSubscribe = () => () => {};

/** Start page: the modules plus a summary of the student's TKA work. */
export default function HomePage() {
  const { C, t, lang, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const modules = useAppModules();
  const router = useRouter();
  const { data: session } = useSession();
  const { pendingHref, begin } = useNavPending();
  const { primaryColor, secondaryColor } = usePortalTheme();
  const [moreOpen, setMoreOpen] = useState(false);

  // Unknown on the server, whose clock is in another time zone
  const hour = useSyncExternalStore(noSubscribe, () => new Date().getHours(), () => null);

  const { data: me, loading: meLoading } = useCachedFetch<TkaMeData>('/api/tka/me');
  const { data: map } = useCachedFetch<TkaMapData>('/api/tka/map');
  const { data: history } = useCachedFetch<TryoutHistoryData>('/api/tka/tryouts/history');
  const { data: board } = useCachedFetch<LeaderboardData>('/api/tka/leaderboard');

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const wide = !bp.isMobile;

  const go = (href: string) => {
    begin(href);
    router.push(href);
  };
  const busy = !!pendingHref;
  const number = (n: number) => n.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');

  // School colour that always stays dark enough for white text
  const school = isLightColor(primaryColor) ? secondaryColor || '#4B3FD8' : primaryColor;
  const accent = isLightColor(school) ? darkenHex(school, 0.5) : school;
  const hero = dark ? darkenHex(accent, 0.65) : accent;

  const firstName = (session?.user?.fullName || session?.user?.name || tx.student).split(' ')[0];
  const greeting = hour === null ? null : hour < 11 ? tx.goodMorning : hour < 15 ? tx.goodDay : hour < 18 ? tx.goodAfternoon : tx.goodEvening;

  const weeks = map?.weeks ?? [];
  const doneWeeks = weeks.filter((w) => w.totalSets > 0 && w.doneSets >= w.totalSets).length;
  const nextWeek = weeks.find((w) => w.doneSets < w.totalSets);
  // Sessions come newest first; unfinished ones have no score yet
  const scores = (history?.sessions ?? []).flatMap((s) => (s.scorePct === null ? [] : [Math.floor(s.scorePct)]));
  const change = scores.length > 1 ? scores[0] - scores[1] : 0;
  const top3 = (board?.entries ?? []).filter((e) => e.rank <= 3);

  const card: React.CSSProperties = {
    width: '100%',
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 18,
    padding: wide ? 20 : 16,
    color: C.text,
    textAlign: 'left',
  };
  const gap = wide ? 16 : 14;
  const cardTitle: React.CSSProperties = { fontSize: fs(16), fontWeight: 700, color: C.text, margin: 0 };
  const bar = (done: number, all: number, color: string) => (
    <div style={{ height: 8, background: C.border, borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${all > 0 ? Math.min(100, (done / all) * 100) : 0}%`, background: color, borderRadius: 4 }} />
    </div>
  );

  const moduleIcon = (
    { id, name, Icon, accent: color }: Pick<AppModule, 'id' | 'name' | 'Icon' | 'accent'>,
    onClick?: () => void
  ) => (
    <button
      key={id}
      type="button"
      disabled={!onClick || busy}
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        padding: 0,
        border: 'none',
        background: 'none',
        color: onClick ? C.text : C.textSub,
        fontSize: fs(12),
        fontWeight: 600,
        lineHeight: 1.25,
        textAlign: 'center',
        cursor: onClick ? 'pointer' : 'not-allowed',
      }}
    >
      <span style={{ position: 'relative' }}>
        <span
          style={{
            width: 54,
            height: 54,
            borderRadius: 17,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: color,
            color: '#fff',
            opacity: onClick ? 1 : 0.4,
          }}
        >
          <Icon size={26} aria-hidden />
        </span>
        {!onClick && (
          <span
            style={{
              position: 'absolute',
              top: -7,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '1px 7px',
              borderRadius: 20,
              background: C.surface,
              border: `1px solid ${C.border}`,
              color: C.textSub,
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            {tx.comingSoon}
          </span>
        )}
      </span>
      {name}
    </button>
  );

  const stats = [
    { Icon: Zap, label: tx.totalXp, value: me?.xp != null ? number(me.xp) : '–' },
    { Icon: Trophy, label: tx.leaderboard, value: me?.lbPosition != null ? `#${me.lbPosition}` : '–' },
    { Icon: Flame, label: tx.streak, value: me?.streakCurrent != null ? `${me.streakCurrent} ${tx.days}` : '–' },
  ];

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 1100,
        margin: '0 auto',
        padding: wide ? 24 : '14px 14px calc(28px + env(safe-area-inset-bottom))',
        display: 'flex',
        flexDirection: 'column',
        gap,
      }}
    >
      {/* Greeting and the student's numbers */}
      <section style={{ position: 'relative', overflow: 'hidden', background: hero, color: '#fff', borderRadius: 22, padding: wide ? 28 : 18 }}>
        <div aria-hidden style={{ position: 'absolute', top: -70, right: -50, width: 190, height: 190, borderRadius: '50%', background: 'rgba(255,255,255,.08)' }} />
        <div aria-hidden style={{ position: 'absolute', top: 40, right: -70, width: 150, height: 150, borderRadius: '50%', background: 'rgba(255,255,255,.06)' }} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: fs(wide ? 16 : 14), minHeight: '1.5em', color: 'rgba(255,255,255,.85)' }}>{greeting && `${greeting},`}</div>
            <h1 style={{ fontSize: fs(wide ? 32 : 24), fontWeight: 800, lineHeight: 1.2, margin: 0 }}>{firstName}</h1>
            {/* Two lines reserved on phones, so the stats stay put when the text appears */}
            <p style={{ fontSize: fs(15), lineHeight: 1.4, minHeight: wide ? '1.4em' : '2.8em', margin: '6px 0 0', color: 'rgba(255,255,255,.9)' }}>
              {hour !== null && motivationFor(new Date(), lang)}
            </p>
          </div>
          <div style={{ flex: wide ? '0 1 460px' : undefined, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: wide ? 12 : 8 }}>
            {stats.map(({ Icon, label, value }) => (
              <div key={label} style={{ background: 'rgba(255,255,255,.13)', borderRadius: 14, padding: '10px 10px 9px' }}>
                <Icon size={17} aria-hidden style={{ display: 'block', marginBottom: 6, opacity: 0.9 }} />
                <div style={{ fontSize: fs(17), fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap' }}>{value}</div>
                <div style={{ fontSize: fs(12), color: 'rgba(255,255,255,.85)' }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ ...card, padding: '20px 10px 16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, alignItems: 'start' }}>
          {modules.map((m) => {
            const { href } = m;
            return moduleIcon(m, href ? () => go(href) : undefined);
          })}
          {moduleIcon({ id: 'more', name: tx.more, Icon: LayoutGrid, accent: '#64748b' }, () => setMoreOpen(true))}
        </div>
      </section>

      {!meLoading && me && !me.enrolled && (
        <section style={card}>
          <h2 style={cardTitle}>{tx.notEnrolledTitle}</h2>
          <p style={{ margin: '4px 0 0', fontSize: fs(14), color: C.textSub }}>{tx.notEnrolledDesc}</p>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: wide && top3.length > 0 ? 'minmax(0, 1.4fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
      {nextWeek && (
        <button type="button" disabled={busy} onClick={() => go(`/tka/${nextWeek.weekNo}`)} style={{ ...card, cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub }}>
                {tx.continueLearning} · {tx.weekNo(nextWeek.weekNo)}
              </div>
              <div style={{ fontSize: fs(17), fontWeight: 800, lineHeight: 1.3, marginTop: 2 }}>{nextWeek.title}</div>
            </div>
            <span style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0, background: accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Play size={19} fill="currentColor" aria-hidden style={{ marginLeft: 2 }} />
            </span>
          </div>
          {bar(nextWeek.doneSets, nextWeek.totalSets, C.brand)}
          <div style={{ fontSize: fs(13), color: C.textSub, marginTop: 7 }}>{tx.setsDone(nextWeek.doneSets, nextWeek.totalSets)}</div>
        </button>
      )}

      {me?.enrolled && map && history && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <button type="button" disabled={busy} onClick={() => go('/tka/history')} style={{ ...card, cursor: 'pointer' }}>
            <div style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub }}>{tx.latestTryout}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '6px 0 2px' }}>
              <span style={{ fontSize: fs(26), fontWeight: 800, lineHeight: 1.1 }}>{scores.length ? `${scores[0]}%` : '–'}</span>
              {change !== 0 && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: fs(13), fontWeight: 700, color: change > 0 ? C.green : C.red }}>
                  {change > 0 ? <TrendingUp size={15} aria-hidden /> : <TrendingDown size={15} aria-hidden />}
                  {change > 0 ? `+${change}` : change}
                </span>
              )}
            </div>
            <div style={{ fontSize: fs(12), color: C.textSub }}>{scores.length ? tx.tryoutsTaken(scores.length) : tx.noScoreYet}</div>
          </button>
          <button type="button" disabled={busy} onClick={() => go('/tka')} style={{ ...card, cursor: 'pointer' }}>
            <div style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub }}>{t.tkaMap}</div>
            <div style={{ margin: '6px 0 10px', fontSize: fs(26), fontWeight: 800, lineHeight: 1.1 }}>
              {doneWeeks}
              <span style={{ fontSize: fs(14), fontWeight: 600, color: C.textSub }}> / {weeks.length} {tx.weeks}</span>
            </div>
            {bar(doneWeeks, weeks.length, C.green)}
          </button>
        </div>
      )}

      </div>

      {top3.length > 0 && (
        <button type="button" disabled={busy} onClick={() => go('/tka/leaderboard')} style={{ ...card, cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={cardTitle}>{tx.topStudents}</span>
            <ChevronRight size={18} color={C.textSub} aria-hidden />
          </div>
          {top3.map((e) => (
            <div key={e.enrollmentId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '7px 0' }}>
              <span style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, background: RANK_COLORS[e.rank - 1], color: '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {e.rank}
              </span>
              <span style={{ flex: 1, minWidth: 0, fontSize: fs(15), fontWeight: e.isMe ? 800 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {e.name}{e.isMe && ` (${tx.you})`}
              </span>
              <span style={{ fontSize: fs(14), fontWeight: 700, color: C.textSub }}>{number(e.xp)} XP</span>
            </div>
          ))}
        </button>
      )}

      </div>

      {/* In a portal, because the page transition wrapper would keep it below the header */}
      {moreOpen && createPortal(
        <div
          onClick={() => setMoreOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: wide ? 'center' : 'flex-end', justifyContent: 'center' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tx.more}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              background: C.surface,
              maxWidth: wide ? 420 : undefined,
              borderRadius: wide ? 20 : '20px 20px 0 0',
              padding: '18px 16px calc(24px + env(safe-area-inset-bottom))',
            }}
          >
            <div style={{ fontSize: fs(17), fontWeight: 800, color: C.text, marginBottom: 12 }}>{tx.more}</div>
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={() => go('/profile')}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 14px',
                background: C.surface2,
                border: `1px solid ${C.border}`,
                borderRadius: 12,
                color: C.text,
                fontSize: fs(15),
                fontWeight: 600,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <UserRound size={20} aria-hidden />
              <span style={{ flex: 1 }}>{t.profile}</span>
              <ChevronRight size={18} color={C.textSub} aria-hidden />
            </button>
            <p style={{ margin: '14px 2px 0', fontSize: fs(13), color: C.textSub }}>{tx.moreModulesSoon}</p>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

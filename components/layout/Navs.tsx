'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useNavPending } from '@/lib/nav-pending';
import { useApp } from '@/lib/theme';
import { cycleFontScale, FONT_SCALE_LABEL } from '@/lib/theme';
import { usePortalTheme } from '@/lib/portal-theme';
import { isLightColor } from '@/lib/color-utils';
import { Av, ConfirmDialog } from '@/components/ui';
import { useSession, signOut } from 'next-auth/react';
import { useLevelName } from '@/hooks/useLevelName';

export interface NavItem {
  id: 'dashboard' | 'practice' | 'tka' | 'leaderboard' | 'history' | 'profile';
  icon: string;
  route: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', icon: '⊞', route: '/dashboard' },
  { id: 'practice', icon: '◈', route: '/practice' },
  { id: 'tka', icon: '🎯', route: '/tka' },
  { id: 'leaderboard', icon: '◉', route: '/leaderboard' },
  { id: 'history', icon: '◷', route: '/history' },
  { id: 'profile', icon: '◎', route: '/profile' },
];

function NavRoute({
  href,
  style,
  children,
}: {
  href: string;
  style: React.CSSProperties;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { pendingHref, begin } = useNavPending();
  const busy = pendingHref === href;
  return (
    <button
      type="button"
      disabled={!!pendingHref}
      onClick={() => {
        begin(href);
        router.push(href);
      }}
      style={{
        ...style,
        border: 'none',
        cursor: pendingHref ? 'wait' : 'pointer',
        opacity: busy ? 0.55 : 1,
      }}
    >
      {busy ? '…' : children}
    </button>
  );
}

function isActive(pathname: string | null, route: string) {
  if (!pathname) return false;
  if (route === '/dashboard') return pathname === '/dashboard' || pathname.startsWith('/dashboard');
  return pathname === route || pathname.startsWith(route + '/');
}

function FontScaleBtn({ border, bg, color, size }: { border: string; bg: string; color: string; size: number }) {
  const { fontScale, setFontScale } = useApp();
  return (
    <button
      onClick={() => setFontScale((s) => cycleFontScale(s))}
      aria-label="Font size"
      title={`Font: ${fontScale}`}
      style={{
        padding: '5px 9px',
        border: `1px solid ${border}`,
        borderRadius: 7,
        background: bg,
        color,
        fontFamily: 'inherit',
        fontSize: size,
        fontWeight: 700,
        cursor: 'pointer',
        lineHeight: 1.2,
      }}
    >
      {FONT_SCALE_LABEL[fontScale]}
    </button>
  );
}

export function NavToggleRow() {
  const { C, dark, setDark, lang, setLang, fs } = useApp();
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      <button
        onClick={() => setDark((d) => !d)}
        aria-label="Toggle theme"
        style={{
          padding: '5px 9px',
          border: `1px solid ${C.border}`,
          borderRadius: 7,
          background: C.surface2,
          color: C.textSub,
          fontFamily: 'inherit',
          fontSize: fs(13),
          cursor: 'pointer',
        }}
      >
        {dark ? '☀️' : '🌙'}
      </button>
      <FontScaleBtn border={C.border} bg={C.surface2} color={C.textSub} size={fs(12)} />
      <button
        onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
        aria-label="Toggle language"
        style={{
          padding: '5px 9px',
          border: `1px solid ${C.border}`,
          borderRadius: 7,
          background: C.surface2,
          color: C.textSub,
          fontFamily: 'inherit',
          fontSize: fs(12),
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {lang === 'id' ? 'EN' : 'ID'}
      </button>
    </div>
  );
}

function navColors(primaryColor: string) {
  const light = isLightColor(primaryColor);
  return {
    border: light ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.15)',
    text: light ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.92)',
    muted: light ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.55)',
    activeBg: light ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.18)',
    activeColor: light ? '#000' : '#fff',
    btnBg: light ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)',
    avBg: light ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.18)',
    avFg: light ? '#1E1B2E' : '#fff',
  };
}

export function Sidebar() {
  const { t, lang, setLang, dark, setDark, fs } = useApp();
  const { secondaryLogoUrl, secondaryColor } = usePortalTheme();
  const nc = navColors(secondaryColor);
  const pathname = usePathname();
  const { data: session } = useSession();
  const fullName = session?.user?.fullName || session?.user?.name || 'Student';
  const levelName = useLevelName();
  const ini = (fullName.split(' ').map((s) => s[0]).slice(0, 2).join('') || 'S').toUpperCase();
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const handleConfirmLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await signOut({ callbackUrl: '/login' });
  };

  return (
    <aside
      style={{
        width: 220,
        background: secondaryColor,
        borderRight: `1px solid ${nc.border}`,
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        height: '100vh',
      }}
    >
      {/* Logo */}
      <div
        style={{
          padding: '18px 16px 14px',
          borderBottom: `1px solid ${nc.border}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={secondaryLogoUrl}
          alt="Kreativa"
          style={{ width: '100%', maxWidth: 160, height: 'auto', display: 'block' }}
        />
      </div>

      {/* Nav links */}
      <nav style={{ flex: 1, padding: '10px 8px', overflowY: 'auto' }}>
        {NAV_ITEMS.map((n) => {
          const active = isActive(pathname, n.route);
          return (
            <NavRoute
              key={n.id}
              href={n.route}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                width: '100%',
                padding: '10px 12px',
                borderRadius: 8,
                background: active ? nc.activeBg : 'transparent',
                color: active ? nc.activeColor : nc.muted,
                fontFamily: 'inherit',
                fontSize: fs(15),
                fontWeight: active ? 700 : 400,
                marginBottom: 2,
                textAlign: 'left',
                transition: 'background .15s, color .15s',
              }}
            >
              <span style={{ fontSize: fs(18) }}>{n.icon}</span>
              {t[n.id]}
            </NavRoute>
          );
        })}
      </nav>

      {/* User info + controls + logout */}
      <div style={{ padding: '8px 10px', borderTop: `1px solid ${nc.border}` }}>
        {/* Dark / Font / Language toggles */}
        <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
          <button
            onClick={() => setDark((d) => !d)}
            aria-label="Toggle theme"
            style={{
              flex: 1,
              padding: '5px 0',
              border: `1px solid ${nc.border}`,
              borderRadius: 7,
              background: nc.btnBg,
              color: nc.text,
              fontFamily: 'inherit',
              fontSize: fs(14),
              cursor: 'pointer',
            }}
          >
            {dark ? '☀️' : '🌙'}
          </button>
          <FontScaleBtn border={nc.border} bg={nc.btnBg} color={nc.text} size={fs(12)} />
          <button
            onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
            aria-label="Toggle language"
            style={{
              flex: 1,
              padding: '5px 0',
              border: `1px solid ${nc.border}`,
              borderRadius: 7,
              background: nc.btnBg,
              color: nc.text,
              fontFamily: 'inherit',
              fontSize: fs(13),
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {lang === 'id' ? 'EN' : 'ID'}
          </button>
        </div>

        {/* User row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            padding: '8px 6px',
            borderRadius: 9,
            background: nc.btnBg,
            marginBottom: 6,
          }}
        >
          <Av ini={ini} size={30} bg={nc.avBg} fgColor={nc.avFg} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: fs(13),
                fontWeight: 600,
                color: nc.text,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: 120,
              }}
            >
              {fullName}
            </div>
            {levelName && (
              <div style={{ fontSize: fs(11), color: nc.muted }}>{t.gradeBand} {levelName}</div>
            )}
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={() => setLogoutOpen(true)}
          style={{
            width: '100%',
            padding: '8px 12px',
            border: `1px solid rgba(255,80,80,0.3)`,
            borderRadius: 8,
            background: 'rgba(255,80,80,0.08)',
            color: '#FF6B6B',
            fontFamily: 'inherit',
            fontSize: fs(14),
            fontWeight: 600,
            cursor: 'pointer',
            textAlign: 'center',
          }}
        >
          {t.logout}
        </button>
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
    </aside>
  );
}

export function TopNav() {
  const { C, t, fs } = useApp();
  const { secondaryLogoUrl } = usePortalTheme();
  const pathname = usePathname();
  const { data: session } = useSession();
  const fullName = session?.user?.fullName || session?.user?.name || 'Student';
  const ini = (fullName.split(' ').map((s) => s[0]).slice(0, 2).join('') || 'S').toUpperCase();

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: C.surface,
        borderBottom: `1px solid ${C.border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 16px',
        height: 56,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={secondaryLogoUrl} alt="Kreativa" style={{ height: 32, width: 'auto', display: 'block' }} />
      </div>
      <nav style={{ display: 'flex', gap: 2 }}>
        {NAV_ITEMS.map((n) => {
          const active = isActive(pathname, n.route);
          return (
            <NavRoute
              key={n.id}
              href={n.route}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '7px 11px',
                borderRadius: 7,
                background: active ? C.brandLight : 'transparent',
                color: active ? C.brand : C.textSub,
                fontFamily: 'inherit',
                fontSize: fs(14),
                fontWeight: active ? 600 : 400,
              }}
            >
              <span>{n.icon}</span>
              <span>{t[n.id]}</span>
            </NavRoute>
          );
        })}
      </nav>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <NavToggleRow />
        <Av ini={ini} size={30} />
      </div>
    </header>
  );
}

export function MobileTopBar({
  title,
  onBack,
}: {
  title?: string;
  onBack?: () => void;
}) {
  const { t, dark, setDark, lang, setLang, fs, fontScale, setFontScale } = useApp();
  const { secondaryColor, secondaryLogoUrl } = usePortalTheme();
  const nc = navColors(secondaryColor);
  const pathname = usePathname();
  const { data: session } = useSession();
  const router = useRouter();
  const fullName = session?.user?.fullName || session?.user?.name || 'Student';
  const ini = (fullName.split(' ').map((s) => s[0]).slice(0, 2).join('') || 'S').toUpperCase();
  const titleMap: Record<string, string> = {
    '/dashboard': t.dashboard,
    '/practice': t.practice,
    '/leaderboard': t.leaderboard,
    '/history': t.history,
    '/profile': t.profile,
  };
  const computedTitle = title ?? (pathname ? titleMap[pathname] : undefined) ?? 'Kreativa';
  const handleBack = onBack ?? (() => router.back());

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 99,
        background: secondaryColor,
        borderBottom: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 14px',
        height: 52,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
        {onBack ? (
          <button
            onClick={handleBack}
            aria-label="Back"
            style={{
              background: 'none',
              border: 'none',
              color: nc.text,
              fontSize: 24,
              cursor: 'pointer',
              padding: '2px 8px 2px 0',
              lineHeight: 1,
            }}
          >
            ←
          </button>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={secondaryLogoUrl}
              alt="Logo"
              style={{
                width: 'auto',
                height: 28,
                maxWidth: 120,
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
          </>
        )}
        <span
          style={{
            fontSize: fs(16),
            fontWeight: 800,
            color: nc.text,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {computedTitle}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          onClick={() => setDark((d) => !d)}
          aria-label="Toggle theme"
          style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', padding: 4 }}
        >
          {dark ? '☀️' : '🌙'}
        </button>
        <button
          onClick={() => setFontScale((s) => cycleFontScale(s))}
          aria-label="Font size"
          title={`Font: ${fontScale}`}
          style={{
            padding: '3px 7px',
            border: `1px solid ${nc.border}`,
            borderRadius: 6,
            background: nc.btnBg,
            color: nc.text,
            fontFamily: 'inherit',
            fontSize: fs(11),
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {FONT_SCALE_LABEL[fontScale]}
        </button>
        <button
          onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
          aria-label="Toggle language"
          style={{
            padding: '3px 7px',
            border: `1px solid ${nc.border}`,
            borderRadius: 6,
            background: nc.btnBg,
            color: nc.text,
            fontFamily: 'inherit',
            fontSize: fs(11),
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {lang === 'id' ? 'EN' : 'ID'}
        </button>
        <button
          onClick={() => router.push('/profile')}
          aria-label="Profile"
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          <Av ini={ini} size={28} bg={nc.avBg} fgColor={nc.avFg} />
        </button>
      </div>
    </div>
  );
}

export function BottomNav() {
  const { t, fs } = useApp();
  const { secondaryColor } = usePortalTheme();
  const nc = navColors(secondaryColor);
  const pathname = usePathname();
  return (
    <nav
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        background: secondaryColor,
        borderTop: 'none',
        display: 'flex',
        justifyContent: 'space-around',
        padding: '8px 0 12px',
        paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
      }}
    >
      {NAV_ITEMS.map((n) => {
        const active = isActive(pathname, n.route);
        return (
          <NavRoute
            key={n.id}
            href={n.route}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
              padding: '5px 10px',
              color: active ? nc.activeColor : nc.muted,
              fontFamily: 'inherit',
              fontSize: fs(13),
              fontWeight: active ? 700 : 500,
              minWidth: 48,
              minHeight: 48,
              background: 'transparent',
            }}
          >
            <span style={{ fontSize: fs(22) }}>{n.icon}</span>
            {t[n.id]}
          </NavRoute>
        );
      })}
    </nav>
  );
}

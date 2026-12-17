'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { LeaveSessionContext } from '@/lib/header-note';
import { useNavPending } from '@/lib/nav-pending';
import { openExternalModule, useAppModules } from '@/lib/app-modules';
import { useApp } from '@/lib/theme';
import { useSidebarCollapsed } from '@/lib/sidebar-collapsed';
import { useStudentCopy } from '@/lib/student-copy';
import { cycleFontScale, FONT_SCALE_LABEL } from '@/lib/theme';
import { usePortalTheme } from '@/lib/portal-theme';
import { isLightColor } from '@/lib/color-utils';
import { Av, ConfirmDialog } from '@/components/ui';
import { MenuSearch } from '@/components/layout/MenuSearch';
import { BrandImg } from '@/components/ui/BrandImg';
import { useSession, signOut } from 'next-auth/react';
import {
  ArrowLeft,
  BrainCircuit,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  House,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  PencilLine,
  Search,
  Target,
  Trophy,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

function NavRoute({
  href,
  label,
  style,
  children,
}: {
  href: string;
  /** Tooltip and accessible name, for links that show only an icon. */
  label?: string;
  style: React.CSSProperties;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { pendingHref, begin } = useNavPending();
  const busy = pendingHref === href;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={!!pendingHref}
      onClick={() => {
        // Pending state only clears when the path changes, so never begin for the current page
        if (pathname === href) return;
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
      {/* Keep the content while loading: swapping it would resize the button and shift its neighbours */}
      {children}
    </button>
  );
}

function isActive(pathname: string | null, route: string) {
  if (!pathname) return false;
  return pathname === route || pathname.startsWith(route + '/');
}

/** Longest matching route wins, so /tka/dashboard does not also highlight /tka. */
function activeRoute(pathname: string | null, routes: string[]) {
  return routes.filter((r) => isActive(pathname, r)).sort((a, b) => b.length - a.length)[0];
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

/** Sidebar and mobile bars: the school colour in light mode, a dark surface in dark mode. */
function useNavSurface() {
  const { C, dark } = useApp();
  const { secondaryColor } = usePortalTheme();
  const bg = dark ? C.surface : secondaryColor;
  const activeBg = dark ? C.brand : '#fff';
  return {
    bg,
    nc: navColors(bg),
    edge: dark ? `1px solid ${C.border}` : 'none',
    activeItem: { background: activeBg, color: isLightColor(activeBg) ? '#1e293b' : '#fff' },
  };
}

interface SidebarMenu {
  label: string;
  href: string;
  Icon: LucideIcon;
}

interface SidebarModule {
  id: string;
  name: string;
  Icon: LucideIcon;
  accent: string;
  /** Route prefixes that belong to this module. */
  match: string[];
  menus: SidebarMenu[];
}

/**
 * Add a new module here; the sidebar picks it up in the switcher and by route.
 * The first module is the default.
 */
function useSidebarModules(): SidebarModule[] {
  const { t } = useApp();
  const tx = useStudentCopy();
  return [
    {
      id: 'tka',
      name: t.tka,
      Icon: Target,
      accent: '#0369a1',
      match: ['/tka'],
      menus: [
        { label: t.dashboard, href: '/tka/dashboard', Icon: LayoutDashboard },
        { label: t.tkaMap, href: '/tka', Icon: MapIcon },
        { label: tx.tryoutHistory, href: '/tka/history', Icon: History },
        { label: tx.leaderboard, href: '/tka/leaderboard', Icon: Trophy },
      ],
    },
    {
      id: 'adaptive',
      name: 'Adaptive Learning',
      Icon: BrainCircuit,
      accent: '#7c3aed',
      match: ['/adaptive'],
      menus: [
        { label: t.dashboard, href: '/adaptive/dashboard', Icon: LayoutDashboard },
        { label: t.practice, href: '/adaptive', Icon: PencilLine },
        { label: t.history, href: '/adaptive/history', Icon: History },
        { label: t.leaderboard, href: '/adaptive/leaderboard', Icon: Trophy },
      ],
    },
    {
      id: 'general',
      name: t.moduleGeneral,
      Icon: House,
      accent: '#7c3aed',
      match: ['/home', '/profile'],
      menus: [
        { label: tx.mainPage, href: '/home', Icon: House },
        { label: t.profile, href: '/profile', Icon: UserRound },
      ],
    },
  ];
}

/** Menus for the tablet and phone bars: the open module, or the default one on shared pages such as the profile. */
function useBarMenus(): SidebarMenu[] {
  const modules = useSidebarModules();
  const pathname = usePathname();
  const open = modules.find((m) => m.id !== 'general' && m.match.some((route) => isActive(pathname, route)));
  return (open ?? modules[0]).menus;
}

function ModuleSwitcher({
  modules,
  active,
  collapsed,
  nc,
}: {
  modules: SidebarModule[];
  active: SidebarModule;
  collapsed: boolean;
  nc: ReturnType<typeof navColors>;
}) {
  const { C, t, fs } = useApp();
  const router = useRouter();
  const { pendingHref, begin } = useNavPending();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ padding: '16px 12px', position: 'relative', zIndex: 60 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={collapsed ? active.name : undefined}
        aria-label={`${t.moduleLabel}: ${active.name}`}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : undefined,
          gap: 12,
          padding: 12,
          borderRadius: 16,
          border: `1px solid ${nc.border}`,
          background: 'rgba(0,0,0,0.15)',
          color: nc.text,
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <active.Icon size={16} style={{ flexShrink: 0 }} />
        {!collapsed && (
          <>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span
                style={{
                  display: 'block',
                  fontSize: fs(10),
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: nc.muted,
                }}
              >
                {t.moduleLabel}
              </span>
              <span style={{ display: 'block', fontSize: fs(13), fontWeight: 600, ...ELLIPSIS }}>{active.name}</span>
            </span>
            <ChevronDown
              size={14}
              style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
            />
          </>
        )}
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            left: 12,
            width: SIDEBAR_WIDTH - 24, // full width even when the sidebar shows icons only
            marginTop: 8,
            padding: 4,
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 16,
            boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
          }}
        >
          <div
            style={{
              padding: '10px 12px 8px',
              fontSize: fs(10),
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: C.textSub,
            }}
          >
            {t.switchModule}
          </div>
          {modules.map((m) => {
            const current = m.id === active.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={!!pendingHref}
                aria-current={current || undefined}
                onClick={() => {
                  setOpen(false);
                  if (current) return;
                  begin(m.menus[0].href);
                  router.push(m.menus[0].href);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '9px 10px',
                  marginBottom: 2,
                  border: 'none',
                  borderRadius: 12,
                  background: current ? C.surface2 : 'transparent',
                  color: C.text,
                  fontSize: fs(13),
                  fontWeight: 500,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: m.accent,
                    color: '#fff',
                  }}
                >
                  <m.Icon size={16} />
                </span>
                <span style={{ flex: 1, minWidth: 0, ...ELLIPSIS }}>{m.name}</span>
                {current && <ChevronRight size={14} color={C.textSub} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const ELLIPSIS: React.CSSProperties = {
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

// Same as the kreativa-one-app sidebar (w-64, and w-20 when collapsed)
const SIDEBAR_WIDTH = 256;
const SIDEBAR_COLLAPSED_WIDTH = 80;

/** Desktop sidebar; layout follows the kreativa-one-app sidebar. */
const APP_NAME = { kreativa: 'Kreativa ONE', talenta: 'Talenta ONE' };

export function Sidebar() {
  const { t, lang, setLang, dark, setDark, fs } = useApp();
  const tx = useStudentCopy();
  const { tenant } = usePortalTheme();
  const { bg, nc, edge, activeItem } = useNavSurface();
  const pathname = usePathname();
  const { data: session } = useSession();
  const modules = useSidebarModules();
  const activeModule = modules.find((m) => m.match.some((p) => isActive(pathname, p))) ?? modules[0];
  const activeHref = activeRoute(pathname, activeModule.menus.map((m) => m.href));
  const fullName = session?.user?.fullName || session?.user?.name || 'Student';
  const ini = (fullName.split(' ').map((s) => s[0]).slice(0, 2).join('') || 'S').toUpperCase();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const handleConfirmLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await signOut({ callbackUrl: '/login' });
  };

  const toggleStyle: React.CSSProperties = {
    flex: 1,
    padding: '5px 0',
    border: `1px solid ${nc.border}`,
    borderRadius: 8,
    background: nc.btnBg,
    color: nc.text,
    fontFamily: 'inherit',
    fontSize: fs(12),
    fontWeight: 700,
    cursor: 'pointer',
  };

  return (
    <>
      <aside
        id="student-sidebar"
        style={{
          width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH,
          boxSizing: 'border-box',
          background: bg,
          color: nc.text,
          borderRight: edge,
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 30,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
          transition: 'width .2s ease',
        }}
      >
        {/* Logo + app name */}
        <div
          style={{
            height: 105,
            flexShrink: 0,
            padding: collapsed ? 12 : 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : undefined,
            gap: 12,
            borderBottom: `1px solid ${nc.border}`,
          }}
        >
          <NavRoute
            href="/home"
            label={tx.mainPage}
            style={{
              width: collapsed ? 56 : 64,
              height: collapsed ? 56 : 64,
              padding: 6,
              borderRadius: 16,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              background: '#fff',
              boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            }}
          >
            <BrandImg variant="logo" alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          </NavRoute>
          {!collapsed && (
            <div style={{ flex: 1, minWidth: 0, lineHeight: 1.25 }}>
              <div style={{ fontSize: fs(16), fontWeight: 700 }}>{APP_NAME[tenant]}</div>
              <div style={{ marginTop: 3, fontSize: fs(12), color: nc.text, opacity: 0.8 }}>Student Portal</div>
            </div>
          )}
        </div>

        {/* Collapse / expand, on the sidebar's right edge */}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? t.expandMenu : t.collapseMenu}
          title={collapsed ? t.expandMenu : t.collapseMenu}
          aria-expanded={!collapsed}
          aria-controls="student-sidebar"
          style={{
            position: 'absolute',
            top: 93,
            right: -12,
            zIndex: 70,
            width: 24,
            height: 24,
            padding: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid rgba(0,0,0,0.12)',
            borderRadius: '50%',
            background: '#fff',
            color: '#1e293b',
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
            cursor: 'pointer',
          }}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        <ModuleSwitcher modules={modules} active={activeModule} collapsed={collapsed} nc={nc} />

        {/* Menus of the active module */}
        <nav style={{ flex: 1, minHeight: 0, padding: '0 12px 16px', overflowY: 'auto' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
              padding: collapsed ? '2px 0' : '2px 6px 2px 12px',
            }}
          >
            {!collapsed && (
              <span
                style={{
                  fontSize: fs(10),
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: nc.muted,
                }}
              >
                Menu
              </span>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t.searchMenu}
              aria-haspopup="dialog"
              title={t.searchMenu}
              style={{
                display: 'flex',
                padding: 7,
                border: 'none',
                borderRadius: 8,
                background: 'transparent',
                color: nc.text,
                cursor: 'pointer',
              }}
            >
              <Search size={14} />
            </button>
          </div>
          {/* The profile opens from the user block below; it stays in the list for the menu search and the phone title */}
          {activeModule.menus.filter((m) => m.href !== '/profile').map((m) => {
            const active = m.href === activeHref;
            return (
              <NavRoute
                key={m.href}
                href={m.href}
                label={collapsed ? m.label : undefined}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : undefined,
                  gap: 12,
                  width: '100%',
                  minHeight: 41,
                  padding: '10px 12px',
                  marginBottom: 2,
                  borderRadius: 16,
                  background: active ? activeItem.background : 'transparent',
                  color: active ? activeItem.color : nc.text,
                  boxShadow: active ? '0 4px 6px rgba(0,0,0,0.1)' : 'none',
                  fontFamily: 'inherit',
                  fontSize: fs(14),
                  fontWeight: active ? 600 : 400,
                  textAlign: 'left',
                  transition: 'background .15s, color .15s',
                }}
              >
                <m.Icon size={16} style={{ flexShrink: 0 }} />
                {!collapsed && m.label}
              </NavRoute>
            );
          })}
        </nav>

        {/* User footer */}
        <div style={{ padding: 12, borderTop: `1px solid ${nc.border}` }}>
          <div style={{ padding: collapsed ? '12px 4px 4px' : 12, borderRadius: 16, background: 'rgba(0,0,0,0.2)' }}>
            <NavRoute
              href="/profile"
              label={`${t.profile}: ${fullName}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : undefined,
                gap: 12,
                width: '100%',
                minHeight: 36,
                padding: 0,
                borderRadius: 8,
                background: 'transparent',
                color: nc.text,
                fontFamily: 'inherit',
                textAlign: 'left',
              }}
            >
              <Av ini={ini} size={32} bg={nc.avBg} fgColor={nc.avFg} />
              {!collapsed && (
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: fs(13), fontWeight: 600, ...ELLIPSIS }}>{fullName}</span>
                  <span style={{ display: 'block', fontSize: fs(11), color: nc.muted, ...ELLIPSIS }}>
                    {session?.user?.email ?? ''}
                  </span>
                </span>
              )}
            </NavRoute>

            {!collapsed && (
              <div style={{ display: 'flex', gap: 6, margin: '10px 0 6px' }}>
                <button type="button" onClick={() => setDark((d) => !d)} aria-label="Toggle theme" style={toggleStyle}>
                  {dark ? '☀️' : '🌙'}
                </button>
                <FontScaleBtn border={nc.border} bg={nc.btnBg} color={nc.text} size={fs(12)} />
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
                  aria-label="Toggle language"
                  style={toggleStyle}
                >
                  {lang === 'id' ? 'EN' : 'ID'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              title={collapsed ? t.logout : undefined}
              aria-label={t.logout}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                padding: '6px 0',
                border: 'none',
                borderRadius: 8,
                background: 'transparent',
                color: nc.text,
                fontFamily: 'inherit',
                fontSize: fs(12),
                cursor: 'pointer',
              }}
            >
              <LogOut size={collapsed ? 16 : 13} />
              {!collapsed && t.logout}
            </button>
          </div>
        </div>
      </aside>

      {searchOpen && (
        <MenuSearch
          items={modules.flatMap((m) => m.menus.map((menu) => ({ ...menu, moduleName: m.name })))}
          onClose={() => setSearchOpen(false)}
        />
      )}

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
    </>
  );
}

export function TopNav() {
  const { C, t, dark, fs } = useApp();
  const tx = useStudentCopy();
  const pathname = usePathname();
  const menus = useBarMenus();
  const activeHref = activeRoute(pathname, menus.map((m) => m.href));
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
      <NavRoute href="/home" label={tx.mainPage} style={{ display: 'flex', background: 'none', padding: 0 }}>
        <BrandImg variant={dark ? 'logo-negative' : 'logo'} alt="" style={{ height: 32, width: 'auto', display: 'block' }} />
      </NavRoute>
      <nav style={{ display: 'flex', gap: 2 }}>
        {menus.map((n) => {
          const active = n.href === activeHref;
          return (
            <NavRoute
              key={n.href}
              href={n.href}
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
              <n.Icon size={fs(18)} aria-hidden />
              <span>{n.label}</span>
            </NavRoute>
          );
        })}
      </nav>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <NavToggleRow />
        <NavRoute href="/profile" label={t.profile} style={{ background: 'none', padding: 0 }}>
          <Av ini={ini} size={30} />
        </NavRoute>
      </div>
    </header>
  );
}

/** Avatar in the mobile header: profile, a jump to another module, display settings, and logout. */
function AvatarMenu({ fullName, ini }: { fullName: string; ini: string }) {
  const { C, t, dark, setDark, lang, setLang, fontScale, setFontScale, fs } = useApp();
  const tx = useStudentCopy();
  const modules = useAppModules();
  const pathname = usePathname();
  const router = useRouter();
  const leaveSession = React.useContext(LeaveSessionContext);
  const { pendingHref, begin } = useNavPending();
  const { data: session } = useSession();
  const [open, setOpen] = React.useState(false);
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    if (pathname === href) return;
    leaveSession(() => {
      begin(href);
      router.push(href);
    });
  };

  const row = (
    key: string,
    icon: React.ReactNode,
    label: string,
    opts: { onClick?: () => void; current?: boolean; badge?: string; danger?: boolean }
  ) => (
    <button
      key={key}
      type="button"
      disabled={!opts.onClick || !!pendingHref}
      aria-current={opts.current || undefined}
      onClick={opts.onClick}
      style={{
        width: '100%',
        minHeight: 44,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 10px',
        border: 'none',
        borderRadius: 10,
        background: opts.current ? C.surface2 : 'transparent',
        color: opts.danger ? C.red : opts.badge ? C.textSub : C.text,
        fontSize: fs(14),
        fontWeight: opts.current ? 700 : 500,
        textAlign: 'left',
        cursor: opts.badge ? 'not-allowed' : 'pointer',
      }}
    >
      <span style={{ width: 28, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
      <span style={{ flex: 1, minWidth: 0, ...ELLIPSIS }}>{label}</span>
      {opts.badge && <span style={{ fontSize: fs(11), fontWeight: 600, color: C.textSub }}>{opts.badge}</span>}
    </button>
  );
  const divider = <div style={{ height: 1, background: C.border, margin: '6px 4px' }} />;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={tx.accountMenu}
        style={{ display: 'flex', background: 'none', border: 'none', cursor: 'pointer', padding: 6, marginRight: -6 }}
      >
        <Av ini={ini} size={32} bg={C.brandLight} fgColor={C.brand} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            width: 264,
            maxWidth: 'calc(100vw - 28px)',
            marginTop: 6,
            padding: 8,
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 16,
            boxShadow: '0 16px 36px rgba(0,0,0,0.25)',
          }}
        >
          <div style={{ padding: '6px 10px 10px', lineHeight: 1.3 }}>
            <div style={{ fontSize: fs(15), fontWeight: 700, color: C.text, ...ELLIPSIS }}>{fullName}</div>
            <div style={{ fontSize: fs(12), color: C.textSub, ...ELLIPSIS }}>{session?.user?.email}</div>
          </div>
          {row('profile', <UserRound size={18} />, t.profile, { onClick: () => go('/profile'), current: pathname === '/profile' })}
          {divider}
          <div style={{ padding: '4px 10px', fontSize: fs(12), fontWeight: 600, color: C.textSub }}>{t.switchModule}</div>
          {modules.map(({ id, name, Icon, accent, href, external, match }) =>
            row(
              id,
              <span
                style={{
                  width: 28, height: 28, borderRadius: 8, background: accent, color: '#fff', opacity: href ? 1 : 0.4,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Icon size={16} />
              </span>,
              name,
              href
                ? { onClick: () => (external ? (setOpen(false), openExternalModule(href)) : go(href)), current: !!match && isActive(pathname, match) }
                : { badge: tx.comingSoon }
            )
          )}
          {divider}
          {/* These keep the menu open, so the change shows right away */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, padding: '4px 4px' }}>
            {[
              { name: `${tx.displayMode}: ${dark ? tx.darkMode : tx.lightMode}`, text: dark ? '☀️' : '🌙', onClick: () => setDark((d) => !d) },
              { name: `${tx.textSize}: ${tx.textSizeName[fontScale]}`, text: FONT_SCALE_LABEL[fontScale], onClick: () => setFontScale((s) => cycleFontScale(s)) },
              { name: `${tx.language}: ${lang === 'id' ? 'Indonesia' : 'English'}`, text: lang === 'id' ? 'EN' : 'ID', onClick: () => setLang((l) => (l === 'id' ? 'en' : 'id')) },
            ].map(({ name, text, onClick }, i) => (
              <button
                key={i}
                type="button"
                aria-label={name}
                title={name}
                onClick={onClick}
                style={{
                  height: 42,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  background: C.surface2,
                  color: C.text,
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {text}
              </button>
            ))}
          </div>
          {row('logout', <LogOut size={18} />, t.logout, {
            danger: true,
            onClick: () => {
              setOpen(false);
              setLogoutOpen(true);
            },
          })}
        </div>
      )}

      <ConfirmDialog
        open={logoutOpen}
        title={t.logoutConfirmTitle}
        description={t.logoutConfirmDesc}
        cancelLabel={t.cancel}
        confirmLabel={t.confirmLogout}
        confirmDanger
        loading={loggingOut}
        onCancel={() => {
          if (!loggingOut) setLogoutOpen(false);
        }}
        onConfirm={() => {
          setLoggingOut(true);
          void signOut({ callbackUrl: '/login' });
        }}
      />
    </div>
  );
}

export function MobileTopBar({
  heading: ownHeading,
  title,
  onBack,
}: {
  /** Replaces the module or menu name on the first line. */
  heading?: string;
  title?: string;
  /** Set on a detail page: a back button replaces the logo, and the heading names the menu. */
  onBack?: () => void;
}) {
  const { C, dark, lang, fs } = useApp();
  const { tenant } = usePortalTheme();
  const tx = useStudentCopy();
  const pathname = usePathname();
  const { data: session } = useSession();
  const fullName = session?.user?.fullName || session?.user?.name || 'Student';
  const ini = (fullName.split(' ').map((s) => s[0]).slice(0, 2).join('') || 'S').toUpperCase();
  const modules = useSidebarModules();
  const current = modules.find((m) => m.match.some((route) => isActive(pathname, route))) ?? modules[0];
  const menuRoute = activeRoute(pathname, current.menus.map((m) => m.href));
  const isHome = pathname === '/home';
  const menuLabel = current.menus.find((m) => m.href === menuRoute)?.label;
  const heading = ownHeading ? ownHeading : isHome ? APP_NAME[tenant] : onBack && menuLabel ? menuLabel : current.name;
  const menuName = isHome ? 'Student Portal' : title ?? menuLabel;

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 101, // above BottomNav, so the logout dialog covers it
        // Neutral in both themes, so the school logo does not blend into its own colour
        background: C.surface,
        borderBottom: `1px solid ${C.border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 14px',
        height: 56,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
        {onBack ? (
          <button
            onClick={onBack}
            aria-label={lang === 'id' ? 'Kembali' : 'Back'}
            style={{
              background: 'none',
              border: 'none',
              color: C.text,
              cursor: 'pointer',
              width: 40,
              height: 40,
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={24} aria-hidden />
          </button>
        ) : (
          <NavRoute href="/home" label={tx.mainPage} style={{ display: 'flex', background: 'none', padding: 0, flexShrink: 0 }}>
            <BrandImg
              // Kreativa's favicon has dark lettering, so dark mode takes the logo made for dark backgrounds
              variant={dark && tenant === 'kreativa' ? 'logo-negative' : 'favicon'}
              alt=""
              style={{
                width: 40,
                height: 40,
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
          </NavRoute>
        )}
        <div style={{ minWidth: 0, lineHeight: 1.2 }}>
          {[
            { text: heading, style: { fontSize: fs(16), fontWeight: 800, color: C.text } },
            { text: menuName, style: { fontSize: fs(13), fontWeight: 500, color: C.textSub } },
          ].map(({ text, style }, i) => text && (
            <div key={i} style={{ ...style, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {text}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <AvatarMenu fullName={fullName} ini={ini} />
      </div>
    </div>
  );
}

export function BottomNav() {
  const { C, dark, fs } = useApp();
  const pathname = usePathname();
  const menus = useBarMenus();
  const activeHref = activeRoute(pathname, menus.map((m) => m.href));
  return (
    <nav
      style={{
        // Sticky, not fixed: the bar keeps its own space, so it never covers the end of a page
        position: 'sticky',
        bottom: 0,
        flexShrink: 0,
        zIndex: 100,
        background: C.surface,
        borderTop: `1px solid ${C.border}`,
        display: 'flex',
        justifyContent: 'space-around',
        padding: '8px 0 12px',
        paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
      }}
    >
      {menus.map((n) => {
        const active = n.href === activeHref;
        return (
          <NavRoute
            key={n.href}
            href={n.href}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
              padding: '5px 2px',
              color: active ? (dark ? C.text : C.brand) : C.textSub,
              fontFamily: 'inherit',
              fontSize: fs(13),
              fontWeight: active ? 700 : 500,
              flex: '1 1 0', // equal widths, so the bold active label does not move the others
              minWidth: 0,
              minHeight: 48,
              background: 'transparent',
            }}
          >
            <n.Icon size={fs(22)} aria-hidden />
            {n.label}
          </NavRoute>
        );
      })}
    </nav>
  );
}

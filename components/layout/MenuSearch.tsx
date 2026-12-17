'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, Search, X, type LucideIcon } from 'lucide-react';
import { useNavPending } from '@/lib/nav-pending';
import { useApp } from '@/lib/theme';

export interface MenuSearchItem {
  label: string;
  href: string;
  Icon: LucideIcon;
  moduleName: string;
}

const ROW_HEIGHT = 54;

/**
 * Menu search popup; layout follows MenuSearch in kreativa-one-app.
 * Render it only while open, so every opening starts with an empty query.
 */
export function MenuSearch({ items, onClose }: { items: MenuSearchItem[]; onClose: () => void }) {
  const { C, t, fs } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const { begin } = useNavPending();
  const [query, setQuery] = React.useState('');
  const [selected, setSelected] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  const results = items.filter((m) => m.label.toLowerCase().includes(q) || m.moduleName.toLowerCase().includes(q));

  // Focus the input on open and give focus back to the opener on close
  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => opener?.focus();
  }, []);

  React.useEffect(() => {
    listRef.current?.children[selected]?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const openMenu = (href: string) => {
    onClose();
    // Pending state only clears when the path changes, so never begin for the current page
    if (pathname === href) return;
    begin(href);
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Tab') {
      // Only the input and the close button take focus; results are picked with the arrow keys
      e.preventDefault();
      (document.activeElement === inputRef.current ? closeRef : inputRef).current?.focus();
    } else if (e.key === 'ArrowDown' && results.length > 0) {
      e.preventDefault();
      setSelected((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && e.target === inputRef.current && results[selected]) {
      e.preventDefault();
      openMenu(results[selected].href);
    }
  };

  const kbd: React.CSSProperties = { fontFamily: 'inherit', fontWeight: 700, color: C.text };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: 'rgba(15,23,42,0.45)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.searchMenu}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        style={{
          width: '100%',
          maxWidth: 512,
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 16px',
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <Search size={17} color={C.textSub} style={{ flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="menu-search-results"
            aria-activedescendant={results[selected] ? `menu-search-${selected}` : undefined}
            aria-label={t.searchMenu}
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            placeholder={`${t.searchMenu}...`}
            style={{
              flex: 1,
              minWidth: 0,
              padding: '4px 0',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: C.text,
              fontFamily: 'inherit',
              fontSize: fs(16),
            }}
          />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.closeSearch}
            style={{
              display: 'flex',
              padding: 6,
              border: 'none',
              borderRadius: 8,
              background: 'transparent',
              color: C.textSub,
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Fixed height, so the centred popup does not jump while typing */}
        <div style={{ height: Math.min(6, items.length) * ROW_HEIGHT + 16, overflowY: 'auto' }}>
          {results.length === 0 && (
            <div role="status" style={{ padding: '28px 16px', textAlign: 'center', fontSize: fs(14), color: C.textSub }}>
              {t.menuNotFound}
            </div>
          )}
          <div
            ref={listRef}
            id="menu-search-results"
            role="listbox"
            aria-label={t.searchMenu}
            style={{ padding: results.length > 0 ? '8px 0' : 0 }}
          >
            {results.map((m, i) => {
              const current = i === selected;
              return (
                <div
                  key={m.href}
                  id={`menu-search-${i}`}
                  role="option"
                  aria-selected={current}
                  onClick={() => openMenu(m.href)}
                  onMouseMove={() => setSelected(i)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: ROW_HEIGHT,
                    boxSizing: 'border-box',
                    padding: '6px 16px',
                    background: current ? C.brandLight : 'transparent',
                    color: C.text,
                    cursor: 'pointer',
                  }}
                >
                  <m.Icon size={17} color={C.textSub} style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                    <div style={{ fontSize: fs(15), fontWeight: 600 }}>{m.label}</div>
                    <div style={{ fontSize: fs(12), color: C.textSub }}>{m.moduleName}</div>
                  </div>
                  {current && <ChevronRight size={15} color={C.textSub} style={{ flexShrink: 0 }} />}
                </div>
              );
            })}
          </div>
        </div>

        <div
          aria-hidden
          style={{
            display: 'flex',
            gap: 14,
            padding: '9px 16px',
            borderTop: `1px solid ${C.border}`,
            fontSize: fs(12),
            color: C.textSub,
          }}
        >
          <span><kbd style={kbd}>↑↓</kbd> {t.searchHintMove}</span>
          <span><kbd style={kbd}>Enter</kbd> {t.searchHintOpen}</span>
          <span><kbd style={kbd}>Esc</kbd> {t.searchHintClose}</span>
        </div>
      </div>
    </div>,
    document.body
  );
}

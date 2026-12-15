'use client';

import React from 'react';
import { useApp } from '@/lib/theme';

export function MasteryBar({
  pct,
  color,
  h,
}: {
  pct: number;
  color?: string;
  h?: number;
}) {
  const { C } = useApp();
  const height = h ?? 4;
  return (
    <div
      style={{
        height,
        background: C.border,
        borderRadius: 99,
        overflow: 'hidden',
        marginTop: 4,
      }}
    >
      <div
        style={{
          height,
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background: color || C.brand,
          borderRadius: 99,
        }}
      />
    </div>
  );
}

export function Av({
  ini,
  size,
  bg,
  fgColor,
  style,
}: {
  ini: string;
  size?: number;
  bg?: string;
  fgColor?: string;
  style?: React.CSSProperties;
}) {
  const { C } = useApp();
  const s = size ?? 36;
  return (
    <div
      style={{
        width: s,
        height: s,
        borderRadius: '50%',
        background: bg || C.brand,
        color: fgColor || '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: s * 0.36,
        fontWeight: 700,
        flexShrink: 0,
        ...style,
      }}
    >
      {ini}
    </div>
  );
}

export function Badge({
  children,
  bg,
  color,
  style,
}: {
  children: React.ReactNode;
  bg?: string;
  color?: string;
  style?: React.CSSProperties;
}) {
  const { fs } = useApp();
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        fontSize: fs(12),
        fontWeight: 600,
        padding: '3px 9px',
        borderRadius: 999,
        background: bg,
        color,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function Btn({
  children,
  onClick,
  disabled,
  ghost,
  outline,
  full,
  sm,
  lg,
  color,
  style,
  type,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  ghost?: boolean;
  outline?: boolean;
  full?: boolean;
  sm?: boolean;
  lg?: boolean;
  color?: string;
  style?: React.CSSProperties;
  type?: 'button' | 'submit';
}) {
  const { C, fs } = useApp();
  const pad = sm ? '8px 16px' : lg ? '14px 22px' : '11px 24px';
  const fzVal = sm ? fs(14) : lg ? fs(16) : fs(15);
  let bg = color || C.brand;
  let clr: string = '#fff';
  let border = 'none';
  if (ghost) {
    bg = C.surface2;
    clr = C.text;
    border = `1px solid ${C.border}`;
  }
  if (outline) {
    bg = 'transparent';
    clr = C.textSub;
    border = `1px solid ${C.border}`;
  }
  return (
    <button
      type={type ?? 'button'}
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: pad,
        fontSize: fzVal,
        fontWeight: 700,
        fontFamily: 'inherit',
        borderRadius: 9,
        border,
        background: bg,
        color: clr,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        width: full ? '100%' : 'auto',
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  confirmDanger,
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmDanger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { C, fs } = useApp();

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      role="presentation"
      onClick={() => {
        if (!loading) onCancel();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 360,
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 14,
          padding: '22px 20px 18px',
          boxShadow: '0 16px 40px rgba(0,0,0,0.22)',
        }}
      >
        <div
          id="confirm-dialog-title"
          style={{
            fontSize: fs(17),
            fontWeight: 800,
            color: C.text,
            marginBottom: description ? 8 : 18,
          }}
        >
          {title}
        </div>
        {description && (
          <div
            style={{
              fontSize: fs(14),
              color: C.textSub,
              lineHeight: 1.45,
              marginBottom: 20,
            }}
          >
            {description}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Btn ghost onClick={onCancel} disabled={loading} sm>
            {cancelLabel}
          </Btn>
          <Btn
            onClick={onConfirm}
            disabled={loading}
            sm
            color={confirmDanger ? '#E5484D' : undefined}
            style={loading ? { opacity: 0.7 } : undefined}
          >
            {loading ? '...' : confirmLabel}
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function Ring({
  pct,
  color,
  size,
  label,
}: {
  pct: number;
  color: string;
  size?: number;
  label?: string;
}) {
  const { C, fs } = useApp();
  const s = size ?? 80;
  const r = s * 0.38;
  const stroke = s * 0.09;
  const circ = 2 * Math.PI * r;
  const safePct = Math.max(0, Math.min(100, pct));
  const dash = (safePct / 100) * circ;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`}>
        <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={C.border} strokeWidth={stroke} />
        <circle
          cx={s / 2}
          cy={s / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${s / 2} ${s / 2})`}
        />
        <text
          x={s / 2}
          y={s / 2 + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={s * 0.18}
          fontWeight="800"
          fill={C.text}
          fontFamily="inherit"
        >
          {safePct}%
        </text>
      </svg>
      {label && (
        <div style={{ fontSize: fs(12), fontWeight: 600, color: C.textSub }}>{label}</div>
      )}
    </div>
  );
}

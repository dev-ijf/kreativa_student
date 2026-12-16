'use client';

import React from 'react';
import { useApp } from '@/lib/theme';

export interface TryoutTrendPoint {
  id: string;
  name: string;
  score: number;
  date: string;
}

const HEIGHT = 132;
const PAD = { top: 22, right: 56, bottom: 28, left: 18 };

/** Try out scores over time, oldest first, against the target. Pure SVG like the other dashboard charts. */
export function TryoutTrendChart({
  points,
  target,
  targetLabel,
  color,
  label,
}: {
  points: TryoutTrendPoint[];
  target: number;
  targetLabel: string;
  color: string;
  label: string;
}) {
  const { C, fs } = useApp();
  const [width, setWidth] = React.useState(0);
  const [active, setActive] = React.useState<number | null>(null);

  // Drawn at its real width, so text and markers keep their size on every screen
  const measure = React.useCallback((box: HTMLDivElement | null) => {
    if (!box) return;
    setWidth(box.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const last = points.length - 1;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (last > 0 ? (i / last) * plotW : plotW / 2);
  const y = (score: number) => PAD.top + (1 - Math.min(100, Math.max(0, score)) / 100) * plotH;
  const pct = (score: number) => `${Math.floor(score)}%`;

  // As many dates as fit, counted back from the latest
  const dateStep = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotW / 64))));
  // On the side the line does not come from; very low scores would run into the dates
  const labelBelow = last > 0 && points[last - 1].score > points[last].score && points[last].score > 25;
  const hovered = active !== null ? points[active] : undefined;

  return (
    <div
      ref={measure}
      role="img"
      tabIndex={0}
      aria-label={`${label}: ${points.map((p) => `${p.date} ${p.name} ${pct(p.score)}`).join('; ')}`}
      onPointerMove={(e) => {
        if (plotW <= 0) return;
        const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
        setActive(Math.min(last, Math.max(0, Math.round(((px - PAD.left) / plotW) * last))));
      }}
      onPointerLeave={() => setActive(null)}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible')) setActive(last);
      }}
      onBlur={() => setActive(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = e.key === 'ArrowLeft' ? -1 : 1;
        setActive((i) => Math.min(last, Math.max(0, (i ?? last) + step)));
      }}
      style={{ position: 'relative', height: HEIGHT, borderRadius: 8, touchAction: 'pan-y' }}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden style={{ display: 'block' }}>
          <line x1={PAD.left} x2={PAD.left + plotW} y1={y(0)} y2={y(0)} stroke={C.border} />
          <line
            x1={PAD.left}
            x2={PAD.left + plotW}
            y1={y(target)}
            y2={y(target)}
            stroke={C.textSub}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <text x={PAD.left + plotW + 10} y={y(target) + 4} fontSize={fs(12)} fontWeight={600} fill={C.textSub}>
            {targetLabel}
          </text>

          {points.map((p, i) =>
            (last - i) % dateStep === 0 ? (
              <text key={p.id} x={x(i)} y={HEIGHT - 8} textAnchor="middle" fontSize={fs(12)} fill={C.textSub}>
                {p.date}
              </text>
            ) : null
          )}

          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} stroke={C.borderMid} />
          )}
          <polyline
            points={points.map((p, i) => `${x(i)},${y(p.score)}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((p, i) => (
            <circle
              key={p.id}
              cx={x(i)}
              cy={y(p.score)}
              r={i === active ? 6 : 4.5}
              fill={color}
              stroke={C.surface}
              strokeWidth={2}
            />
          ))}
          {points[last] && active === null && (
            <text
              x={x(last) + 8}
              y={y(points[last].score) + (labelBelow ? 21 : -10)}
              textAnchor="end"
              fontSize={fs(14)}
              fontWeight={800}
              fill={C.text}
              stroke={C.surface}
              strokeWidth={4}
              paintOrder="stroke"
            >
              {pct(points[last].score)}
            </text>
          )}
        </svg>
      )}

      {hovered && active !== null && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: x(active),
            transform: `translateX(${x(active) > width / 2 ? 'calc(-100% - 12px)' : '12px'})`,
            maxWidth: Math.min(220, width / 2),
            boxSizing: 'border-box',
            padding: '8px 12px',
            background: C.surface,
            border: `1px solid ${C.borderMid}`,
            borderRadius: 10,
            boxShadow: '0 6px 16px rgba(0,0,0,0.15)',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: fs(16), fontWeight: 800, color: C.text }}>{pct(hovered.score)}</div>
          <div style={{ fontSize: fs(12), color: C.text, lineHeight: 1.35 }}>{hovered.name}</div>
          <div style={{ fontSize: fs(12), color: C.textSub }}>{hovered.date}</div>
        </div>
      )}
    </div>
  );
}

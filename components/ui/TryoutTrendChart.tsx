'use client';

import React from 'react';
import { useApp } from '@/lib/theme';

export interface TryoutTrendPoint {
  id: string;
  name: string;
  score: number;
  date: string;
}

const HEIGHT = 76;
const PAD = { top: 20, right: 52, bottom: 8, left: 8 };

/**
 * Smooth path through evenly spaced points (monotone cubic). Unlike a plain spline it never
 * rises above or dips below the real scores between two points.
 */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  const slopes = pts.slice(1).map((p, i) => (p.y - pts[i].y) / (p.x - pts[i].x || 1));
  const tangents = pts.map((_, i) => {
    if (i === 0) return slopes[0] ?? 0;
    if (i === pts.length - 1) return slopes[i - 1];
    const [a, b] = [slopes[i - 1], slopes[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return pts.slice(1).reduce((d, p, i) => {
    const from = pts[i];
    const third = (p.x - from.x) / 3;
    return `${d} C${from.x + third},${from.y + tangents[i] * third} ${p.x - third},${p.y - tangents[i + 1] * third} ${p.x},${p.y}`;
  }, `M${pts[0].x},${pts[0].y}`);
}

/** Least-squares line through the scores: its value at the first and the last point. */
function trendEnds(scores: number[]): [number, number] {
  const n = scores.length;
  const midX = (n - 1) / 2;
  const midY = scores.reduce((sum, v) => sum + v, 0) / n;
  const slope =
    scores.reduce((sum, v, i) => sum + (i - midX) * (v - midY), 0) /
    scores.reduce((sum, _, i) => sum + (i - midX) ** 2, 0);
  return [midY - slope * midX, midY + slope * midX];
}

/** With two scores the trend would only repeat the line itself. */
export const TREND_MIN_POINTS = 3;

/** Try out scores over time, oldest first, against the target. Pure SVG like the other dashboard charts. */
export function TryoutTrendChart({
  points,
  target,
  targetLabel,
  color,
  trendColor,
  label,
}: {
  points: TryoutTrendPoint[];
  target: number;
  targetLabel: string;
  color: string;
  trendColor: string;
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
  // Start just under the lowest score: from 0, normal changes would look flat in a chart this short
  const minY = Math.max(0, Math.floor((Math.min(target, ...points.map((p) => p.score)) - 5) / 10) * 10);
  const y = (score: number) => PAD.top + (1 - (Math.min(100, Math.max(minY, score)) - minY) / (100 - minY)) * plotH;
  const pct = (score: number) => `${Math.floor(score)}%`;

  // On the side the line does not come from; very low scores have no room below
  const labelBelow = last > 0 && points[last - 1].score > points[last].score && y(points[last].score) + 21 < HEIGHT;
  const trend = points.length >= TREND_MIN_POINTS ? trendEnds(points.map((p) => p.score)) : null;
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

          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} stroke={C.borderMid} />
          )}
          {trend && (
            <line
              x1={x(0)}
              x2={x(last)}
              y1={y(trend[0])}
              y2={y(trend[1])}
              stroke={trendColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
          )}
          <path
            d={smoothPath(points.map((p, i) => ({ x: x(i), y: y(p.score) })))}
            fill="none"
            stroke={color}
            strokeWidth={2}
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
            top: -8,
            zIndex: 1,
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
          <div style={{ fontSize: fs(12), color: C.textSub, whiteSpace: 'nowrap' }}>{hovered.date}</div>
        </div>
      )}
    </div>
  );
}

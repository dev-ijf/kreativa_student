'use client';

import React, { memo } from 'react';
import { useApp } from '@/lib/theme';

export const RadarChart = memo(function RadarChart({
  data,
  size,
  color,
}: {
  data: Record<string, number>;
  size?: number;
  color: string;
}) {
  const { C, dark } = useApp();
  const gridStroke = dark ? C.borderMid : C.border;
  const s = size ?? 180;
  const cx = s / 2;
  const cy = s / 2;
  const r = s * 0.38;
  const keys = Object.keys(data);
  const n = keys.length || 1;
  const angles = keys.map((_, i) => (Math.PI * 2 * i) / n - Math.PI / 2);
  const pt = (val: number, i: number) => {
    const rt = Math.max(0, Math.min(100, val)) / 100;
    return { x: cx + r * rt * Math.cos(angles[i]), y: cy + r * rt * Math.sin(angles[i]) };
  };
  const outer = angles.map((a) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }));
  const poly = keys.map((k, i) => pt(data[k], i));
  const toPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') + 'Z';
  const lo = 1.22;
  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} style={{ overflow: 'visible' }}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon
          key={f}
          points={outer
            .map((p) => `${(cx + (p.x - cx) * f).toFixed(1)},${(cy + (p.y - cy) * f).toFixed(1)}`)
            .join(' ')}
          fill="none"
          stroke={gridStroke}
          strokeWidth="1"
        />
      ))}
      {outer.map((p, i) => (
        <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={gridStroke} strokeWidth="1" />
      ))}
      <path d={toPath(poly)} fill={color + '28'} stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {poly.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3.5" fill={color} />
      ))}
      {keys.map((k, i) => {
        const lx = cx + r * lo * Math.cos(angles[i]);
        const ly = cy + r * lo * Math.sin(angles[i]);
        const anchor = lx < cx - 5 ? 'end' : lx > cx + 5 ? 'start' : 'middle';
        return (
          <text
            key={i}
            x={lx}
            y={ly}
            textAnchor={anchor}
            dominantBaseline="middle"
            fontSize="9.5"
            fontWeight="600"
            fill={C.textSub}
            fontFamily="inherit"
          >
            {k.split(' ')[0]}
          </text>
        );
      })}
    </svg>
  );
});

export const BarChart7 = memo(function BarChart7({
  data,
  color,
}: {
  data: { day: string; score: number }[];
  color: string;
}) {
  const { C } = useApp();
  const max = Math.max(...data.map((d) => d.score), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 120, padding: '8px 0' }}>
      {data.map((d, i) => {
        const pct = d.score > 0 ? Math.max(12, (d.score / max) * 100) : 8;
        const isToday = i === data.length - 1;
        return (
          <div
            key={i}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              height: '100%',
              justifyContent: 'flex-end',
            }}
          >
            {d.score > 0 && (
              <span style={{ fontSize: 10, fontWeight: 700, color: color, marginBottom: 2 }}>
                {d.score}
              </span>
            )}
            <div
              style={{
                width: '100%',
                maxWidth: 32,
                height: `${pct}%`,
                borderRadius: 6,
                background: d.score > 0
                  ? isToday ? color : `${color}cc`
                  : C.border,
                transition: 'height 0.3s ease',
                minHeight: 6,
              }}
            />
            <span
              style={{
                fontSize: 11,
                fontWeight: isToday ? 700 : 500,
                color: isToday ? color : C.textMuted,
              }}
            >
              {d.day}
            </span>
          </div>
        );
      })}
    </div>
  );
});

export const Sparkline = memo(function Sparkline({
  points,
  color,
  h,
}: {
  points: number[];
  color: string;
  h?: number;
}) {
  const hi = h ?? 36;
  const w = 200;
  const pts = points.length > 0 ? points : [0, 0];
  const max = Math.max(...pts, 0.01);
  const min = Math.min(...pts);
  const rng = max - min || 0.1;
  const coords = pts.map((v, i) => ({
    x: pts.length > 1 ? (i / (pts.length - 1)) * w : 0,
    y: hi - ((v - min) / rng) * (hi - 6) - 3,
  }));
  const path = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const area = path + ` L${w},${hi} L0,${hi} Z`;
  const gid = `g${color.replace('#', '').replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg width="100%" height={hi} viewBox={`0 0 ${w} ${hi}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".25" />
          <stop offset="100%" stopColor={color} stopOpacity=".02" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {coords.length > 0 && (
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r="3.5"
          fill={color}
        />
      )}
    </svg>
  );
});

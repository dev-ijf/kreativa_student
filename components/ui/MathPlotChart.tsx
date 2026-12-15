'use client';

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { useApp } from '@/lib/theme';

export interface MathplotConfig {
  fn: string;
  color?: string;
  domain?: [number, number];
  type?: string;
}

interface MathPlotChartProps {
  configs: MathplotConfig[];
}

const DEFAULT_COLORS = ['#6C63FF', '#FF6B6B', '#4ECDC4', '#F59E0B', '#34D399'];

function evalFn(fnStr: string, x: number): number | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function('x', `"use strict"; try { return (${fnStr}); } catch { return null; }`);
    const result = fn(x);
    if (typeof result !== 'number' || !isFinite(result) || isNaN(result)) return null;
    if (Math.abs(result) > 1e6) return null;
    return +result.toFixed(6);
  } catch {
    return null;
  }
}

export function MathPlotChart({ configs }: MathPlotChartProps) {
  const { C, dark } = useApp();
  const gridStroke = dark ? C.borderMid : C.border;
  const axisColor = C.textMuted;
  const tickColor = C.textSub;
  const tooltipStyle: React.CSSProperties = {
    borderRadius: 8,
    fontSize: 12,
    background: C.surface,
    border: `1px solid ${C.border}`,
    color: C.text,
  };

  const validConfigs = useMemo(
    () => configs.filter((c) => c.fn && c.fn.trim()),
    [configs]
  );

  const { data, lineKeys } = useMemo(() => {
    if (validConfigs.length === 0) return { data: [], lineKeys: [] };

    const domains = validConfigs.map((c) => c.domain ?? [-5, 5]);
    const xMin = Math.min(...domains.map((d) => d[0]));
    const xMax = Math.max(...domains.map((d) => d[1]));

    const N = 100;
    const step = (xMax - xMin) / N;

    const chartData: Record<string, number | null>[] = [];
    for (let i = 0; i <= N; i++) {
      const x = +(xMin + i * step).toFixed(4);
      const point: Record<string, number | null> = { x };
      for (let j = 0; j < validConfigs.length; j++) {
        const cfg = validConfigs[j];
        const [dMin, dMax] = cfg.domain ?? [-5, 5];
        point[`f${j}`] = x >= dMin && x <= dMax ? evalFn(cfg.fn, x) : null;
      }
      chartData.push(point);
    }

    return { data: chartData, lineKeys: validConfigs.map((_, j) => `f${j}`) };
  }, [validConfigs]);

  if (validConfigs.length === 0 || data.length === 0) return null;

  return (
    <div
      style={{
        width: '100%',
        marginBottom: 16,
        background: C.surface2,
        border: `1px solid ${C.border}`,
        borderRadius: 10,
        padding: '12px 4px',
      }}
    >
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 10, right: 24, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
          <ReferenceLine y={0} stroke={axisColor} strokeWidth={1} />
          <ReferenceLine x={0} stroke={axisColor} strokeWidth={1} />
          <XAxis
            dataKey="x"
            type="number"
            domain={['auto', 'auto']}
            fontSize={11}
            tick={{ fill: tickColor }}
            label={{ value: 'x', position: 'insideRight', offset: -8, fill: axisColor, fontSize: 11 }}
          />
          <YAxis
            type="number"
            domain={['auto', 'auto']}
            fontSize={11}
            tick={{ fill: tickColor }}
            label={{ value: 'y', angle: -90, position: 'insideTop', offset: 10, fill: axisColor, fontSize: 11 }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: unknown, name: string | number | undefined) => {
              const nameStr = String(name ?? '');
              const idx = parseInt(nameStr.replace('f', ''), 10);
              const label = validConfigs[idx]?.fn ?? nameStr;
              return [typeof value === 'number' ? value.toFixed(3) : '—', label];
            }}
          />
          {validConfigs.length > 1 && (
            <Legend
              formatter={(value: string) => {
                const idx = parseInt(value.replace('f', ''), 10);
                return validConfigs[idx]?.fn ?? value;
              }}
              wrapperStyle={{ fontSize: 11, color: C.textSub }}
            />
          )}
          {lineKeys.map((key, j) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={validConfigs[j]?.color ?? DEFAULT_COLORS[j % DEFAULT_COLORS.length]}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

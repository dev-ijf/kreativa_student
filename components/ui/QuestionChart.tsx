'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  LineChart,
  Line,
} from 'recharts';
import { useApp } from '@/lib/theme';

interface QuestionChartProps {
  chartType: string;
  chartData: unknown;
}

const COLORS = ['#6C63FF', '#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1D3', '#F38181', '#AA96DA', '#FCE38A'];

export function QuestionChart({ chartType, chartData }: QuestionChartProps) {
  const { C, dark } = useApp();
  const gridStroke = dark ? C.borderMid : C.border;
  const tickColor = C.textSub;
  const tooltipStyle: React.CSSProperties = {
    borderRadius: 8,
    fontSize: 12,
    background: C.surface,
    border: `1px solid ${C.border}`,
    color: C.text,
  };

  if (!chartType || !chartData) return null;

  const rawData = Array.isArray(chartData) ? chartData : [];
  const data = rawData.map((item) => {
    if (typeof item === 'string') {
      try {
        return JSON.parse(item);
      } catch {
        return item;
      }
    }
    return item;
  });
  if (data.length === 0) return null;

  const keys = data[0] ? Object.keys(data[0]).filter((k) => k !== 'name' && k !== 'label' && k !== 'x') : [];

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
      <ResponsiveContainer width="100%" height={220}>
        {chartType === 'recharts_bar' ? (
          <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="name" fontSize={11} tick={{ fill: tickColor }} />
            <YAxis fontSize={11} tick={{ fill: tickColor }} />
            <Tooltip contentStyle={tooltipStyle} />
            {keys.map((key, i) => (
              <Bar key={key} dataKey={key} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} />
            ))}
          </BarChart>
        ) : chartType === 'recharts_pie' ? (
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              outerRadius={80}
              dataKey={keys[0] || 'value'}
              nameKey="name"
              label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`}
              labelLine={false}
              fontSize={11}
            >
              {data.map((_: unknown, idx: number) => (
                <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        ) : chartType === 'recharts_scatter' ? (
          <ScatterChart margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="x" type="number" fontSize={11} tick={{ fill: tickColor }} name="X" />
            <YAxis dataKey="y" type="number" fontSize={11} tick={{ fill: tickColor }} name="Y" />
            <Tooltip contentStyle={tooltipStyle} cursor={{ strokeDasharray: '3 3' }} />
            <Scatter data={data} fill={COLORS[0]} />
          </ScatterChart>
        ) : chartType === 'recharts_line' ? (
          <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="name" fontSize={11} tick={{ fill: tickColor }} />
            <YAxis fontSize={11} tick={{ fill: tickColor }} />
            <Tooltip contentStyle={tooltipStyle} />
            {keys.map((key, i) => (
              <Line key={key} type="monotone" dataKey={key} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
            ))}
          </LineChart>
        ) : null}
      </ResponsiveContainer>
    </div>
  );
}

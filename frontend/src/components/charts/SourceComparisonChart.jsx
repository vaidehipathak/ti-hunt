import React, { useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { getThresholdPct } from '../../utils/format'

export default function SourceComparisonChart({ sources, height = 210 }) {
  const thresholdPct = getThresholdPct(sources?.length || 0)

  const data = useMemo(
    () =>
      [...(sources || [])]
        .sort((a, b) => b.trust_score - a.trust_score)
        .map((s) => ({
          name: s.name,
          trust: +(Number(s.trust_score || 0) * 100).toFixed(1),
          throttled: s.is_throttled,
        })),
    [sources]
  )

  if (!data.length) {
    return (
      <div className="flex items-center justify-center text-xs text-[var(--text-secondary)] font-mono" style={{ height }}>
        No sources registered
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis
          dataKey="name"
          stroke="var(--chart-tick)"
          tick={{ fill: 'var(--chart-tick)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
          tickLine={false}
          interval={0}
        />
        <YAxis
          domain={[0, 100]}
          stroke="var(--chart-tick)"
          tick={{ fill: 'var(--chart-tick)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ fill: 'rgba(128,128,128,0.08)' }}
          contentStyle={{
            backgroundColor: 'var(--chart-tooltip-bg)',
            border: '1px solid var(--chart-tooltip-border)',
            borderRadius: '3px',
            fontSize: '11px',
            fontFamily: 'JetBrains Mono',
            color: 'var(--chart-tooltip-text)',
          }}
          itemStyle={{ color: 'var(--chart-tooltip-text)' }}
          formatter={(v) => [`${v}%`, 'Trust Score']}
        />
        {thresholdPct !== null && (
          <ReferenceLine
            y={thresholdPct}
            stroke="var(--accent-danger)"
            strokeDasharray="3 3"
            label={{
              value: `${thresholdPct}%`,
              position: 'insideTopRight',
              fill: 'var(--accent-danger)',
              fontSize: 10,
              fontFamily: 'JetBrains Mono',
            }}
          />
        )}
        <Bar dataKey="trust" maxBarSize={36}>
          {data.map((entry, idx) => (
            <Cell
              key={idx}
              fill={
                entry.throttled
                  ? '#EF4444'
                  : thresholdPct !== null && entry.trust >= thresholdPct
                    ? '#10B981'
                    : '#5B8DEF'
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

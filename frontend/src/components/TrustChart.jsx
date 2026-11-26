import React from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts'
import { getThresholdPct } from '../utils/format'

const COLORS = ['#5B8DEF', '#10B981', '#F59E0B', '#EF4444', '#38BDF8', '#A78BFA']

export default function TrustChart({ history, sourceNames, height = 220 }) {
  if (!history || history.length === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-[var(--text-secondary)] font-mono" style={{ height }}>
        Collecting EXP3 telemetry...
      </div>
    )
  }

  const thresholdPct = getThresholdPct(sourceNames.length)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={history} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis
          dataKey="time"
          stroke="var(--chart-tick)"
          tick={{ fill: 'var(--chart-tick)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          domain={[0, 100]}
          stroke="var(--chart-tick)"
          tick={{ fill: 'var(--chart-tick)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--chart-tooltip-bg)',
            border: '1px solid var(--chart-tooltip-border)',
            borderRadius: '3px',
            fontSize: '11px',
            fontFamily: 'JetBrains Mono',
            color: 'var(--chart-tooltip-text)',
          }}
          formatter={(val) => [`${val}%`, undefined]}
        />
        <Legend
          wrapperStyle={{ fontSize: '11px', paddingTop: '4px', color: 'var(--text-secondary)' }}
          iconType="circle"
          iconSize={7}
        />
        {thresholdPct !== null && (
          <ReferenceLine
            y={thresholdPct}
            stroke="var(--accent-danger)"
            strokeDasharray="3 3"
            strokeOpacity={0.8}
            label={{
              value: `SIEM ${thresholdPct}%`,
              position: 'insideTopRight',
              fill: 'var(--accent-danger)',
              fontSize: 10,
              fontFamily: 'JetBrains Mono',
            }}
          />
        )}
        {sourceNames.map((name, i) => (
          <Line
            key={name}
            type="monotone"
            dataKey={name}
            stroke={COLORS[i % COLORS.length]}
            dot={{ r: 2, strokeWidth: 0, fill: COLORS[i % COLORS.length] }}
            activeDot={{ r: 4 }}
            strokeWidth={1.75}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

import React, { useMemo } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'

export default function NoiseReductionChart({ alerts, height = 180 }) {
  const { forwarded, held, total, filteredPct } = useMemo(() => {
    const list = alerts || []
    const fwd = list.filter((a) => a.forwarded_to_siem).length
    const hld = list.length - fwd
    const pct = list.length > 0 ? ((hld / list.length) * 100).toFixed(1) : 'N/A'
    return { forwarded: fwd, held: hld, total: list.length, filteredPct: pct }
  }, [alerts])

  if (total === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-[var(--text-secondary)] font-mono" style={{ height }}>
        No routing telemetry
      </div>
    )
  }

  const data = [
    { name: 'Held (Filtered)', value: held, color: '#F59E0B' },
    { name: 'Forwarded to SIEM', value: forwarded, color: '#10B981' },
  ].filter((d) => d.value > 0)

  return (
    <div>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={2}
              stroke="var(--bg-panel)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--chart-tooltip-bg)',
                border: '1px solid var(--chart-tooltip-border)',
                borderRadius: '3px',
                fontSize: '11px',
                fontFamily: 'JetBrains Mono',
                color: 'var(--chart-tooltip-text)',
              }}
              itemStyle={{ color: 'var(--chart-tooltip-text)' }}
              formatter={(value, name) => [`${value} (${((value / total) * 100).toFixed(1)}%)`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-xl font-light text-[var(--text-primary)] tabular-nums">
            {filteredPct === 'N/A' ? 'N/A' : `${filteredPct}%`}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">Filtered</span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            Forwarded
          </span>
          <span className="font-mono tabular-nums text-[var(--text-primary)]">{forwarded}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            Held
          </span>
          <span className="font-mono tabular-nums text-[var(--text-primary)]">{held}</span>
        </div>
      </div>
    </div>
  )
}

import React, { useMemo } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'

const TYPE_META = {
  ip: { label: 'IP', color: '#38BDF8' },
  domain: { label: 'Domain', color: '#F59E0B' },
  url: { label: 'URL', color: '#EF4444' },
  hash: { label: 'Hash', color: '#5B8DEF' },
}

export default function IOCDistributionChart({ alerts, height = 180 }) {
  const { items, total } = useMemo(() => {
    const counts = { ip: 0, domain: 0, url: 0, hash: 0, other: 0 }
    for (const a of alerts || []) {
      const t = (a.ioc_type || '').toLowerCase()
      if (t === 'ip' || t === 'domain' || t === 'url') {
        counts[t] += 1
      } else if (t === 'hash' || t.endsWith('_hash')) {
        counts.hash += 1
      } else {
        counts.other += 1
      }
    }
    const sum = Object.values(counts).reduce((acc, v) => acc + v, 0)
    const baseList = Object.entries(TYPE_META).map(([key, meta]) => ({
      key,
      name: meta.label,
      color: meta.color,
      value: counts[key],
      pct: sum > 0 ? ((counts[key] / sum) * 100).toFixed(1) : '0.0',
    }))
    if (counts.other > 0) {
      baseList.push({
        key: 'other',
        name: 'Other',
        color: '#9298A3',
        value: counts.other,
        pct: sum > 0 ? ((counts.other / sum) * 100).toFixed(1) : '0.0',
      })
    }
    return { items: baseList, total: sum }
  }, [alerts])

  const nonZero = items.filter((d) => d.value > 0)

  if (!alerts || alerts.length === 0 || total === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-[var(--text-secondary)] font-mono" style={{ height }}>
        No IOC records
      </div>
    )
  }

  return (
    <div>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={nonZero}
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
              {nonZero.map((entry) => (
                <Cell key={entry.key} fill={entry.color} />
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
          <span className="font-mono text-2xl font-light text-[var(--text-primary)] tabular-nums">{total}</span>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">IOCs</span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
        {items.map((item) => (
          <div key={item.key} className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              {item.name}
            </span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {item.value} <span className="text-[var(--text-secondary)]">({item.pct}%)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

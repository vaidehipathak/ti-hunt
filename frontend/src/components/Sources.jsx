import React, { useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import SourceCard from './SourceCard'
import SourceComparisonChart from './charts/SourceComparisonChart'
import { computeSourceStats, getThresholdPct } from '../utils/format'

export default function Sources({ sources, alerts, loading }) {
  const stats = useMemo(() => computeSourceStats(sources, alerts), [sources, alerts])
  const thresholdPct = getThresholdPct(sources.length)
  const throttledCount = useMemo(() => sources.filter((s) => s.is_throttled).length, [sources])
  const healthyCount = sources.length - throttledCount

  const routingBySource = useMemo(
    () =>
      sources.map((s) => ({
        name: s.name,
        forwarded: stats[s.id]?.forwarded || 0,
        held: stats[s.id]?.held || 0,
      })),
    [sources, stats]
  )

  if (loading) {
    return <div className="text-xs text-[var(--text-secondary)] font-mono p-4">Loading sources...</div>
  }

  return (
    <div className="space-y-3">
      <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-[var(--text-primary)]">Intelligence Feed Reliability</div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
            {sources.length} registered feeds ({healthyCount} healthy · {throttledCount} throttled) · Dynamic SIEM threshold:{' '}
            <span className="font-mono text-[var(--text-primary)]">
              {thresholdPct !== null ? `${thresholdPct}%` : 'N/A'}
            </span>
          </div>
        </div>
      </div>

      {sources.length === 0 ? (
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-8 text-center text-xs text-[var(--text-secondary)]">
          No CTI sources registered yet.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {sources.map((s) => (
              <SourceCard
                key={s.id}
                source={s}
                stats={stats[s.id]}
                thresholdPct={thresholdPct}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4">
              <div className="text-xs font-medium text-[var(--text-primary)] mb-2">
                Source Trust Ranking
              </div>
              <SourceComparisonChart sources={sources} height={220} />
            </div>

            <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4">
              <div className="text-xs font-medium text-[var(--text-primary)] mb-2">
                Forwarded vs. Held by Source
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={routingBySource} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="var(--chart-tick)"
                    tick={{ fill: 'var(--chart-tick)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="var(--chart-tick)"
                    tick={{ fill: 'var(--chart-tick)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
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
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} iconType="circle" iconSize={7} />
                  <Bar dataKey="forwarded" stackId="a" fill="#10B981" name="Forwarded" maxBarSize={36} />
                  <Bar dataKey="held" stackId="a" fill="#F59E0B" name="Held" maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]">
              Source Comparison Table
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                    <th className="py-2.5 px-4">Source</th>
                    <th className="py-2.5 px-4">Trust Score</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Ingested</th>
                    <th className="py-2.5 px-4 text-right">Forwarded</th>
                    <th className="py-2.5 px-4 text-right">Held</th>
                    <th className="py-2.5 px-4 text-right">True Positives</th>
                    <th className="py-2.5 px-4 text-right">False Positives</th>
                    <th className="py-2.5 px-4 text-right">Precision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-row)] text-xs">
                  {sources.map((s) => {
                    const st = stats[s.id] || { total: 0, forwarded: 0, held: 0, tp: 0, fp: 0 }
                    const reviewed = st.tp + st.fp
                    const prec = reviewed > 0 ? `${((st.tp / reviewed) * 100).toFixed(1)}% (n=${reviewed})` : 'N/A (n=0)'
                    return (
                      <tr key={s.id} className="hover:bg-[var(--bg-secondary)]">
                        <td className="py-2.5 px-4 font-medium text-[var(--text-primary)]">{s.name}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--text-primary)]">
                          {(Number(s.trust_score || 0) * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-4">
                          {s.is_throttled ? (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-red-500/15 text-[var(--accent-danger)] border border-red-500/30">
                              THROTTLED
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-500/10 text-[var(--accent-success)] border border-emerald-500/30">
                              HEALTHY
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                          {st.total}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--accent-success)]">
                          {st.forwarded}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--accent-warning)]">
                          {st.held}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--accent-success)]">
                          {st.tp}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--accent-danger)]">
                          {st.fp}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                          {prec}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

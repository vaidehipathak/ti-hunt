import React, { useMemo } from 'react'
import { ShieldCheck, ShieldAlert, Zap, CheckCircle2, ArrowUpRight, Info } from 'lucide-react'
import TrustChart from './TrustChart'
import IOCDistributionChart from './charts/IOCDistributionChart'
import NoiseReductionChart from './charts/NoiseReductionChart'
import {
  getThresholdPct,
  formatRelativeTime,
  formatTimestamp,
  getAlertPriority,
} from '../utils/format'

export default function Overview({
  sources,
  alerts,
  history,
  loading,
  sourceMap,
  onSelectAlert,
  onNavigate,
}) {
  const thresholdPct = getThresholdPct(sources.length)
  const sourceNames = useMemo(() => sources.map((s) => s.name), [sources])

  const healthySources = useMemo(() => sources.filter((s) => !s.is_throttled), [sources])
  const throttledSources = useMemo(() => sources.filter((s) => s.is_throttled), [sources])

  const activeTrust = useMemo(() => {
    if (!sources.length) return null
    const pool = healthySources.length > 0 ? healthySources : sources
    return +((pool.reduce((sum, s) => sum + Number(s.trust_score || 0), 0) / pool.length) * 100).toFixed(1)
  }, [sources, healthySources])

  const forwardedCount = useMemo(() => alerts.filter((a) => a.forwarded_to_siem).length, [alerts])
  const heldCount = alerts.length - forwardedCount
  const forwardedPct = alerts.length > 0 ? ((forwardedCount / alerts.length) * 100).toFixed(1) : null
  const heldPct = alerts.length > 0 ? ((heldCount / alerts.length) * 100).toFixed(1) : null

  const tpCount = useMemo(() => alerts.filter((a) => a.verdict === 'true_positive').length, [alerts])
  const fpCount = useMemo(() => alerts.filter((a) => a.verdict === 'false_positive').length, [alerts])
  const reviewedCount = tpCount + fpCount

  const topSources = useMemo(
    () => [...sources].sort((a, b) => b.trust_score - a.trust_score).slice(0, 4),
    [sources]
  )

  const recentAlerts = useMemo(() => alerts.slice(0, 6), [alerts])

  const trustStatus =
    activeTrust === null
      ? 'N/A'
      : healthySources.length > 0 && thresholdPct !== null && activeTrust >= thresholdPct
        ? 'HEALTHY'
        : 'LOW TRUST'

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[112px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[290px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* A. TOP KPI ROW — 6 Compact Panels */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* 1. Active Feed Trust */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[112px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">Active Feed Trust</span>
            <span
              className={`font-mono text-[10px] ${
                trustStatus === 'HEALTHY'
                  ? 'text-[var(--accent-success)]'
                  : trustStatus === 'LOW TRUST'
                    ? 'text-[var(--accent-warning)]'
                    : 'text-[var(--text-secondary)]'
              }`}
            >
              {trustStatus}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1 font-light tabular-nums">
            <span className="text-3xl text-[var(--text-primary)] tracking-tight">
              {activeTrust !== null ? activeTrust : 'N/A'}
            </span>
            {activeTrust !== null && <span className="text-base text-[var(--text-secondary)]">/100</span>}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[var(--text-secondary)]">
            Threshold: {thresholdPct !== null ? `${thresholdPct}%` : 'N/A'}
          </div>
        </div>

        {/* 2. IOCs Ingested */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[112px]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">IOCs Ingested</span>
          <div className="mt-2 font-light text-3xl text-[var(--text-primary)] tabular-nums tracking-tight">
            {alerts.length.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[var(--text-secondary)] truncate">
            Latest: {alerts[0] ? formatRelativeTime(alerts[0].created_at) : 'N/A'}
          </div>
        </div>

        {/* 3. Alerts Forwarded */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[112px]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Alerts Forwarded</span>
          <div className="mt-2 font-light text-3xl text-[var(--accent-success)] tabular-nums tracking-tight">
            {forwardedCount.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {forwardedPct !== null ? `${forwardedPct}% to SIEM` : 'N/A'}
          </div>
        </div>

        {/* 4. Alerts Held */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[112px]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Alerts Held</span>
          <div className="mt-2 font-light text-3xl text-[var(--accent-warning)] tabular-nums tracking-tight">
            {heldCount.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {heldPct !== null ? `${heldPct}% filtered` : 'N/A'}
          </div>
        </div>

        {/* 5. Analyst Reviewed */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[112px]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Analyst Reviewed</span>
          <div className="mt-2 font-light text-3xl text-[var(--text-primary)] tabular-nums tracking-tight">
            {reviewedCount.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[var(--text-secondary)] flex items-center gap-2">
            <span className="text-[var(--accent-success)]">TP {tpCount}</span>
            <span>·</span>
            <span className="text-[var(--accent-danger)]">FP {fpCount}</span>
          </div>
        </div>

        {/* 6. Intelligence Sources */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3.5 flex flex-col justify-between min-h-[112px]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Intelligence Sources</span>
          <div className="mt-2 font-light text-3xl text-[var(--text-primary)] tabular-nums tracking-tight">
            {sources.length}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[var(--text-secondary)] flex items-center gap-2">
            <span className="text-[var(--accent-success)]">{healthySources.length} healthy</span>
            <span>·</span>
            <span className={throttledSources.length > 0 ? 'text-[var(--accent-danger)]' : 'text-[var(--text-secondary)]'}>
              {throttledSources.length} throttled
            </span>
          </div>
        </div>
      </div>

      {/* B. MAIN THREE-COLUMN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">IOC Type Distribution</span>
            <span className="font-mono text-[10px] text-[var(--text-secondary)]">All Alerts</span>
          </div>
          <IOCDistributionChart alerts={alerts} height={180} />
        </div>

        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">EXP3 Trust Activity</span>
            <button
              onClick={() => onNavigate('Watchdog')}
              className="text-[11px] text-[var(--accent-blue)] hover:underline flex items-center gap-0.5"
            >
              watchdog <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <TrustChart history={history} sourceNames={sourceNames} height={225} />
        </div>

        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-[var(--text-primary)]">Most Recent Alerts</span>
            <button
              onClick={() => onNavigate('Alerts')}
              className="text-[11px] text-[var(--accent-blue)] hover:underline flex items-center gap-0.5"
            >
              workbench <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          {recentAlerts.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-secondary)] py-8">
              No alerts ingested yet.
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="pb-1.5 pr-2">Status</th>
                    <th className="pb-1.5 pr-2">Indicator</th>
                    <th className="pb-1.5 pr-2">Source</th>
                    <th className="pb-1.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-row)] text-[11px]">
                  {recentAlerts.map((a) => {
                    const src = sourceMap[a.source_id]
                    const prio = getAlertPriority(a, src)
                    return (
                      <tr
                        key={a.id}
                        onClick={() => onSelectAlert(a)}
                        className="hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-2 whitespace-nowrap">
                          {a.forwarded_to_siem ? (
                            <span
                              className="inline-flex items-center gap-1 text-[var(--accent-success)]"
                              title={`SIEM: Forwarded (${prio.label})`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span className="font-mono text-[10px]">{a.ioc_type}</span>
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 text-[var(--accent-danger)]"
                              title={`SIEM: Held (${prio.label})`}
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span className="font-mono text-[10px]">{a.ioc_type}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-2 max-w-[140px]">
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-[var(--text-primary)] truncate" title={a.ioc_value}>
                              {a.ioc_value}
                            </span>
                            <Info className="w-3 h-3 text-[var(--text-secondary)] shrink-0" />
                          </div>
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap text-[var(--text-secondary)]">
                          {src ? src.name : `#${a.source_id}`}
                        </td>
                        <td
                          className="py-2 text-right whitespace-nowrap font-mono text-[10px] text-[var(--text-secondary)]"
                          title={formatTimestamp(a.created_at)}
                        >
                          {formatRelativeTime(a.created_at)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* C. SECOND THREE-COLUMN ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--text-primary)]">Watchdog Health</span>
              <button
                onClick={() => onNavigate('Watchdog')}
                className="text-[11px] text-[var(--accent-blue)] hover:underline flex items-center gap-0.5"
              >
                monitor <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div
              className={`p-3 rounded-[3px] border flex items-center gap-2.5 ${
                throttledSources.length > 0
                  ? 'bg-red-500/10 border-red-500/30 text-[var(--accent-danger)]'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-[var(--accent-success)]'
              }`}
            >
              {throttledSources.length > 0 ? (
                <Zap className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <div className="text-xs font-medium">
                {throttledSources.length > 0
                  ? `CUSUM Active — ${throttledSources.length} Feed(s) Throttled`
                  : 'CUSUM Normal — All Feeds Healthy'}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Healthy</div>
                <div className="mt-1 font-mono text-2xl font-light text-[var(--accent-success)] tabular-nums">
                  {healthySources.length}
                </div>
              </div>
              <div className="p-3 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Throttled</div>
                <div className="mt-1 font-mono text-2xl font-light text-[var(--accent-danger)] tabular-nums">
                  {throttledSources.length}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] truncate">
            {throttledSources.length > 0
              ? `Throttled: ${throttledSources.map((s) => s.name).join(', ')}`
              : 'No active circuit breakers'}
          </div>
        </div>

        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--text-primary)]">Top 4 Feed Sources</span>
              <button
                onClick={() => onNavigate('Sources')}
                className="text-[11px] text-[var(--accent-blue)] hover:underline flex items-center gap-0.5"
              >
                all sources <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-1.5">
              {topSources.map((s) => {
                const pct = +(Number(s.trust_score || 0) * 100).toFixed(1)
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between px-2.5 py-2 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)]/50 text-xs"
                  >
                    <span className="font-mono text-[var(--text-primary)] truncate pr-2">{s.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">{pct}%</span>
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] ${
                          s.is_throttled
                            ? 'bg-red-500/15 text-[var(--accent-danger)]'
                            : 'bg-emerald-500/15 text-[var(--accent-success)]'
                        }`}
                      >
                        {s.is_throttled ? 'THROTTLED' : 'HEALTHY'}
                      </span>
                    </div>
                  </div>
                )
              })}
              {topSources.length === 0 && (
                <div className="text-xs text-[var(--text-secondary)] py-6 text-center">No sources registered</div>
              )}
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)]">
            <span>Dynamic Threshold</span>
            <span className="text-[var(--text-primary)]">{thresholdPct !== null ? `${thresholdPct}%` : 'N/A'}</span>
          </div>
        </div>

        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">SIEM Filtering Summary</span>
            <span className="font-mono text-[10px] text-[var(--text-secondary)]">Triage Gate</span>
          </div>
          <NoiseReductionChart alerts={alerts} height={180} />
        </div>
      </div>
    </div>
  )
}
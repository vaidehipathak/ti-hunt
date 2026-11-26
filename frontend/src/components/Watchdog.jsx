import React, { useMemo } from 'react'
import { ShieldAlert, Zap, CheckCircle2, Info, ArrowUpRight } from 'lucide-react'
import TrustChart from './TrustChart'
import { getThresholdPct, formatRelativeTime, formatTimestamp } from '../utils/format'

export default function Watchdog({
  sources,
  alerts,
  history,
  sourceMap,
  onSelectAlert,
  onNavigate,
}) {
  const thresholdPct = getThresholdPct(sources.length)
  const sourceNames = useMemo(() => sources.map((s) => s.name), [sources])
  const throttled = useMemo(() => sources.filter((s) => s.is_throttled), [sources])
  const healthy = useMemo(() => sources.filter((s) => !s.is_throttled), [sources])
  const heldAlerts = useMemo(() => (alerts || []).filter((a) => !a.forwarded_to_siem), [alerts])
  const forwardedCount = (alerts || []).length - heldAlerts.length
  const filteredPct =
    Array.isArray(alerts) && alerts.length > 0
      ? ((heldAlerts.length / alerts.length) * 100).toFixed(1)
      : 'N/A'

  return (
    <div className="space-y-3">
      {/* CUSUM Watchdog Status Banner */}
      <div
        className={`p-3.5 rounded-[3px] border flex flex-wrap items-center justify-between gap-3 ${
          throttled.length > 0
            ? 'bg-red-500/10 border-red-500/40 text-[var(--accent-danger)]'
            : 'bg-emerald-500/10 border-emerald-500/30 text-[var(--accent-success)]'
        }`}
      >
        <div className="flex items-center gap-3">
          {throttled.length > 0 ? (
            <Zap className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          )}
          <div>
            <div className="text-xs font-semibold">
              {throttled.length > 0
                ? `CUSUM Watchdog: Anomaly Detected — ${throttled.length} Feed(s) Throttled`
                : 'CUSUM Watchdog: Normal — All Feeds Operating Within Threshold'}
            </div>
            <div className="text-[11px] text-[var(--text-primary)] opacity-80 mt-0.5">
              Healthy: {healthy.length} · Throttled: {throttled.length} · Dynamic SIEM Threshold:{' '}
              <span className="font-mono">{thresholdPct !== null ? `${thresholdPct}%` : 'N/A'}</span>
            </div>
          </div>
        </div>
        <button
          onClick={() => onNavigate?.('Sources')}
          className="text-[11px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-blue)] flex items-center gap-1"
        >
          Source comparison <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* EXP3 Detailed Trust History (2/3) + CUSUM & SIEM Filtering Decisions (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        <div className="lg:col-span-2 min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="text-xs font-medium text-[var(--text-primary)]">
                EXP3 Trust History &amp; Dynamic SIEM Threshold
              </span>
              <span className="ml-2 font-mono text-[10px] text-[var(--text-secondary)]">
                (Threshold = 60% × 2 / {sources.length || 'N'} = {thresholdPct !== null ? `${thresholdPct}%` : 'N/A'})
              </span>
            </div>
            <span className="font-mono text-[10px] text-[var(--text-secondary)]">Session Telemetry</span>
          </div>
          <TrustChart history={history} sourceNames={sourceNames} height={240} />
        </div>

        <div className="min-w-0 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between space-y-3">
          <div>
            <div className="text-xs font-medium text-[var(--text-primary)] mb-2.5">
              SIEM Filtering &amp; CUSUM State
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Total Alerts Processed</div>
                <div className="mt-1 font-mono text-xl font-light text-[var(--text-primary)] tabular-nums">
                  {Array.isArray(alerts) ? alerts.length.toLocaleString() : 'N/A'}
                </div>
              </div>
              <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Forwarded Alerts</div>
                <div className="mt-1 font-mono text-xl font-light text-[var(--accent-success)] tabular-nums">
                  {Array.isArray(alerts) ? forwardedCount.toLocaleString() : 'N/A'}
                </div>
              </div>
              <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Held Alerts</div>
                <div className="mt-1 font-mono text-xl font-light text-[var(--accent-warning)] tabular-nums">
                  {Array.isArray(alerts) ? heldAlerts.length.toLocaleString() : 'N/A'}
                </div>
              </div>
              <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Filtering Percentage</div>
                <div className="mt-1 font-mono text-xl font-light text-[var(--accent-blue)] tabular-nums">
                  {filteredPct === 'N/A' ? 'N/A' : `${filteredPct}%`}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1.5">
                Throttled / Below Threshold Feeds
              </div>
              <div className="space-y-1.5">
                {throttled.length === 0 ? (
                  <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] text-[var(--accent-success)]">
                    No feeds currently throttled by CUSUM.
                  </div>
                ) : (
                  throttled.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-[3px] bg-[var(--bg-canvas)] border border-red-500/30 text-xs"
                    >
                      <span className="font-mono text-[var(--text-primary)]">{s.name}</span>
                      <span className="font-mono text-[11px] text-[var(--accent-danger)] tabular-nums">
                        {(Number(s.trust_score || 0) * 100).toFixed(1)}% · THROTTLED
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Raw EXP3 weights &amp; CUSUM window history are internal to the backend.</span>
          </div>
        </div>
      </div>

      {/* Held Alerts Investigation Table */}
      <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[var(--accent-warning)]" />
            Held Alerts Investigation (Filtered from SIEM)
          </span>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              {heldAlerts.length} held
            </span>
            <button
              onClick={() => onNavigate?.('Alerts')}
              className="text-[11px] text-[var(--accent-blue)] hover:underline flex items-center gap-0.5"
            >
              all alerts <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {heldAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            No alerts are currently held.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  <th className="py-2 px-4">IOC</th>
                  <th className="py-2 px-4">IOC Type</th>
                  <th className="py-2 px-4">Source</th>
                  <th className="py-2 px-4">Timestamp</th>
                  <th className="py-2 px-4">Routing Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-row)] text-xs">
                {heldAlerts.slice(0, 50).map((a) => {
                  const src = sourceMap[a.source_id]
                  return (
                    <tr
                      key={a.id}
                      onClick={() => onSelectAlert(a)}
                      className="hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
                    >
                      <td className="py-2 px-4 font-mono text-[var(--text-primary)] max-w-[360px] truncate">
                        {a.ioc_value}
                      </td>
                      <td className="py-2 px-4 font-mono text-[11px] text-[var(--text-secondary)]">
                        {a.ioc_type}
                      </td>
                      <td className="py-2 px-4 text-[var(--text-primary)]">
                        {src ? src.name : `#${a.source_id}`}
                      </td>
                      <td
                        className="py-2 px-4 font-mono text-[11px] text-[var(--text-secondary)]"
                        title={formatTimestamp(a.created_at)}
                      >
                        {formatRelativeTime(a.created_at)}
                      </td>
                      <td className="py-2 px-4 font-mono text-[11px] text-[var(--accent-warning)]">
                        Held (forwarded_to_siem: false)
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
  )
}

import React from 'react'
import { Zap } from 'lucide-react'

export default function SourceCard({ source, stats, thresholdPct }) {
  const pct = +(Number(source.trust_score || 0) * 100).toFixed(1)
  const aboveThreshold = thresholdPct !== null && pct >= thresholdPct
  const reviewed = (stats?.tp || 0) + (stats?.fp || 0)
  const precision = reviewed > 0 ? `${(((stats?.tp || 0) / reviewed) * 100).toFixed(0)}% (${reviewed})` : 'N/A (0)'

  return (
    <div
      className={`bg-[var(--bg-panel)] border rounded-[3px] p-4 flex flex-col justify-between ${
        source.is_throttled ? 'border-[var(--accent-danger)]/60' : 'border-[var(--border-subtle)]'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">{source.name}</h4>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] border ${
                  aboveThreshold
                    ? 'bg-emerald-500/10 text-[var(--accent-success)] border-emerald-500/30'
                    : 'bg-amber-500/10 text-[var(--accent-warning)] border-amber-500/30'
                }`}
              >
                {aboveThreshold ? 'TRUSTED' : 'LOW TRUST'}
              </span>
              {source.is_throttled ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-red-500/15 text-[var(--accent-danger)] border border-red-500/30">
                  <Zap className="w-3 h-3" />
                  THROTTLED
                </span>
              ) : (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                  ACTIVE
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-1 font-light tabular-nums">
          <span
            className={`text-3xl ${
              source.is_throttled
                ? 'text-[var(--accent-danger)]'
                : aboveThreshold
                  ? 'text-[var(--accent-success)]'
                  : 'text-[var(--accent-blue)]'
            }`}
          >
            {pct.toFixed(1)}
          </span>
          <span className="text-sm text-[var(--text-secondary)]">%</span>
        </div>

        <div className="mt-2 h-1.5 w-full bg-[var(--bg-canvas)] rounded-[2px] overflow-hidden">
          <div
            className={`h-full ${
              source.is_throttled
                ? 'bg-[var(--accent-danger)]'
                : aboveThreshold
                  ? 'bg-[var(--accent-success)]'
                  : 'bg-[var(--accent-blue)]'
            }`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-4 gap-1.5 text-[11px]">
        <div>
          <div className="text-[var(--text-secondary)]">Ingested</div>
          <div className="font-mono tabular-nums text-[var(--text-primary)]">{stats?.total || 0}</div>
        </div>
        <div>
          <div className="text-[var(--text-secondary)]">Fwd</div>
          <div className="font-mono tabular-nums text-[var(--accent-success)]">{stats?.forwarded || 0}</div>
        </div>
        <div>
          <div className="text-[var(--text-secondary)]">Held</div>
          <div className="font-mono tabular-nums text-[var(--accent-warning)]">{stats?.held || 0}</div>
        </div>
        <div>
          <div className="text-[var(--text-secondary)]">Prec.</div>
          <div className="font-mono tabular-nums text-[var(--text-primary)]">{precision}</div>
        </div>
      </div>
    </div>
  )
}

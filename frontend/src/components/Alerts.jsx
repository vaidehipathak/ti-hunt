import React, { useState, useMemo, useEffect } from 'react'
import {
  Search,
  Download,
  ThumbsUp,
  ThumbsDown,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  Eye,
  Filter,
} from 'lucide-react'
import {
  exportAlertsCsv,
  formatRelativeTime,
  formatTimestamp,
  getAlertPriority,
} from '../utils/format'

export default function Alerts({
  alerts,
  sources,
  sourceMap,
  loading,
  initialSearch = '',
  onSearchChange,
  onSubmitVerdict,
  onSelectAlert,
}) {
  const [search, setSearch] = useState(initialSearch)
  const [sourceFilter, setSourceFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [siemFilter, setSiemFilter] = useState('all')
  const [verdictFilter, setVerdictFilter] = useState('all')
  const [copiedId, setCopiedId] = useState(null)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    setSearch(initialSearch)
  }, [initialSearch])

  const iocTypes = useMemo(() => {
    const set = new Set((alerts || []).map((a) => a.ioc_type).filter(Boolean))
    return Array.from(set).sort()
  }, [alerts])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (alerts || []).filter((a) => {
      if (q && !(a.ioc_value || '').toLowerCase().includes(q) && !String(a.id).includes(q)) return false
      if (sourceFilter !== 'all' && String(a.source_id) !== sourceFilter) return false
      if (typeFilter !== 'all' && a.ioc_type !== typeFilter) return false
      if (siemFilter === 'forwarded' && !a.forwarded_to_siem) return false
      if (siemFilter === 'held' && a.forwarded_to_siem) return false
      if (verdictFilter === 'pending' && a.verdict) return false
      if (verdictFilter === 'true_positive' && a.verdict !== 'true_positive') return false
      if (verdictFilter === 'false_positive' && a.verdict !== 'false_positive') return false
      return true
    })
  }, [alerts, search, sourceFilter, typeFilter, siemFilter, verdictFilter])

  const handleCopy = (e, a) => {
    e.stopPropagation()
    navigator.clipboard.writeText(a.ioc_value)
    setCopiedId(a.id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  const handleInlineVerdict = async (e, alertId, verdict) => {
    e.stopPropagation()
    if (busyId === alertId) return
    setBusyId(alertId)
    try {
      await onSubmitVerdict(alertId, verdict)
    } finally {
      setBusyId(null)
    }
  }

  const selectClass =
    'h-8 px-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]'

  return (
    <div className="space-y-3">
      {/* Search & Filters */}
      <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                onSearchChange?.(e.target.value)
              }}
              placeholder="Search IOC value or #ID..."
              className="w-full h-8 pl-8 pr-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:outline-none focus:border-[var(--accent-blue)]"
            />
          </div>

          <Filter className="w-3.5 h-3.5 text-[var(--text-secondary)] hidden sm:block" />

          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={selectClass}>
            <option value="all">All Sources</option>
            {sources.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.name}
              </option>
            ))}
          </select>

          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectClass}>
            <option value="all">All IOC Types</option>
            {iocTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select value={siemFilter} onChange={(e) => setSiemFilter(e.target.value)} className={selectClass}>
            <option value="all">All SIEM Routing</option>
            <option value="forwarded">Forwarded</option>
            <option value="held">Held</option>
          </select>

          <select value={verdictFilter} onChange={(e) => setVerdictFilter(e.target.value)} className={selectClass}>
            <option value="all">All Verdicts</option>
            <option value="pending">Unreviewed</option>
            <option value="true_positive">True Positive</option>
            <option value="false_positive">False Positive</option>
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            {filtered.length} / {alerts.length}
          </span>
          <button
            onClick={() => exportAlertsCsv(filtered, sourceMap)}
            disabled={filtered.length === 0}
            className="h-8 px-2.5 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] hover:border-[var(--accent-blue)]/50 disabled:opacity-40 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Alert Table */}
      <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)] font-mono">Loading alerts...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-secondary)]">
            No alerts match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">IOC Type</th>
                  <th className="py-2.5 px-3">IOC Value</th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3 text-right">Trust</th>
                  <th className="py-2.5 px-3">Verdict</th>
                  <th className="py-2.5 px-3">SIEM Status</th>
                  <th className="py-2.5 px-3">Detected</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-row)] text-xs">
                {filtered.map((a) => {
                  const src = sourceMap[a.source_id]
                  const prio = getAlertPriority(a, src)
                  const isBusy = busyId === a.id
                  const toneClass =
                    prio.tone === 'critical'
                      ? 'bg-red-500/15 text-[var(--accent-danger)] border-red-500/30'
                      : prio.tone === 'warning'
                        ? 'bg-amber-500/15 text-[var(--accent-warning)] border-amber-500/30'
                        : prio.tone === 'success'
                          ? 'bg-emerald-500/15 text-[var(--accent-success)] border-emerald-500/30'
                          : 'bg-sky-500/15 text-[var(--accent-info)] border-sky-500/30'

                  return (
                    <tr
                      key={a.id}
                      onClick={() => onSelectAlert(a)}
                      className="hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
                    >
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border ${toneClass}`}>
                          {prio.label}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                          {a.ioc_type}
                        </span>
                      </td>
                      <td className="py-2 px-3 max-w-[300px]">
                        <span className="font-mono text-[var(--text-primary)] truncate block" title={a.ioc_value}>
                          {a.ioc_value}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-[var(--text-primary)]">
                        {src ? src.name : `#${a.source_id}`}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {src ? `${(src.trust_score * 100).toFixed(1)}%` : 'N/A'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px]">
                        {a.verdict === 'true_positive' && (
                          <span className="text-[var(--accent-success)]">true_positive</span>
                        )}
                        {a.verdict === 'false_positive' && (
                          <span className="text-[var(--accent-danger)]">false_positive</span>
                        )}
                        {!a.verdict && <span className="text-[var(--text-secondary)]">pending</span>}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {a.forwarded_to_siem ? (
                          <span className="inline-flex items-center gap-1 text-[var(--accent-success)] font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Forwarded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[var(--accent-warning)] font-medium">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Held
                          </span>
                        )}
                      </td>
                      <td
                        className="py-2 px-3 whitespace-nowrap font-mono text-[11px] text-[var(--text-secondary)]"
                        title={formatTimestamp(a.created_at)}
                      >
                        {formatRelativeTime(a.created_at)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            disabled={isBusy}
                            onClick={(e) => handleInlineVerdict(e, a.id, 'true_positive')}
                            className="px-1.5 py-1 rounded-[2px] text-[10px] font-mono bg-emerald-500/10 text-[var(--accent-success)] border border-emerald-500/30 hover:bg-emerald-500/20 disabled:opacity-40 inline-flex items-center gap-1"
                            title="Mark True Positive"
                          >
                            <ThumbsUp className="w-3 h-3" /> TP
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={(e) => handleInlineVerdict(e, a.id, 'false_positive')}
                            className="px-1.5 py-1 rounded-[2px] text-[10px] font-mono bg-red-500/10 text-[var(--accent-danger)] border border-red-500/30 hover:bg-red-500/20 disabled:opacity-40 inline-flex items-center gap-1"
                            title="Mark False Positive"
                          >
                            <ThumbsDown className="w-3 h-3" /> FP
                          </button>
                          <button
                            onClick={(e) => handleCopy(e, a)}
                            className="p-1 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            title="Copy IOC"
                          >
                            {copiedId === a.id ? (
                              <Check className="w-3 h-3 text-[var(--accent-success)]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              onSelectAlert(a)
                            }}
                            className="p-1 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-blue)]"
                            title="Inspect IOC"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                        </div>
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

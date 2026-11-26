import React, { useState } from 'react'
import { X, Copy, Check, ShieldCheck, ShieldAlert, ThumbsUp, ThumbsDown, Clock } from 'lucide-react'
import { formatTimestamp, formatRelativeTime } from '../utils/format'

export default function AlertDrawer({ alert, source, onClose, onSubmitVerdict }) {
  const [copied, setCopied] = useState(false)
  const [submitting, setSubmitting] = useState(null)

  if (!alert) return null

  const handleCopy = () => {
    navigator.clipboard.writeText(alert.ioc_value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const handleVerdict = async (verdict) => {
    if (submitting !== null) return
    setSubmitting(verdict)
    try {
      await onSubmitVerdict(alert.id, verdict)
    } finally {
      setSubmitting(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        className="w-full max-w-md bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] h-full flex flex-col justify-between overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs px-2 py-0.5 rounded-[2px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                ALERT #{alert.id}
              </span>
              <span className="text-xs font-mono uppercase text-[var(--text-secondary)]">
                {alert.ioc_type}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-[2px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
              aria-label="Close inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                Full IOC Value
              </div>
              <div className="flex items-start justify-between gap-2 p-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <code className="font-mono text-xs text-[var(--text-primary)] break-all leading-relaxed">
                  {alert.ioc_value}
                </code>
                <button
                  onClick={handleCopy}
                  className="shrink-0 p-1.5 rounded-[2px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  title="Copy IOC"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[var(--accent-success)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1">
                  SIEM Routing
                </div>
                {alert.forwarded_to_siem ? (
                  <div className="flex items-center gap-1.5 text-[var(--accent-success)] text-xs font-medium">
                    <ShieldCheck className="w-4 h-4" />
                    Forwarded
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[var(--accent-warning)] text-xs font-medium">
                    <ShieldAlert className="w-4 h-4" />
                    Held
                  </div>
                )}
              </div>

              <div className="p-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1">
                  Current Verdict
                </div>
                <div className="font-mono text-xs font-medium">
                  {alert.verdict === 'true_positive' && (
                    <span className="text-[var(--accent-success)]">true_positive</span>
                  )}
                  {alert.verdict === 'false_positive' && (
                    <span className="text-[var(--accent-danger)]">false_positive</span>
                  )}
                  {!alert.verdict && <span className="text-[var(--text-secondary)]">pending</span>}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Feed Source</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {source ? source.name : `Source #${alert.source_id}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Source Trust Score</span>
                <span className="font-mono tabular-nums text-[var(--text-primary)]">
                  {source ? `${(Number(source.trust_score || 0) * 100).toFixed(1)}%` : 'N/A'}
                  {source?.is_throttled && (
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-[2px] bg-red-500/15 text-[var(--accent-danger)] border border-red-500/30">
                      THROTTLED
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Detection Time
                </span>
                <span className="font-mono text-[var(--text-primary)]">
                  {formatTimestamp(alert.created_at)} ({formatRelativeTime(alert.created_at)})
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2.5">
            Analyst Feedback (Updates EXP3 Weight)
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              disabled={submitting !== null}
              onClick={() => handleVerdict('true_positive')}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-[3px] text-xs font-medium bg-emerald-500/15 text-[var(--accent-success)] border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              {submitting === 'true_positive' ? 'Saving...' : 'True Positive'}
            </button>
            <button
              disabled={submitting !== null}
              onClick={() => handleVerdict('false_positive')}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-[3px] text-xs font-medium bg-red-500/15 text-[var(--accent-danger)] border border-red-500/30 hover:bg-red-500/25 disabled:opacity-50"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
              {submitting === 'false_positive' ? 'Saving...' : 'False Positive'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

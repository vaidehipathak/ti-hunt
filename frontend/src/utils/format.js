export const SIEM_BASE_THRESHOLD = 0.60

/**
 * Computes the dynamic fair-share SIEM forwarding threshold percentage
 * matching the backend formula: settings.siem_trust_threshold * 2 / n_sources
 */
export function getThresholdPct(sourceCount) {
  if (!sourceCount || sourceCount <= 0) return null
  return Math.min(100, +((SIEM_BASE_THRESHOLD * 2 / sourceCount) * 100).toFixed(1))
}

function parseUtcDate(isoString) {
  if (!isoString) return null

  const s = String(isoString).trim()
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)

  const date = new Date(hasTz ? s : `${s}Z`)

  return Number.isNaN(date.getTime()) ? null : date
}

export function formatRelativeTime(isoString) {
  const date = parseUtcDate(isoString)
  if (!date) return 'N/A'
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return `${Math.floor(diffHr / 24)}d ago`
}

export function formatTimestamp(isoString) {
  const date = parseUtcDate(isoString)
  if (!date) return 'N/A'
  return date.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function buildSourceMap(sources) {
  const map = {}
  if (!Array.isArray(sources)) return map
  for (const s of sources) {
    map[s.id] = s
  }
  return map
}

export function computeSourceStats(sources, alerts) {
  const stats = {}
  if (!Array.isArray(sources)) return stats
  for (const s of sources) {
    stats[s.id] = { total: 0, forwarded: 0, held: 0, tp: 0, fp: 0 }
  }
  if (!Array.isArray(alerts)) return stats
  for (const a of alerts) {
    const entry = stats[a.source_id]
    if (!entry) continue
    entry.total += 1
    if (a.forwarded_to_siem) entry.forwarded += 1
    else entry.held += 1
    if (a.verdict === 'true_positive') entry.tp += 1
    if (a.verdict === 'false_positive') entry.fp += 1
  }
  return stats
}

/**
 * Derives an operational triage priority label strictly from backend-supported fields
 * (is_throttled, forwarded_to_siem, and source trust_score).
 */
export function getAlertPriority(alert, source) {
  if (!alert) return { label: 'Unknown', tone: 'neutral' }
  if (source?.is_throttled) return { label: 'Throttled', tone: 'critical' }
  if (!alert.forwarded_to_siem) return { label: 'Held', tone: 'warning' }
  if (source && source.trust_score >= 0.5) return { label: 'High Trust', tone: 'success' }
  return { label: 'Forwarded', tone: 'info' }
}

export function exportAlertsCsv(alerts, sourceMap) {
  const headers = ['id', 'source', 'ioc_type', 'ioc_value', 'forwarded_to_siem', 'verdict', 'created_at']
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
  const rows = alerts.map((a) =>
    [
      a.id,
      sourceMap[a.source_id]?.name || `Source #${a.source_id}`,
      a.ioc_type,
      a.ioc_value,
      a.forwarded_to_siem ? 'forwarded' : 'held',
      a.verdict || 'pending',
      a.created_at,
    ]
      .map(escape)
      .join(',')
  )

  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `ti-hunt-alerts-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

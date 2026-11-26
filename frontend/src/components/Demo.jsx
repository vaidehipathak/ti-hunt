import React, { useState } from 'react'
import {
  Shuffle,
  Send,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Terminal,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
} from 'lucide-react'
import { injectAlert, submitFeedback } from '../api'
import { formatRelativeTime } from '../utils/format'

const IOC_TYPES = ['ip', 'domain', 'hash', 'url']
const SOURCE_NAMES = ['ThreatFox', 'URLHaus', 'CERT-In', 'Dark Web Feed']

const PRESETS = [
  { label: 'C2 IP', ioc_type: 'ip', ioc_value: '185.220.101.42', mitre_ttp: 'T1071.001', source_name: 'ThreatFox' },
  { label: 'Phishing Domain', ioc_type: 'domain', ioc_value: 'login-verify-secure.invalid', mitre_ttp: 'T1566.002', source_name: 'CERT-In' },
  { label: 'Malware URL', ioc_type: 'url', ioc_value: 'http://cdn-update.invalid/dropper.exe', mitre_ttp: 'T1105', source_name: 'URLHaus' },
  { label: 'Payload Hash', ioc_type: 'hash', ioc_value: 'e3b0c44298fc1c149afbf4c8996fb924', mitre_ttp: 'T1059', source_name: 'Dark Web Feed' },
]

function randomIOC(type) {
  if (type === 'ip') {
    return `${Math.floor(Math.random() * 223) + 1}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 254) + 1}`
  }
  if (type === 'domain') return `c2-node-${Math.floor(Math.random() * 9999)}.invalid`
  if (type === 'hash') return Math.random().toString(16).substring(2, 14) + Math.random().toString(16).substring(2, 14)
  return `http://payload-${Math.floor(Math.random() * 9999)}.invalid/bin`
}

export default function Demo({ onNavigate, onDataChanged, showToast }) {
  const [iocType, setIocType] = useState('ip')
  const [iocValue, setIocValue] = useState('')
  const [sourceName, setSourceName] = useState('ThreatFox')
  const [mitreTtp, setMitreTtp] = useState('T1071.001')
  const [alertIdInput, setAlertIdInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [sessionSubmissions, setSessionSubmissions] = useState([])
  const [inspector, setInspector] = useState({
    status: 'idle',
    httpStatus: null,
    payload: null,
    error: null,
  })

  const handleRandom = () => {
    const type = IOC_TYPES[Math.floor(Math.random() * IOC_TYPES.length)]
    setIocType(type)
    setIocValue(randomIOC(type))
  }

  const handleReset = () => {
    setIocType('ip')
    setIocValue('')
    setSourceName('ThreatFox')
    setMitreTtp('T1071.001')
  }

  const applyPreset = (p) => {
    setIocType(p.ioc_type)
    setIocValue(p.ioc_value)
    setMitreTtp(p.mitre_ttp)
    setSourceName(p.source_name)
  }

  const handleInject = async () => {
    if (busy) return
    setBusy(true)
    setInspector({ status: 'pending', httpStatus: null, payload: null, error: null })
    try {
      const res = await injectAlert({
        source_name: sourceName,
        ioc_type: iocType,
        ioc_value: iocValue || randomIOC(iocType),
        mitre_ttp: mitreTtp || null,
      })
      setAlertIdInput(String(res.id))
      setInspector({ status: 'success', httpStatus: 200, payload: res, error: null })
      setSessionSubmissions((prev) => [{ ...res, source_name: sourceName }, ...prev].slice(0, 10))
      showToast(`Alert #${res.id} injected (${res.forwarded_to_siem ? 'Forwarded' : 'Held'})`)
      onDataChanged?.()
    } catch (err) {
      const code = err?.response?.status || 'ERR'
      const detail = err?.response?.data || err?.message || 'Request failed'
      setInspector({ status: 'error', httpStatus: code, payload: null, error: detail })
      showToast('Error injecting IOC event', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleVerdict = async (verdict) => {
    if (!alertIdInput) {
      showToast('Enter an Alert ID first', 'error')
      return
    }
    if (busy) return
    setBusy(true)
    setInspector({ status: 'pending', httpStatus: null, payload: null, error: null })
    try {
      const idNum = Number(alertIdInput)
      const res = await submitFeedback(idNum, verdict)
      setInspector({ status: 'success', httpStatus: 200, payload: res, error: null })
      setSessionSubmissions((prev) => {
        const idx = prev.findIndex((item) => item.id === idNum)
        if (idx !== -1) {
          const updated = [...prev]
          updated[idx] = {
            ...updated[idx],
            verdict,
            source_trust_score: res.source_trust_score,
          }
          return updated
        }
        return [
          {
            id: idNum,
            source_name: 'Feedback',
            ioc_type: '—',
            ioc_value: `Verdict on Alert #${idNum}`,
            forwarded_to_siem: null,
            verdict,
            source_trust_score: res.source_trust_score,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ].slice(0, 10)
      })
      showToast(`Feedback saved — new trust ${(Number(res.source_trust_score || 0) * 100).toFixed(1)}%`)
      onDataChanged?.()
    } catch (err) {
      const code = err?.response?.status || 'ERR'
      const detail = err?.response?.data || err?.message || 'Request failed'
      setInspector({ status: 'error', httpStatus: code, payload: null, error: detail })
      showToast('Error submitting verdict', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleCopyResponse = () => {
    const content = inspector.payload || inspector.error
    if (!content) return
    navigator.clipboard.writeText(JSON.stringify(content, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const inputClass =
    'w-full h-9 px-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-blue)]'

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        {/* LEFT PANEL — IOC SUBMISSION */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              IOC Submission
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => applyPreset(p)}
                  className="px-2 py-0.5 rounded-[2px] text-[11px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-blue)]/50"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1">
                IOC Type
              </label>
              <select className={inputClass} value={iocType} onChange={(e) => setIocType(e.target.value)}>
                {IOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1">
                Source Name
              </label>
              <select className={inputClass} value={sourceName} onChange={(e) => setSourceName(e.target.value)}>
                {SOURCE_NAMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1">
              IOC Value
            </label>
            <input
              className={inputClass}
              value={iocValue}
              onChange={(e) => setIocValue(e.target.value)}
              placeholder="e.g. 185.220.101.42 (leave blank for random)"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-[var(--text-secondary)] mb-1">
              MITRE ATT&amp;CK TTP (Optional)
            </label>
            <input
              className={inputClass}
              value={mitreTtp}
              onChange={(e) => setMitreTtp(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={handleRandom}
              className="px-3 h-9 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] hover:border-[var(--accent-blue)]/50 flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" /> Randomize
            </button>
            <button
              onClick={handleReset}
              className="px-3 h-9 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              disabled={busy}
              onClick={handleInject}
              className="flex-1 h-9 rounded-[3px] bg-[var(--accent-blue)] hover:opacity-90 disabled:opacity-50 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-opacity"
            >
              <Send className="w-3.5 h-3.5" /> Submit IOC
            </button>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">
              Submit Analyst Verdict (POST /api/v1/feedback)
            </div>
            <input
              className={inputClass}
              value={alertIdInput}
              onChange={(e) => setAlertIdInput(e.target.value)}
              placeholder="Alert ID (auto-filled on submit)"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={busy}
                onClick={() => handleVerdict('true_positive')}
                className="h-9 rounded-[3px] bg-emerald-500/15 border border-emerald-500/30 text-[var(--accent-success)] hover:bg-emerald-500/25 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <ThumbsUp className="w-3.5 h-3.5" /> True Positive
              </button>
              <button
                disabled={busy}
                onClick={() => handleVerdict('false_positive')}
                className="h-9 rounded-[3px] bg-red-500/15 border border-red-500/30 text-[var(--accent-danger)] hover:bg-red-500/25 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <ThumbsDown className="w-3.5 h-3.5" /> False Positive
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL — API RESPONSE INSPECTOR */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-3 flex-1 flex flex-col">
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                <Terminal className="w-4 h-4 text-[var(--accent-blue)]" />
                API Response Inspector
              </div>
              <button
                onClick={handleCopyResponse}
                disabled={!inspector.payload && !inspector.error}
                className="px-2 py-1 rounded-[2px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3 text-[var(--accent-success)]" /> : <Copy className="w-3 h-3" />}
                Copy JSON
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">Request Status</div>
                <div className="mt-1 font-mono text-xs">
                  {inspector.status === 'idle' && <span className="text-[var(--text-secondary)]">IDLE</span>}
                  {inspector.status === 'pending' && <span className="text-[var(--accent-info)]">PENDING...</span>}
                  {inspector.status === 'success' && <span className="text-[var(--accent-success)]">SUCCESS</span>}
                  {inspector.status === 'error' && <span className="text-[var(--accent-danger)]">ERROR</span>}
                </div>
              </div>
              <div className="p-2.5 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-secondary)]">HTTP Status</div>
                <div className="mt-1 font-mono text-xs text-[var(--text-primary)]">
                  {inspector.httpStatus ?? 'N/A'}
                </div>
              </div>
            </div>

            <pre className="flex-1 min-h-[260px] p-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] overflow-auto">
              {inspector.payload
                ? JSON.stringify(inspector.payload, null, 2)
                : inspector.error
                  ? JSON.stringify(inspector.error, null, 2)
                  : '// Submit an IOC or analyst verdict to inspect the live API response'}
            </pre>
          </div>
        </div>
      </div>

      {/* Session Submission Results (Current Testbench Session Only) */}
      <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-[3px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-primary)]">
            Session Submission Results (This Testbench)
          </span>
          <div className="flex items-center gap-3">
            {sessionSubmissions.length > 0 && (
              <button
                onClick={() => setSessionSubmissions([])}
                className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Clear
              </button>
            )}
            <button
              onClick={() => onNavigate?.('Alerts')}
              className="text-[11px] text-[var(--accent-blue)] hover:underline flex items-center gap-0.5"
            >
              open Alerts workbench <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {sessionSubmissions.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
            No IOCs injected in this session yet. Submit an IOC above to record its live API result.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  <th className="py-2 px-4">ID</th>
                  <th className="py-2 px-4">Source</th>
                  <th className="py-2 px-4">Type</th>
                  <th className="py-2 px-4">IOC Value</th>
                  <th className="py-2 px-4">SIEM Routing</th>
                  <th className="py-2 px-4">Verdict</th>
                  <th className="py-2 px-4 text-right">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-row)] text-xs">
                {sessionSubmissions.map((a) => (
                  <tr
                    key={`${a.id}-${a.created_at}`}
                    onClick={() => setAlertIdInput(String(a.id))}
                    className="hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
                  >
                    <td className="py-2 px-4 font-mono text-[var(--text-secondary)]">#{a.id}</td>
                    <td className="py-2 px-4 text-[var(--text-primary)]">{a.source_name}</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-[var(--text-secondary)]">{a.ioc_type}</td>
                    <td className="py-2 px-4 font-mono text-[var(--text-primary)] max-w-[300px] truncate">
                      {a.ioc_value}
                    </td>
                    <td className="py-2 px-4 whitespace-nowrap">
                      {a.forwarded_to_siem === true && (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-success)]">
                          <ShieldCheck className="w-3.5 h-3.5" /> Forwarded
                        </span>
                      )}
                      {a.forwarded_to_siem === false && (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-warning)]">
                          <ShieldAlert className="w-3.5 h-3.5" /> Held
                        </span>
                      )}
                      {a.forwarded_to_siem === null && (
                        <span className="font-mono text-[11px] text-[var(--text-secondary)]">—</span>
                      )}
                    </td>
                    <td className="py-2 px-4 font-mono text-[11px]">
                      {a.verdict === 'true_positive' && (
                        <span className="text-[var(--accent-success)]">true_positive</span>
                      )}
                      {a.verdict === 'false_positive' && (
                        <span className="text-[var(--accent-danger)]">false_positive</span>
                      )}
                      {!a.verdict && <span className="text-[var(--text-secondary)]">pending</span>}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-[11px] text-[var(--text-secondary)]">
                      {formatRelativeTime(a.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

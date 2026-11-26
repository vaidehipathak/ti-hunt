import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Activity,
  ShieldAlert,
  Radio,
  Cpu,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  Search,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  Sun,
  Moon,
} from 'lucide-react'
import { checkHealth, fetchSources, fetchAlerts, submitFeedback, API_BASE_URL } from './api'
import { buildSourceMap } from './utils/format'
import Overview from './components/Overview'
import Sources from './components/Sources'
import Alerts from './components/Alerts'
import Watchdog from './components/Watchdog'
import Demo from './components/Demo'
import AlertDrawer from './components/AlertDrawer'

const HISTORY_KEY = 'tihunt_trust_history_v1'
const THEME_KEY = 'tihunt_theme'

function loadSavedHistory() {
  try {
    const raw = sessionStorage.getItem(HISTORY_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function loadSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export default function App() {
  const [theme, setTheme] = useState(loadSavedTheme)
  const [activeTab, setActiveTab] = useState('Overview')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const [isLive, setIsLive] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)

  const [sources, setSources] = useState([])
  const [alerts, setAlerts] = useState([])
  const [history, setHistory] = useState(loadSavedHistory)
  const [selectedAlertId, setSelectedAlertId] = useState(null)
  const [toast, setToast] = useState(null)

  const inFlightRef = useRef(false)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'light') {
      root.classList.remove('dark')
      root.classList.add('light')
    } else {
      root.classList.remove('light')
      root.classList.add('dark')
    }
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const pollAll = useCallback(async (manual = false) => {
    if (inFlightRef.current && !manual) return
    inFlightRef.current = true
    if (manual) setRefreshing(true)
    try {
      await checkHealth()
      setIsLive(true)
      const [srcData, alertData] = await Promise.all([fetchSources(), fetchAlerts()])
      const safeSources = Array.isArray(srcData) ? srcData : []
      const safeAlerts = Array.isArray(alertData) ? alertData : []
      setSources(safeSources)
      setAlerts(safeAlerts)
      setLastUpdated(new Date())

      if (safeSources.length > 0) {
        setHistory((prev) => {
          const nextTick = prev.length > 0 ? prev[prev.length - 1].tick + 1 : 1
          const point = {
            tick: nextTick,
            time: new Date().toLocaleTimeString([], {
              hour12: false,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          }
          safeSources.forEach((s) => {
            point[s.name] = +(Number(s.trust_score || 0) * 100).toFixed(1)
          })
          const next = [...prev, point].slice(-40)
          try {
            sessionStorage.setItem(HISTORY_KEY, JSON.stringify(next))
          } catch {
            // ignore storage quota
          }
          return next
        })
      }
    } catch {
      setIsLive(false)
    } finally {
      inFlightRef.current = false
      setLoading(false)
      if (manual) setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    pollAll()
  }, [pollAll])

  useEffect(() => {
    if (isPaused) return
    const interval = setInterval(() => {
      pollAll()
    }, 4000)
    return () => clearInterval(interval)
  }, [isPaused, pollAll])

  const handleVerdict = useCallback(
    async (alertId, verdict) => {
      try {
        const res = await submitFeedback(alertId, verdict)
        showToast(
          `Verdict recorded (${verdict === 'true_positive' ? 'TP' : 'FP'}) — Trust ${(Number(res.source_trust_score || 0) * 100).toFixed(1)}%`
        )
        await pollAll(true)
      } catch {
        showToast('Failed to submit analyst verdict', 'error')
      }
    },
    [pollAll, showToast]
  )

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault()
    if (globalSearch.trim()) {
      setActiveTab('Alerts')
    }
  }

  const sourceMap = useMemo(() => buildSourceMap(sources), [sources])
  const throttledCount = useMemo(() => sources.filter((s) => s.is_throttled).length, [sources])
  const selectedAlert = useMemo(
    () => alerts.find((a) => a.id === selectedAlertId) || null,
    [alerts, selectedAlertId]
  )

  const navItems = [
    { id: 'Overview', label: 'Activity - Overview', short: 'Overview', icon: Activity },
    { id: 'Alerts', label: 'SOC Triage Workbench', short: 'Alerts', icon: ShieldAlert, badge: alerts.length },
    { id: 'Sources', label: 'Feed Intelligence', short: 'Sources', icon: Radio, badge: sources.length },
    {
      id: 'Watchdog',
      label: 'Trust Engine & Watchdog',
      short: 'Watchdog',
      icon: Cpu,
      badge: throttledCount > 0 ? throttledCount : null,
      badgeTone: 'danger',
    },
    { id: 'Demo', label: 'IOC Injector', short: 'Demo / Injector', icon: FlaskConical },
  ]

  const currentNav = navItems.find((n) => n.id === activeTab)

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] flex flex-col justify-between transition-all duration-150 ${
          sidebarCollapsed ? 'w-14' : 'w-[224px]'
        } ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div>
          <div className="h-[56px] px-3 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 shrink-0 rounded-[3px] bg-[var(--accent-blue)]/15 border border-[var(--accent-blue)]/40 flex items-center justify-center text-[var(--accent-blue)] font-mono text-xs font-bold">
                TI
              </div>
              {!sidebarCollapsed && (
                <div className="truncate">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)] leading-none">
                    TI-Hunt
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-secondary)] mt-0.5">
                    CTI TRIAGE
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-2 space-y-0.5">
            {!sidebarCollapsed && (
              <div className="px-2 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] opacity-75">
                Dashboards
              </div>
            )}
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id)
                    setMobileNavOpen(false)
                  }}
                  title={sidebarCollapsed ? item.short : undefined}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                  } py-2 rounded-[3px] text-[12px] transition-colors ${
                    active
                      ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] font-medium border-l-2 border-[var(--accent-blue)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-panel)] border-l-2 border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--accent-blue)]' : 'text-[var(--text-secondary)]'}`} />
                    {!sidebarCollapsed && <span className="truncate">{item.short}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== null && item.badge !== undefined && (
                    <span
                      className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-[2px] ${
                        item.badgeTone === 'danger'
                          ? 'bg-red-500/15 text-[var(--accent-danger)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="p-2 border-t border-[var(--border-subtle)] space-y-2">
          {!sidebarCollapsed && (
            <div className="px-2 py-1 text-[11px] text-[var(--text-secondary)] space-y-1">
              <div className="flex items-center justify-between">
                <span>Engine</span>
                <span className="font-mono text-[var(--text-primary)]">EXP3 + CUSUM</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Interval</span>
                <span className="font-mono text-[var(--text-primary)]">{isPaused ? 'Paused' : '4.0s'}</span>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:flex w-full items-center justify-center gap-1.5 py-1.5 rounded-[3px] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            {!sidebarCollapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 h-[56px] bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] px-4 lg:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-[3px] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] truncate">
              <span className="font-medium text-[var(--text-primary)] lg:hidden">TI-Hunt</span>
              <span className="hidden sm:inline">Dashboards</span>
              <ChevronRight className="hidden sm:inline w-3.5 h-3.5 opacity-50" />
              <span className="text-[var(--text-primary)] font-medium truncate">
                {currentNav?.label}
              </span>
            </div>
          </div>

          <form onSubmit={handleGlobalSearchSubmit} className="hidden md:flex items-center flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value)
                  if (activeTab !== 'Alerts' && e.target.value.trim()) {
                    setActiveTab('Alerts')
                  }
                }}
                placeholder="Search IOCs (IP, domain, URL, hash, #ID)..."
                className="w-full h-8 pl-8 pr-3 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:outline-none focus:border-[var(--accent-blue)]"
              />
            </div>
          </form>

          <div className="flex items-center gap-2">
            {lastUpdated && (
              <span className="hidden xl:inline font-mono text-[11px] text-[var(--text-secondary)] tabular-nums mr-1">
                Updated {lastUpdated.toLocaleTimeString([], { hour12: false })}
              </span>
            )}

            <button
              onClick={() => setIsPaused((p) => !p)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] text-[11px] font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-blue)]/50 transition-colors"
              title={isPaused ? 'Resume 4s polling' : 'Pause 4s polling'}
            >
              {isPaused ? (
                <Play className="w-3 h-3 text-[var(--accent-success)]" />
              ) : (
                <Pause className="w-3 h-3 text-[var(--accent-warning)]" />
              )}
              <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              onClick={() => pollAll(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] text-[11px] font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-blue)]/50 transition-colors"
              title="Manual refresh"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin text-[var(--accent-blue)]' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Native Theme Toggle between Refresh and LIVE */}
            <button
              onClick={toggleTheme}
              className="w-7 h-7 flex items-center justify-center rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-blue)]/50 transition-colors"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] text-[11px] font-mono border ${
                isLive
                  ? 'bg-emerald-500/10 text-[var(--accent-success)] border-emerald-500/30'
                  : 'bg-red-500/10 text-[var(--accent-danger)] border-red-500/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive ? 'bg-[var(--accent-success)]' : 'bg-[var(--accent-danger)]'
                }`}
              />
              {isLive ? 'LIVE' : 'OFFLINE'}
            </div>

            <div
              className="hidden sm:flex items-center gap-1.5 pl-2 ml-1 border-l border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
              title="SOC Analyst Session"
            >
              <div className="w-6 h-6 rounded-[3px] bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)]">
                <User className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-5 max-w-[1680px] w-full mx-auto">
          {!isLive && !loading && (
            <div className="mb-4 p-3 rounded-[3px] bg-red-500/10 border border-red-500/30 text-[var(--accent-danger)] text-xs flex items-center justify-between">
              <span>
                Backend API unreachable at <code className="font-mono">{API_BASE_URL}</code>. Ensure uvicorn is running on that address.
              </span>
              <button
                onClick={() => pollAll(true)}
                className="px-2.5 py-1 rounded-[3px] bg-red-500/20 hover:bg-red-500/30 font-medium"
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === 'Overview' && (
            <Overview
              sources={sources}
              alerts={alerts}
              history={history}
              loading={loading}
              sourceMap={sourceMap}
              onSelectAlert={(a) => setSelectedAlertId(a.id)}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'Alerts' && (
            <Alerts
              alerts={alerts}
              sources={sources}
              sourceMap={sourceMap}
              loading={loading}
              initialSearch={globalSearch}
              onSearchChange={setGlobalSearch}
              onSubmitVerdict={handleVerdict}
              onSelectAlert={(a) => setSelectedAlertId(a.id)}
            />
          )}

          {activeTab === 'Sources' && (
            <Sources sources={sources} alerts={alerts} loading={loading} />
          )}

          {activeTab === 'Watchdog' && (
            <Watchdog
              sources={sources}
              alerts={alerts}
              history={history}
              sourceMap={sourceMap}
              onSelectAlert={(a) => setSelectedAlertId(a.id)}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'Demo' && (
            <Demo
              onNavigate={setActiveTab}
              onDataChanged={() => pollAll(true)}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* IOC Inspector Drawer */}
      <AlertDrawer
        alert={selectedAlert}
        source={selectedAlert ? sourceMap[selectedAlert.source_id] : null}
        onClose={() => setSelectedAlertId(null)}
        onSubmitVerdict={handleVerdict}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3 py-2 rounded-[3px] border text-xs font-medium shadow-lg bg-[var(--bg-panel)] ${
            toast.type === 'error'
              ? 'border-red-500/50 text-[var(--accent-danger)]'
              : 'border-emerald-500/50 text-[var(--accent-success)]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}

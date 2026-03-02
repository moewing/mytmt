import { useState, useEffect, useRef, useCallback } from 'react'
import CircularProgress, { timerColor } from './CircularProgress'
import Confetti from './Confetti'
import StatsPanel from './StatsPanel'
import { useSound } from './useSound'
import { useAmbientSound } from './useAmbientSound'
import { useTheme } from './ThemeContext'

// ── Constants ──
const DEFAULT_FOCUS = 25
const DEFAULT_BREAK = 5
const MIN_FOCUS = 5,  MAX_FOCUS = 60
const MIN_BREAK = 1,  MAX_BREAK = 30

// ── Storage helpers ──
function todayKey() { return new Date().toLocaleDateString('zh-CN') }
function loadCount() {
  try { return JSON.parse(localStorage.getItem('pomodoro-counts') || '{}')?.[todayKey()] || 0 } catch { return 0 }
}
function saveCount() {
  try {
    const d = JSON.parse(localStorage.getItem('pomodoro-counts') || '{}')
    d[todayKey()] = (d[todayKey()] || 0) + 1
    localStorage.setItem('pomodoro-counts', JSON.stringify(d))
    return d[todayKey()]
  } catch { return 0 }
}

// ── Ripple button ──
function RippleButton({ onClick, disabled, className, style, children, title }) {
  const [ripples, setRipples] = useState([])

  const handleClick = (e) => {
    if (disabled) return
    const rect = e.currentTarget.getBoundingClientRect()
    const id = Date.now()
    setRipples(r => [...r, { x: e.clientX - rect.left, y: e.clientY - rect.top, id }])
    setTimeout(() => setRipples(r => r.filter(p => p.id !== id)), 700)
    onClick?.(e)
  }

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={`relative overflow-hidden ${className}`}
      style={style}
      title={title}
    >
      {ripples.map(({ x, y, id }) => (
        <span
          key={id}
          className="absolute rounded-full pointer-events-none animate-ripple"
          style={{ left: x, top: y, width: 6, height: 6, marginLeft: -3, marginTop: -3,
                   background: 'rgba(255,255,255,0.55)' }}
        />
      ))}
      {children}
    </button>
  )
}

// ── Ambient icon SVGs ──
const AMBIENT_OPTIONS = [
  {
    key: 'rain',
    label: '雨声',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M20 17.58A5 5 0 0 0 18 8h-1.26A8 8 0 1 0 4 16.25"/>
        <line x1="8" y1="16" x2="8" y2="22"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="16" y1="16" x2="16" y2="22"/>
      </svg>
    ),
  },
  {
    key: 'cafe',
    label: '咖啡厅',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>
        <line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/>
      </svg>
    ),
  },
  {
    key: 'ocean',
    label: '海浪',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2"/>
        <path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2"/>
        <path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2"/>
      </svg>
    ),
  },
]

export default function PomodoroTimer() {
  const { isDark, toggle: toggleTheme } = useTheme()

  // ── Timer state ──
  const [mode, setMode]           = useState('focus')  // 'focus' | 'break'
  const [focusMins, setFocusMins] = useState(DEFAULT_FOCUS)
  const [breakMins, setBreakMins] = useState(DEFAULT_BREAK)
  const [timeLeft, setTimeLeft]   = useState(DEFAULT_FOCUS * 60)
  const [isRunning, setIsRunning] = useState(false)
  const [isFinished, setIsFinished] = useState(false)

  // ── UI state ──
  const [completedToday, setCompletedToday] = useState(loadCount)
  const [notification, setNotification]     = useState(null)
  const [confettiTrigger, setConfettiTrigger] = useState(0)
  const [showStats, setShowStats]     = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [celebrateCount, setCelebrateCount] = useState(false)

  const intervalRef  = useRef(null)
  const notifTimerRef = useRef(null)

  const { playChime, playComplete, playBreakEnd } = useSound()
  const { active: ambientActive, volume: ambientVol, toggle: toggleAmbient,
          stopAll: stopAmbient, updateVolume: setAmbientVol } = useAmbientSound()

  // ── Derived ──
  const totalSec = mode === 'focus' ? focusMins * 60 : breakMins * 60
  const progress = timeLeft / totalSec
  const colorRgb = timerColor(progress)
  const minutes  = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const seconds  = String(timeLeft % 60).padStart(2, '0')
  const isFocus  = mode === 'focus'

  const focusGrad  = 'linear-gradient(135deg,#e11d48,#f43f5e,#a855f7)'
  const breakGrad  = 'linear-gradient(135deg,#7e22ce,#9333ea)'
  const activeGrad = isFocus ? focusGrad : breakGrad
  const activeShadow = isFocus
    ? '0 8px 36px rgba(244,63,94,0.55), 0 2px 10px rgba(168,85,247,0.35)'
    : '0 8px 36px rgba(147,51,234,0.55)'

  // ── Notification helper ──
  const showNotif = useCallback((text, type) => {
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current)
    setNotification({ text, type })
    notifTimerRef.current = setTimeout(() => setNotification(null), 4500)
  }, [])

  // ── Finish handler ──
  const handleFinish = useCallback(() => {
    setIsRunning(false)
    setIsFinished(true)
    stopAmbient()
    playChime()

    if (isFocus) {
      playComplete()
      const count = saveCount()
      setCompletedToday(count)
      setCelebrateCount(true)
      setTimeout(() => setCelebrateCount(false), 700)
      setConfettiTrigger(t => t + 1)
      showNotif('🎉 专注完成！好好休息一下吧', 'focus')
    } else {
      playBreakEnd()
      showNotif('💪 休息结束，重新出发！', 'break')
    }
  }, [isFocus, playChime, playComplete, playBreakEnd, stopAmbient, showNotif])

  // ── Tick ──
  useEffect(() => {
    if (!isRunning) { clearInterval(intervalRef.current); return }
    intervalRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(intervalRef.current); handleFinish(); return 0 }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(intervalRef.current)
  }, [isRunning, handleFinish])

  // Stop ambient when break starts
  useEffect(() => {
    if (mode === 'break') stopAmbient()
  }, [mode, stopAmbient])

  const handleStartPause = () => { if (!isFinished) setIsRunning(r => !r) }

  const handleReset = () => {
    clearInterval(intervalRef.current)
    setIsRunning(false)
    setIsFinished(false)
    setTimeLeft((mode === 'focus' ? focusMins : breakMins) * 60)
    setNotification(null)
    stopAmbient()
  }

  const handleModeSwitch = (newMode) => {
    if (newMode === mode) return
    clearInterval(intervalRef.current)
    setIsRunning(false)
    setIsFinished(false)
    setMode(newMode)
    setTimeLeft((newMode === 'focus' ? focusMins : breakMins) * 60)
    setNotification(null)
    stopAmbient()
  }

  // Update totalSec when custom times change (only when not running)
  useEffect(() => {
    if (!isRunning && !isFinished) {
      setTimeLeft((mode === 'focus' ? focusMins : breakMins) * 60)
    }
  }, [focusMins, breakMins, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Slider track fill style ──
  const sliderStyle = (val, min, max) => ({
    background: `linear-gradient(to right, var(--rose) ${((val-min)/(max-min))*100}%, var(--border) ${((val-min)/(max-min))*100}%)`,
  })

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8 font-sans relative overflow-hidden"
      style={{ background: `linear-gradient(160deg, var(--bg-from) 0%, var(--bg-mid) 45%, var(--bg-to) 100%)` }}
    >
      <Confetti trigger={confettiTrigger} />

      {/* Background blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-1/4 -left-1/4 w-[700px] h-[700px] rounded-full blur-3xl opacity-[0.12]"
          style={{ background: 'radial-gradient(circle, #f43f5e, transparent)' }} />
        <div className="absolute -bottom-1/4 -right-1/4 w-[600px] h-[600px] rounded-full blur-3xl opacity-[0.10]"
          style={{ background: 'radial-gradient(circle, #a855f7, transparent)' }} />
      </div>

      {/* Theme toggle — top right */}
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer z-50"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-2)' }}
        title={isDark ? '切换亮色' : '切换暗色'}
      >
        {isDark
          ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="5"/>
              <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
              <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
            </svg>
          : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
        }
      </button>

      {/* Stats button — top left */}
      <button
        onClick={() => setShowStats(true)}
        className="fixed top-4 left-4 w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer z-50"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-2)' }}
        title="数据统计"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
          <line x1="6" y1="20" x2="6" y2="14"/>
        </svg>
      </button>

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center gap-7 w-full max-w-sm">

        {/* Title */}
        <div className="text-center animate-fade-in-up">
          <h1 className="text-3xl font-bold tracking-tight mb-1" style={{ color: 'var(--text-1)' }}>
            番茄钟
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-3)' }}>保持专注，高效工作</p>
        </div>

        {/* Mode tabs */}
        <div className="flex rounded-2xl p-1 gap-1 animate-fade-in-up"
          style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}>
          {[
            { key: 'focus', emoji: '🍅', label: '专注' },
            { key: 'break', emoji: '☕', label: '休息' },
          ].map(({ key, emoji, label }) => (
            <button
              key={key}
              onClick={() => handleModeSwitch(key)}
              className="px-5 py-2 rounded-xl text-sm font-medium transition-all duration-300 cursor-pointer"
              style={mode === key
                ? { background: key === 'focus' ? focusGrad : breakGrad, color: '#fff',
                    boxShadow: key === 'focus' ? '0 4px 16px rgba(244,63,94,0.45)' : '0 4px 16px rgba(147,51,234,0.45)' }
                : { color: 'var(--text-3)' }}
            >
              {emoji} {label}
            </button>
          ))}
        </div>

        {/* Timer ring */}
        <div className="relative animate-fade-in-up">
          <CircularProgress
            progress={progress}
            isRunning={isRunning}
            isFinished={isFinished}
            colorRgb={colorRgb}
          />

          {/* Digits */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 pointer-events-none">
            <div
              className={`text-6xl font-bold tabular-nums tracking-tighter ${isFinished ? 'shimmer-text' : 'text-white'}`}
            >
              {minutes}:{seconds}
            </div>
            <div className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
              {isFocus ? '专注' : '休息'}时间
            </div>
            {isRunning && (
              <div className="mt-1 flex gap-1">
                {[0,1,2].map(i => (
                  <div key={i} className="w-1 h-1 rounded-full bg-white/40"
                    style={{ animation: `float 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4 animate-fade-in-up">
          {/* Reset */}
          <button
            onClick={handleReset}
            className="w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-2)' }}
            title="重置"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
            </svg>
          </button>

          {/* Play / Pause — with ripple */}
          <RippleButton
            onClick={handleStartPause}
            disabled={isFinished}
            className="w-20 h-20 rounded-full flex items-center justify-center text-white transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            style={!isFinished
              ? { background: activeGrad, boxShadow: activeShadow }
              : { background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            {isRunning
              ? <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1"/>
                  <rect x="14" y="4" width="4" height="16" rx="1"/>
                </svg>
              : <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5,3 19,12 5,21"/>
                </svg>
            }
          </RippleButton>

          {/* Mode switch shortcut */}
          <button
            onClick={() => handleModeSwitch(mode === 'focus' ? 'break' : 'focus')}
            className="w-12 h-12 rounded-full flex items-center justify-center text-lg transition-all active:scale-90 cursor-pointer"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            title={mode === 'focus' ? '切换休息' : '切换专注'}
          >
            {mode === 'focus' ? '☕' : '🍅'}
          </button>
        </div>

        {/* ── Ambient sound panel ── */}
        {isFocus && (
          <div className="w-full rounded-2xl p-4 animate-fade-in-up"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}>
            <p className="text-xs font-medium uppercase tracking-widest mb-3" style={{ color: 'var(--text-3)' }}>
              环境音
            </p>
            <div className="flex gap-2 mb-3">
              {AMBIENT_OPTIONS.map(({ key, label, icon }) => {
                const isOn = ambientActive === key
                return (
                  <button
                    key={key}
                    onClick={() => toggleAmbient(key)}
                    className="flex-1 flex flex-col items-center gap-1.5 py-2.5 rounded-xl text-xs font-medium transition-all active:scale-95 cursor-pointer"
                    style={isOn
                      ? { background: focusGrad, color: '#fff',
                          boxShadow: '0 4px 16px rgba(244,63,94,0.4)' }
                      : { background: 'var(--surface-hover)', border: '1px solid var(--border)',
                          color: 'var(--text-2)' }}
                  >
                    <span style={isOn ? { filter: 'drop-shadow(0 0 4px rgba(255,255,255,0.5))' } : {}}>
                      {icon}
                    </span>
                    {label}
                    {isOn && (
                      <span className="flex gap-0.5 items-end h-2.5">
                        {[0.5,1,0.7,0.9,0.6].map((h, i) => (
                          <span key={i} className="w-0.5 rounded-full bg-white/80"
                            style={{ height: `${h*10}px`,
                                     animation: `float 0.9s ease-in-out ${i*0.1}s infinite` }} />
                        ))}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {/* Volume slider */}
            {ambientActive && (
              <div className="flex items-center gap-3 animate-fade-in">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     strokeWidth="2" strokeLinecap="round" style={{ color: 'var(--text-3)', flexShrink: 0 }}>
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                </svg>
                <input
                  type="range" min={0} max={100} value={ambientVol}
                  onChange={e => setAmbientVol(Number(e.target.value))}
                  className="flex-1 h-1 rounded-full"
                  style={sliderStyle(ambientVol, 0, 100)}
                />
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     strokeWidth="2" strokeLinecap="round" style={{ color: 'var(--text-3)', flexShrink: 0 }}>
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
                </svg>
              </div>
            )}
          </div>
        )}

        {/* ── Custom time settings ── */}
        <div className="w-full animate-fade-in-up">
          <button
            onClick={() => setShowSettings(s => !s)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-2xl transition-all active:scale-[0.98] cursor-pointer"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}
          >
            <span className="text-sm font-medium flex items-center gap-2" style={{ color: 'var(--text-2)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
              </svg>
              自定义时长
            </span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              style={{ color: 'var(--text-3)', transform: showSettings ? 'rotate(180deg)' : 'none', transition: 'transform 0.3s' }}>
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </button>

          {showSettings && (
            <div className="mt-2 px-4 py-4 rounded-2xl flex flex-col gap-4 animate-fade-in"
              style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}>
              {[
                { label: '专注', emoji: '🍅', val: focusMins, set: setFocusMins, min: MIN_FOCUS, max: MAX_FOCUS },
                { label: '休息', emoji: '☕', val: breakMins, set: setBreakMins, min: MIN_BREAK, max: MAX_BREAK },
              ].map(({ label, emoji, val, set, min, max }) => (
                <div key={label}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
                      {emoji} {label}时长
                    </span>
                    <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--rose)' }}>
                      {val} 分钟
                    </span>
                  </div>
                  <input
                    type="range" min={min} max={max} value={val}
                    onChange={e => set(Number(e.target.value))}
                    disabled={isRunning}
                    className="w-full"
                    style={sliderStyle(val, min, max)}
                  />
                  <div className="flex justify-between mt-1">
                    <span className="text-[10px]" style={{ color: 'var(--text-3)' }}>{min}m</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-3)' }}>{max}m</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Today's count ── */}
        <div
          className={`flex flex-col items-center gap-2 px-8 py-4 rounded-2xl w-full animate-fade-in-up transition-all duration-500 ${celebrateCount ? 'animate-celebrate' : ''}`}
          style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
            今日完成
          </div>
          <div className="flex items-center gap-3">
            <span className="text-4xl font-bold" style={{ color: 'var(--text-1)' }}>{completedToday}</span>
            <div className="flex flex-col gap-0.5">
              <span className="text-xl">🍅</span>
              {completedToday >= 4 && <span className="text-xs text-yellow-400/90">🏆</span>}
            </div>
          </div>
          {completedToday > 0 ? (
            <div className="flex flex-wrap gap-1.5 justify-center max-w-[210px]">
              {Array.from({ length: Math.min(completedToday, 16) }).map((_, i) => (
                <div key={i} className="w-3 h-3 rounded-full animate-fade-in-up"
                  style={{ background: focusGrad, animationDelay: `${i * 0.04}s` }} />
              ))}
              {completedToday > 16 && <span className="text-xs" style={{ color: 'var(--text-3)' }}>+{completedToday - 16}</span>}
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--text-3)' }}>开始第一个番茄吧！</p>
          )}
        </div>

      </div>

      {/* ── Stats panel ── */}
      {showStats && <StatsPanel onClose={() => setShowStats(false)} />}

      {/* ── Toast notification ── */}
      {notification && (
        <div
          key={notification.text}
          className="fixed bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 rounded-2xl text-sm font-medium text-white animate-fade-in-up shadow-2xl whitespace-nowrap"
          style={{
            background: notification.type === 'focus'
              ? 'linear-gradient(135deg,rgba(225,29,72,0.94),rgba(168,85,247,0.94))'
              : 'linear-gradient(135deg,rgba(126,34,206,0.94),rgba(147,51,234,0.94))',
            backdropFilter: 'blur(14px)',
            border: '1px solid rgba(255,255,255,0.18)',
            zIndex: 100,
          }}
        >
          {notification.text}
        </div>
      )}
    </div>
  )
}

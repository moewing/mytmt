import { useMemo, useEffect, useRef } from 'react'
import { useTheme } from './ThemeContext'

const DAY_NAMES = ['日','一','二','三','四','五','六']
const FOCUS_GOAL_H = 4  // 4 hours daily goal

function getStoredCounts() {
  try {
    return JSON.parse(localStorage.getItem('pomodoro-counts') || '{}')
  } catch { return {} }
}

function getLast7() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return d
  })
}

// ── Donut chart ──
function DonutChart({ todayH, goal = FOCUS_GOAL_H }) {
  const R    = 54
  const SW   = 12
  const CIRC = 2 * Math.PI * R
  const pct  = Math.min(1, todayH / goal)
  const fill = CIRC * pct
  const hours = Math.floor(todayH)
  const mins  = Math.round((todayH - hours) * 60)

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
        今日专注
      </p>
      <div className="relative flex items-center justify-center">
        <svg width={140} height={140} style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <filter id="dGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
            <linearGradient id="dGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%"   stopColor="#f43f5e" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle cx={70} cy={70} r={R} fill="none"
            stroke="rgba(255,255,255,0.06)" strokeWidth={SW} />
          {/* Arc */}
          <circle cx={70} cy={70} r={R} fill="none"
            stroke="url(#dGrad)" strokeWidth={SW}
            strokeLinecap="round"
            strokeDasharray={`${fill} ${CIRC}`}
            strokeDashoffset={0}
            filter="url(#dGlow)"
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums" style={{ color: 'var(--text-1)' }}>
            {hours}h{mins > 0 ? `${mins}m` : ''}
          </span>
          <span className="text-[10px]" style={{ color: 'var(--text-3)' }}>
            目标 {goal}h
          </span>
          <span className="text-xs font-semibold mt-0.5" style={{ color: '#f43f5e' }}>
            {Math.round(pct * 100)}%
          </span>
        </div>
      </div>
    </div>
  )
}

// ── Bar chart ──
function BarChart({ days, counts }) {
  const barRefs = useRef([])
  const max = Math.max(...counts, 1)
  const MAX_H = 72
  const BAR_W = 24
  const GAP   = 10
  const totalW = days.length * (BAR_W + GAP) - GAP

  // Animate bars on mount
  useEffect(() => {
    barRefs.current.forEach((rect, i) => {
      if (!rect) return
      const h = (counts[i] / max) * MAX_H
      rect.style.transform = 'scaleY(0)'
      rect.style.transformOrigin = 'bottom'
      requestAnimationFrame(() => {
        setTimeout(() => {
          rect.style.transition = `transform 0.5s cubic-bezier(.34,1.1,.64,1) ${i * 0.07}s`
          rect.style.transform = 'scaleY(1)'
        }, 20)
      })
    })
  }, [counts, max])

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
        近 7 天番茄数
      </p>
      <div style={{ position: 'relative', width: totalW, height: MAX_H + 28 }}>
        <svg width={totalW} height={MAX_H + 28}>
          <defs>
            <linearGradient id="bGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%"   stopColor="#f43f5e" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0.6" />
            </linearGradient>
            <filter id="bGlow" x="-40%" y="-20%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          {days.map((d, i) => {
            const x = i * (BAR_W + GAP)
            const h = counts[i] > 0 ? Math.max(4, (counts[i] / max) * MAX_H) : 3
            const isToday = i === 6
            return (
              <g key={i}>
                {/* Background bar */}
                <rect
                  x={x} y={0} width={BAR_W} height={MAX_H}
                  rx={6}
                  fill="rgba(255,255,255,0.04)"
                />
                {/* Data bar */}
                <rect
                  ref={el => barRefs.current[i] = el}
                  x={x} y={MAX_H - h} width={BAR_W} height={h}
                  rx={counts[i] > 0 ? 6 : 3}
                  fill={isToday ? 'url(#bGrad)' : 'rgba(244,63,94,0.55)'}
                  filter={isToday ? 'url(#bGlow)' : undefined}
                  style={{ transformOrigin: `${x + BAR_W/2}px ${MAX_H}px` }}
                />
                {/* Count label */}
                {counts[i] > 0 && (
                  <text
                    x={x + BAR_W / 2} y={MAX_H - h - 5}
                    textAnchor="middle"
                    fontSize="9"
                    fill={isToday ? '#f43f5e' : 'rgba(255,255,255,0.45)'}
                    fontWeight="600"
                  >
                    {counts[i]}
                  </text>
                )}
                {/* Day label */}
                <text
                  x={x + BAR_W / 2} y={MAX_H + 16}
                  textAnchor="middle"
                  fontSize="10"
                  fill={isToday ? 'var(--rose)' : 'var(--text-3)'}
                  fontWeight={isToday ? '700' : '400'}
                >
                  {isToday ? '今' : `${DAY_NAMES[d.getDay()]}`}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

export default function StatsPanel({ onClose }) {
  const { isDark } = useTheme()

  const { days, counts, todayH } = useMemo(() => {
    const stored = getStoredCounts()
    const days   = getLast7()
    const counts = days.map(d => stored[d.toLocaleDateString('zh-CN')] || 0)
    const todayCount = counts[6]
    return { days, counts, todayH: (todayCount * 25) / 60 }
  }, [])

  const totalPomos = counts.reduce((a, b) => a + b, 0)
  const totalH     = ((totalPomos * 25) / 60).toFixed(1)
  const bestDay    = Math.max(...counts)

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 animate-fade-in"
        style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', zIndex: 150 }}
        onClick={onClose}
      />

      {/* Sheet */}
      <div
        className="fixed bottom-0 left-0 right-0 animate-slide-up rounded-t-3xl overflow-hidden"
        style={{
          zIndex: 160,
          background: isDark
            ? 'linear-gradient(160deg, #1e0640 0%, #0d0118 100%)'
            : 'linear-gradient(160deg, #fce7f3 0%, #ede9fe 100%)',
          border: '1px solid var(--border)',
          borderBottom: 'none',
          maxHeight: '85vh',
          overflowY: 'auto',
        }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: 'var(--border)' }} />
        </div>

        <div className="px-6 pt-2 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
              📊 数据统计
            </h2>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              style={{ background: 'var(--surface)', color: 'var(--text-2)' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            {[
              { label: '本周番茄', value: totalPomos, unit: '个' },
              { label: '本周专注', value: totalH, unit: 'h' },
              { label: '单日最高', value: bestDay, unit: '个' },
            ].map(({ label, value, unit }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-1 py-3 rounded-2xl"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}
              >
                <span className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>
                  {value}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--text-3)' }}>{unit}</span>
                <span className="text-[10px] font-medium" style={{ color: 'var(--text-3)' }}>{label}</span>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="flex flex-col items-center gap-8">
            <DonutChart todayH={todayH} />
            <div className="w-full h-px" style={{ background: 'var(--border-subtle)' }} />
            <BarChart days={days} counts={counts} />
          </div>
        </div>
      </div>
    </>
  )
}

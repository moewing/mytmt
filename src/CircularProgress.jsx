// timerColor: interpolates rose→purple as time drains
export function timerColor(progress) {
  const t = 1 - Math.max(0, Math.min(1, progress))
  const r = Math.round(244 + (168 - 244) * t)
  const g = Math.round(63  + (85  - 63)  * t)
  const b = Math.round(94  + (247 - 94)  * t)
  return { r, g, b, css: `rgb(${r},${g},${b})` }
}

export default function CircularProgress({ progress, isRunning, isFinished, colorRgb }) {
  const SIZE   = 240
  const STROKE = 10
  const R      = (SIZE - STROKE) / 2
  const CIRC   = 2 * Math.PI * R
  const offset = CIRC * (1 - Math.max(0, Math.min(1, progress)))

  const { r, g, b } = colorRgb
  const strokeColor = `rgb(${r},${g},${b})`

  return (
    <div className="relative flex items-center justify-center">
      <svg
        width={SIZE}
        height={SIZE}
        overflow="visible"
        className={`${isFinished ? 'animate-celebrate' : ''} ${isRunning ? 'animate-neon-flicker' : ''}`}
        style={{ transform: 'rotate(-90deg)' }}
      >
        <defs>
          {/* Neon glow — overflow="visible" 让光晕在 SVG 边界外自然渐隐，不产生直线裁切 */}
          <filter id="neonGlow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="b1" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b2" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b3" />
            <feMerge>
              <feMergeNode in="b3" />
              <feMergeNode in="b2" />
              <feMergeNode in="b1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="trackGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Track */}
        <circle
          cx={SIZE / 2} cy={SIZE / 2} r={R}
          fill="none"
          stroke={`rgba(${r},${g},${b},0.10)`}
          strokeWidth={STROKE}
          filter="url(#trackGlow)"
        />

        {/* Neon progress arc */}
        <circle
          cx={SIZE / 2} cy={SIZE / 2} r={R}
          fill="none"
          stroke={strokeColor}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={offset}
          filter="url(#neonGlow)"
          style={{ transition: 'stroke-dashoffset 0.55s ease, stroke 0.8s ease' }}
        />

        {/* Bright cap dot at arc tip */}
        {progress > 0.005 && (
          <circle
            cx={SIZE / 2 + R * Math.cos(2 * Math.PI * progress - Math.PI / 2)}
            cy={SIZE / 2 + R * Math.sin(2 * Math.PI * progress - Math.PI / 2)}
            r={STROKE / 2 + 1.5}
            fill={strokeColor}
            filter="url(#neonGlow)"
            style={{ transition: 'cx 0.55s ease, cy 0.55s ease, fill 0.8s ease' }}
          />
        )}
      </svg>
    </div>
  )
}

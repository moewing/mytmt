import { useEffect, useRef } from 'react'

const COLORS = [
  '#f43f5e','#fb7185','#fda4af','#e11d48','#ff2d78',
  '#c084fc','#a855f7','#e879f9','#fbbf24','#fcd34d','#ffffff',
]

function rand(lo, hi) { return Math.random() * (hi - lo) + lo }

class Piece {
  constructor(w, h, burst) {
    // burst: { x, y } center for explosion effect; undefined = top-scatter
    if (burst) {
      this.x = burst.x
      this.y = burst.y
      const angle = rand(0, Math.PI * 2)
      const speed = rand(4, 22)
      this.vx = Math.cos(angle) * speed
      this.vy = Math.sin(angle) * speed - rand(2, 8)
    } else {
      this.x = rand(0, w)
      this.y = rand(-200, -10)
      this.vx = rand(-3, 3)
      this.vy = rand(3, 8)
    }
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)]
    this.rot   = rand(0, Math.PI * 2)
    this.rotV  = rand(-0.18, 0.18)
    this.sw    = rand(6, 18)
    this.sh    = rand(4, 10)
    this.wobble  = rand(0, Math.PI * 2)
    this.wobbleV = rand(0.05, 0.15)
    this.alpha = 1
    this.shape = Math.random() < 0.55 ? 'rect' : 'circle'
    this.gravity = 0.14
  }

  update(h) {
    this.wobble += this.wobbleV
    this.vx += Math.sin(this.wobble) * 0.1
    this.x  += this.vx
    this.y  += this.vy
    this.vy += this.gravity
    this.rot += this.rotV
    if (this.y > h * 0.65) this.alpha -= 0.022
  }

  draw(ctx) {
    if (this.alpha <= 0) return
    ctx.save()
    ctx.globalAlpha = Math.max(0, this.alpha)
    ctx.fillStyle = this.color
    ctx.translate(this.x, this.y)
    ctx.rotate(this.rot)
    if (this.shape === 'rect') {
      ctx.fillRect(-this.sw / 2, -this.sh / 2, this.sw, this.sh)
    } else {
      ctx.beginPath()
      ctx.ellipse(0, 0, this.sw / 2, this.sh / 2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  dead() { return this.alpha <= 0 }
}

/**
 * trigger: number that increments to fire a new burst
 * burst:   optional { x, y } viewport coords for explosion epicenter
 */
export default function Confetti({ trigger, burst }) {
  const canvasRef = useRef(null)
  const stateRef  = useRef({ pieces: [], raf: null })

  useEffect(() => {
    if (!trigger) return
    const canvas = canvasRef.current
    if (!canvas) return

    canvas.width  = window.innerWidth
    canvas.height = window.innerHeight
    const ctx2d = canvas.getContext('2d')
    const st    = stateRef.current

    // Spawn 200 pieces — half explosion, half top-scatter
    const ep = burst
      ? { x: burst.x, y: burst.y }
      : { x: canvas.width / 2, y: canvas.height * 0.35 }

    for (let i = 0; i < 110; i++) st.pieces.push(new Piece(canvas.width, canvas.height, ep))
    for (let i = 0; i < 90;  i++) st.pieces.push(new Piece(canvas.width, canvas.height, null))

    if (st.raf) return  // already animating

    const loop = () => {
      ctx2d.clearRect(0, 0, canvas.width, canvas.height)
      st.pieces = st.pieces.filter(p => !p.dead())
      st.pieces.forEach(p => { p.update(canvas.height); p.draw(ctx2d) })
      st.raf = st.pieces.length > 0 ? requestAnimationFrame(loop) : null
      if (!st.raf) ctx2d.clearRect(0, 0, canvas.width, canvas.height)
    }
    st.raf = requestAnimationFrame(loop)
  }, [trigger]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    if (stateRef.current.raf) cancelAnimationFrame(stateRef.current.raf)
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 200 }}
    />
  )
}

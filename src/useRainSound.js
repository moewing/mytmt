import { useState, useRef, useCallback } from 'react'

export function useRainSound() {
  const [isPlaying, setIsPlaying] = useState(false)
  const nodeRef = useRef(null)

  const start = useCallback(async () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioCtx()
      if (ctx.state === 'suspended') await ctx.resume()

      // --- white noise buffer (4s loop) ---
      const sr = ctx.sampleRate
      const buf = ctx.createBuffer(2, sr * 4, sr)
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c)
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      }
      const source = ctx.createBufferSource()
      source.buffer = buf
      source.loop = true

      // Layer 1 – high-freq hiss (falling drops)
      const bp1 = ctx.createBiquadFilter()
      bp1.type = 'bandpass'
      bp1.frequency.value = 3500
      bp1.Q.value = 0.5

      const g1 = ctx.createGain()
      g1.gain.value = 0.55

      // Layer 2 – mid rumble (background rain mass)
      const bp2 = ctx.createBiquadFilter()
      bp2.type = 'bandpass'
      bp2.frequency.value = 600
      bp2.Q.value = 0.7

      const g2 = ctx.createGain()
      g2.gain.value = 0.35

      // Layer 3 – low rumble (distant thunder / ambiance)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 200

      const g3 = ctx.createGain()
      g3.gain.value = 0.15

      // Master fade-in gain
      const master = ctx.createGain()
      master.gain.setValueAtTime(0, ctx.currentTime)
      master.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.8)

      source.connect(bp1); bp1.connect(g1); g1.connect(master)
      source.connect(bp2); bp2.connect(g2); g2.connect(master)
      source.connect(lp);  lp.connect(g3);  g3.connect(master)
      master.connect(ctx.destination)

      source.start()
      nodeRef.current = { ctx, source, master }
      setIsPlaying(true)
    } catch (e) {
      console.warn('Rain sound unavailable', e)
    }
  }, [])

  const stop = useCallback(() => {
    const n = nodeRef.current
    if (!n) return
    try {
      n.master.gain.linearRampToValueAtTime(0, n.ctx.currentTime + 0.8)
      setTimeout(() => {
        try { n.source.stop() } catch (_) {}
        n.ctx.close()
        nodeRef.current = null
      }, 900)
    } catch (_) {}
    setIsPlaying(false)
  }, [])

  const toggle = useCallback(() => {
    if (isPlaying) stop()
    else start()
  }, [isPlaying, start, stop])

  return { isPlaying, toggle, stop }
}

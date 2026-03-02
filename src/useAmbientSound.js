import { useState, useRef, useCallback } from 'react'

function whiteNoise(ctx, seconds = 4) {
  const buf = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  return src
}

// ── Rain: layered bandpass white noise ──
function buildRain(ctx) {
  const noise = whiteNoise(ctx)

  const bp1 = ctx.createBiquadFilter()
  bp1.type = 'bandpass'; bp1.frequency.value = 3200; bp1.Q.value = 0.6
  const g1 = ctx.createGain(); g1.gain.value = 0.6

  const bp2 = ctx.createBiquadFilter()
  bp2.type = 'bandpass'; bp2.frequency.value = 700; bp2.Q.value = 0.8
  const g2 = ctx.createGain(); g2.gain.value = 0.4

  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 180
  const g3 = ctx.createGain(); g3.gain.value = 0.18

  const out = ctx.createGain()
  noise.connect(bp1); bp1.connect(g1); g1.connect(out)
  noise.connect(bp2); bp2.connect(g2); g2.connect(out)
  noise.connect(lp);  lp.connect(g3);  g3.connect(out)
  noise.start()
  return { out, nodes: [noise] }
}

// ── Café: murmur noise + slow LFO rhythm ──
function buildCafe(ctx) {
  const noise = whiteNoise(ctx, 6)

  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'; hp.frequency.value = 350

  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.5

  const murmurGain = ctx.createGain()
  murmurGain.gain.value = 0.28

  // Slow LFO for conversation ebb & flow
  const lfo = ctx.createOscillator()
  lfo.type = 'sine'; lfo.frequency.value = 0.25
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.12
  lfo.connect(lfoG); lfoG.connect(murmurGain.gain)

  // Low rumble (espresso machine, background hum)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 220
  const rumbleG = ctx.createGain(); rumbleG.gain.value = 0.20

  const out = ctx.createGain()
  noise.connect(hp); hp.connect(bp); bp.connect(murmurGain); murmurGain.connect(out)
  noise.connect(lp); lp.connect(rumbleG); rumbleG.connect(out)
  noise.start(); lfo.start()
  return { out, nodes: [noise, lfo] }
}

// ── Ocean: deep wave surges + spray ──
function buildOcean(ctx) {
  const noise = whiteNoise(ctx, 8)

  // Wave body: low-pass
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 450

  const waveGain = ctx.createGain()
  waveGain.gain.value = 0.38

  // Wave rhythm: very slow LFO (~0.09 Hz = ~11s period)
  const lfo = ctx.createOscillator()
  lfo.type = 'sine'; lfo.frequency.value = 0.09
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.3
  lfo.connect(lfoG); lfoG.connect(waveGain.gain)

  // Sea spray: high-pass
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'; hp.frequency.value = 5500
  const sprayG = ctx.createGain(); sprayG.gain.value = 0.07

  // Mid presence
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.5
  const midG = ctx.createGain(); midG.gain.value = 0.14

  const out = ctx.createGain()
  noise.connect(lp);  lp.connect(waveGain); waveGain.connect(out)
  noise.connect(hp);  hp.connect(sprayG);   sprayG.connect(out)
  noise.connect(bp);  bp.connect(midG);     midG.connect(out)
  noise.start(); lfo.start()
  return { out, nodes: [noise, lfo] }
}

const BUILDERS = { rain: buildRain, cafe: buildCafe, ocean: buildOcean }

export function useAmbientSound() {
  const [active, setActive]   = useState(null)   // 'rain' | 'cafe' | 'ocean' | null
  const [volume, setVolume]   = useState(55)
  const sessionRef = useRef(null)

  const stopSession = useCallback((fadeMs = 700) => {
    const s = sessionRef.current
    if (!s) return
    try {
      s.master.gain.linearRampToValueAtTime(0, s.ctx.currentTime + fadeMs / 1000)
      setTimeout(() => {
        s.nodes.forEach(n => { try { n.stop() } catch (_) {} })
        s.ctx.close()
        sessionRef.current = null
      }, fadeMs + 100)
    } catch (_) {}
  }, [])

  const stopAll = useCallback(() => {
    stopSession(700)
    setActive(null)
  }, [stopSession])

  const toggle = useCallback(async (type) => {
    if (active === type) { stopAll(); return }

    // Crossfade: fade out old
    if (sessionRef.current) stopSession(350)
    setActive(type)

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioCtx()
      if (ctx.state === 'suspended') await ctx.resume()

      const built = BUILDERS[type](ctx)

      const master = ctx.createGain()
      master.gain.setValueAtTime(0, ctx.currentTime)
      master.gain.linearRampToValueAtTime(volume / 100, ctx.currentTime + 1.6)

      built.out.connect(master)
      master.connect(ctx.destination)
      sessionRef.current = { ctx, master, nodes: built.nodes }
    } catch (e) {
      console.warn('Ambient sound error', e)
      setActive(null)
    }
  }, [active, volume, stopAll, stopSession])

  const updateVolume = useCallback((vol) => {
    setVolume(vol)
    const s = sessionRef.current
    if (s) s.master.gain.setTargetAtTime(vol / 100, s.ctx.currentTime, 0.08)
  }, [])

  return { active, volume, toggle, stopAll, updateVolume }
}

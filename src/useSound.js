import { useCallback } from 'react'

function ctx() {
  return new (window.AudioContext || window.webkitAudioContext)()
}

function osc(ac, freq, type, start, dur, vol = 0.4) {
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.connect(g); g.connect(ac.destination)
  o.type = type
  o.frequency.setValueAtTime(freq, start)
  g.gain.setValueAtTime(vol, start)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  o.start(start); o.stop(start + dur)
}

export function useSound() {
  // 清脆叮咚声 — bell overtone synthesis
  const playChime = useCallback(() => {
    try {
      const ac = ctx()
      const t = ac.currentTime
      // Strike transient
      osc(ac, 1318, 'sine',     t,        0.08, 0.55)  // E6 strike
      // Fundamental ring
      osc(ac, 659,  'sine',     t + 0.01, 2.2,  0.40)  // E5 ring
      osc(ac, 1318, 'sine',     t + 0.01, 1.5,  0.22)  // E6 2nd harmonic
      osc(ac, 1976, 'sine',     t + 0.01, 0.9,  0.10)  // B6 3rd harmonic
      // Second ding
      osc(ac, 784,  'sine',     t + 0.28, 1.8,  0.30)  // G5
      osc(ac, 1568, 'sine',     t + 0.28, 1.2,  0.14)  // G6
    } catch (_) {}
  }, [])

  // 庆祝完成音 — ascending arpeggio
  const playComplete = useCallback(() => {
    try {
      const ac = ctx()
      const t = ac.currentTime
      const notes = [523.25, 659.25, 783.99, 1046.5]
      notes.forEach((f, i) => osc(ac, f, 'sine', t + i * 0.16, 0.6, 0.28))
      osc(ac, 261.63, 'triangle', t, 1.0, 0.12)
    } catch (_) {}
  }, [])

  // 休息结束提示
  const playBreakEnd = useCallback(() => {
    try {
      const ac = ctx()
      const t = ac.currentTime
      osc(ac, 880, 'sine', t,        0.35, 0.22)
      osc(ac, 660, 'sine', t + 0.28, 0.35, 0.22)
      osc(ac, 523, 'sine', t + 0.56, 0.55, 0.22)
    } catch (_) {}
  }, [])

  return { playChime, playComplete, playBreakEnd }
}

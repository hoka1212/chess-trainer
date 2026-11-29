type Cue = 'move' | 'capture' | 'check' | 'mate'
type Note = [frequency: number, offset: number, volume: number, length: number]
const NOTES: Record<Cue, Note[]> = {
  move: [
    [275, 0, 0.12, 0.055],
    [650, 0, 0.032, 0.024],
  ],
  capture: [
    [175, 0, 0.15, 0.08],
    [410, 0.012, 0.053, 0.042],
  ],
  check: [
    [330, 0, 0.12, 0.07],
    [555, 0.06, 0.075, 0.11],
  ],
  mate: [
    [330, 0, 0.1, 0.13],
    [495, 0.07, 0.09, 0.17],
    [660, 0.14, 0.08, 0.24],
  ],
}
let audio: AudioContext | undefined

export function moveCue(san: string): Cue {
  if (san.endsWith('#')) return 'mate'
  if (san.endsWith('+')) return 'check'
  return san.includes('x') ? 'capture' : 'move'
}

export function unlockChessAudio() {
  try {
    const Context = window.AudioContext
    if (!Context) return
    audio ??= new Context()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    // Audio support must not stop the board from accepting a move.
  }
}

export function playChessAudio(san: string) {
  if (!audio) return
  if (audio.state === 'suspended') {
    const context = audio
    void context
      .resume()
      .then(() => {
        if (context.state === 'running') playChessAudio(san)
      })
      .catch(() => {})
    return
  }
  if (audio.state !== 'running') return
  const now = audio.currentTime
  for (const [frequency, offset, volume, length] of NOTES[moveCue(san)]) {
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    const start = now + offset
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(frequency, start)
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.85, start + length)
    envelope.gain.setValueAtTime(0.001, start)
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.001, start + length)
    oscillator.connect(envelope).connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start + length)
  }
}

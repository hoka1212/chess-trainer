import { describe, expect, it } from 'vitest'
import { moveCue } from './chessAudio'

describe('move sounds', () => {
  it.each([
    ['Nf3', 'move'],
    ['O-O', 'move'],
    ['Nxd5', 'capture'],
    ['Qxf7+', 'check'],
    ['Qxf7#', 'mate'],
    ['g8=Q#', 'mate'],
  ])('uses %s to select the %s sound', (san, cue) => {
    expect(moveCue(san)).toBe(cue)
  })
})

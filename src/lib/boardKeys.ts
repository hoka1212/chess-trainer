import type { Square } from 'chess.js'
import { useState, type FocusEvent, type KeyboardEvent } from 'react'

const FILES = 'abcdefgh'
export const keyboardSquareStyle = { outline: '3px solid #fff', outlineOffset: -5, boxShadow: 'inset 0 0 0 7px #1a2b20' }

export function notationInk(hex: string) {
  const channels = hex.slice(1).match(/.{2}/g)!.map((byte) => {
    const value = Number.parseInt(byte, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const brightness = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  return brightness >= 0.1791 ? '#000' : '#fff'
}

export function useBoardKeys(orientation: 'white' | 'black', activate: (square: Square) => void) {
  const [cursor, setCursor] = useState<Square>('e4')
  const [focused, setFocused] = useState(false)
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      activate(cursor)
      return
    }
    const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const dy = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0
    if (!dx && !dy) return
    event.preventDefault()
    const side = orientation === 'white' ? 1 : -1
    const file = Math.min(7, Math.max(0, FILES.indexOf(cursor[0]) + dx * side))
    const rank = Math.min(8, Math.max(1, Number(cursor[1]) + dy * side))
    setCursor((FILES[file] + rank) as Square)
  }
  return {
    cursor,
    focused,
    tabProps: {
      tabIndex: 0,
      onKeyDown,
      onFocus: (event: FocusEvent<HTMLElement>) => { if (event.target === event.currentTarget) setFocused(true) },
      onBlur: () => setFocused(false),
    },
  }
}

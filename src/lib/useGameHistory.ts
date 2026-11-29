import { useEffect, useState } from 'react'

export function useGameHistory(total: number) {
  const [cursor, setCursor] = useState<number | null>(null)
  const ply = cursor === null ? total : Math.min(cursor, total)

  const seek = (next: number) => setCursor(next >= total ? null : Math.max(0, next))

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest('input, textarea, select, [contenteditable], [role="slider"]'))
      )
        return
      if (event.key === 'ArrowLeft' && ply > 0) {
        event.preventDefault()
        setCursor(ply - 1)
      }
      if (event.key === 'ArrowRight' && ply < total) {
        event.preventDefault()
        setCursor(ply + 1 === total ? null : ply + 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ply, total])

  return { ply, seek, browsing: ply < total }
}

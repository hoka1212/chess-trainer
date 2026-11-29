import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react'

import { unlockChessAudio } from '../lib/chessAudio'
import { useStore } from '../lib/storage'
import { settingsStore } from '../store'

export function GameHistoryBar({ ply, total, seek }: { ply: number; total: number; seek: (ply: number) => void }) {
  return (
    <div className="game-history-bar" role="group" aria-label="Просмотр ходов партии">
      <button type="button" title="В начало" aria-label="В начало" disabled={ply === 0} onClick={() => seek(0)}>
        <ChevronFirst size={18} />
      </button>
      <button
        type="button"
        title="Предыдущий ход (←)"
        aria-label="Предыдущий ход"
        disabled={ply === 0}
        onClick={() => seek(ply - 1)}
      >
        <ChevronLeft size={19} />
      </button>
      <button
        type="button"
        title="Следующий ход (→)"
        aria-label="Следующий ход"
        disabled={ply === total}
        onClick={() => seek(ply + 1)}
      >
        <ChevronRight size={19} />
      </button>
      <button
        type="button"
        title="Последний ход"
        aria-label="Последний ход"
        disabled={ply === total}
        onClick={() => seek(total)}
      >
        <ChevronLast size={18} />
      </button>
      {ply < total ? (
        <button type="button" className="history-live" onClick={() => seek(total)}>
          К партии
        </button>
      ) : (
        <span className="history-current">Текущая позиция</span>
      )}
    </div>
  )
}

export function GameSoundButton() {
  const { sound } = useStore(settingsStore)
  return (
    <button
      type="button"
      className="game-sound-button"
      aria-label="Звуки ходов"
      title={sound ? 'Выключить звуки ходов' : 'Включить звуки ходов'}
      aria-pressed={sound}
      onClick={() => {
        if (!sound) unlockChessAudio()
        settingsStore.set((state) => ({ ...state, sound: !state.sound }))
      }}
    >
      {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
    </button>
  )
}

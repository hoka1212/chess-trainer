import { createStore, withDefaults } from './storage'

export const BOARD_THEMES = {
  signal: { name: 'Лёд', light: '#b9cccb', dark: '#577477' },
  green: { name: 'Зелёная', light: '#ebecd0', dark: '#739552' },
  brown: { name: 'Орех', light: '#f2dfbb', dark: '#a7794f' },
  blue: { name: 'Синяя', light: '#dee3e6', dark: '#8ca2ad' },
  gray: { name: 'Графит', light: '#c9c9c4', dark: '#7d7b77' },
  sage: { name: 'Шалфей', light: '#e4e5cc', dark: '#8a987e' },
  moss: { name: 'Мох', light: '#dce0c2', dark: '#526b4d' },
  sand: { name: 'Песок', light: '#f4e7cd', dark: '#b19a70' },
  marble: { name: 'Мрамор', light: '#f0efea', dark: '#999e9e' },
  slate: { name: 'Сланец', light: '#dae3e8', dark: '#546575' },
  rosewood: { name: 'Палисандр', light: '#e4cfb7', dark: '#805a55' },
} as const

export const PIECE_SETS = {
  classic: 'Классика',
  chessnut: 'Chessnut',
  spatial: 'Объёмные',
  celtic: 'Кельтские',
  fantasy: 'Фэнтези',
} as const

export type BoardTheme = keyof typeof BOARD_THEMES
export type PieceSet = keyof typeof PIECE_SETS

export interface Settings {
  boardTheme: BoardTheme
  pieceSet: PieceSet
  /** Подписи a–h / 1–8 на доске в дебютном тренажёре. */
  showNotation: boolean
  animations: boolean
  sound: boolean
  /** Задержка ответа «компьютера» в мс. */
  opponentDelay: number
  /** Показывать комментарии к ходам во время тренировки. */
  showComments: boolean
}

const DEFAULT_SETTINGS: Settings = {
  boardTheme: 'brown',
  pieceSet: 'classic',
  showNotation: true,
  animations: true,
  sound: true,
  opponentDelay: 450,
  showComments: true,
}

export const settingsStore = createStore('settings', DEFAULT_SETTINGS, (raw) => {
  const saved = withDefaults(DEFAULT_SETTINGS)(raw)
  return {
    boardTheme: typeof saved.boardTheme === 'string' && Object.hasOwn(BOARD_THEMES, saved.boardTheme) ? saved.boardTheme : DEFAULT_SETTINGS.boardTheme,
    pieceSet: typeof saved.pieceSet === 'string' && Object.hasOwn(PIECE_SETS, saved.pieceSet) ? saved.pieceSet : DEFAULT_SETTINGS.pieceSet,
    showNotation: typeof saved.showNotation === 'boolean' ? saved.showNotation : DEFAULT_SETTINGS.showNotation,
    animations: typeof saved.animations === 'boolean' ? saved.animations : DEFAULT_SETTINGS.animations,
    sound: typeof saved.sound === 'boolean' ? saved.sound : DEFAULT_SETTINGS.sound,
    opponentDelay: Number.isFinite(saved.opponentDelay) && saved.opponentDelay >= 0 && saved.opponentDelay <= 5000 ? saved.opponentDelay : DEFAULT_SETTINGS.opponentDelay,
    showComments: typeof saved.showComments === 'boolean' ? saved.showComments : DEFAULT_SETTINGS.showComments,
  }
})

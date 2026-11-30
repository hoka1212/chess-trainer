import { createStore, withDefaults } from './storage'

export type BoardTheme = 'signal' | 'green' | 'brown' | 'blue' | 'gray'

export const BOARD_THEMES: Record<BoardTheme, { name: string; light: string; dark: string }> = {
  signal: { name: 'Лёд', light: '#b9cccb', dark: '#577477' },
  green: { name: 'Зелёная', light: '#ebecd0', dark: '#739552' },
  brown: { name: 'Орех', light: '#f2dfbb', dark: '#a7794f' },
  blue: { name: 'Синяя', light: '#dee3e6', dark: '#8ca2ad' },
  gray: { name: 'Графит', light: '#c9c9c4', dark: '#7d7b77' },
}

export interface Settings {
  boardTheme: BoardTheme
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
    showNotation: typeof saved.showNotation === 'boolean' ? saved.showNotation : DEFAULT_SETTINGS.showNotation,
    animations: typeof saved.animations === 'boolean' ? saved.animations : DEFAULT_SETTINGS.animations,
    sound: typeof saved.sound === 'boolean' ? saved.sound : DEFAULT_SETTINGS.sound,
    opponentDelay: Number.isFinite(saved.opponentDelay) && saved.opponentDelay >= 0 && saved.opponentDelay <= 5000 ? saved.opponentDelay : DEFAULT_SETTINGS.opponentDelay,
    showComments: typeof saved.showComments === 'boolean' ? saved.showComments : DEFAULT_SETTINGS.showComments,
  }
})

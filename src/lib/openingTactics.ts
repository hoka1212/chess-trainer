import type { MoveDrill } from '../data/academy'
import type { AnswerStatus } from './learning'
import { createStore } from './storage'

export interface OpeningPuzzle {
  id: string
  fen: string
  line: string[]
  rating: number
  themes: string[]
  opening?: string[]
}

const THEMES: Record<string, string> = {
  fork: 'Вилка атакует сразу две цели. После ответа соперника проверьте, какая из них остаётся под ударом.',
  pin: 'Связка ограничивает подвижность фигуры, за которой стоит более ценная цель.',
  skewer: 'Прямой ход с угрозой вынуждает переднюю фигуру уйти и открывает цель за ней.',
  discoveredAttack: 'Уход передней фигуры открывает линию для фигуры позади неё.',
  deflection: 'Отвлеките фигуру от защиты поля или другой фигуры, чтобы появилась тактическая возможность.',
  hangingPiece: 'Используйте возможность взять фигуру. Проверьте, чем соперник может ответить.',
  backRankMate: 'Король ограничен собственными пешками, поэтому шах по крайней горизонтали может стать матом.',
  mateIn1: 'После хода король под шахом и у соперника нет легального ответа.',
  mateIn2: 'Первый ход создаёт вынужденную угрозу. Проверьте ответ соперника и доведите вариант до мата.',
}

export function openingPuzzleDrill(puzzle: OpeningPuzzle): MoveDrill {
  const mateInOne = puzzle.line.length === 1 && puzzle.line[0].endsWith('#')
  const explanation = puzzle.themes.map((theme) => THEMES[theme]).find(Boolean)
  return {
    id: 'opening-' + puzzle.id,
    kind: 'move',
    fen: puzzle.fen,
    line: puzzle.line,
    goal: mateInOne ? 'mate' : undefined,
    prompt: mateInOne ? 'Поставьте мат в один ход.' : 'Найдите тактическое продолжение.',
    hint: 'Начните с шахов и взятий. Посчитайте сильнейший ответ соперника.',
    explanation: explanation ?? 'Пройдите вариант на доске и найдите, какая угроза делает первый ход сильным.',
  }
}

export const openingTacticsStore = createStore<Record<string, AnswerStatus>>('opening-tactics-v1', {}, (raw) => {
  if (!raw || typeof raw !== 'object') return {}
  return Object.fromEntries(
    Object.entries(raw).filter(
      ([key, value]) =>
        /^opening-[A-Za-z0-9]{5}$/.test(key) &&
        (value === 'independent' || value === 'assisted' || value === 'revealed'),
    ),
  )
})

let catalogue: Promise<Record<string, OpeningPuzzle[]>> | undefined
export function loadOpeningTactics() {
  return (catalogue ??= fetch(import.meta.env.BASE_URL + 'opening-library/tactics.json')
    .then((response) => {
      if (!response.ok) throw new Error('Подборка недоступна')
      return response.json() as Promise<Record<string, OpeningPuzzle[]>>
    })
    .catch((error) => {
      catalogue = undefined
      throw error
    }))
}

import { Chess } from 'chess.js'
import type { Skill } from '../data/academy'
import { positionKey } from './courses'
import type { ReviewMoment } from './review'
import type { Answer } from './learning'
import { createStore } from './storage'

export interface PersonalPosition {
  id: string
  fen: string
  best: string
  played: string
  title: string
  explanation: string
  skill: Skill
  added: number
  due: number
  consecutive: number
}

export const personalStore = createStore<PersonalPosition[]>('personal-positions-v1', [], (raw) =>
  Array.isArray(raw)
    ? raw.slice(0, 250).filter((item) => {
        if (
          !item ||
          typeof item.id !== 'string' ||
          typeof item.title !== 'string' ||
          typeof item.explanation !== 'string' ||
          typeof item.played !== 'string' ||
          !Number.isFinite(item.due) ||
          !Number.isFinite(item.added) ||
          !Number.isFinite(item.consecutive)
        )
          return false
        try {
          return !!new Chess(item.fen).move(item.best)
        } catch {
          return false
        }
      })
    : [],
)
export const strategyStore = createStore<Record<string, Answer['status']>>('strategy-v1', {}, (raw) => {
  if (!raw || typeof raw !== 'object') return {}
  return Object.fromEntries(
    Object.entries(raw).filter(([, value]) => value === 'independent' || value === 'assisted' || value === 'revealed'),
  )
})

export const personalPositionId = (moment: ReviewMoment) => positionKey(moment.move.before)
export function saveMoment(moment: ReviewMoment, now = Date.now()) {
  const id = personalPositionId(moment)
  if (personalStore.get().some((item) => item.id === id)) return
  const item: PersonalPosition = {
    id,
    fen: moment.move.before,
    best: moment.recommendation,
    played: moment.move.san,
    title: moment.title,
    explanation: moment.explanation,
    skill: moment.skill,
    added: now,
    due: now,
    consecutive: 0,
  }
  personalStore.set((positions) => [item, ...positions].slice(0, 250))
}

export function schedulePersonal(position: PersonalPosition, independent: boolean, now = Date.now()): PersonalPosition {
  const consecutive = independent ? position.consecutive + 1 : 0
  const days = independent ? [1, 3, 7, 14, 30][Math.min(consecutive - 1, 4)] : 1
  return { ...position, consecutive, due: now + days * 86_400_000 }
}

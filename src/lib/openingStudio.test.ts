/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { OPENING_PLANS, MODEL_STOPS } from '../data/openingPlans'
import { BUILT_IN_COURSES } from '../data/courses'
import { STRATEGY } from '../data/strategy'
import {
  boardFrom,
  branchesFor,
  courseGraph,
  type Continuations,
  type ModelGame,
  type NamedCatalog,
} from './openingStudio'
import { compileCourse, positionKey } from './courses'
import { schedulePersonal, type PersonalPosition } from './personalPractice'

function load<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`../../public/opening-library/${name}.json`, import.meta.url), 'utf8'))
}

describe('opening library', () => {
  for (const definition of BUILT_IN_COURSES) {
    it(`has complete example games and legal continuations for ${definition.id}`, () => {
      const course = compileCourse(definition)
      const continuation = load<Continuations>(definition.id + '-more')
      const { games } = load<{ games: ModelGame[] }>(definition.id)
      expect(games.length).toBeGreaterThanOrEqual(2)
      for (const game of games) {
        expect(() => boardFrom(game.moves)).not.toThrow()
        expect(game.moves.length).toBeGreaterThan(game.anchor)
        for (const stop of MODEL_STOPS[game.id] ?? []) expect(game.moves[stop.ply]).toBeDefined()
      }
      for (const line of course.lines) {
        const board = new Chess(line.moves.at(-1)?.fenAfter)
        if (board.isGameOver()) continue
        const root = continuation[positionKey(board.fen())]
        expect(root?.length, line.name).toBeGreaterThanOrEqual(1)
        const first = root[0][0]
        board.move(first)
        if (!board.isGameOver())
          expect(continuation[positionKey(board.fen())]?.length, line.name).toBeGreaterThanOrEqual(1)
      }
      for (const [fen, ranked] of Object.entries(continuation)) {
        const board = new Chess(fen + ' 0 1')
        expect(ranked.length).toBeGreaterThan(0)
        for (const [uci] of ranked) {
          expect(() => board.move(uci), fen).not.toThrow()
          board.undo()
        }
      }
      for (const plan of OPENING_PLANS[definition.id] ?? [])
        expect(
          course.lines.some((line) => line.id === plan.line),
          plan.title,
        ).toBe(true)
    })
  }

  it('finds the same repertoire choices after a transposition', () => {
    const def = BUILT_IN_COURSES.find((definition) => definition.id === 'london')!
    const graph = courseGraph(compileCourse(def), load<{ games: ModelGame[] }>('london').games)
    const tail = ['e2e3', 'c7c5', 'c2c3', 'b8c6']
    const first = boardFrom(['d2d4', 'd7d5', 'c1f4', 'g8f6', ...tail])
    const second = boardFrom(['d2d4', 'g8f6', 'c1f4', 'd7d5', ...tail])
    expect(branchesFor(first.fen(), graph)).toContainEqual(expect.objectContaining({ uci: 'b1d2' }))
    expect(branchesFor(second.fen(), graph)).toEqual(branchesFor(first.fen(), graph))
  })
  it('opens named variations outside the prepared course moves', () => {
    const named = load<NamedCatalog>('named')
    const fen = new Chess().fen()
    expect(named.names.length).toBeGreaterThan(3000)
    expect(branchesFor(fen, new Map(), named)).toContainEqual(
      expect.objectContaining({ uci: 'g2g4', source: 'named', label: expect.any(String) }),
    )
  })
})

describe('training after the basics', () => {
  for (const { drill, title } of STRATEGY) {
    it(`presents a playable position for ${title}`, () => {
      const board = new Chess(drill.fen)
      expect(board.isGameOver()).toBe(false)
      if (drill.kind === 'move') for (const move of drill.line) expect(() => board.move(move)).not.toThrow()
      else expect(drill.options[drill.answer]).toBeDefined()
    })
  }
  it('brings personal positions back earlier after an assisted attempt', () => {
    const position: PersonalPosition = {
      id: 'test',
      fen: new Chess().fen(),
      title: '',
      explanation: '',
      best: 'e2e4',
      played: 'd4',
      skill: 'thinking',
      added: 0,
      due: 0,
      consecutive: 2,
    }
    expect(schedulePersonal(position, true, 0)).toMatchObject({ consecutive: 3, due: 7 * 86_400_000 })
    expect(schedulePersonal(position, false, 0)).toMatchObject({ consecutive: 0, due: 86_400_000 })
  })
})

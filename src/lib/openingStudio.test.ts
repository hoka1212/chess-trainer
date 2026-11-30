/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { OPENING_PLANS, MODEL_STOPS } from '../data/openingPlans'
import { BUILT_IN_COURSES } from '../data/courses'
import { openingPuzzleDrill, type OpeningPuzzle } from './openingTactics'
import {
  boardFrom,
  branchesFor,
  courseGraph,
  repertoireKey,
  type Continuations,
  type DatabasePosition,
  type ModelGame,
  type NamedCatalog,
} from './openingStudio'
import { compileCourse, positionKey, sideToColor } from './courses'
import { schedulePersonal, type PersonalPosition } from './personalPractice'
import { coveragePositions, coverageReplies } from './repertoireCoverage'
import { courseAgainst, guideNote, guideReplies, openingPrompt } from './openingGuide'

function load<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`../../public/opening-library/${name}.json`, import.meta.url), 'utf8'))
}

describe('opening practice extensions', () => {
  const catalogue = load<Record<string, OpeningPuzzle[]>>('tactics')
  it('ships a tactical pack for every course', () => {
    expect(Object.keys(catalogue).sort()).toEqual(BUILT_IN_COURSES.map(({ id }) => id).sort())
  })
  for (const course of BUILT_IN_COURSES) {
    it(`keeps ${course.id} tactics and opening prefixes legal`, () => {
      const pack = catalogue[course.id]
      expect(pack.length, course.id).toBeGreaterThan(0)
      expect(new Set(pack.map(({ fen }) => positionKey(fen))).size, course.id).toBe(pack.length)
      for (const puzzle of pack) {
        const board = new Chess(puzzle.fen)
        expect(board.turn(), puzzle.id).toBe(sideToColor(course.side))
        const drill = openingPuzzleDrill(puzzle)
        expect(drill.line.length, puzzle.id).toBeGreaterThan(0)
        const ply = (Number(puzzle.fen.split(' ')[5]) - 1) * 2 + (board.turn() === 'b' ? 1 : 0)
        expect(puzzle.opening?.length, puzzle.id).toBe(Math.min(18, ply))
        expect(() => boardFrom(puzzle.opening!), puzzle.id).not.toThrow()
        for (const san of drill.line) expect(() => board.move(san), `${puzzle.id} ${san}`).not.toThrow()
      }
    })
  }

  it('ranks legal replies and counts a saved answer after a transposition', () => {
    const course = compileCourse(BUILT_IN_COURSES.find(({ id }) => id === 'london')!)
    const moves = ['d2d4', 'd7d5', 'c1f4']
    const alternate = boardFrom(['d2d4', 'g8f6', 'c1f4', 'd7d5'])
    const saved = { [repertoireKey(course.id, alternate.fen())]: 'e2e3' }
    const data: DatabasePosition = {
      white: 50,
      black: 30,
      draws: 20,
      moves: [
        { uci: 'e7e6', san: 'e6', white: 1, black: 0, draws: 1 },
        { uci: 'c7c5', san: 'c5', white: 20, black: 10, draws: 5 },
        { uci: 'g8f6', san: 'Nf6', white: 24, black: 15, draws: 11 },
        { uci: 'f4f5', san: 'Bf5', white: 25, black: 20, draws: 15 },
      ],
    }
    const positions = coveragePositions(course, moves, saved, {})
    expect(positions[0].moves).toEqual(moves)
    expect(positions.length).toBeLessThanOrEqual(7)
    expect(new Set(positions.map(({ key }) => key)).size).toBe(positions.length)
    expect(positions.every((position) => boardFrom(position.moves).turn() === 'b')).toBe(true)
    expect(coverageReplies(course, positions[0], data, saved)).toEqual([
      { uci: 'g8f6', san: 'Nf6', count: 50, share: 0.5, covered: true },
      { uci: 'c7c5', san: 'c5', count: 35, share: 0.35, covered: false, important: true },
    ])
  })

  it('keeps dangerous early replies available without the game database', () => {
    const course = compileCourse(BUILT_IN_COURSES.find(({ id }) => id === 'london')!)
    const [position] = coveragePositions(course, [], {}, {})
    expect(position.moves).toEqual(['d2d4'])
    expect(guideReplies(course, boardFrom(position.moves))).toContain('e7e5')
    expect(coverageReplies(course, position, null, {})).toContainEqual(expect.objectContaining({ uci: 'e7e5', important: true, count: 0 }))
    expect(guideNote(course, boardFrom(['d2d4', 'e7e5']))?.reply).toBe('d4e5')
  })

  it('asks the learner to choose the first white move in a defence', () => {
    const course = compileCourse(BUILT_IN_COURSES.find(({ id }) => id === 'kings-indian')!)
    expect(courseAgainst(course)).toContain('d4')
    expect(openingPrompt(course, new Chess())).toContain('Первый ход за белыми')
    expect(guideNote(course, boardFrom(['d2d4']))?.reply).toBe('g8f6')
  })
})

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

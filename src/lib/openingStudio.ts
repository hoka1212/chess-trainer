import { Chess } from 'chess.js'
import { positionKey, type Course } from './courses'
import { createStore } from './storage'

export interface NamedCatalog {
  names: [string, string][]
  positions: Record<string, Record<string, [string, number]>>
}
export interface ModelGame {
  id: string
  white: string
  black: string
  year: number
  result: string
  anchor: number
  moves: string[]
}
export interface DatabaseMove {
  uci: string
  san: string
  white: number
  draws: number
  black: number
}
export interface DatabasePosition {
  white: number
  draws: number
  black: number
  moves: DatabaseMove[]
  opening?: { name: string; eco: string }
  topGames?: { id: string; white: { name: string }; black: { name: string }; year: number; winner: string | null }[]
}
export interface Branch {
  uci: string
  san: string
  comment?: string
  label?: string
  source: 'course' | 'named' | 'game'
}
export const toUci = (move: { from: string; to: string; promotion?: string }) =>
  move.from + move.to + (move.promotion ?? '')

export function boardFrom(moves: string[]) {
  const board = new Chess()
  for (const uci of moves) board.move(uci)
  return board
}

type Graph = Map<string, Map<string, Branch>>
function add(graph: Graph, before: string, branch: Branch) {
  const key = positionKey(before)
  const branches = graph.get(key) ?? new Map<string, Branch>()
  if (!branches.has(branch.uci) || branch.comment) branches.set(branch.uci, branch)
  graph.set(key, branches)
}
function addPath(graph: Graph, list: string[], source: Branch['source'], label?: string) {
  const board = new Chess()
  for (const uci of list) {
    const before = board.fen()
    const move = board.move(uci)
    add(graph, before, { uci, san: move.san, source, label })
  }
}
export function courseGraph(course: Course, games: ModelGame[]): Graph {
  const graph: Graph = new Map()
  for (const line of course.lines)
    for (const move of line.moves) {
      add(graph, move.fenBefore, {
        uci: toUci(move),
        san: move.san,
        source: 'course',
        label: line.name,
        comment: move.comment,
      })
    }
  for (const game of games) addPath(graph, game.moves, 'game')
  return graph
}
const file = (name: string) => import.meta.env.BASE_URL + 'opening-library/' + name + '.json'
let catalog: Promise<NamedCatalog> | undefined
export function loadNamed() {
  return (catalog ??= fetch(file('named'))
    .then(async (res) => {
      if (!res.ok) throw new Error('Каталог недоступен')
      return (await res.json()) as NamedCatalog
    })
    .catch((error) => {
      catalog = undefined
      throw error
    }))
}
export async function loadGames(courseId: string): Promise<ModelGame[]> {
  const response = await fetch(file(encodeURIComponent(courseId)))
  if (!response.ok) throw new Error('Подборка недоступна')
  const data = (await response.json()) as { games: ModelGame[] }
  return data.games
}
export function branchesFor(fen: string, curated: Graph, named?: NamedCatalog): Branch[] {
  const key = positionKey(fen)
  const branches = new Map(curated.get(key))
  for (const [uci, [san, index]] of Object.entries(named?.positions[key] ?? {})) {
    if (branches.has(uci)) continue
    const label = named?.names[index]?.join(' · ')
    branches.set(uci, { uci, san, label, source: 'named' })
  }
  return [...branches.values()]
}
export type Candidates = { uci: string; score: number }[]
export type Continuations = Record<string, [string, number][]>
export async function loadContinuations(courseId: string): Promise<Continuations> {
  const response = await fetch(file(encodeURIComponent(courseId) + '-more'))
  if (!response.ok) return {}
  return response.json()
}
export function courseStart(course: Course) {
  if (course.lines.length === 0) return []
  const starts: Record<string, [string, number]> = {
    london: ['d5-c5-e6', 3],
    'kings-indian': ['mar-del-plata', 8],
  }
  const sample = starts[course.id]
  const start = sample && course.lines.find((line) => line.id === sample[0])
  if (start) return start.moves.slice(0, sample[1]).map(toUci)
  const count = Math.min(...course.lines.map((l) => l.moves.length))
  let ply = 0
  while (ply < count - 1 && course.lines.every((l) => l.moves[ply].san === course.lines[0].moves[ply].san)) ply++
  return course.lines[0].moves.slice(0, ply).map(toUci)
}

const databaseCache = new Map<string, DatabasePosition>()
export async function lookupPosition(moves: string[], signal: AbortSignal): Promise<DatabasePosition> {
  const key = positionKey(boardFrom(moves).fen())
  const cached = databaseCache.get(key)
  if (cached) return cached
  const url = new URL('https://explorer.lichess.org/masters')
  url.search = new URLSearchParams({ play: moves.join(','), moves: '30', topGames: '5' }).toString()
  const response = await fetch(url, { signal })
  if (!response.ok)
    throw new Error(
      response.status === 429 ? 'База занята. Попробуйте через минуту.' : 'База партий сейчас недоступна.',
    )
  const data: DatabasePosition = await response.json()
  if (!Array.isArray(data.moves)) throw new Error('База партий вернула неполные данные.')
  if (databaseCache.size >= 250) databaseCache.delete(databaseCache.keys().next().value!)
  databaseCache.set(key, data)
  return data
}
export async function loadDatabaseGame(id: string, signal: AbortSignal): Promise<string[]> {
  if (!/^[a-zA-Z0-9]{8}$/.test(id)) throw new Error('Не удалось открыть партию.')
  const response = await fetch('https://explorer.lichess.org/masters/pgn/' + id, { signal })
  if (!response.ok) throw new Error('Запись партии недоступна.')
  const board = new Chess()
  board.loadPgn(await response.text())
  return board.history({ verbose: true }).map(toUci)
}

interface SavedOpening {
  courses: string[]
  moves: Record<string, string>
  positions: Record<string, string[]>
  last: { courseId: string; moves: string[] } | null
}
const empty: SavedOpening = { courses: [], moves: {}, positions: {}, last: null }
const validMove = (move: unknown) => typeof move === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)
export const openingStudioStore = createStore<SavedOpening>('opening-studio-v1', empty, (value) => {
  if (!value || typeof value !== 'object') return empty
  const saved = value as Partial<SavedOpening>
  return {
    courses: Array.isArray(saved.courses) ? saved.courses.filter((v) => typeof v === 'string').slice(0, 100) : [],
    moves: Object.fromEntries(
      Object.entries(saved.moves ?? {})
        .filter(([, move]) => validMove(move))
        .slice(0, 1000),
    ),
    positions: Object.fromEntries(
      Object.entries(saved.positions ?? {})
        .filter(
          ([key, path]) => saved.moves?.[key] && Array.isArray(path) && path.length <= 220 && path.every(validMove),
        )
        .slice(0, 1000),
    ),
    last: saved.last && typeof saved.last.courseId === 'string' && Array.isArray(saved.last.moves) ? saved.last : null,
  }
})
export const repertoireKey = (courseId: string, fen: string) => courseId + '/' + positionKey(fen)

import { positionKey, sideToColor, type Course } from './courses'
import { boardFrom, courseStart, repertoireKey, toUci, type DatabasePosition } from './openingStudio'

export interface CoveragePosition {
  key: string
  moves: string[]
}

export interface CoverageReply {
  uci: string
  san: string
  count: number
  share: number
  covered: boolean
}

const gameCount = (sample: Pick<DatabasePosition, 'white' | 'draws' | 'black'>) =>
  sample.white + sample.draws + sample.black

export function coveragePositions(
  course: Course,
  current: string[],
  repertoire: Record<string, string>,
  savedPositions: Record<string, string[]>,
): CoveragePosition[] {
  const side = sideToColor(course.side)
  const positions = new Map<string, CoveragePosition>()
  const add = (path: string[]) => {
    try {
      const board = boardFrom(path)
      if (board.turn() === side) {
        const saved = repertoire[repertoireKey(course.id, board.fen())]
        if (saved) {
          board.move(saved)
          path = [...path, saved]
        }
      }
      if (board.turn() === side || board.isGameOver()) return
      const key = positionKey(board.fen())
      if (!positions.has(key)) positions.set(key, { key, moves: path })
    } catch {
      // Ignore an invalid path in an imported backup.
    }
  }
  add(current)
  if (current.length) add(current.slice(0, -1))
  const seed = courseStart(course)
  add(seed)
  for (const [key, path] of Object.entries(savedPositions).reverse()) {
    if (!key.startsWith(course.id + '/')) continue
    add(path)
    if (positions.size >= 5) break
  }
  for (let offset = 0; offset < 8 && positions.size < 7; offset++) {
    for (const line of course.lines) {
      const end = seed.length + offset
      if (end < 2 || end >= line.moves.length || (line.trap && course.kind !== 'traps')) continue
      add(line.moves.slice(0, end).map(toUci))
      if (positions.size >= 7) break
    }
  }
  return [...positions.values()]
}

export function coverageReplies(
  course: Course,
  position: CoveragePosition,
  data: DatabasePosition,
  repertoire: Record<string, string>,
): CoverageReply[] {
  const total = gameCount(data)
  const side = sideToColor(course.side)
  if (!total) return []
  const board = boardFrom(position.moves)
  const legal = new Set(board.moves({ verbose: true }).map(toUci))
  const sorted = data.moves
    .filter((move) => legal.has(move.uci) && gameCount(move) > 0)
    .sort((a, b) => gameCount(b) - gameCount(a))
    .slice(0, 3)
  return sorted.flatMap((move) => {
    const count = gameCount(move)
    const share = count / total
    if (share < 0.03) return []
    board.move(move.uci)
    const saved = repertoire[repertoireKey(course.id, board.fen())]
    const covered = !!saved && board.moves({ verbose: true }).some((reply) => toUci(reply) === saved)
    const needsReply = !board.isGameOver() && board.turn() === side
    board.undo()
    return needsReply ? [{ uci: move.uci, san: move.san, count, share, covered }] : []
  })
}

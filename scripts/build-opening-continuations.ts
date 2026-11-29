// Run from the project root with npx tsx scripts/build-opening-continuations.ts.
import { Chess } from 'chess.js'
import { writeFile } from 'node:fs/promises'
import { BUILT_IN_COURSES } from '../src/data/courses'
import { moveToUci, Position } from '../src/engine/board'
import { Searcher } from '../src/engine/search'
import { compileCourse, positionKey } from '../src/lib/courses'

type Candidate = [string, number]
const searcher = new Searcher(new Position())
const cache = new Map<string, Candidate[]>()
function candidates(board: Chess): Candidate[] {
  const key = positionKey(board.fen())
  const stored = cache.get(key)
  if (stored) return stored
  searcher.pos = new Position(board.fen())
  const ranked = searcher.rootScores(3, 38)
  const result = ranked
    .filter((move) => move.score >= ranked[0].score - 160)
    .slice(0, 4)
    .map(({ move, score }): Candidate => [moveToUci(move), score])
  cache.set(key, result)
  return result
}

for (const def of BUILT_IN_COURSES) {
  const course = compileCourse(def)
  const tree: Record<string, Candidate[]> = {}
  function follow(board: Chess, depth: number, split: boolean) {
    if (depth <= 0 || board.isGameOver()) return
    const key = positionKey(board.fen())
    const moves = (tree[key] ??= candidates(board))
    for (const [i, [uci]] of moves.slice(0, split ? 3 : 1).entries()) {
      board.move(uci)
      follow(board, i === 0 ? depth - 1 : Math.min(3, depth - 1), false)
      board.undo()
    }
  }
  for (const line of course.lines) follow(new Chess(line.moves.at(-1)?.fenAfter), 8, true)
  await writeFile(`public/opening-library/${course.id}-more.json`, JSON.stringify(tree) + '\n')
  console.log(course.id, Object.keys(tree).length)
}

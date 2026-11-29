// Node 22.15+ with Zstandard support. Pass the Lichess CSV or CSV.ZST path.
import { Chess } from 'chess.js'
import { execFile } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { createZstdDecompress } from 'node:zlib'
import { promisify } from 'node:util'
import { BUILT_IN_COURSES } from '../src/data/courses'
import { positionKey } from '../src/lib/courses'
import type { OpeningPuzzle } from '../src/lib/openingTactics'

const patterns: Record<string, RegExp> = {
  italian: /^Italian_Game(?:_|$)/,
  london: /London_System/,
  'queens-gambit': /^Queens_Gambit(?:_|$)|^Slav_Defense(?:_|$)/,
  evans: /Evans_Gambit/,
  'two-knights-ng5': /^Italian_Game_Two_Knights_Defense$/,
  'scotch-gambit': /Scotch_Gambit/,
  danish: /^Danish_Gambit/,
  'kings-gambit': /^Kings_Gambit/,
  'smith-morra': /Smith-Morra_Gambit/,
  'blackmar-diemer': /^Blackmar-Diemer_Gambit/,
  scotch: /^Scotch_Game(?:_|$)/,
  'ruy-lopez': /^Ruy_Lopez(?:_|$)/,
  vienna: /^Vienna_Game(?:_|$)|Vienna_Gambit/,
  goring: /Goring_Gambit/,
  staunton: /^Dutch_Defense_.*Staunton_(?:Gambit|Attack)/,
  'caro-kann': /^Caro-Kann_Defense(?:_|$)/,
  scandinavian: /^Scandinavian_Defense(?:_|$)/,
  french: /^French_Defense(?:_|$)/,
  najdorf: /^Sicilian_Defense_.*Najdorf/,
  dragon: /^Sicilian_Defense_Dragon/,
  'accel-dragon': /^Sicilian_Defense_.*Accelerated_Dragon/,
  alekhine: /^Alekhine_Defense(?:_|$)/,
  pirc: /^Pirc_Defense(?:_|$)/,
  petrov: /^Petrovs_Defense(?:_|$)/,
  philidor: /^Philidor_Defense(?:_|$)/,
  'kings-indian': /^Kings_Indian_Defense(?:_|$)/,
  grunfeld: /^Grunfeld_Defense(?:_|$)/,
  nimzo: /^Nimzo-Indian_Defense(?:_|$)|^Queens_Indian_Defense(?:_|$)/,
  'qgd-black': /^Queens_Gambit_Declined(?:_|$)/,
  'slav-black': /^Slav_Defense(?:_|$)|^Semi-Slav_Defense(?:_|$)/,
  dutch: /^Dutch_Defense(?:_|$)/,
  stafford: /Stafford_Gambit/,
  from: /Froms_Gambit/,
  budapest: /Budapest_(?:Gambit|Defense)/,
  albin: /Albin_Countergambit/,
  volga: /^Benko_Gambit/,
  schliemann: /^Ruy_Lopez_.*(?:Schliemann_Defense|Jaenisch_Gambit)/,
  marshall: /^Ruy_Lopez_.*Marshall/,
  traxler: /^Italian_Game_Two_Knights_Defense$/,
  falkbeer: /Falkbeer_Countergambit/,
}

const source = process.argv[2]
if (!source) throw new Error('Pass a local Lichess puzzle database file.')
const allowSample = process.argv.includes('--sample')
const reader = createReadStream(source)
const stream = source.endsWith('.zst') ? reader.pipe(createZstdDecompress()) : reader
const lines = createInterface({ input: stream, crlfDelay: Infinity })
const captured = Object.fromEntries(BUILT_IN_COURSES.map(({ id }) => [id, new Map<number, Candidate[]>()]))
interface Candidate {
  id: string
  fen: string
  moves: string[]
  rating: number
  themes: string[]
  score: number
  gameId?: string
}
const bands = [950, 1200, 1450, 1700, 1950, 2200]
const narrow = ['two-knights-ng5', 'traxler']

const onLine = (row: string) => {
  const [id, fen, rawMoves, rawRating, , popularity, plays, rawThemes, gameUrl, rawTags] = row.split(',')
  const rating = Number(rawRating)
  if (!rawTags || Number(popularity) < 60 || Number(plays) < 3 || rating > 2320 || !/^[A-Za-z0-9]{5}$/.test(id)) return
  const tags = rawTags.split(' ')
  const themes = rawThemes.split(' ')
  const puzzleSide = fen.split(' ')[1] === 'w' ? 'black' : 'white'
  const matches = BUILT_IN_COURSES.filter(
    (course) =>
      course.side === puzzleSide &&
      (course.kind === 'traps'
        ? themes.includes('opening') &&
          (themes.includes('trappedPiece') || themes.includes('mateIn1') || themes.includes('mateIn2'))
        : tags.some((tag) => patterns[course.id]?.test(tag))),
  )
  if (!matches.length) return
  const band = bands.reduce((closest, next) => (Math.abs(next - rating) < Math.abs(closest - rating) ? next : closest))
  const moves = rawMoves.split(' ')
  if (moves.length < 2 || moves.length > 8) return
  const score =
    Number(popularity) * 2 +
    Math.min(35, Math.log2(Number(plays) + 1) * 3) +
    (themes.includes('opening') ? 52 : 0) -
    Math.abs(band - rating) * 0.23
  for (const { id: courseId } of matches) {
    const gameId = narrow.includes(courseId)
      ? /^https:\/\/lichess\.org\/(?:game\/)?([A-Za-z0-9]{8})(?:[/?#]|$)/.exec(gameUrl)?.[1]
      : undefined
    const bucket = captured[courseId].get(band) ?? []
    if (bucket.length >= 20 && score <= bucket.at(-1)!.score) continue
    bucket.push({ id, fen, moves, rating, themes, score, gameId })
    bucket.sort((a, b) => b.score - a.score)
    bucket.length = Math.min(20, bucket.length)
    captured[courseId].set(band, bucket)
  }
}

await new Promise<void>((resolve, reject) => {
  lines.on('line', onLine)
  lines.on('close', resolve)
  lines.on('error', (error: NodeJS.ErrnoException) => {
    if (allowSample && error.code === 'Z_BUF_ERROR') lines.close()
    else reject(error)
  })
  reader.on('error', reject)
})

// Lichess merges the sub-variations of the Two Knights under one tag.
// Verify that the underlying games actually reached the relevant positions.
const ids = [
  ...new Set(
    narrow.flatMap((id) =>
      [...captured[id].values()].flat().flatMap((puzzle) => (puzzle.gameId ? [puzzle.gameId] : [])),
    ),
  ),
]
const verifiedGames = new Map<string, Set<string>>()
if (ids.length) {
  const curl = promisify(execFile)
  const { stdout } = await curl(
    process.platform === 'win32' ? 'curl.exe' : 'curl',
    [
      '-fsS',
      '--max-time',
      '35',
      '-H',
      'Accept: application/x-ndjson',
      '-H',
      'Content-Type: text/plain',
      '--data-binary',
      ids.join(','),
      'https://lichess.org/api/games/export/_ids?moves=true',
    ],
    { maxBuffer: 4_000_000 },
  )
  for (const row of stdout.trim().split(/\r?\n/)) {
    if (!row) continue
    const game: { id: string; moves?: string } = JSON.parse(row)
    const board = new Chess()
    const positions = new Set<string>()
    for (const move of game.moves?.split(' ').slice(0, 10) ?? []) {
      board.move(move)
      positions.add(positionKey(board.fen()))
    }
    verifiedGames.set(game.id, positions)
  }
}
const reference = new Chess()
for (const move of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5']) reference.move(move)
const knightAttack = positionKey(reference.fen())
reference.move('Bc5')
const traxlerAttack = positionKey(reference.fen())

function toPuzzle(candidate: Candidate): OpeningPuzzle | undefined {
  try {
    const board = new Chess(candidate.fen)
    board.move(candidate.moves[0])
    const fen = board.fen()
    const remaining = candidate.moves.slice(1)
    if (remaining.length % 2 !== 1) return
    const line = remaining.map((move) => board.move(move).san)
    return { id: candidate.id, fen, line, rating: candidate.rating, themes: candidate.themes }
  } catch {
    return undefined
  }
}

const output: Record<string, OpeningPuzzle[]> = {}
for (const { id } of BUILT_IN_COURSES) {
  const used = new Set<string>()
  output[id] = [...captured[id].entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([, items]) => {
      const accepted: OpeningPuzzle[] = []
      for (const item of items) {
        if (
          narrow.includes(id) &&
          (!item.gameId || !verifiedGames.get(item.gameId)?.has(id === 'traxler' ? traxlerAttack : knightAttack))
        )
          continue
        const puzzle = toPuzzle(item)
        const position = puzzle?.fen.split(' ').slice(0, 4).join(' ')
        if (!puzzle || !position || used.has(position)) continue
        used.add(position)
        accepted.push(puzzle)
        if (accepted.length === 3) break
      }
      return accepted.sort((a, b) => a.rating - b.rating)
    })
  console.log(`${id}: ${output[id].length}`)
}
await writeFile('public/opening-library/tactics.json', JSON.stringify(output) + '\n')

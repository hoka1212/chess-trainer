// Run from the project root with npx tsx scripts/update-opening-library.ts.
import { Chess, type Move } from 'chess.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { BUILT_IN_COURSES } from '../src/data/courses'
import { compileCourse, positionKey } from '../src/lib/courses'

const curl = promisify(execFile)
const download = async (url: string) =>
  (
    await curl(process.platform === 'win32' ? 'curl.exe' : 'curl', ['-fsSL', '--max-time', '12', url], {
      maxBuffer: 4_000_000,
    })
  ).stdout
const uci = (m: Move) => m.from + m.to + (m.promotion ?? '')
const output = 'public/opening-library'
await mkdir(output, { recursive: true })
const sources = await Promise.all(
  'abcde'
    .split('')
    .map((letter) =>
      download('https://raw.githubusercontent.com/lichess-org/chess-openings/master/' + letter + '.tsv'),
    ),
)
const names = new Map<string, { name: string; eco: string; history: Move[] }>()
for (const source of sources)
  for (const row of source.trim().split(/\r?\n/).slice(1)) {
    const [eco, name, pgn] = row.split('\t')
    const game = new Chess()
    game.loadPgn(pgn)
    const history = game.history({ verbose: true })
    names.set(positionKey(history.at(-1)!.after), { name, eco, history })
  }
const catalog = [...names.values()]
const byPosition: Record<string, Record<string, [string, number]>> = {}
for (const [index, entry] of catalog.entries()) {
  for (const move of entry.history) {
    const choices = (byPosition[positionKey(move.before)] ??= {})
    choices[uci(move)] ??= [move.san, index]
  }
}
await writeFile(
  output + '/named.json',
  JSON.stringify({
    names: catalog.map(({ name, eco }) => [eco, name]),
    positions: byPosition,
  }) + '\n',
)

interface GameRef {
  id: string
  year: number
  white: { name: string }
  black: { name: string }
  winner: 'white' | 'black' | null
}
interface Game {
  id: string
  white: string
  black: string
  year: number
  result: string
  anchor: number
  moves: string[]
}
const featured: Record<string, string[]> = {
  italian: ['pianissimo-d6', 'two-knights-be7', 'hungarian-exd4'],
  london: ['d5-c5-e6', 'd5-c5-qb6', 'kid'],
  'kings-indian': ['mar-del-plata', 'bayonet', 'samisch'],
}
for (const def of BUILT_IN_COURSES) {
  const path = `${output}/${def.id}.json`
  let existing: Game[] = []
  try {
    existing = JSON.parse(await readFile(path, 'utf8')).games
  } catch {
    /* first run */
  }
  if (existing.length >= (featured[def.id] ? 3 : 2)) continue
  const course = compileCourse(def)
  const pick =
    featured[def.id] ??
    course.lines
      .filter((l) => !l.trap)
      .slice(0, 3)
      .map((l) => l.id)
  const candidates = (
    pick.length ? pick.map((id) => course.lines.find((l) => l.id === id)!) : course.lines.slice(0, 3)
  ).filter(Boolean)
  const games = [...existing]
  for (const line of candidates) {
    const us = def.side === 'white' ? 'w' : 'b'
    const start = Math.min(16, line.moves.length)
    const limits = [...new Set([start, Math.max(4, start - 4), Math.max(3, Math.floor(start / 2))])]
    for (const count of limits) {
      const prefix = line.moves.slice(0, count).map((m) => m.from + m.to + (m.promotion ?? ''))
      try {
        const url = new URL('https://explorer.lichess.org/masters')
        url.search = new URLSearchParams({ play: prefix.join(','), moves: '0', topGames: '8' }).toString()
        const sample: { topGames: GameRef[] } = JSON.parse(await download(url.href))
        const ref = sample.topGames.find((g) => !games.some((x) => x.id === g.id))
        if (!ref) continue
        const board = new Chess()
        board.loadPgn(await download('https://explorer.lichess.org/masters/pgn/' + ref.id))
        const history = board.history({ verbose: true })
        if (history.length < count + 8) continue
        const matching = history.findIndex((m) => positionKey(m.after) === positionKey(line.moves[count - 1].fenAfter))
        if (matching < 0) continue
        let anchor = Math.max(matching + 1, Math.min(22, history.length - 8))
        if (history[anchor]?.color !== us) anchor++
        games.push({
          id: ref.id,
          white: ref.white.name,
          black: ref.black.name,
          year: ref.year,
          result: ref.winner === 'white' ? '1–0' : ref.winner === 'black' ? '0–1' : '½–½',
          anchor,
          moves: history.map(uci),
        })
        break
      } catch (error) {
        if (String(error).includes('429')) {
          console.warn('Lichess rate limit reached. Re-run later to resume.')
          process.exit(1)
        }
        console.warn(def.id, String(error).slice(0, 200))
      }
    }
    if (games.length >= (featured[def.id] ? 3 : 2)) break
  }
  await writeFile(path, JSON.stringify({ games }) + '\n')
  console.log(def.id + ': ' + games.length)
}

import { compileCourse, type CourseDef } from './courses'
import { boardFrom } from './openingStudio'
import { endingStore } from './endgames'
import type { Store } from './storage'
import { ALL_STORES, BOARD_THEMES, botGameStore, botPrefsStore, coordStore, repertoireStore, settingsStore } from '../store'
import { PIECE_SETS } from './settings'
import { personalStore } from './personalPractice'

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const oneOf = (value: unknown, values: readonly unknown[]) => values.includes(value)
const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const uci = (value: unknown): value is string => typeof value === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value)
const skills = ['safety', 'king', 'tactics', 'opening', 'endgame', 'thinking']
const numbers = (row: Record<string, unknown>, fields: string[]) => fields.every((field) => finite(row[field]))
const progress = (row: Record<string, unknown>) => numbers(row, ['level', 'due', 'runs', 'perfectRuns', 'mistakes', 'last'])

function legalPath(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length > 300 || !value.every(uci)) return false
  try { boardFrom(value); return true } catch { return false }
}

function allRecords(value: unknown, predicate: (row: Record<string, unknown>) => boolean) {
  return record(value) && Object.values(value).every((row) => record(row) && predicate(row))
}

function validateSection(name: string, raw: unknown) {
  if (name === repertoireStore.key) {
    return Array.isArray(raw) && raw.length <= 100 && raw.every((course) => {
      if (!record(course) || typeof course.name !== 'string' || typeof course.id !== 'string' ||
        typeof course.summary !== 'string' || !oneOf(course.side, ['white', 'black']) ||
        !oneOf(course.kind, ['gambit', 'opening', 'traps']) || !oneOf(course.level, ['beginner', 'intermediate', 'advanced']) ||
        !Array.isArray(course.lines) || !course.lines.length || course.lines.length > 500 ||
        !course.lines.every((line) => record(line) && ['id', 'pgn', 'name'].every((field) => typeof line[field] === 'string'))) return false
      if (course.ideas !== undefined && (!Array.isArray(course.ideas) || !course.ideas.every((idea) => typeof idea === 'string'))) return false
      return compileCourse(course as unknown as CourseDef).errors.length === 0
    })
  }
  if (name === personalStore.key) {
    return Array.isArray(raw) && raw.length <= 250 && personalStore.normalizeBackup(raw).length === raw.length
  }
  if (name === botGameStore.key && raw === null) return true
  if (!record(raw)) return false
  if (name === settingsStore.key) {
    return (raw.boardTheme === undefined || (typeof raw.boardTheme === 'string' && Object.hasOwn(BOARD_THEMES, raw.boardTheme))) &&
      (raw.pieceSet === undefined || (typeof raw.pieceSet === 'string' && Object.hasOwn(PIECE_SETS, raw.pieceSet))) &&
      ['showNotation', 'animations', 'sound', 'showComments'].every((key) => raw[key] === undefined || typeof raw[key] === 'boolean') &&
      (raw.opponentDelay === undefined || (typeof raw.opponentDelay === 'number' && raw.opponentDelay >= 0 && raw.opponentDelay <= 5000))
  }
  if (name === botPrefsStore.key) {
    return (raw.level === undefined || oneOf(raw.level, [1, 2, 3, 4])) &&
      (raw.behaviour === undefined || oneOf(raw.behaviour, ['book', 'mixed', 'surprise'])) &&
      (raw.freeColor === undefined || oneOf(raw.freeColor, ['w', 'b', 'random'])) &&
      (raw.courseId == null || typeof raw.courseId === 'string')
  }
  if (name === botGameStore.key) {
    return finite(raw.id) && oneOf(raw.color, ['w', 'b']) && oneOf(raw.level, [1, 2, 3, 4]) &&
      oneOf(raw.behaviour, ['book', 'mixed', 'surprise']) && finite(raw.hints) &&
      (raw.courseId == null || typeof raw.courseId === 'string') &&
      Array.isArray(raw.moves) && raw.moves.every((move) => record(move) && uci(move.uci) && typeof move.san === 'string') &&
      legalPath(raw.moves.map((move) => (move as Record<string, unknown>).uci)) &&
      (raw.result == null || (record(raw.result) && oneOf(raw.result.winner, ['w', 'b', null]) && typeof raw.result.reason === 'string'))
  }
  if (name === coordStore.key) {
    const prefs = raw.prefs
    return (prefs === undefined || (record(prefs) && oneOf(prefs.mode, ['sprint', 'series']) &&
      oneOf(prefs.side, ['white', 'black', 'random']) && ['sprintSeconds', 'seriesLength', 'perSquareSeconds'].every((key) => finite(prefs[key])))) &&
      (raw.sessions === undefined || (Array.isArray(raw.sessions) && raw.sessions.every((entry) => record(entry) &&
        ['at', 'param', 'correct', 'wrong', 'avgMs'].every((key) => finite(entry[key]))))) &&
      (raw.best === undefined || (record(raw.best) && Object.values(raw.best).every(finite))) &&
      (raw.squares === undefined || allRecords(raw.squares, (row) => finite(row.ok) && finite(row.miss)))
  }
  const storeId = name.split('/').at(-1)
  if (storeId === 'opening-progress') return allRecords(raw, progress)
  if (storeId === 'bot-stats') return allRecords(raw, (row) => ['games', 'wins', 'draws', 'losses'].every((key) => finite(row[key])))
  if (storeId === 'activity') return allRecords(raw, (row) => numbers(row, ['coords', 'lines']) &&
    ['games', 'lessons', 'tactics', 'reviews'].every((key) => row[key] === undefined || finite(row[key])))
  if (storeId === 'opening-tactics-v1' || storeId === 'strategy-v1') {
    return Object.values(raw).every((value) => oneOf(value, ['independent', 'assisted', 'revealed']))
  }
  if (storeId === 'learning-v1') {
    const diagnostic = raw.diagnostic
    return (raw.drills === undefined || allRecords(raw.drills, (row) =>
      ['attempts', 'solved', 'independent', 'mistakes', 'lastAt', 'dueAt'].every((key) => row[key] === undefined || finite(row[key])) &&
      ['lastIndependentDay', 'lastRevealDay'].every((key) => row[key] === undefined || typeof row[key] === 'string'))) &&
      (raw.diagnosticAt === undefined || finite(raw.diagnosticAt)) &&
      (diagnostic === undefined || (record(diagnostic) && (diagnostic.focus === undefined || oneOf(diagnostic.focus, skills)) &&
        Array.isArray(diagnostic.positions) && diagnostic.positions.every((id) => typeof id === 'string'))) &&
      (raw.journal === undefined || (Array.isArray(raw.journal) && raw.journal.every((note) => record(note) &&
        numbers(note, ['id', 'at']) && typeof note.note === 'string' && oneOf(note.skill, skills))))
  }
  if (name === endingStore.key) {
    const active = raw.active
    return (raw.records === undefined || allRecords(raw.records, (row) => numbers(row, ['wins', 'independent']))) &&
      (active == null || (record(active) && numbers(active, ['id', 'hints']) && typeof active.reason === 'string' &&
        oneOf(active.result, ['win', 'draw', 'loss', null]) && !!endingStore.normalizeBackup(raw).active))
  }
  if (storeId === 'opening-studio-v1') {
    return (raw.courses === undefined || (Array.isArray(raw.courses) && raw.courses.every((id) => typeof id === 'string'))) &&
      (raw.moves === undefined || (record(raw.moves) && Object.values(raw.moves).every(uci))) &&
      (raw.positions === undefined || (record(raw.positions) && Object.values(raw.positions).every(legalPath))) &&
      (raw.recent === undefined || (record(raw.recent) && Object.values(raw.recent).every(legalPath))) &&
      (raw.reviews === undefined || allRecords(raw.reviews, (row) => record(row.progress) && progress(row.progress) && legalPath(row.path))) &&
      (raw.last == null || (record(raw.last) && typeof raw.last.courseId === 'string' && legalPath(raw.last.moves)))
  }
  return true
}

interface BackupEntry {
  store: Store<unknown>
  value: unknown
  serialized: string
}

export function prepareBackup(raw: unknown): BackupEntry[] {
  if (!record(raw) || raw.app !== 'chess-trainer' || raw.version !== 1 || !record(raw.data)) {
    throw new Error('Нужна резервная копия Chessboard версии 1.')
  }
  const data = raw.data
  const entries = (ALL_STORES as Store<unknown>[]).filter((store) => Object.hasOwn(data, store.key)).map((store) => {
    const section = data[store.key]
    if (!validateSection(store.key, section)) throw new Error(`Несовместимые данные в разделе «${store.key.split('/').at(-1)}».`)
    const value = store.normalizeBackup(section)
    return { store, value, serialized: JSON.stringify(value) }
  })
  if (!entries.length) throw new Error('В копии нет данных Chessboard.')
  return entries
}

export function applyBackup(entries: BackupEntry[], storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  const previous = entries.map(({ store }) => storage.getItem(store.key))
  let applied = 0
  try {
    for (const entry of entries) {
      storage.setItem(entry.store.key, entry.serialized)
      applied++
    }
  } catch {
    for (let i = applied - 1; i >= 0; i--) {
      const key = entries[i].store.key
      const value = previous[i]
      if (value === null) storage.removeItem(key)
      else storage.setItem(key, value)
    }
    throw new Error('Хранилище браузера не приняло копию. Проверьте свободное место и разрешение сохранять данные.')
  }
  for (const { store, value } of entries) store.acceptBackup(value)
}

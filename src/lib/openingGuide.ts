import { Chess, type Move, type Square } from 'chess.js'
import { askBot } from '../engine/client'
import { sideToColor, positionKey, type Course } from './courses'
import { boardFrom, toUci, type Branch, type Candidates } from './openingStudio'
import { ruSan } from './pgn'

interface GuideNote {
  text: string
  reply?: string
  danger?: boolean
}

const NOTES: Record<string, [string, GuideNote][]> = {
  london: [
    ['', { text: 'Пешка d4 занимает центр и открывает диагональ слону c1. В этом курсе будем выводить его на f4, когда позиция позволяет.', reply: 'd2d4' }],
    ['d2d4', { text: 'Белые заняли центр. Выберите ответ чёрных и посмотрите, что он меняет в расстановке.' }],
    ['d2d4 d7d5', { text: 'Пешки d4 и d5 остановили друг друга. Выведите слона на f4 до того, как пешка e3 закроет ему диагональ.', reply: 'c1f4' }],
    ['d2d4 g8f6', { text: 'Конь чёрных контролирует e4. Слон может выйти на f4, пока белые ещё свободны в выборе пешечной расстановки.', reply: 'c1f4' }],
    ['d2d4 e7e5', { text: 'Это гамбит Энглунда. Пешка e5 атакует d4. После взятия следите за угрозами по открывшимся линиям, прежде чем расставлять фигуры по схеме.', reply: 'd4e5', danger: true }],
    ['d2d4 f7f5', { text: 'Чёрные сразу контролируют e4 и ослабляют диагональ к своему королю. Развейте слона и учитывайте возможное давление на королевском фланге.', reply: 'c1f4' }],
    ['d2d4 d7d5 c1f4', { text: 'Слон уже развит. Обычно белые укрепляют d4 ходом e3. Ход чёрных …c5 сразу ставит пешечный центр под давление.' }],
    ['d2d4 d7d5 c1f4 c7c5', { text: 'Пешка c5 атакует d4. Ход e3 укрепляет d4 и открывает белопольного слона. Следите за возможным …Кc6 и вторым ударом по центру.', reply: 'e2e3', danger: true }],
    ['d2d4 d7d5 c1f4 g8f6', { text: 'Чёрные развили коня и держат e4. Ход e3 укрепляет d4, пока слон уже снаружи пешечной цепи.', reply: 'e2e3' }],
    ['d2d4 d7d5 c1f4 e7e6', { text: 'Чёрные укрепили d5 и открыли слона f8. Ответ e3 готовит развитие белопольного слона и поддерживает центр.', reply: 'e2e3' }],
  ],
  'kings-indian': [
    ['', { text: 'Вы играете за чёрных. Староиндийская защита рассчитана на пешечный центр белых после 1.d4. Сыграйте ход белых, чтобы выбрать ветку.' }],
    ['d2d4', { text: 'Белые заняли d4. Конь f6 контролирует e4 и оставляет чёрным возможность построить фианкетто.', reply: 'g8f6' }],
    ['d2d4 g8f6', { text: 'Посмотрите, строят ли белые широкий центр ходом c4 или выбрали другую систему. Цель чёрных — понять, по какой пешке можно будет ударить.' }],
    ['d2d4 g8f6 c2c4', { text: 'Белые контролируют центр пешками c4 и d4. Ход …g6 освобождает g7 для слона, который будет давить по длинной диагонали.', reply: 'g7g6' }],
    ['d2d4 g8f6 c2c4 g7g6 b1c3', { text: 'Конь c3 поддерживает e4. Слон g7 усиливает давление по диагонали h8–a1, а чёрные готовятся укрыть короля.', reply: 'f8g7' }],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4', { text: 'У белых широкий центр. Ход …d6 контролирует e5 и готовит подрыв …e5 или …c5 в зависимости от дальнейшей расстановки.', reply: 'd7d6' }],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6', { text: 'Смотрите, как белые укрепляют центр. После Кf3 и Сe2 чёрные обычно быстро рокируют. Ранний f3 поддерживает e4 и часто означает более острый план белых.' }],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3', { text: 'Конь белых вышел на f3. Короткая рокировка прячет чёрного короля и соединяет подготовку развития с будущим подрывом пешечного центра.', reply: 'e8g8' }],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 f2f3', { text: 'Это идея системы Земиша. Пешка f3 поддерживает e4. Чёрным важно завершить развитие и выбрать подрыв по позиции.', reply: 'e8g8', danger: true }],
  ],
  'caro-kann': [
    ['', { text: 'Вы играете за чёрных. Защиту Каро — Канн начинаем после 1.e4: сначала готовим удар по центру ходом …c6.' }],
    ['e2e4', { text: 'Белые заняли e4. Ход …c6 готовит …d5: если белые возьмут пешку, чёрные смогут восстановить пешку в центре.', reply: 'c7c6' }],
    ['e2e4 c7c6 d2d4', { text: 'Белые построили центр из двух пешек. Пешка d5 сразу нападает на e4 и заставляет белых определить пешечную структуру.', reply: 'd7d5' }],
    ['e2e4 c7c6 d2d4 d7d5 e4e5', { text: 'Белые закрепили пространство ходом e5. Развейте слона на f5, пока …e6 не закрыло диагональ c8–h3.', reply: 'c8f5' }],
    ['e2e4 c7c6 d2d4 d7d5 e4d5', { text: 'В разменном варианте пешка c6 возвращает пешку на d5. План зависит от того, оставят ли белые центр спокойным или сыграют c4.', reply: 'c6d5' }],
    ['e2e4 c7c6 d2d4 d7d5 b1c3', { text: 'Конь защищает e4. Размен на e4 вынуждает коня раскрыть свои намерения, а чёрные могут развить белопольного слона.', reply: 'd5e4' }],
  ],
}

const notesByPosition = new Map<string, GuideNote>()
for (const [id, notes] of Object.entries(NOTES)) {
  for (const [moves, note] of notes) {
    const board = boardFrom(moves ? moves.split(' ') : [])
    if (note.reply) {
      board.move(note.reply)
      board.undo()
    }
    notesByPosition.set(id + '/' + positionKey(board.fen()), note)
  }
}

export function guideNote(course: Course, board: Chess) {
  return notesByPosition.get(course.id + '/' + positionKey(board.fen()))
}

export function guideReplies(course: Course, board: Chess) {
  return board.moves({ verbose: true }).filter((move) => {
    board.move(toUci(move))
    const note = guideNote(course, board)
    board.undo()
    return note?.danger
  }).map(toUci)
}

const PIECES = { p: 'пешки', n: 'коня', b: 'слона', r: 'ладьи', q: 'ферзя', k: 'короля' } as const
export function moveConsequence(board: Chess, move: Move): string {
  if (move.san.endsWith('#')) return `${ruSan(move.san)} ставит мат.`
  if (move.san.endsWith('+')) return `${ruSan(move.san)} даёт шах. Теперь ответ должен защитить короля.`
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 'Рокировка меняет положение короля и ладьи. Проверьте открытые линии возле короля.'
  if (move.captured) return `На ${move.to} взята фигура. Проверьте, возможно ли ответное взятие.`
  if (move.promotion) return `Пешка превращается на поле ${move.to}.`
  const central = ['d4', 'e4', 'd5', 'e5'].filter((square) => {
    const attackers = board.attackers(square as Square, move.color)
    return attackers.includes(move.to)
  })
  return central.length
    ? `После хода ${PIECES[move.piece]} с ${move.from} на ${move.to} эта фигура контролирует ${central.join(', ')}.`
    : `После хода ${PIECES[move.piece]} с ${move.from} на ${move.to} проверьте, какие поля и линии открылись.`
}

export function openingThreat(board: Chess, last: Move) {
  if (board.isGameOver()) return undefined
  if (board.inCheck()) return 'Король под шахом. Сначала найдите защиту.'
  const attacked = board.board().flat().filter((piece) => piece?.color === board.turn() &&
    board.attackers(piece.square, last.color).includes(last.to))
  if (!attacked.length) return undefined
  return `С ${last.to} под ударом ${attacked.map((piece) => piece!.square).join(', ')}. Проверьте защиту и возможное взятие.`
}

export function openingCandidates(course: Course, board: Chess, local: Branch[]) {
  const authored = local.filter((move) => move.source === 'course')
  const uci = guideNote(course, board)?.reply
  if (!uci || authored.some((move) => move.uci === uci)) return authored
  const legal = board.moves({ verbose: true }).find((move) => toUci(move) === uci)
  return legal ? [{ uci, san: legal.san, source: 'course' as const }, ...authored] : authored
}

export function courseAgainst(course: Course) {
  if (course.side === 'white') return []
  return [...new Set(course.lines.map((line) => line.moves[0]?.san).filter(Boolean))]
}

export function openingPrompt(course: Course, board: Chess) {
  const player = sideToColor(course.side)
  if (board.isGameOver()) return 'Партия завершена. Вернитесь на один ход, чтобы разобрать другой ответ.'
  if (board.turn() === player) return board.inCheck() ? 'Ваш ход. Защитите короля от шаха.' : 'Ваш ход. Выберите продолжение или сыграйте его на доске.'
  return !board.history().length && player === 'b'
    ? 'Первый ход за белыми. Выберите, что сыграет соперник.'
    : 'Ход соперника. Выберите его ответ, чтобы увидеть свою следующую задачу.'
}

interface CalculatedLine {
  candidates: Candidates
  reply: string | null
}
const calculations = new Map<string, Promise<CalculatedLine>>()

export function calculateOpening(fen: string): Promise<CalculatedLine> {
  const key = positionKey(fen)
  const cached = calculations.get(key)
  if (cached) return cached
  const run = (async () => {
    const board = new Chess(fen)
    if (board.isGameOver()) return { candidates: [], reply: null }
    const result = await askBot({ kind: 'candidates', startFen: fen, moves: [], timeMs: 450 })
    const legal = new Set(board.moves({ verbose: true }).map(toUci))
    const candidates = (result.candidates ?? []).filter((move) => legal.has(move.uci)).slice(0, 3)
    if (!candidates.length) throw new Error('Движок не вернул ход.')
    board.move(candidates[0].uci)
    if (board.isGameOver()) return { candidates, reply: null }
    const opponent = await askBot({ kind: 'best', startFen: board.fen(), moves: [], timeMs: 250 })
    const reply = board.moves({ verbose: true }).find((move) => toUci(move) === opponent.move)
    return { candidates, reply: reply ? ruSan(reply.san) : null }
  })().catch((error) => {
    calculations.delete(key)
    throw error
  })
  if (calculations.size >= 100) calculations.delete(calculations.keys().next().value!)
  calculations.set(key, run)
  return run
}

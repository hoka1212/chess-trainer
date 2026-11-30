import { BookmarkCheck, ChevronRight, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Course } from '../lib/courses'
import { guideReplies, openingCandidates } from '../lib/openingGuide'
import { boardFrom, branchesFor, courseGraph, lookupPosition, openingStudioStore, repertoireKey, toUci, type DatabasePosition } from '../lib/openingStudio'
import { moveLabel } from '../lib/pgn'
import { coveragePositions, coverageReplies } from '../lib/repertoireCoverage'
import { isDue } from '../lib/srs'
import { useStore } from '../lib/storage'
import { ChessBoard } from './ChessBoard'

const percentage = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 })

export function RepertoireCoverage({
  course,
  path,
  onOpen,
  onTrain,
}: {
  course: Course
  path: string[]
  onOpen: (moves: string[]) => void
  onTrain: (moves: string[]) => void
}) {
  const saved = useStore(openingStudioStore)
  const positions = useMemo(
    () => coveragePositions(course, path, saved.moves, saved.positions),
    [course, path, saved.moves, saved.positions],
  )
  const [approved, setApproved] = useState(!course.custom)
  const [attempt, setAttempt] = useState(0)
  const [samples, setSamples] = useState<Record<string, DatabasePosition | null>>({})
  const [onlyGaps, setOnlyGaps] = useState(false)

  useEffect(() => {
    if (!approved || !positions.length) return
    const cancel = new AbortController()
    const scan = async () => {
      for (const position of positions) {
        if (cancel.signal.aborted) return
        const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(6500)])
        const result = await lookupPosition(position.moves, signal).catch(() => null)
        if (cancel.signal.aborted) return
        setSamples((state) => ({ ...state, [position.key]: result }))
      }
    }
    void scan()
    return () => cancel.abort()
  }, [approved, positions, attempt])

  const groups = positions.map((position) => {
    const data = samples[position.key]
    const replies = coverageReplies(course, position, data ?? null, saved.moves)
    return { position, data, replies }
  })
  const checked = groups.filter(({ data }) => data !== undefined).length
  const unavailable = groups.filter(({ data }) => data === null).length
  const total = groups.reduce((sum, { replies }) => sum + replies.length, 0)
  const gaps = groups.reduce((sum, { replies }) => sum + replies.filter((reply) => !reply.covered).length, 0)

  return (
    <section className="work-panel coverage-panel" aria-labelledby="coverage-title">
      <div className="work-panel-header">
        <div>
          <h2 id="coverage-title">Карта репертуара</h2>
          <p>
            До семи позиций и трёх частых ответов на каждую по базе мастеров Lichess (от 3%).
            Важные редкие отклонения отмечены отдельно. Статус подготовки зависит от вашего сохранённого ответа.
          </p>
        </div>
        <BookmarkCheck size={24} aria-hidden="true" />
      </div>
      <VariationTree key={`${course.id}/${path.join(',')}`} course={course} path={path} onOpen={onOpen} onTrain={onTrain} />
      {!positions.length && <p className="work-tip">Перейдите к позиции, где сопернику предстоит сделать ход.</p>}
      {!approved && !!positions.length && (
        <div className="work-toolbar">
          <button className="work-button" onClick={() => setApproved(true)}>
            Проверить по базе мастеров
          </button>
        </div>
      )}
      {approved && !!positions.length && (
        <>
          <div className="coverage-status" role="status">
            <span>
              Проверено: {checked - unavailable} из {positions.length}
            </span>
            {!!total && (
              <strong>
                Без ответа: {gaps} из {total}
              </strong>
            )}
            {checked < positions.length && <span>Проверяем…</span>}
          </div>
          <div className="work-toolbar small">
            <label className="coverage-filter">
              <input type="checkbox" checked={onlyGaps} onChange={(event) => setOnlyGaps(event.target.checked)} />{' '}
              Только пробелы
            </label>
            {unavailable > 0 && (
              <button
                className="work-button small outline"
                onClick={() => {
                  setSamples((state) => Object.fromEntries(Object.entries(state).filter(([, value]) => value)))
                  setAttempt((value) => value + 1)
                }}
              >
                <RotateCcw size={15} /> Повторить запрос
              </button>
            )}
          </div>
          {!!unavailable && (
            <p className="work-muted">База не ответила по {unavailable} поз. Эти позиции не включены в подсчёт.</p>
          )}
          {!gaps && onlyGaps && total > 0 && <p className="work-tip">На проверенные частые ходы у вас есть ответы.</p>}
          {checked === positions.length && !total && !unavailable && (
            <p className="work-tip">В базе мастеров нет достаточно частых ответов для этой выборки.</p>
          )}
          <div className="coverage-map">
            {groups.map(({ position, replies }) => {
              const shown = onlyGaps ? replies.filter((reply) => !reply.covered) : replies
              if (!shown.length) return null
              const line = boardFrom(position.moves).history().map((san, ply) => moveLabel(ply, san))
              const last = line.at(-1)
              const leadIn = line.length > 8 ? [...line.slice(0, 2), '…', ...line.slice(-5)] : line
              return (
                <article className="coverage-node" key={position.key}>
                  <h3>{last ? `После ${last}` : 'Начальная позиция'}</h3>
                  {leadIn.length > 1 && <p className="work-muted coverage-line">{leadIn.join(' ')}</p>}
                  {shown.map((reply) => {
                    const next = [...position.moves, reply.uci]
                    const review = saved.reviews[repertoireKey(course.id, boardFrom(next).fen())]?.progress
                    return (
                      <div className="coverage-reply" key={reply.uci}>
                        <div>
                          <strong>{moveLabel(position.moves.length, reply.san)}</strong>
                          <small>
                            {reply.important && 'Важное отклонение · '}
                            {reply.count > 0 ? `${percentage.format(reply.share)} · ${reply.count.toLocaleString('ru-RU')} партий` : 'Частота не указана'}
                          </small>
                          <span className="coverage-meter" aria-hidden="true">
                            <i style={{ width: `${reply.share * 100}%` }} />
                          </span>
                        </div>
                        <span className={`coverage-mark ${reply.covered ? 'covered' : ''}`}>
                          {reply.covered
                            ? isDue(review) ? 'К повторению' : 'Ответ сохранён'
                            : 'Ответ не записан'}
                        </span>
                        <div className="coverage-actions">
                          <button className="work-button small outline" onClick={() => onOpen(next)}>
                            Выбрать ответ <ChevronRight size={15} />
                          </button>
                          <button className="work-link" onClick={() => onTrain(next)}>
                            Тренировать
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </article>
              )
            })}
          </div>
          <a className="work-source" href="https://lichess.org/analysis#explorer" target="_blank" rel="noreferrer">
            Частоты по партиям мастеров Lichess
          </a>
        </>
      )}
    </section>
  )
}

function VariationTree({ course, path, onOpen, onTrain }: Parameters<typeof RepertoireCoverage>[0]) {
  const saved = useStore(openingStudioStore)
  const [line, setLine] = useState(path)
  const [showAll, setShowAll] = useState(false)
  const graph = useMemo(() => courseGraph(course, []), [course])
  const board = useMemo(() => boardFrom(line), [line])
  const key = repertoireKey(course.id, board.fen())
  const history = board.history()
  const ownTurn = board.turn() === course.side[0]
  const legal = board.moves({ verbose: true })
  const important = new Set(guideReplies(course, board))
  const planned = new Set(openingCandidates(course, board, branchesFor(board.fen(), graph)).map(({ uci }) => uci))
  const preferred = legal.filter((move) => planned.has(toUci(move)) || important.has(toUci(move)) || saved.moves[key] === toUci(move))
  const choices = showAll || preferred.length === 0 ? [...preferred, ...legal.filter((move) => !preferred.includes(move))] : preferred
  const review = saved.reviews[key]?.progress
  const select = (moves: string[]) => {
    setLine(moves)
    setShowAll(false)
  }
  return (
    <section className="coverage-node variation-tree" aria-labelledby="variation-tree-title">
      <h3 id="variation-tree-title">Дерево ходов</h3>
      <div className="variation-tree-content">
        <ChessBoard id="variation-preview" fen={board.fen()} orientation={course.side} lastMove={board.history({ verbose: true }).at(-1)} />
        <div className="variation-tree-controls">
          <nav className="variation-plys" aria-label="Ходы выбранной ветки">
            <button className="work-button small outline" aria-current={!line.length ? 'step' : undefined} onClick={() => select([])}>Старт</button>
            {history.map((san, index) => (
              <button className="work-button small outline" key={index} aria-current={index === line.length - 1 ? 'step' : undefined} onClick={() => select(line.slice(0, index + 1))}>
                {moveLabel(index, san)}
              </button>
            ))}
          </nav>
          <p className="work-muted">{choices.length ? (ownTurn ? 'Ваши продолжения' : 'Ответы соперника') : 'Партия окончена'}</p>
          {ownTurn && !board.isGameOver() && <p className="work-tip">{
            isDue(review) ? 'Позиция к повторению' : saved.moves[key] ? 'Ваш ответ сохранён' : review ? 'Позиция изучена' : 'Ваш ответ пока не сохранён'
          }</p>}
          <div className="variation-plys">
            {choices.map((move) => {
              const uci = toUci(move)
              const label = saved.moves[key] === uci ? 'Мой ход' : important.has(uci) ? 'Важное отклонение' : planned.has(uci) ? 'Ветка курса' : ''
              return (
                <button className="work-button small outline" key={uci} onClick={() => select([...line, uci])}>
                  {moveLabel(line.length, move.san)}{label && <small>{label}</small>}
                </button>
              )
            })}
          </div>
          {!!preferred.length && preferred.length < legal.length && (
            <button className="work-link" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Свернуть остальные ходы' : `Все ходы (${legal.length})`}
            </button>
          )}
          <div className="work-toolbar small">
            <button className="work-button small" onClick={() => onOpen(line)}>Открыть на доске</button>
            <button className="work-button small outline" disabled={board.isGameOver()} onClick={() => onTrain(line)}>Тренировать эту позицию</button>
          </div>
        </div>
      </div>
    </section>
  )
}

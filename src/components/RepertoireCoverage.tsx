import { BookmarkCheck, ChevronRight, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Course } from '../lib/courses'
import { boardFrom, lookupPosition, openingStudioStore, type DatabasePosition } from '../lib/openingStudio'
import { moveLabel } from '../lib/pgn'
import { coveragePositions, coverageReplies } from '../lib/repertoireCoverage'
import { useStore } from '../lib/storage'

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
  const [onlyGaps, setOnlyGaps] = useState(true)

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
    const replies = data ? coverageReplies(course, position, data, saved.moves) : []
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
          <h2 id="coverage-title">Пробелы в репертуаре</h2>
          <p>
            До трёх самых частых ответов соперника в каждой проверенной позиции. Ответ считается подготовленным, когда
            вы сохранили свой ход.
          </p>
        </div>
        <BookmarkCheck size={24} aria-hidden="true" />
      </div>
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
                    return (
                      <div className="coverage-reply" key={reply.uci}>
                        <div>
                          <strong>{moveLabel(position.moves.length, reply.san)}</strong>
                          <small>
                            {percentage.format(reply.share)} · {reply.count.toLocaleString('ru-RU')} партий
                          </small>
                          <span className="coverage-meter" aria-hidden="true">
                            <i style={{ width: `${reply.share * 100}%` }} />
                          </span>
                        </div>
                        <span className={`coverage-mark ${reply.covered ? 'covered' : ''}`}>
                          {reply.covered ? 'Ответ сохранён' : 'Нет ответа'}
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

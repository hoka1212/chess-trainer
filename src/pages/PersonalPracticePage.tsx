import { Chess } from 'chess.js'
import { ArrowLeft, Bookmark, CalendarClock, Check, RotateCcw, ScanSearch } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ChessBoard, type BoardMove } from '../components/ChessBoard'
import { MotionTitle } from '../components/MotionTitle'
import { ConfirmButton } from '../components/ui'
import { LESSONS } from '../data/academy'
import { personalStore, schedulePersonal, type PersonalPosition } from '../lib/personalPractice'
import { ruSan } from '../lib/pgn'
import { useStore } from '../lib/storage'
import { logActivity } from '../store'

export function PersonalPracticePage() {
  const positions = useStore(personalStore)
  const [now] = useState(Date.now)
  const due = positions.filter((item) => item.due <= now)
  const [params, setParams] = useSearchParams()
  const requested = params.get('position')
  const selected = positions.find((item) => item.id === requested) ?? due[0] ?? positions[0]
  return (
    <div className="work-page">
      <Link className="work-back" to="/practice">
        <ArrowLeft size={16} /> Практика
      </Link>
      <header className="work-heading">
        <div>
          <MotionTitle>Задачи из моих партий</MotionTitle>
          <p>Вернитесь к своим решениям и проверьте, изменился ли ваш выбор.</p>
        </div>
        <Link className="work-button outline" to="/review">
          <ScanSearch size={18} /> Разобрать партию
        </Link>
      </header>
      {selected ? (
        <>
          <div className="work-panel personal-list">
            <h2>{due.length ? `К повторению: ${due.length}` : 'На сегодня всё повторено'}</h2>
            <div className="model-select">
              {[...positions]
                .sort((a, b) => a.due - b.due)
                .map((item, index) => (
                  <button
                    key={item.id}
                    className={selected.id === item.id ? 'active' : ''}
                    onClick={() => setParams({ position: item.id }, { replace: true })}
                  >
                    <strong>{item.title}</strong>
                    <span>
                      {index + 1} ·{' '}
                      {item.due <= now ? 'Пора повторить' : new Date(item.due).toLocaleDateString('ru-RU')}
                    </span>
                  </button>
                ))}
            </div>
          </div>
          <PersonalExercise
            key={selected.id}
            position={selected}
            onOpenNext={() => {
              const next =
                due.find((item) => item.id !== selected.id) ?? positions.find((item) => item.id !== selected.id)
              if (next) setParams({ position: next.id }, { replace: true })
            }}
            hasNext={positions.length > 1}
            onSelect={() => {
              if (requested !== selected.id) setParams({ position: selected.id }, { replace: true })
            }}
          />
        </>
      ) : (
        <section className="work-panel work-empty">
          <Bookmark size={32} />
          <h2>Здесь появятся ваши позиции</h2>
          <p>Откройте партию в разделе «Разбор», нажмите «Сохранить как задачу» у нужного момента и вернитесь сюда.</p>
          <Link className="work-button" to="/review">
            Открыть разбор
          </Link>
        </section>
      )}
    </div>
  )
}

function PersonalExercise({
  position,
  onOpenNext,
  onSelect,
  hasNext,
}: {
  position: PersonalPosition
  onOpenNext: () => void
  onSelect: () => void
  hasNext: boolean
}) {
  const board = useMemo(() => new Chess(position.fen), [position.fen])
  const reference = useMemo(() => new Chess(position.fen).move(position.best), [position.fen, position.best])
  const [attempt, setAttempt] = useState<{ san: string; fen: string }>()
  const [seen, setSeen] = useState(false)
  const [recorded, setRecorded] = useState(false)
  const onMove = (input: BoardMove) => {
    if (seen) return false
    try {
      const trial = new Chess(position.fen)
      const move = trial.move(input)
      setAttempt({ san: move.san, fen: trial.fen() })
      onSelect()
      return true
    } catch {
      return false
    }
  }
  return (
    <div className="work-split opening-split">
      <section className="work-board">
        <div className="work-board-top">
          <span className={`turn-piece ${board.turn() === 'b' ? 'black' : ''}`} />
          {board.turn() === 'w' ? 'Ход белых' : 'Ход чёрных'}
        </div>
        <ChessBoard
          id="personal-practice-board"
          fen={seen ? position.fen : (attempt?.fen ?? position.fen)}
          interactive={!seen && !attempt}
          orientation={board.turn() === 'w' ? 'white' : 'black'}
          onMove={onMove}
          showNotation
          arrows={seen ? [{ startSquare: reference.from, endSquare: reference.to, color: '#daaa6e' }] : []}
        />
      </section>
      <section className="work-panel plan-card">
        <h2>Как бы вы сыграли сейчас?</h2>
        <p>Назовите угрозу соперника, выберите ответ и сделайте его на доске.</p>
        {attempt && <p className="work-tip">Ваш ход — {ruSan(attempt.san)}.</p>}
        {seen && (
          <div className="work-tip">
            <h3>Рекомендация разбора — {ruSan(reference.san)}</h3>
            <p>
              В партии вы сыграли {ruSan(position.played)}. {position.explanation}
            </p>
          </div>
        )}
        <div className="work-toolbar">
          {!seen && (
            <button
              className="work-button"
              onClick={() => {
                onSelect()
                const independent = attempt?.san === reference.san
                if (!recorded) {
                  personalStore.set((items) =>
                    items.map((item) => (item.id === position.id ? schedulePersonal(item, independent) : item)),
                  )
                  if (attempt) logActivity('tactics')
                  setRecorded(true)
                }
                setSeen(true)
              }}
            >
              {attempt ? 'Сравнить ходы' : 'Показать разбор'}
            </button>
          )}
          {(seen || attempt) && (
            <button
              className="work-button outline"
              onClick={() => {
                setSeen(false)
                setAttempt(undefined)
              }}
            >
              <RotateCcw size={16} /> С начала
            </button>
          )}
          {seen && hasNext && (
            <button className="work-button outline" onClick={onOpenNext}>
              Следующая задача
            </button>
          )}
        </div>
        {recorded && (
          <p className="work-muted" role="status">
            <CalendarClock size={15} /> Повторение назначено
          </p>
        )}
        {seen && attempt?.san === reference.san && (
          <p className="work-muted">
            <Check size={16} /> Совпало с рекомендацией
          </p>
        )}
        {seen && LESSONS.some((lesson) => lesson.skill === position.skill) && (
          <Link className="work-link" to={`/learn/${LESSONS.find((lesson) => lesson.skill === position.skill)?.id}`}>
            Открыть урок по теме
          </Link>
        )}
        <ConfirmButton
          className="work-link delete-position"
          confirmLabel="Удалить эту задачу?"
          onConfirm={() => personalStore.set((items) => items.filter((item) => item.id !== position.id))}
        >
          Удалить из моих задач
        </ConfirmButton>
      </section>
    </div>
  )
}

import { Chess } from 'chess.js'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { type MoveDrill } from '../data/academy'
import { answerStatus, assessMove, incorrectMoveMessage, playSan, type Answer } from '../lib/learning'
import { ruSan } from '../lib/pgn'
import { ChessBoard, type BoardMove } from './ChessBoard'
import { AcademyIcon } from './AcademyIcons'

export function PuzzleRunner({ drill, onDone }: { drill: MoveDrill; onDone: (answer: Answer) => void }) {
  const [fen, setFen] = useState(drill.fen)
  const [ply, setPly] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [hints, setHints] = useState(0)
  const [phase, setPhase] = useState<'solving' | 'reply' | 'solved' | 'revealed'>('solving')
  const [feedback, setFeedback] = useState('')
  const [moveText, setMoveText] = useState('')
  const [played, setPlayed] = useState<string[]>([])
  const finished = useRef(false)
  const side = new Chess(drill.fen).turn()
  const done = phase === 'solved' || phase === 'revealed'
  const finish = (revealed = false) => {
    if (finished.current) return
    finished.current = true
    setPhase(revealed ? 'revealed' : 'solved')
    setFeedback('')
    onDone({ id: drill.id, status: revealed ? 'revealed' : answerStatus(mistakes, hints), mistakes })
  }
  const finishRef = useRef(finish)
  useEffect(() => {
    finishRef.current = finish
  })
  useEffect(() => {
    if (phase !== 'reply') return
    const timer = window.setTimeout(() => {
      const result = playSan(fen, drill.line[ply])
      setFen(result.board.fen())
      setPlayed((moves) => [...moves, result.move.san])
      setPly(ply + 1)
      if (ply + 1 >= drill.line.length) finishRef.current()
      else {
        setPhase('solving')
        setFeedback('Соперник ответил. Теперь доведите идею до конца.')
      }
    }, 650)
    return () => window.clearTimeout(timer)
  }, [phase, ply, fen, drill])

  const onMove = (input: BoardMove): boolean => {
    if (phase !== 'solving') return false
    const result = assessMove(drill, fen, ply, input)
    if (!result.legal || !result.move) {
      setFeedback('Так ходить нельзя: проверьте ход фигуры и безопасность своего короля.')
      return false
    }
    if (!result.correct) {
      setMistakes((n) => n + 1)
      setFeedback(incorrectMoveMessage(drill, result.board, result.move, ply))
      return false
    }
    setFeedback('')
    setMoveText('')
    setFen(result.board.fen())
    setPlayed((moves) => [...moves, result.move!.san])
    setPly(ply + 1)
    if (ply + 1 >= drill.line.length) finish()
    else setPhase('reply')
    return true
  }
  const submitMove = (event: FormEvent) => {
    event.preventDefault()
    try {
      const board = new Chess(fen)
      const value = moveText.trim()
      const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(value.toLowerCase())
      const move = match ? board.move({ from: match[1], to: match[2], promotion: match[3] }) : board.move(value)
      onMove(move)
    } catch {
      setFeedback('Введите ход, например e2e4, Nf3 или O-O. Можно также нажать фигуру и нужное поле на доске.')
    }
  }
  const reveal = () => {
    if (phase !== 'solving') return
    const board = new Chess(drill.fen)
    for (const san of drill.line) board.move(san)
    setFen(board.fen())
    finish(true)
  }
  const expected = !done && ply < drill.line.length ? playSan(fen, drill.line[ply]).move : null
  const board = (
    <ChessBoard
      id={`academy-${drill.id}`}
      fen={fen}
      orientation={side === 'w' ? 'white' : 'black'}
      interactive={phase === 'solving'}
      movableColor={side}
      onMove={onMove}
      showNotation
      arrows={
        hints >= 2 && phase === 'solving' && expected
          ? [{ startSquare: expected.from, endSquare: expected.to, color: '#e8bd79' }]
          : []
      }
    />
  )

  return (
    <div className="exercise-layout">
      <section className="exercise-board-panel" aria-label="Учебная позиция">
        <h2 className="mobile-exercise-prompt">{drill.prompt}</h2>
        <div className="board-status">
          <span className={`side-token ${side === 'w' ? 'side-white' : 'side-black'}`} />
          <span>
            {done
              ? 'Разбор позиции'
              : phase === 'reply'
                ? 'Ответ соперника…'
                : side === 'w'
                  ? 'Ход белых'
                  : 'Ход чёрных'}
          </span>
          <span className="board-status-note">Без таймера</span>
        </div>
        {board}
        <p className="board-instruction">Нажмите фигуру, затем поле. Можно перетаскивать.</p>
      </section>
      <section className="exercise-content">
        <span className="eyebrow">Сделайте ход на доске</span>
        <h2 className="exercise-prompt">{drill.prompt}</h2>
        <div aria-live="polite" aria-atomic="true">
          {feedback && (
            <div className="feedback feedback-think">
              <AcademyIcon name="compass" />
              <p>{feedback}</p>
            </div>
          )}
          {hints >= 1 && !done && (
            <div className="hint-box">
              <span className="eyebrow">Подсказка</span>
              <p>{drill.hint}</p>
            </div>
          )}
          {done && (
            <div className={`feedback ${phase === 'revealed' ? 'feedback-think' : 'feedback-success'}`}>
              <AcademyIcon name={phase === 'revealed' ? 'book' : 'check'} />
              <div>
                <strong>
                  {phase === 'revealed'
                    ? 'Посмотрели разбор'
                    : mistakes === 0 && hints === 0
                      ? 'Получилось самостоятельно'
                      : 'Задача разобрана'}
                </strong>
                <p>{drill.explanation}</p>
                <p className="solution-line">{(phase === 'revealed' ? drill.line : played).map(ruSan).join(' · ')}</p>
                {phase === 'solved' && played.join(' ') !== drill.line.join(' ') && (
                  <p className="feedback-note">Также подходит пример из урока — {drill.line.map(ruSan).join(' · ')}.</p>
                )}
                <p className="feedback-note">
                  {phase === 'revealed'
                    ? 'Решение не засчитано. Вернитесь позже и попробуйте без помощи.'
                    : mistakes || hints
                      ? 'Полезная практика. Для самостоятельного освоения повторите задачу позже.'
                      : 'Сохранено. Позже проверим навык повторением.'}
                </p>
              </div>
            </div>
          )}
        </div>
        {!done && (
          <>
            <div className="exercise-tools">
              <button
                className="studio-button secondary"
                disabled={phase === 'reply'}
                onClick={() => setHints((n) => Math.min(n + 1, 2))}
              >
                {hints === 0 ? 'Небольшая подсказка' : 'Показать ход'}
              </button>
              <button className="text-button" disabled={phase === 'reply'} onClick={reveal}>
                Посмотреть разбор
              </button>
            </div>
            <details className="keyboard-move">
              <summary>Ввести ход с клавиатуры</summary>
              <form onSubmit={submitMove}>
                <label htmlFor="move-input" className="sr-only">
                  Ход в формате e2e4 или Nf3
                </label>
                <input
                  id="move-input"
                  value={moveText}
                  onChange={(e) => setMoveText(e.target.value)}
                  placeholder="Например, e2e4"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={phase !== 'solving'}
                />
                <button className="studio-button secondary" disabled={phase !== 'solving'}>
                  Сделать ход
                </button>
              </form>
            </details>
          </>
        )}
      </section>
    </div>
  )
}

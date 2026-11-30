import { ArrowRight, RotateCcw, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { positionKey, type Course } from '../lib/courses'
import { dueOpeningTactics, learningStore, recordAnswer } from '../lib/learning'
import { boardFrom } from '../lib/openingStudio'
import { loadOpeningTactics, openingPuzzleDrill, openingTacticsStore, type OpeningPuzzle } from '../lib/openingTactics'
import { useStore } from '../lib/storage'
import { logActivity } from '../store'
import { PuzzleRunner } from './PuzzleRunner'

export function OpeningTactics({ course, path }: { course: Course; path: string[] }) {
  const [params] = useSearchParams()
  const data = useStore(openingTacticsStore)
  const learning = useStore(learningStore)
  const [request, setRequest] = useState(0)
  const [pack, setPack] = useState<OpeningPuzzle[] | 'error'>()
  const [active, setActive] = useState<string | undefined>(params.get('puzzle') ?? undefined)
  const [repeat, setRepeat] = useState(0)
  const [finished, setFinished] = useState<string>()

  useEffect(() => {
    let alive = true
    void loadOpeningTactics()
      .then((catalogue) => {
        if (alive) setPack(catalogue[course.id] ?? [])
      })
      .catch(() => {
        if (alive) setPack('error')
      })
    return () => {
      alive = false
    }
  }, [course.id, request])

  const solved = (puzzle: OpeningPuzzle) => (learning.drills['opening-' + puzzle.id]?.independent ?? 0) > 0 || data['opening-' + puzzle.id] === 'independent'
  const due = dueOpeningTactics(learning)
  const branch = path.length >= 2 ? positionKey(boardFrom(path).fen()) : undefined
  const matches = (puzzle: OpeningPuzzle) => !!branch && !!puzzle.opening && puzzle.opening.length >= path.length &&
    positionKey(boardFrom(puzzle.opening.slice(0, path.length)).fen()) === branch
  const deck = Array.isArray(pack) ? [...pack].sort((a, b) => Number(matches(b)) - Number(matches(a))) : []
  const current = deck.find((puzzle) => puzzle.id === active) ?? deck.find((puzzle) => due.includes(puzzle.id)) ?? deck.find((puzzle) => !solved(puzzle)) ?? deck[0]

  if (!current)
    return (
      <section className="work-panel work-empty">
        <Target size={28} />
        <h2>Тактика из этого дебюта</h2>
        <p role="status">
          {pack === 'error'
            ? 'Подборка не загрузилась.'
            : pack
              ? 'Для этого курса пока нет проверенной подборки из реальных партий.'
              : 'Загружаем позиции из партий…'}
        </p>
        {pack === 'error' && (
          <button
            className="work-button outline"
            onClick={() => {
              setPack(undefined)
              setRequest((n) => n + 1)
            }}
          >
            Повторить
          </button>
        )}
        {Array.isArray(pack) && (
          <Link className="work-button outline" to="/practice">
            Открыть общую практику
          </Link>
        )}
      </section>
    )

  const index = deck.indexOf(current)
  const drill = openingPuzzleDrill(current)
  return (
    <section className="strategy-page opening-tactics" aria-label="Задачи из дебюта">
      <header className="work-panel tactics-heading">
        <div>
          <h2>Тактика из реальных партий</h2>
          <p className="work-muted">
            Решено без подсказок: {deck.filter(solved).length} из {deck.length}
          </p>
          <p className="work-muted">{matches(current) ? 'Партия прошла через выбранную ветку.' : 'Подборка по всему дебюту.'} Сложность указана по шкале задач Lichess.</p>
        </div>
        <label className="work-field">
          Позиция
          <select
            value={current.id}
            onChange={(event) => {
              setActive(event.target.value)
              setFinished(undefined)
            }}
          >
            {deck.map((puzzle, i) => (
              <option key={puzzle.id} value={puzzle.id}>
                {i + 1}. {puzzle.rating} Lichess
                {matches(puzzle) ? ' · эта ветка' : ''}
                {due.includes(puzzle.id) ? ' · повторить' : solved(puzzle) ? ' · решено' : ''}
              </option>
            ))}
          </select>
        </label>
      </header>
      <PuzzleRunner
        key={current.id + ':' + repeat}
        drill={drill}
        onDone={(answer) => {
          learningStore.set((state) => recordAnswer(state, answer))
          setActive(current.id)
          setFinished(current.id)
          if (answer.status !== 'revealed') logActivity('tactics')
        }}
      />
      <div className="work-toolbar">
        {finished === current.id && (
          <button
            className="work-button outline"
            onClick={() => {
              setFinished(undefined)
              setRepeat((n) => n + 1)
            }}
          >
            <RotateCcw size={16} /> Повторить позицию
          </button>
        )}
        {deck.length > 1 && (
          <button
            className="work-button"
            onClick={() => {
              setActive(deck[(index + 1) % deck.length].id)
              setFinished(undefined)
            }}
          >
            Следующая позиция <ArrowRight size={17} />
          </button>
        )}
        <a className="work-source" href={`https://lichess.org/training/${current.id}`} target="_blank" rel="noreferrer">
          Задача на Lichess
        </a>
      </div>
    </section>
  )
}

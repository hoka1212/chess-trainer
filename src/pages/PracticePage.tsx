import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CHAPTERS, type Skill } from '../data/academy'
import { AcademyIcon } from '../components/AcademyIcons'
import { EditorialBand } from '../components/EditorialPhoto'
import { MotionTitle } from '../components/MotionTitle'
import { SECTION_ART } from '../lib/editorialPhotos'
import { PuzzleRunner } from '../components/PuzzleRunner'
import { diagnosticDrill, dueOpeningTactics, learningStore, practiceDrill, practiceSet, recordAnswer, type Answer } from '../lib/learning'
import { loadOpeningTactics, type OpeningPuzzle } from '../lib/openingTactics'
import { boardFrom, dueOpeningReviews, openingStudioStore } from '../lib/openingStudio'
import { moveLabel } from '../lib/pgn'
import { useCourses } from '../data'
import { useStore } from '../lib/storage'
import { isDue } from '../lib/srs'
import { logActivity, progressStore } from '../store'
import '../learning-editorial.css'

const practiceModes = [
  { id: 'mixed', title: 'Все темы', path: '/practice' },
  { id: 'review', title: 'Повторение', path: '/practice?mode=review' },
  { id: 'diagnostic', title: 'Проверить основу', path: '/practice?mode=diagnostic' },
] as const

export function PracticePage() {
  const [params] = useSearchParams()
  return (
    <PracticeSession key={params.toString()} mode={params.get('mode') ?? 'mixed'} skill={params.get('skill') ?? ''} />
  )
}
function PracticeSession({ mode, skill }: { mode: string; skill: string }) {
  const actualMode = mode === 'review' || mode === 'diagnostic' ? mode : 'mixed'
  const actualSkill = CHAPTERS.some((c) => c.id === skill) ? (skill as Skill) : undefined
  const challenge = mode === 'challenge'
  const [queue] = useState(() => practiceSet(learningStore.get(), challenge ? 'challenge' : actualMode, actualSkill))
  const [index, setIndex] = useState(0)
  const [session] = useState(() => Date.now())
  const [answers, setAnswers] = useState<Answer[]>([])
  const [finished, setFinished] = useState(false)
  const current = queue[index]
  const independent = answers.filter((a) => a.status === 'independent').length
  const scores = CHAPTERS.map((chapter) => {
    const tasks = queue.filter((x) => x.lesson.skill === chapter.id)
    const correct = tasks.filter((x) => answers.some((a) => a.id === x.drill.id && a.status === 'independent')).length
    return { chapter, total: tasks.length, correct }
  })
    .filter((s) => s.total > 0)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
  const focus = scores.find(({ correct, total }) => correct < total)?.chapter
  const skillTitle = CHAPTERS.find((chapter) => chapter.id === actualSkill)?.title
  const activeMode = practiceModes.find(({ id }) => id === actualMode)!
  const title = challenge ? 'Задачи после диагностики' : actualMode === 'mixed' ? (skillTitle ?? 'Практика за доской') : activeMode.title
  const completed = answers.length
  const heading = (
      <header className="curriculum-heading">
        <div>
          <MotionTitle id="practice-title">{title}</MotionTitle>
          {!finished && queue.length > 0 && (
            <p>
              {actualMode === 'diagnostic'
                ? 'Позиции из разных глав помогут выбрать, с какой темы начать.'
                : 'Найдите продолжение и сделайте ход на доске.'}
            </p>
          )}
        </div>
        {!finished && queue.length > 0 && (
          <div className="curriculum-meter">
            <label htmlFor="practice-progress">Позиция {index + 1} из {queue.length}</label>
            <progress id="practice-progress" max={queue.length} value={completed} />
          </div>
        )}
      </header>
  )
  return (
    <div className="studio-page curriculum-session practice-editorial">
      {actualMode === 'mixed' && !actualSkill && !challenge && !finished ? (
        <EditorialBand {...SECTION_ART['/practice']} titleId="practice-title" stage className="section-stage--compact">{heading}</EditorialBand>
      ) : heading}
      <nav className="practice-modes" aria-label="Виды практики">
        {practiceModes.map(({ id, title, path }) => (
          <Link key={id} to={path} aria-current={id === actualMode && !actualSkill ? 'page' : undefined}>
            {title}
          </Link>
        ))}
      </nav>
      {actualMode === 'review' && <OpeningRepeatLinks />}
      {!queue.length ? (
        <section className="empty-panel" aria-labelledby="practice-empty-title">
          <h2 id="practice-empty-title">В основном курсе пока нет повторений</h2>
          <p>Упражнения уроков появятся здесь, когда придёт время повторить их.</p>
          <Link className="studio-button" to="/practice">
            Попробовать другие позиции
          </Link>
          <Link className="text-link" to="/learn">
            К учебному маршруту
          </Link>
        </section>
      ) : finished ? (
        <section className="session-result">
          <div className="result-emblem">
            <AcademyIcon name="chart" size={36} />
          </div>
          <span className="eyebrow">Практика завершена</span>
          <h2>
            {independent} из {queue.length} самостоятельно
          </h2>
          <p>{focus ? 'Посмотрите, какие темы стоит повторить.' : 'Все позиции решены самостоятельно. Проверьте тот же подход на новом наборе.'}</p>
          <div className="result-skills">
            {scores.map(({ chapter, total, correct }) => (
              <div key={chapter.id}>
                <span>{chapter.title}</span>
                <strong>
                  {correct} / {total}
                </strong>
                <div className="skill-bar">
                  <span style={{ width: `${(correct / total) * 100}%`, background: chapter.color }} />
                </div>
              </div>
            ))}
          </div>
          {focus && (
            <div className="focus-note">
              <strong>Тема для следующего занятия — {focus.title.toLowerCase()}</strong>
              <p>
                Разберите один урок по этой теме, затем вернитесь к практике.
              </p>
            </div>
          )}
          <div className="result-actions">
            <Link
              className="studio-button"
              to={focus ? `/learn/${queue.find((x) => x.lesson.skill === focus.id)!.lesson.id}` : `/practice?mode=${actualMode === 'diagnostic' || challenge ? 'challenge' : 'mixed'}&session=${session}`}
            >
              {focus ? 'Разобрать тему' : actualMode === 'diagnostic' ? 'Перейти к задачам сложнее' : 'Решить новые позиции'}
            </Link>
            <Link className="studio-button secondary" to="/">
              На главную
            </Link>
          </div>
        </section>
      ) : (
        <>
          <PuzzleRunner
            key={current.drill.id}
            drill={actualMode === 'diagnostic' ? diagnosticDrill(current.drill) : practiceDrill(current.drill)}
            onDone={(answer) => {
              learningStore.set((data) => recordAnswer(data, answer))
              setAnswers((previous) => [...previous.filter((item) => item.id !== answer.id), answer])
              if (answer.status !== 'revealed') logActivity('tactics')
            }}
          />
          <div className="session-footer">
            <p>Решено самостоятельно — {independent}</p>
            <button
              className="studio-button"
              disabled={!answers.some((a) => a.id === current.drill.id)}
              onClick={() => {
                if (index + 1 < queue.length) setIndex(index + 1)
                else {
                  setFinished(true)
                  if (actualMode === 'diagnostic') learningStore.set((data) => ({
                    ...data,
                    diagnosticAt: Date.now(),
                    diagnostic: { focus: focus?.id, positions: queue.map(({ drill }) => drill.id) },
                  }))
                }
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              {index + 1 === queue.length ? 'Посмотреть результат' : 'Следующая позиция'}
            </button>
          </div>
        </>
      )}
      <nav className="curriculum-more" aria-label="Другие занятия">
        <Link className="text-link" to="/practice/mine">
          Задачи из моих партий
        </Link>
        <Link className="text-link" to="/strategy">
          Стратегия и расчёт
        </Link>
      </nav>
    </div>
  )
}

function OpeningRepeatLinks() {
  const courses = useCourses()
  const learning = useStore(learningStore)
  const saved = useStore(openingStudioStore)
  const legacy = useStore(progressStore)
  const tactics = dueOpeningTactics(learning)
  const hasTactics = tactics.length > 0
  const [catalogue, setCatalogue] = useState<Record<string, OpeningPuzzle[]>>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!hasTactics) return
    let active = true
    void loadOpeningTactics().then((entries) => { if (active) setCatalogue(entries) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [hasTactics])
  const openings = dueOpeningReviews(saved).flatMap(([key, item]) => {
    const course = courses.find((candidate) => key.startsWith(candidate.id + '/'))
    if (!course) return []
    try {
      const last = boardFrom(item.path).history().at(-1)
      return [{ course, item, key, label: last ? `после ${moveLabel(item.path.length - 1, last)}` : 'с первого хода' }]
    } catch {
      return []
    }
  })
  const puzzles = tactics.slice(0, 5).flatMap((id) => {
    const course = courses.find((candidate) => catalogue?.[candidate.id]?.some((puzzle) => puzzle.id === id))
    return course ? [{ id, course }] : []
  })
  const lines = courses.flatMap((course) => {
    const due = course.lines.filter(({ key }) => isDue(legacy[key])).length
    return due ? [{ course, due }] : []
  })
  if (!openings.length && !hasTactics && !lines.length) return null
  return (
    <section className="work-panel practice-openings-review" aria-labelledby="practice-openings-title">
      <h2 id="practice-openings-title">Дебюты к повторению</h2>
      <div className="work-toolbar">
        {openings.slice(0, 5).map(({ course, item, key, label }) => (
          <Link key={key} className="work-button outline small" to={`/openings/${course.id}?tab=practice&repeat=1&position=${encodeURIComponent(item.path.join(','))}`}>
            {course.name} · {label}
          </Link>
        ))}
        {lines.slice(0, 5).map(({ course, due }) => (
          <Link key={course.id} className="work-button outline small" to={`/openings/${course.id}/train?mode=practice`}>
            {course.name} · линии к повторению ({due})
          </Link>
        ))}
        {puzzles.map(({ id, course }) => <Link key={id} className="work-button outline small" to={`/openings/${course.id}?tab=tactics&puzzle=${id}`}>Тактика · {course.name}</Link>)}
      </div>
      {hasTactics && !catalogue && <p className="work-muted" role="status">{failed ? 'Подборки тактики временно недоступны.' : 'Загружаем тактику к повторению…'}</p>}
    </section>
  )
}

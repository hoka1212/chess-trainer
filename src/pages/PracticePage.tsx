import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CHAPTERS, type Skill } from '../data/academy'
import { AcademyIcon } from '../components/AcademyIcons'
import { PuzzleRunner } from '../components/PuzzleRunner'
import { learningStore, practiceDrill, practiceSet, recordAnswer, type Answer } from '../lib/learning'
import { logActivity } from '../store'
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
  const [queue] = useState(() => practiceSet(learningStore.get(), actualMode, actualSkill))
  const [index, setIndex] = useState(0)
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
  const focus = scores[0]?.chapter
  const skillTitle = CHAPTERS.find((chapter) => chapter.id === actualSkill)?.title
  const activeMode = practiceModes.find(({ id }) => id === actualMode)!
  const title = actualMode === 'mixed' ? (skillTitle ?? 'Практика за доской') : activeMode.title
  const completed = answers.length
  return (
    <div className="studio-page curriculum-session practice-editorial">
      <header className="curriculum-heading">
        <div>
          <h1>{title}</h1>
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
      <nav className="practice-modes" aria-label="Виды практики">
        {practiceModes.map(({ id, title, path }) => (
          <Link key={id} to={path} aria-current={id === actualMode && !actualSkill ? 'page' : undefined}>
            {title}
          </Link>
        ))}
      </nav>
      {!queue.length ? (
        <section className="empty-panel" aria-labelledby="practice-empty-title">
          <h2 id="practice-empty-title">На сегодня повторений нет</h2>
          <p>Решённые позиции появятся здесь, когда придёт время их повторить.</p>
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
          <p>Посмотрите, какие темы стоит повторить.</p>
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
                {independent === queue.length
                  ? 'Всё получилось. Закрепите результат на новых позициях и в спокойной партии.'
                  : 'Разберите один урок по этой теме, затем вернитесь к практике.'}
              </p>
            </div>
          )}
          <div className="result-actions">
            <Link
              className="studio-button"
              to={`/learn/${queue.find((x) => x.lesson.skill === focus?.id)?.lesson.id ?? queue[0].lesson.id}`}
            >
              Разобрать тему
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
            drill={practiceDrill(current.drill)}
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
                  if (actualMode === 'diagnostic') learningStore.set((data) => ({ ...data, diagnosticAt: Date.now() }))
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

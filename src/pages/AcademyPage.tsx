import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { CHAPTERS, LESSONS, type Lesson } from '../data/academy'
import { AcademyIcon } from '../components/AcademyIcons'
import { EditorialBand } from '../components/EditorialPhoto'
import { MotionTitle } from '../components/MotionTitle'
import { SECTION_ART } from '../lib/editorialPhotos'
import { PuzzleRunner } from '../components/PuzzleRunner'
import { learningStore, lessonState, nextLesson, recordAnswer, type Answer } from '../lib/learning'
import { useStore } from '../lib/storage'
import { logActivity } from '../store'
import '../learning-editorial.css'

export function AcademyPage() {
  const progress = useStore(learningStore)
  const next = nextLesson(progress)
  const complete = LESSONS.filter((l) => lessonState(l.id, progress).complete).length
  const finished = complete === LESSONS.length
  return (
    <div className="studio-page curriculum-page">
      <EditorialBand {...SECTION_ART['/learn']} titleId="learning-title" stage>
        <header className="curriculum-heading">
          <div>
            <MotionTitle id="learning-title">Учебный маршрут</MotionTitle>
            <p>Шесть глав о том, как видеть угрозы, выбирать план и доводить позицию до победы.</p>
          </div>
          <div className="curriculum-meter">
            <label htmlFor="curriculum-progress">Пройдено {complete} из {LESSONS.length} уроков</label>
            <progress id="curriculum-progress" max={LESSONS.length} value={complete} />
          </div>
        </header>
      </EditorialBand>
      <EditorialBand photo="painted-board" cutout="king-cutout" className="curriculum-next" titleId="curriculum-next-title">
        <div className="editorial-band-copy">
          <p className="curriculum-label">{finished ? 'Все главы пройдены' : 'Следующий урок'}</p>
          <h2 id="curriculum-next-title">{next?.title ?? 'Практика на новых позициях'}</h2>
          <p>{next?.summary ?? 'Закрепите изученное на позициях из разных глав.'}</p>
        </div>
        <Link className="studio-button" to={next ? `/learn/${next.id}` : '/practice'}>
          {finished ? 'Перейти к практике' : complete ? 'Продолжить обучение' : 'Начать урок'}
        </Link>
      </EditorialBand>
      <div className="curriculum-chapters">
        <h2>Главы</h2>
        {CHAPTERS.map((chapter, index) => {
          const lessons = LESSONS.filter((l) => l.skill === chapter.id)
          const solved = lessons.filter((l) => lessonState(l.id, progress).complete).length
          return (
            <section className="curriculum-chapter" key={chapter.id} aria-labelledby={`chapter-${chapter.id}`}>
              <header className="curriculum-chapter-heading">
                <p className="curriculum-label">Глава {index + 1}</p>
                <h3 id={`chapter-${chapter.id}`}>{chapter.title}</h3>
                <p>{chapter.subtitle}</p>
                {solved > 0 && <p className="curriculum-chapter-progress">Пройдено {solved} из {lessons.length}</p>}
              </header>
              <ul className="curriculum-lessons">
                {lessons.map((lesson) => {
                  const state = lessonState(lesson.id, progress)
                  const current = next?.id === lesson.id && !state.complete
                  return (
                    <li key={lesson.id}>
                      <Link to={`/learn/${lesson.id}`} className={`curriculum-lesson${current ? ' is-next' : ''}`}>
                        <div>
                          <h4>{lesson.title}</h4>
                          <p>{lesson.summary}</p>
                        </div>
                        <span className="curriculum-lesson-meta">
                          {state.complete ? (
                            <>
                              <AcademyIcon name="check" size={16} />
                              {state.mastered ? 'Закреплён' : 'Пройден'}
                            </>
                          ) : (
                            <>{state.solved > 0 ? `${state.solved} из ${state.total} решено` : `${lesson.minutes} мин`}</>
                          )}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
      <nav className="curriculum-more" aria-label="Другие занятия">
        <Link className="text-link" to="/practice?mode=diagnostic">
          Проверить основу
        </Link>
        <Link className="text-link" to="/strategy">
          Стратегия и расчёт
        </Link>
        <Link className="text-link" to="/endgames">
          Доиграть окончание
        </Link>
        <Link className="text-link" to="/review">
          Разобрать свою партию
        </Link>
      </nav>
    </div>
  )
}

export function LessonPage() {
  const { lessonId } = useParams()
  const lesson = LESSONS.find((l) => l.id === lessonId)
  if (!lesson)
    return (
      <div className="studio-page">
        <h1>Урок не найден</h1>
        <Link to="/learn" className="studio-button">
          Открыть учебный маршрут
        </Link>
      </div>
    )
  return <LessonSession key={lesson.id} lesson={lesson} />
}
function LessonSession({ lesson }: { lesson: Lesson }) {
  const chapter = CHAPTERS.find((c) => c.id === lesson.skill)!
  const progress = useStore(learningStore)
  const [started, setStarted] = useState(false)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [finished, setFinished] = useState(false)
  const current = lesson.drills[index]
  const answered = answers.some((a) => a.id === current.id)
  const next = LESSONS[LESSONS.findIndex((l) => l.id === lesson.id) + 1]
  const onDone = (answer: Answer) => {
    learningStore.set((data) => recordAnswer(data, answer))
    setAnswers((previous) => [...previous.filter((a) => a.id !== answer.id), answer])
    if (answer.status !== 'revealed') logActivity('tactics')
  }
  const heading = (
    <div className="studio-heading">
      <div>
        <span className="eyebrow">
          {started && !finished
            ? `Практика · задание ${index + 1} из ${lesson.drills.length}`
            : `${lesson.minutes} минут · объяснение и практика`}
        </span>
        <MotionTitle id="lesson-title">{lesson.title}</MotionTitle>
        <p>{lesson.summary}</p>
      </div>
    </div>
  )
  return (
    <div className="studio-page curriculum-session">
      <Link to="/learn" className="breadcrumb">
        Учебный маршрут / {chapter.title}
      </Link>
      {started ? heading : <EditorialBand photo="lamplit-game" titleId="lesson-title">{heading}</EditorialBand>}
      {!started ? (
        <div className="lesson-intro">
          <section className="theory-card">
            <h2>Идея урока</h2>
            {lesson.ideas.map((idea) => (
              <p key={idea}>{idea}</p>
            ))}
            <div className="habit">
              <AcademyIcon name="compass" />
              <div>
                <strong>Возьмите в следующую партию</strong>
                <p>{lesson.habit}</p>
              </div>
            </div>
            <button className="studio-button" onClick={() => setStarted(true)}>
              Попробовать на доске
            </button>
          </section>
          <aside className="lesson-preview">
            <h2>За доской</h2>
            <ol>
              <li>Разберите учебную позицию</li>
              <li>Сделайте ход и проверьте идею</li>
              <li>Разберите ответ соперника</li>
            </ol>
            <span className="lesson-resume">
              Уже решено: {lessonState(lesson.id, progress).solved} из {lesson.drills.length}
            </span>
          </aside>
        </div>
      ) : finished ? (
        <section className="session-result">
          <div className="result-emblem">
            <AcademyIcon name="check" size={36} />
          </div>
          <span className="eyebrow">Урок разобран</span>
          <h2>
            {answers.every((a) => a.status === 'independent') ? 'Вы справились самостоятельно.' : 'Хороший шаг вперёд.'}
          </h2>
          <p>
            {answers.filter((a) => a.status === 'independent').length} из {lesson.drills.length} заданий — без ошибок и
            подсказок.{' '}
            {answers.some((a) => a.status === 'revealed')
              ? 'Задания с открытым решением пока не засчитаны — вернитесь к ним позже.'
              : 'Сложные позиции вернутся в повторении.'}
          </p>
          <div className="habit">
            <AcademyIcon name="compass" />
            <div>
              <strong>Полезная привычка</strong>
              <p>{lesson.habit}</p>
            </div>
          </div>
          <div className="result-actions">
            {lesson.skill === 'endgame' && (
              <Link className="studio-button" to="/endgames">
                Доиграть против движка
              </Link>
            )}
            {next && (
              <Link className="studio-button" to={`/learn/${next.id}`}>
                Следующий урок
              </Link>
            )}
            <Link className="studio-button secondary" to="/learn">
              К маршруту
            </Link>
            <Link className="text-button" to={`/practice?skill=${lesson.skill}`}>
              Проверить тему вперемешку
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="session-progress" aria-label={`Задание ${index + 1} из ${lesson.drills.length}`}>
            {lesson.drills.map((d, i) => (
              <span key={d.id} className={i < index ? 'progress-done' : i === index ? 'progress-current' : ''} />
            ))}
          </div>
          <PuzzleRunner key={current.id} drill={current} onDone={onDone} />
          <div className="session-footer">
            <p>{lesson.habit}</p>
            <button
              className="studio-button"
              disabled={!answered}
              onClick={() => {
                if (index + 1 < lesson.drills.length) setIndex(index + 1)
                else {
                  setFinished(true)
                  logActivity('lessons')
                }
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              {index + 1 === lesson.drills.length ? 'Подвести итог' : 'Следующее задание'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

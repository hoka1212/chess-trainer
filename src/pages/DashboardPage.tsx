import { ArrowRight, BookOpen, GitBranch, Play, ScanSearch, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useCourses } from '../data'
import { LESSONS } from '../data/academy'
import { dueDrills, dueOpeningTactics, learningStore, lessonState, nextLesson } from '../lib/learning'
import { dueOpeningReviews, openingStudioStore } from '../lib/openingStudio'
import { personalStore } from '../lib/personalPractice'
import { useStore } from '../lib/storage'

const FEATURED = [
  { id: 'italian', idea: 'Развивайте фигуры и готовьте пешечный удар d4.' },
  { id: 'london', idea: 'Соберите знакомую расстановку и ответьте на давление по центру.' },
  { id: 'kings-indian', idea: 'Подготовьте контратаку, когда соперник занял центр.' },
]

const editorialImage = (name: string) => import.meta.env.BASE_URL + 'editorial/' + name

export function DashboardPage() {
  const data = useStore(learningStore)
  const saved = useStore(openingStudioStore)
  const personal = useStore(personalStore)
  const courses = useCourses()
  const next = nextLesson(data)
  const completed = LESSONS.filter((lesson) => lessonState(lesson.id, data).complete).length
  const due = dueDrills(data).length + dueOpeningReviews(saved).length + dueOpeningTactics(data).length
  const [now] = useState(Date.now)
  const personalDue = personal.filter((item) => item.due <= now).length
  const last = saved.last
  const recent = last && courses.find((course) => course.id === last.courseId)

  return (
    <div className="work-page editorial-home">
      <section className="editorial-cover" aria-labelledby="cover-title">
        <div className="editorial-cover-copy">
          <p className="work-kicker">Шахматный тренажёр</p>
          <h1 id="cover-title">Найдите свой <em>план игры.</em></h1>
          <p className="editorial-cover-lead">
            Понимайте, зачем нужен каждый ход. Изучайте дебюты, решайте позиции на доске и разбирайте свои партии.
          </p>
          <div className="work-toolbar">
            <Link className="work-button" to={next ? `/learn/${next.id}` : '/practice'}>
              {!next ? 'Практика по всем темам' : data.diagnostic?.focus ? `К уроку «${next.title}»` : completed ? 'Продолжить обучение' : 'Начать обучение'} <ArrowRight size={18} />
            </Link>
            <Link className="work-link editorial-cover-link" to="/openings">
              Смотреть дебюты
            </Link>
          </div>
          {recent && last && last.moves.length > 0 && (
            <Link className="editorial-cover-resume work-link" to={`/openings/${recent.id}?position=${encodeURIComponent(last.moves.join(','))}`}>
              <GitBranch size={17} aria-hidden="true" /> Продолжить дебют · {recent.name}
            </Link>
          )}
        </div>
        <img
          className="editorial-cover-photo"
          src={editorialImage('archive-match.jpg')}
          width="735"
          height="490"
          alt=""
          fetchPriority="high"
        />
      </section>

      <section className="editorial-section editorial-study" aria-labelledby="study-title">
        <header className="editorial-section-head">
          <h2 id="study-title">За доску</h2>
          <Link className="work-link" to="/learn">
            {completed ? `${completed} из ${LESSONS.length} уроков` : 'Содержание курса'} <ArrowRight size={16} />
          </Link>
        </header>
        <div className="editorial-study-links">
          <Link to={due ? '/practice?mode=review' : '/practice?mode=diagnostic'}>
            <Target size={22} aria-hidden="true" />
            <div>
              <h3>{due ? 'Повторить задачи' : 'Решить задачи'}</h3>
              <p>{due ? `Позиций к повторению: ${due}.` : 'Тактика, защита короля и расчёт ходов.'}</p>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link to="/play">
            <Play size={22} aria-hidden="true" />
            <div>
              <h3>Сыграть партию</h3>
              <p>Выберите соперника по уровню.</p>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link to={personalDue ? '/practice/mine' : '/review'}>
            <ScanSearch size={22} aria-hidden="true" />
            <div>
              <h3>{personalDue ? 'Вернуться к своим позициям' : 'Разобрать свою партию'}</h3>
              <p>{personalDue ? `Позиций к повторению: ${personalDue}.` : 'Найдите ошибку и сыграйте этот момент заново.'}</p>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="editorial-section editorial-openings" aria-labelledby="opening-title">
        <header className="editorial-section-head">
          <h2 id="opening-title">С чего начать в дебюте</h2>
          <Link className="work-link" to="/openings">
            Вся библиотека <ArrowRight size={16} />
          </Link>
        </header>
        <div className="editorial-opening-list">
          {FEATURED.map(({ id, idea }) => {
            const course = courses.find((item) => item.id === id)
            if (!course) return null
            return (
              <Link key={id} to={`/openings/${id}`}>
                <span className="editorial-opening-side">{course.side === 'white' ? 'За белых' : 'За чёрных'}</span>
                <h3>{course.name}</h3>
                <p>{idea}</p>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )
          })}
        </div>
      </section>

      <section className="editorial-plate" aria-labelledby="strategy-title">
        <img src={editorialImage('quiet-night.jpg')} width="736" height="530" loading="lazy" alt="" />
        <div className="editorial-plate-copy">
          <h2 id="strategy-title">Что делать после дебюта?</h2>
          <p>Разберите пешечную структуру и найдите, где у ваших фигур есть работа.</p>
          <Link className="work-button outline" to="/strategy">
            <BookOpen size={17} /> К урокам стратегии <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </div>
  )
}

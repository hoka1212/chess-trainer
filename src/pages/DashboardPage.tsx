import { ArrowRight, BookOpen, GitBranch, Play, ScanSearch, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { CoverMotion } from '../components/CoverMotion'
import { EditorialBackdrop, EditorialPhoto } from '../components/EditorialPhoto'
import { useCourses } from '../data'
import { LESSONS } from '../data/academy'
import type { EditorialPhotoName } from '../lib/editorialPhotos'
import { dueDrills, dueOpeningTactics, learningStore, lessonState, nextLesson } from '../lib/learning'
import { dueOpeningReviews, openingStudioStore } from '../lib/openingStudio'
import { personalStore } from '../lib/personalPractice'
import { useStore } from '../lib/storage'
import { settingsStore } from '../store'

const FEATURED = [
  { id: 'italian', photo: 'fischer-at-board', idea: 'Развивайте фигуры и готовьте пешечный удар d4.' },
  { id: 'london', photo: 'board-overhead', idea: 'Соберите знакомую расстановку и ответьте на давление по центру.' },
  { id: 'kings-indian', photo: 'champion-at-board', idea: 'Подготовьте контратаку, когда соперник занял центр.' },
] as const

const ARCHIVE: { photo: EditorialPhotoName; caption: string }[] = [
  { photo: 'tournament-hall', caption: 'Турнирный зал' },
  { photo: 'grandmasters', caption: 'Разбор за доской' },
  { photo: 'library', caption: 'Шахматы и книги' },
  { photo: 'fischer-after-play', caption: 'После партии' },
  { photo: 'painted-board', caption: 'Партия в живописи' },
  { photo: 'feline-checkmate', caption: 'Шахматная фантазия' },
]

export function DashboardPage() {
  const data = useStore(learningStore)
  const saved = useStore(openingStudioStore)
  const personal = useStore(personalStore)
  const settings = useStore(settingsStore)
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
      <CoverMotion motion={settings.animations}>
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
      </CoverMotion>

      <section className="editorial-section editorial-study" aria-labelledby="study-title">
        <header className="editorial-section-head">
          <h2 id="study-title" tabIndex={-1}>За доску</h2>
          <Link className="work-link" to="/learn">
            {completed ? `${completed} из ${LESSONS.length} уроков` : 'Содержание курса'} <ArrowRight size={16} />
          </Link>
        </header>
        <div className="editorial-study-links">
          <Link to={due ? '/practice?mode=review' : '/practice?mode=diagnostic'}>
            <EditorialPhoto photo="study-pieces" className="editorial-study-photo" />
            <Target size={22} aria-hidden="true" />
            <div>
              <h3>{due ? 'Повторить задачи' : 'Решить задачи'}</h3>
              <p>{due ? `Позиций к повторению: ${due}.` : 'Тактика, защита короля и расчёт ходов.'}</p>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link to="/play">
            <EditorialPhoto photo="light-on-board" className="editorial-study-photo" />
            <Play size={22} aria-hidden="true" />
            <div>
              <h3>Сыграть партию</h3>
              <p>Выберите соперника по уровню.</p>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link to={personalDue ? '/practice/mine' : '/review'}>
            <EditorialPhoto photo="match-analysis" className="editorial-study-photo" />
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
          {FEATURED.map(({ id, photo, idea }) => {
            const course = courses.find((item) => item.id === id)
            if (!course) return null
            return (
              <Link key={id} to={`/openings/${id}`}>
                <EditorialPhoto photo={photo} className="editorial-opening-photo" />
                <span className="editorial-opening-side">{course.side === 'white' ? 'За белых' : 'За чёрных'}</span>
                <h3>{course.name}</h3>
                <p>{idea}</p>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )
          })}
        </div>
      </section>

      <section className="editorial-plate chess-photo-banner chess-photo-banner--wide" aria-labelledby="strategy-title">
        <EditorialBackdrop photo="quiet-night" position="57% 53%" />
        <div className="editorial-plate-copy">
          <h2 id="strategy-title">Что делать после дебюта?</h2>
          <p>Разберите пешечную структуру и найдите, где у ваших фигур есть работа.</p>
          <Link className="work-button outline" to="/strategy">
            <BookOpen size={17} /> К урокам стратегии <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      <section className="editorial-section editorial-archive" aria-labelledby="archive-title">
        <header className="editorial-section-head"><h2 id="archive-title">Шахматы в кадре</h2></header>
        <div className="editorial-archive-wall">
          {ARCHIVE.map(({ photo, caption }) => (
            <figure key={photo}>
              <EditorialPhoto photo={photo} />
              <figcaption>{caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  )
}

import {
  ArrowRight,
  BookOpen,
  Brain,
  ChessBishop,
  ChessKnight,
  ChessPawn,
  GitBranch,
  Play,
  ScanSearch,
  Target,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router'
import { LESSONS } from '../data/academy'
import { useCourses } from '../data'
import { dueDrills, learningStore, lessonState, nextLesson } from '../lib/learning'
import { openingStudioStore } from '../lib/openingStudio'
import { personalStore } from '../lib/personalPractice'
import { useStore } from '../lib/storage'

const FEATURED = [
  { id: 'italian', icon: ChessBishop, tag: 'За белых', idea: 'Развитие фигур, спокойный центр и подготовка d4.' },
  { id: 'london', icon: ChessPawn, tag: 'За белых', idea: 'Устойчивая расстановка и ответы на давление по центру.' },
  {
    id: 'kings-indian',
    icon: ChessKnight,
    tag: 'За чёрных',
    idea: 'Контратака в закрытом центре и игра на разных флангах.',
  },
]
const HeroEffects = lazy(() => import('../visual/HeroEffects'))

export function DashboardPage() {
  const data = useStore(learningStore)
  const saved = useStore(openingStudioStore)
  const personal = useStore(personalStore)
  const courses = useCourses()
  const next = nextLesson(data)
  const completed = LESSONS.filter((lesson) => lessonState(lesson.id, data).complete).length
  const due = dueDrills(data).length
  const [now] = useState(Date.now)
  const personalDue = personal.filter((item) => item.due <= now).length
  const last = saved.last
  const recent = last && courses.find((course) => course.id === last.courseId)
  const resume =
    recent && last ? `/openings/${recent.id}?position=${encodeURIComponent(last.moves.join(','))}` : undefined
  return (
    <div className="work-page home-work">
      <section className="home-hero">
        <div className="home-hero-copy">
          <h1>
            Дебюты и<br />
            игра с ботом<span>.</span>
          </h1>
          <p>Разбирайте ответы соперника, тренируйте позиции и возвращайтесь к своим ошибкам после партии.</p>
          <div className="work-toolbar">
            <Link className="work-button" to="/openings">
              Изучать дебюты <ArrowRight size={18} />
            </Link>
            <Link className="work-button outline" to="/play">
              <Play size={16} /> Играть с ботом
            </Link>
          </div>
          <Link className="hero-lesson-link" to={`/learn/${next.id}`}>
            <BookOpen size={16} /> {completed ? 'Продолжить обучение' : 'Начать первый урок'} <ArrowRight size={15} />
          </Link>
        </div>
        <div className="home-hero-picture" aria-hidden="true">
          <img
            className="hero-knight-fallback"
            alt=""
            width="512"
            height="512"
            src={import.meta.env.BASE_URL + 'studio-knight.svg'}
          />
          <Suspense fallback={null}>
            <HeroEffects />
          </Suspense>
        </div>
      </section>

      {resume && (
        <Link className="home-resume" to={resume}>
          <span>
            <Play size={17} />
          </span>
          <div>
            <small>Продолжить с последней позиции</small>
            <strong>{recent?.name}</strong>
          </div>
          <ArrowRight size={20} />
        </Link>
      )}

      <section className="home-section" aria-labelledby="start-title">
        <div className="home-section-head">
          <h2 id="start-title">Чем заняться сегодня</h2>
          <span>
            {completed} из {LESSONS.length} уроков пройдено
          </span>
        </div>
        <div className="work-course-grid">
          <Link
            className="work-course-card home-action"
            to={due ? '/practice?mode=review' : '/practice?mode=diagnostic'}
          >
            <div className="course-card-top">
              <span className="card-symbol sage">
                <Target size={22} />
              </span>
              <ArrowRight size={19} />
            </div>
            <h3>{due ? 'Повторить задачи' : 'Проверить свои навыки'}</h3>
            <p>
              {due
                ? `К повторению: ${due}. Закрепите то, что изучили.`
                : 'Короткая проверка на тактику, безопасность короля и выбор хода.'}
            </p>
          </Link>
          <Link className="work-course-card home-action" to="/strategy">
            <div className="course-card-top">
              <span className="card-symbol mauve">
                <Brain size={22} />
              </span>
              <ArrowRight size={19} />
            </div>
            <h3>Стратегия и расчёт</h3>
            <p>Пешечные структуры, активность фигур и выбор плана.</p>
          </Link>
          <Link className="work-course-card home-action" to={personalDue ? '/practice/mine' : '/review'}>
            <div className="course-card-top">
              <span className="card-symbol amber">
                <ScanSearch size={22} />
              </span>
              <ArrowRight size={19} />
            </div>
            <h3>{personalDue ? 'Повторить позиции из партий' : 'Разобрать свою партию'}</h3>
            <p>
              {personalDue
                ? `Ваших позиций к повторению: ${personalDue}.`
                : 'Найдите важный момент и сохраните его как задачу.'}
            </p>
          </Link>
        </div>
      </section>

      <section className="home-section" aria-labelledby="opening-title">
        <div className="home-section-head">
          <h2 id="opening-title">Выберите первый дебют</h2>
          <Link className="work-link" to="/openings">
            Вся библиотека <ArrowRight size={17} />
          </Link>
        </div>
        <div className="work-course-grid">
          {FEATURED.map((card, index) => {
            const course = courses.find((item) => item.id === card.id)
            return (
              course && (
                <Link
                  key={card.id}
                  to={`/openings/${card.id}`}
                  className={`work-course-card feature-card feature-${index}`}
                >
                  <div className="course-card-top">
                    <span className="feature-piece" aria-hidden="true">
                      <card.icon size={31} strokeWidth={1.45} />
                    </span>
                    <span>{card.tag}</span>
                  </div>
                  <h3>{course.name}</h3>
                  <p>{card.idea}</p>
                  <div className="course-card-bottom">
                    <span>
                      <GitBranch size={16} /> Варианты и планы
                    </span>
                    <ArrowRight size={18} />
                  </div>
                </Link>
              )
            )
          })}
        </div>
      </section>

      <footer className="home-footer">
        <Link to="/learn" className="work-link">
          <BookOpen size={17} /> Учебный маршрут
        </Link>
        <Link to="/play" className="work-link">
          <Play size={17} /> Партия с ботом
        </Link>
        <Link to="/endgames" className="work-link">
          <Target size={17} /> Эндшпили
        </Link>
      </footer>
    </div>
  )
}

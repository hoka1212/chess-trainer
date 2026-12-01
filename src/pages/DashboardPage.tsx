import { ArrowRight, ArrowUpRight, BookOpen, Flag, GitBranch, ScanSearch, Shield, Swords, Target } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CoverMotion } from '../components/CoverMotion'
import { EditorialBand } from '../components/EditorialPhoto'
import { MotionTitle, TitleLetters } from '../components/MotionTitle'
import { useCourses } from '../data'
import { LESSONS } from '../data/academy'
import { SECTION_ART } from '../lib/editorialPhotos'
import { dueDrills, dueOpeningTactics, learningStore, lessonState, nextLesson } from '../lib/learning'
import { dueOpeningReviews, openingStudioStore } from '../lib/openingStudio'
import { personalStore } from '../lib/personalPractice'
import { homeSectionId, homeSectionLink, sectionLanding } from '../lib/sectionNavigation'
import { useStore } from '../lib/storage'
import { settingsStore } from '../store'

const FEATURED = [
  { id: 'italian', icon: Swords, idea: 'Развивайте фигуры и готовьте пешечный удар d4.' },
  { id: 'london', icon: GitBranch, idea: 'Соберите знакомую расстановку и ответьте на давление по центру.' },
  { id: 'kings-indian', icon: Shield, idea: 'Подготовьте контратаку, когда соперник занял центр.' },
] as const

function HomeChapter({ path, title, description, action, children, extra }: {
  path: keyof typeof SECTION_ART
  title: string
  description: string
  action: string
  children?: ReactNode
  extra?: ReactNode
}) {
  const id = homeSectionId(path)
  return (
    <section className="home-chapter" id={id} aria-labelledby={`${id}-title`} tabIndex={-1}>
      <EditorialBand {...SECTION_ART[path]} className="home-chapter-band" replayOnScroll>
        <div className="editorial-band-copy">
          <MotionTitle as="h2" id={`${id}-title`}>{title}</MotionTitle>
          <p>{description}</p>
          <div className="home-chapter-actions">
            <Link className="work-button outline" to={sectionLanding(path)}>{action}<ArrowRight size={17} aria-hidden="true" /></Link>
            {extra}
          </div>
        </div>
      </EditorialBand>
      {children}
    </section>
  )
}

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
          <h1 id="cover-title" className="motion-title" aria-label="Найдите свой план игры.">
            <TitleLetters>Найдите свой</TitleLetters>{' '}<em><TitleLetters>план игры.</TitleLetters></em>
          </h1>
          <p className="editorial-cover-lead">
            Понимайте, зачем нужен каждый ход. Изучайте дебюты, решайте позиции на доске и разбирайте свои партии.
          </p>
          <div className="work-toolbar editorial-cover-actions">
            <Link className="work-button" to={next ? `/learn/${next.id}` : '/practice'}>
              {!next ? 'Практика по всем темам' : data.diagnostic?.focus ? `К уроку «${next.title}»` : completed ? 'Продолжить обучение' : 'Начать обучение'} <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="work-button outline" to={homeSectionLink('/openings')}>
              Смотреть дебюты
            </Link>
          </div>
          {recent && last && last.moves.length > 0 && (
            <Link className="editorial-cover-resume" to={`/openings/${recent.id}?position=${encodeURIComponent(last.moves.join(','))}`}>
              <GitBranch size={17} aria-hidden="true" />
              <span><span>Продолжить дебют</span><strong>{recent.name}</strong></span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      </CoverMotion>

      <HomeChapter path="/learn" title="Уроки"
        description="Учебный маршрут от безопасности фигур и тактики до стратегии и эндшпиля. Каждая идея проверяется на доске."
        action="Открыть учебный маршрут"
        extra={next && <Link className="work-link" to={`/learn/${next.id}`}>К уроку «{next.title}»</Link>}
      />

      <HomeChapter path="/openings" title="Дебюты"
        description="Начните с первого хода, разберите ответы соперника и соберите свой репертуар за обе стороны."
        action="Открыть дебюты">
        <section className="editorial-section editorial-openings" aria-labelledby="opening-title">
          <header className="editorial-section-head"><MotionTitle as="h2" id="opening-title">С чего начать в дебюте</MotionTitle></header>
          <div className="editorial-opening-list">
            {FEATURED.map(({ id, icon: Icon, idea }) => {
              const course = courses.find((item) => item.id === id)
              if (!course) return null
              return (
                <Link key={id} to={`/openings/${id}`}>
                  <span className="editorial-opening-side"><Icon size={16} aria-hidden="true" />{course.side === 'white' ? 'За белых' : 'За чёрных'}</span>
                  <h3>{course.name}</h3>
                  <p>{idea}</p>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )
            })}
          </div>
        </section>
        <EditorialBand photo="quiet-night" className="editorial-plate" titleId="strategy-title">
          <div className="editorial-plate-copy">
            <MotionTitle as="h2" id="strategy-title">Что делать после дебюта?</MotionTitle>
            <p>Разберите пешечную структуру и найдите, где у ваших фигур есть работа.</p>
            <Link className="work-button outline" to="/strategy">
              <BookOpen size={17} aria-hidden="true" /> К урокам стратегии <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </EditorialBand>
      </HomeChapter>

      <HomeChapter path="/practice" title="Практика"
        description="Решайте позиции, повторяйте сложные задачи и доводите выигранные окончания до победы."
        action="Открыть практику">
        <section className="editorial-section editorial-study" aria-labelledby="study-title">
          <header className="editorial-section-head"><MotionTitle as="h2" id="study-title">За доску</MotionTitle></header>
          <div className="editorial-study-links">
            <Link to={due ? '/practice?mode=review' : '/practice?mode=diagnostic'}>
              <Target size={22} aria-hidden="true" />
              <div>
                <h3>{due ? 'Повторить задачи' : 'Проверить основы'}</h3>
                <p>{due ? `Позиций к повторению: ${due}.` : 'Узнайте, какой теме стоит уделить внимание.'}</p>
              </div>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/endgames">
              <Flag size={22} aria-hidden="true" />
              <div><h3>Доиграть окончание</h3><p>Реализуйте перевес против бота с готовой позиции.</p></div>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/practice/mine">
              <ScanSearch size={22} aria-hidden="true" />
              <div>
                <h3>Позиции из своих партий</h3>
                <p>{personalDue ? `Позиций к повторению: ${personalDue}.` : 'Вернитесь к сохранённым моментам разбора.'}</p>
              </div>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </HomeChapter>

      <HomeChapter path="/play" title="Играть"
        description="Выберите силу бота и проверьте, как ваш дебютный план работает в партии."
        action="Сыграть партию"
      />
      <HomeChapter path="/review" title="Разбор"
        description="Откройте свою партию, найдите ключевой момент и попробуйте другое продолжение."
        action="Разобрать партию"
      />
      <HomeChapter path="/tools" title="Дополнительно"
        description="Потренируйте координаты доски, доиграйте окончания или настройте тренажёр."
        action="Открыть инструменты"
      />
    </div>
  )
}

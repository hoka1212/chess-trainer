import { ArrowLeft, ArrowRight, BookOpen, Check, Layers3 } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { PuzzleRunner } from '../components/PuzzleRunner'
import { EditorialBand } from '../components/EditorialPhoto'
import { MotionTitle } from '../components/MotionTitle'
import { STRATEGY } from '../data/strategy'
import { strategyStore } from '../lib/personalPractice'
import { useStore } from '../lib/storage'
import { logActivity } from '../store'

export function StrategyPage() {
  const { lessonId } = useParams()
  const data = useStore(strategyStore)
  const lesson = STRATEGY.find((item) => item.id === lessonId)
  if (lesson) {
    const index = STRATEGY.indexOf(lesson)
    const next = STRATEGY[index + 1]
    return (
      <div className="work-page strategy-page" key={lesson.id}>
        <Link className="work-back" to="/strategy">
          <ArrowLeft size={16} /> Все уроки стратегии
        </Link>
        <header className="work-heading">
          <div>
            <p className="work-kicker">{lesson.topic}</p>
            <MotionTitle>{lesson.title}</MotionTitle>
            <p>{lesson.summary}</p>
          </div>
        </header>
        <section className="work-panel strategy-method">
          <BookOpen size={20} />
          <p>{lesson.method}</p>
        </section>
        <PuzzleRunner
          key={lesson.id}
          drill={lesson.drill}
          onDone={(answer) => {
            strategyStore.set((state) => ({
              ...state,
              [lesson.id]: state[lesson.id] === 'independent' ? 'independent' : answer.status,
            }))
            if (answer.status !== 'revealed') logActivity('tactics')
          }}
        />
        <div className="work-toolbar">
          <Link className="work-button outline" to="/endgames">
            Практика эндшпиля
          </Link>
          {next && (
            <Link className="work-button" to={`/strategy/${next.id}`}>
              Следующий урок <ArrowRight size={17} />
            </Link>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="work-page">
      <Link className="work-back" to="/learn">
        <ArrowLeft size={16} /> Учебный маршрут
      </Link>
      <EditorialBand photo="match-analysis" titleId="strategy-page-title">
        <div className="editorial-band-copy">
          <MotionTitle id="strategy-page-title">Стратегия и расчёт</MotionTitle>
          <p>Поймите пешечную структуру, выберите план и проверьте его на доске.</p>
        </div>
      </EditorialBand>
      <div className="work-course-grid">
        {STRATEGY.map((item) => (
          <Link key={item.id} className="work-course-card" to={`/strategy/${item.id}`}>
            <div className="course-card-top">
              <span className="card-symbol">
                <Layers3 size={21} />
              </span>
              <span>{item.topic}</span>
            </div>
            <h2>{item.title}</h2>
            <p>{item.summary}</p>
            <div className="course-card-bottom">
              <span>
                {data[item.id] === 'independent' ? (
                  <>
                    <Check size={15} /> Решено самостоятельно
                  </>
                ) : data[item.id] ? (
                  'Просмотрено'
                ) : (
                  'Открыть урок'
                )}
              </span>
              <ArrowRight size={17} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

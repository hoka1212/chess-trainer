import { ArrowRight, Bookmark, ChessBishop, ChessKnight, ChessPawn, GitBranch, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useCourses } from '../data'
import { KIND_LABEL, SIDE_LABEL, type Course, type CourseKind, type Side } from '../lib/courses'
import { openingStudioStore } from '../lib/openingStudio'
import { useStore } from '../lib/storage'

const STARTERS = ['italian', 'london', 'kings-indian']
const PIECES = { italian: ChessBishop, london: ChessPawn, 'kings-indian': ChessKnight }
const TABS = [
  { key: '', label: 'Все' },
  { key: 'white', label: 'За белых' },
  { key: 'black', label: 'За чёрных' },
  { key: 'saved', label: 'Мой репертуар' },
]

export function OpeningsPage() {
  const courses = useCourses()
  const saved = useStore(openingStudioStore)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [kind, setKind] = useState<CourseKind | ''>('')
  const [limit, setLimit] = useState(12)
  const tab = params.get('side') ?? ''
  const q = query.trim().toLowerCase().replaceAll('ё', 'е')
  const filtered = courses.filter(
    (course) =>
      (tab === 'saved' ? course.custom || saved.courses.includes(course.id) : !tab || course.side === (tab as Side)) &&
      (!kind || course.kind === kind) &&
      (!q ||
        `${course.name} ${course.nameEn ?? ''} ${course.eco ?? ''} ${course.summary}`
          .toLowerCase()
          .replaceAll('ё', 'е')
          .includes(q)),
  )
  const starters =
    !tab && !q && !kind ? STARTERS.map((id) => courses.find((course) => course.id === id)!).filter(Boolean) : []
  const main = filtered.filter((course) => !starters.some((starter) => starter.id === course.id))
  return (
    <div className="work-page library-work">
      <header className="work-heading">
        <div>
          <h1>Дебюты</h1>
          <p>Выберите дебют, изучите ответы соперника и доиграйте знакомую позицию.</p>
        </div>
        <Link className="work-button outline" to="/openings/new">
          <Plus size={18} /> Свой курс или PGN
        </Link>
      </header>
      <nav aria-label="Фильтры дебютов" className="work-tabs library-tabs">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => {
              setParams(key ? { side: key } : {}, { replace: true })
              setLimit(12)
            }}
          >
            {key === 'saved' && <Bookmark size={17} />}
            {label}
          </button>
        ))}
      </nav>
      <div className="library-filters">
        <label className="library-search">
          <Search size={19} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setLimit(12)
            }}
            aria-label="Найти дебют"
            placeholder="Название дебюта или код ECO"
          />
        </label>
        <label className="library-kind">
          <span>Тип</span>
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as typeof kind)
              setLimit(12)
            }}
          >
            <option value="">Все типы</option>
            <option value="opening">Дебюты</option>
            <option value="gambit">Гамбиты</option>
            <option value="traps">Ловушки</option>
          </select>
        </label>
      </div>
      {!!starters.length && (
        <section className="home-section">
          <div className="home-section-head">
            <h2>С чего начать</h2>
          </div>
          <div className="work-course-grid">
            {starters.map((course, index) => (
              <CourseCard key={course.id} course={course} saved={saved.courses.includes(course.id)} variant={index} />
            ))}
          </div>
        </section>
      )}
      <section className="home-section">
        <div className="home-section-head">
          <h2>{tab === 'saved' ? 'Сохранённые дебюты' : starters.length ? 'Остальная библиотека' : 'Результаты'}</h2>
          <span>{filtered.length} в подборке</span>
        </div>
        {main.length ? (
          <div className="work-course-grid">
            {main.slice(0, limit).map((course) => (
              <CourseCard key={course.id} course={course} saved={saved.courses.includes(course.id)} />
            ))}
          </div>
        ) : (
          <div className="work-panel work-empty">
            <Search size={30} />
            <h3>{tab === 'saved' && !q && !kind ? 'Репертуар пока пуст' : 'Дебюты по этим фильтрам не найдены'}</h3>
            <p>
              {tab === 'saved'
                ? 'В любом дебюте можно сохранить курс и отметить ходы, которые хотите играть.'
                : 'Попробуйте изменить запрос или показать все типы.'}
            </p>
            <button
              className="work-button outline"
              onClick={() => {
                setParams({})
                setQuery('')
                setKind('')
                setLimit(12)
              }}
            >
              Показать все дебюты
            </button>
          </div>
        )}
        {main.length > limit && (
          <div className="library-more">
            <button className="work-button outline" onClick={() => setLimit(limit + 12)}>
              Показать ещё {Math.min(main.length - limit, 12)}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}

function CourseCard({ course, saved, variant }: { course: Course; saved: boolean; variant?: number }) {
  const Piece = PIECES[course.id as keyof typeof PIECES] ?? ChessKnight
  return (
    <Link
      to={`/openings/${course.id}`}
      className={`work-course-card ${variant === undefined ? '' : `feature-card feature-${variant}`}`}
    >
      <div className="course-card-top">
        {variant === undefined ? (
          <span className="card-symbol">
            <GitBranch size={21} />
          </span>
        ) : (
          <span className="feature-piece" aria-hidden="true">
            <Piece size={31} strokeWidth={1.45} />
          </span>
        )}
        <span>
          {SIDE_LABEL[course.side]}
          {saved ? <Bookmark size={15} fill="currentColor" aria-label="В репертуаре" /> : null}
        </span>
      </div>
      <h3>{course.name}</h3>
      <p>{course.summary}</p>
      <div className="course-card-bottom">
        <span>
          {course.custom ? 'Мой курс' : KIND_LABEL[course.kind]}
          {course.eco && ` · ${course.eco}`}
        </span>
        <ArrowRight size={18} />
      </div>
    </Link>
  )
}

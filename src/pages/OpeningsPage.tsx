import { ArrowRight, Bookmark, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EditorialBand } from '../components/EditorialPhoto'
import { MotionTitle } from '../components/MotionTitle'
import { SECTION_ART } from '../lib/editorialPhotos'
import { useCourses } from '../data'
import { KIND_LABEL, SIDE_LABEL, type Course, type CourseKind, type Side } from '../lib/courses'
import { openingStudioStore } from '../lib/openingStudio'
import { useStore } from '../lib/storage'
import '../opening-editorial.css'

const STARTERS: Record<string, string> = { london: 'Первый дебют за белых', 'caro-kann': 'За чёрных против 1.e4', 'kings-indian': 'За чёрных против 1.d4' }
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
  const against = params.get('against')
  const q = query.trim().toLowerCase().replaceAll('ё', 'е')
  const filtered = courses.filter(
    (course) =>
      (tab === 'saved' ? course.custom || saved.courses.includes(course.id) : !tab || course.side === (tab as Side)) &&
      (!against || course.lines.some((line) => line.moves[0]?.san === against)) &&
      (!kind || course.kind === kind) &&
      (!q ||
        `${course.name} ${course.nameEn ?? ''} ${course.eco ?? ''} ${course.summary}`
          .toLowerCase()
          .replaceAll('ё', 'е')
          .includes(q)),
  )
  const starters =
    !tab && !q && !kind && !against ? Object.keys(STARTERS).map((id) => courses.find((course) => course.id === id)!).filter(Boolean) : []
  const main = filtered.filter((course) => !starters.some((starter) => starter.id === course.id))
  return (
    <div className="work-page library-work opening-library-editorial">
      <EditorialBand stage {...SECTION_ART['/openings']} titleId="opening-library-title" className="opening-library-band">
        <div className="library-title-copy editorial-band-copy">
          <MotionTitle id="opening-library-title">Дебюты</MotionTitle>
          <p>Разберите планы обеих сторон, проверьте ответы соперника и соберите свой репертуар.</p>
          <Link className="work-button outline" to="/openings/new">
            <Plus size={18} aria-hidden="true" /> Свой курс или PGN
          </Link>
        </div>
      </EditorialBand>
      <div className="library-controls">
        <nav aria-label="Фильтры дебютов" className="work-tabs library-tabs opening-editorial-tabs">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => {
                setParams(key ? { side: key } : {}, { replace: true })
                setLimit(12)
              }}
            >
              {key === 'saved' && <Bookmark size={17} aria-hidden="true" />}
              {label}
            </button>
          ))}
        </nav>
        <div className="library-filters">
          <label className="library-search">
            <Search size={18} aria-hidden="true" />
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
      </div>
      {!!starters.length && (
        <section className="library-editorial-section" aria-labelledby="opening-starters-title">
          <div className="library-section-title">
            <h2 id="opening-starters-title">С чего начать</h2>
          </div>
          <div className="library-editorial-starters">
            {starters.map((course) => (
              <CourseCard key={course.id} course={course} saved={saved.courses.includes(course.id)} featured />
            ))}
          </div>
        </section>
      )}
      <section className="library-editorial-section" aria-labelledby="opening-list-title">
        <div className="library-section-title">
          <h2 id="opening-list-title">
            {against ? `Курсы после 1.${against}` : tab === 'saved' ? 'Сохранённые дебюты' : starters.length ? 'Библиотека' : 'Результаты'}
          </h2>
          <span>{main.length} в подборке</span>
        </div>
        {main.length ? (
          <div className="library-editorial-index">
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

function CourseCard({ course, saved, featured = false }: { course: Course; saved: boolean; featured?: boolean }) {
  return (
    <Link
      to={`/openings/${course.id}`}
      className={featured ? 'library-opening-entry library-opening-feature' : 'library-opening-entry'}
    >
      <div className="library-opening-heading">
        <span className="library-opening-meta">
          {featured ? STARTERS[course.id] : `${SIDE_LABEL[course.side]} · ${course.custom ? 'Мой курс' : KIND_LABEL[course.kind]}`}
          {course.eco && ` · ${course.eco}`}
          {saved && <Bookmark size={13} fill="currentColor" role="img" aria-label="В репертуаре" />}
        </span>
        <h3>{course.name}</h3>
      </div>
      <p>{course.summary}</p>
      <ArrowRight className="library-opening-arrow" size={18} aria-hidden="true" />
    </Link>
  )
}

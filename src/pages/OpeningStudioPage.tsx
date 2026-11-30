import { Chess, type Move } from 'chess.js'
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  GitBranch,
  Library,
  Play,
  RotateCcw,
  ScanLine,
  Sparkles,
  Swords,
  Target,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ChessBoard, type BoardMove } from '../components/ChessBoard'
import { OpeningTactics } from '../components/OpeningTactics'
import { RepertoireCoverage } from '../components/RepertoireCoverage'
import { ConfirmButton } from '../components/ui'
import { useCourse } from '../data'
import { MODEL_STOPS, OPENING_PLANS } from '../data/openingPlans'
import { askBot } from '../engine/client'
import { botGameInProgress, startPositionGame } from '../lib/botGame'
import { positionKey, sideToColor, type Course } from '../lib/courses'
import { calculateOpening, courseAgainst, guideNote, guideReplies, moveConsequence, openingCandidates, openingPrompt, openingThreat } from '../lib/openingGuide'
import {
  boardFrom,
  branchesFor,
  courseGraph,
  courseStart,
  dueOpeningReviews,
  loadContinuations,
  loadDatabaseGame,
  loadGames,
  loadNamed,
  lookupPosition,
  openingStudioStore,
  recordOpeningReview,
  rememberOpening,
  repertoireKey,
  toUci,
  type Branch,
  type Candidates,
  type Continuations,
  type DatabaseMove,
  type DatabasePosition,
  type ModelGame,
  type NamedCatalog,
} from '../lib/openingStudio'
import { moveLabel, ruSan } from '../lib/pgn'
import { describeMoment } from '../lib/review'
import { isDue, practiceOrder } from '../lib/srs'
import { useStore } from '../lib/storage'
import { botGameStore, progressStore } from '../store'
import '../opening-editorial.css'

type Tab = 'moves' | 'plans' | 'games' | 'practice' | 'coverage' | 'tactics'
const TABS: { id: Tab; name: string; icon: typeof GitBranch }[] = [
  { id: 'moves', name: 'Изучение', icon: GitBranch },
  { id: 'practice', name: 'Тренировка', icon: Swords },
  { id: 'coverage', name: 'Карта репертуара', icon: BookmarkCheck },
  { id: 'tactics', name: 'Задачи', icon: Target },
  { id: 'plans', name: 'Планы', icon: BookOpen },
  { id: 'games', name: 'Партии', icon: Library },
]
const ReplayBoard3D = lazy(() => import('../visual/ReplayBoard3D'))
const count = (move: { white: number; draws: number; black: number }) => move.white + move.draws + move.black
const notation = (move: string) => ruSan(move)
function focusOpeningSection(id: 'opening-board-top' | 'opening-next-move', scroll = true) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  if (scroll) section?.scrollIntoView({ block: 'start' })
}

const SOURCE: Record<Branch['source'], string> = { course: 'В курсе', named: 'Именной вариант', game: 'Из партии' }

export function OpeningStudioPage() {
  const { courseId } = useParams()
  const course = useCourse(courseId)
  if (!course)
    return (
      <div className="work-page">
        <h1>Дебют не найден</h1>
        <Link to="/openings" className="work-button">
          Все дебюты
        </Link>
      </div>
    )
  return <Studio key={course.id} course={course} />
}

function Studio({ course }: { course: Course }) {
  const [params, setParams] = useSearchParams()
  const saved = useStore(openingStudioStore)
  const seed = useMemo(() => courseStart(course), [course])
  const supplied = params.get('position')
  const [timeline, setTimeline] = useState<string[]>(() => {
    const initial = supplied === null ? undefined : supplied ? supplied.split(',').slice(0, 220) : []
    try {
      if (initial) {
        boardFrom(initial)
        return initial
      }
    } catch {
      /* obsolete or invalid link */
    }
    return []
  })
  const [ply, setPly] = useState(timeline.length)
  const path = useMemo(() => timeline.slice(0, ply), [timeline, ply])
  const [games, setGames] = useState<ModelGame[]>([])
  const [databaseGame, setDatabaseGame] = useState<ModelGame>()
  const [continuations, setContinuations] = useState<Continuations>({})
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadNamed>>>()
  const [showNamed, setShowNamed] = useState(false)
  const [shareStatus, setShareStatus] = useState('')
  const [gameState, setGameState] = useState<'loading' | 'ready' | 'error'>(course.custom ? 'ready' : 'loading')
  const [practiceSeed, setPracticeSeed] = useState<string[] | null>(supplied !== null ? timeline : null)
  const [oriented, setOriented] = useState(course.side)
  const [remote, setRemote] = useState(!course.custom)
  const rawTab = params.get('tab')
  const tab = TABS.find((t) => t.id === rawTab)?.id ?? 'moves'
  const graph = useMemo(() => courseGraph(course, games), [course, games])
  const board = useMemo(() => boardFrom(path), [path])
  const fen = board.fen()
  const history = useMemo(() => boardFrom(timeline).history({ verbose: true }), [timeline])
  const local = useMemo(() => branchesFor(fen, graph, catalog), [fen, graph, catalog])
  const learned = useMemo(() => openingCandidates(course, board, local), [course, board, local])
  const recent = saved.recent[course.id]
  const against = courseAgainst(course)
  const fetchGames = tab === 'games' || tab === 'plans' || (tab === 'moves' && showNamed)
  const fetchContinuations = tab === 'moves' && learned.length === 0 && path.length >= 8

  useEffect(() => {
    if (!showNamed) return
    let live = true
    void loadNamed()
      .then((result) => {
        if (live) setCatalog(result)
      })
      .catch(() => {})
    return () => { live = false }
  }, [showNamed])
  useEffect(() => {
    if (course.custom || !fetchGames) return
    let live = true
      void loadGames(course.id)
        .then((result) => {
          if (live) {
            setGames(result)
            setGameState('ready')
          }
        })
        .catch(() => {
          if (live) setGameState('error')
        })
    return () => { live = false }
  }, [course.id, course.custom, fetchGames])
  useEffect(() => {
    if (course.custom || !fetchContinuations) return
    let live = true
      void loadContinuations(course.id)
        .then((result) => {
          if (live) setContinuations(result)
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [course.id, course.custom, fetchContinuations])

  const setLocation = (next: Tab, moves: string[], repeat = false) => {
    setParams(
      (current) => {
        const nextParams = new URLSearchParams(current)
        if (next === 'moves') nextParams.delete('tab')
        else nextParams.set('tab', next)
        nextParams.set('position', moves.join(','))
        if (next === 'practice' && repeat) nextParams.set('repeat', '1')
        else nextParams.delete('repeat')
        return nextParams
      },
      { replace: true, preventScrollReset: true },
    )
  }
  const chooseTab = (next: Tab) => {
    if (next !== 'practice') setPracticeSeed(null)
    setLocation(next, next === 'practice' ? practiceSeed ?? [] : path)
  }
  const go = (next: string[], target: Tab = tab) => {
    setTimeline(next)
    setPly(next.length)
    setShareStatus('')
    if (next.length) rememberOpening(course.id, next)
    setLocation(target, next)
  }
  const seek = (index: number) => {
    setPly(index)
    setShareStatus('')
    const next = timeline.slice(0, index)
    if (next.length) rememberOpening(course.id, next)
    setLocation(tab, next)
  }
  const enterMove = (uci: string) => {
    try {
      new Chess(fen).move(uci)
      if (board.turn() === sideToColor(course.side) && (learned.some((move) => move.uci === uci) || saved.moves[repertoireKey(course.id, fen)] === uci))
        recordOpeningReview(course.id, path)
      go([...path, uci])
      return true
    } catch {
      return false
    }
  }
  const openVariation = (next: string[]) => go(next, 'moves')
  const trainVariation = (next: string[], repeat = false) => {
    setPracticeSeed(next)
    setLocation('practice', next, repeat)
  }
  const resumeCourse = () => {
    if (!recent) return
    try {
      boardFrom(recent)
      openVariation(recent)
    } catch {
      openVariation([])
    }
  }
  const copyPosition = async () => {
    try {
      const url = new URL(window.location.href)
      const position = new URLSearchParams({ position: path.join(',') })
      url.hash = `/openings/${course.id}?${position}`
      await navigator.clipboard.writeText(url.href)
      setShareStatus('Ссылка на позицию скопирована.')
    } catch {
      setShareStatus('Скопируйте ссылку из адресной строки.')
    }
  }
  const setFavourite = () =>
    openingStudioStore.set((state) => ({
      ...state,
      courses: state.courses.includes(course.id)
        ? state.courses.filter((id) => id !== course.id)
        : [...state.courses, course.id],
    }))
  const favourite = saved.courses.includes(course.id)
  const savedPositions = Object.entries(saved.positions).filter(
    ([key]) => key.startsWith(course.id + '/') && saved.moves[key],
  )
  const introduction =
    ply === seed.length && path.every((move, index) => move === seed[index]) ? OPENING_PLANS[course.id]?.[0] : undefined
  return (
    <div className="work-page opening-work opening-studio-editorial">
      <nav className="opening-breadcrumb" aria-label="Путь к дебюту">
        <Link className="work-back" to="/openings">
          Все дебюты
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{course.name}</span>
      </nav>
      <header className="work-heading opening-heading">
        <div>
          <p className="work-kicker">
            {course.side === 'white' ? 'За белых' : 'За чёрных'}
            {course.eco ? ' · ' + course.eco : ''}
          </p>
          <h1>{course.name}</h1>
          <p>{course.summary}</p>
        </div>
        <button
          className={`work-button outline ${favourite ? 'is-selected' : ''}`}
          onClick={setFavourite}
          aria-pressed={favourite}
        >
          <Bookmark size={17} fill={favourite ? 'currentColor' : 'none'} /> {favourite ? 'В репертуаре' : 'В репертуар'}
        </button>
      </header>
      <nav aria-label="Разделы дебюта" className="work-tabs opening-editorial-tabs">
        {TABS.slice(0, 3).map(({ id, name, icon: Icon }) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => chooseTab(id)}>
            <Icon size={18} />
            {name}
          </button>
        ))}
        <details className="opening-extra">
          <summary>Ещё</summary>
          <div>
            {TABS.slice(3).map(({ id, name, icon: Icon }) => (
              <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={(event) => {
                chooseTab(id)
                event.currentTarget.closest('details')?.removeAttribute('open')
              }}><Icon size={16} />{name}</button>
            ))}
          </div>
        </details>
      </nav>
      {tab === 'moves' && (
        <div className="work-split opening-split opening-reading-layout">
          <section className="opening-board-column">
            <div className="opening-board-position work-branch-landing" id="opening-board-top" tabIndex={-1}>
              <p className="opening-turn-guide" role="status">{openingPrompt(course, board)}</p>
            <StudyBoard
              board={board}
              orientation={oriented}
              onMove={(move) => enterMove(toUci(move))}
              onFlip={() => setOriented(oriented === 'white' ? 'black' : 'white')}
              label="Варианты дебюта"
            />
            </div>
            <MoveTimeline history={history} ply={ply} onSeek={seek} />
            <div className="work-toolbar opening-board-actions">
              <button className="work-button" onClick={() => openVariation([])}>Изучить с начала</button>
              {!!recent?.length && recent.join(',') !== path.join(',') && <button className="work-button outline" onClick={resumeCourse}>Продолжить</button>}
              <PositionGameButton board={board} path={path} course={course} />
              <button className="work-button outline" onClick={() => trainVariation(path)}>
                Тренировать отсюда
              </button>
              {!!seed.length && <button className="work-link" onClick={() => go(seed)}>К ключевой позиции</button>}
              <button className="work-link" onClick={() => void copyPosition()}><Copy size={16} /> Ссылка на позицию</button>
              {shareStatus && <span className="work-muted" role="status">{shareStatus}</span>}
            </div>
          </section>
          <div className="opening-side">
            <MoveChoices
              key={fen}
              board={board}
              path={path}
              course={course}
              local={local}
              authored={learned}
              playedNote={history[ply - 1] ? branchesFor(history[ply - 1].before, graph).find((step) => step.uci === toUci(history[ply - 1]))?.comment : undefined}
              against={against}
              named={showNamed}
              onNamed={setShowNamed}
              onMove={enterMove}
              prepared={continuations[positionKey(fen)]}
              database={remote}
              onDatabase={setRemote}
              onGame={(game) => {
                setDatabaseGame(game)
                chooseTab('games')
              }}
            />
            {introduction && (
              <section className="opening-plan-preview" aria-labelledby="opening-plan-title">
                <p className="work-kicker">План дебюта</p>
                <h2 id="opening-plan-title">{introduction.title}</h2>
                <p>
                  {introduction.own} {introduction.opponent}
                </p>
                <button className="work-link" onClick={() => chooseTab('plans')}>
                  Разобрать планы <ArrowRight size={15} aria-hidden="true" />
                </button>
              </section>
            )}
            <details className="work-panel work-details opening-lines">
              <summary>
                <GitBranch size={17} aria-hidden="true" /> Перейти к учебной ветке <span>{course.lines.length}</span>
              </summary>
              <div className="work-line-list">
                {course.lines.map((line) => (
                  <button
                    key={line.key}
                    onClick={(event) => {
                      go(line.moves.map(toUci))
                      event.currentTarget.closest('details')?.removeAttribute('open')
                      focusOpeningSection('opening-board-top', window.matchMedia('(max-width: 720px)').matches)
                    }}
                  >
                    <span>{line.name}</span>
                    <small>{Math.ceil(line.moves.length / 2)} ходов</small>
                  </button>
                ))}
              </div>
            </details>
            {!!savedPositions.length && (
              <details className="work-panel work-details" open>
                <summary>
                  <Bookmark size={18} /> Мои ответы <span>{savedPositions.length}</span>
                </summary>
                <div className="work-line-list">
                  {savedPositions.map(([key, position]) => {
                    try {
                      const move = boardFrom(position).move(saved.moves[key])
                      const label = moveLabel(position.length, move.san)
                      return (
                        <button key={key} onClick={() => go(position)}>
                          <span>{label}</span>
                          <small>Открыть позицию</small>
                        </button>
                      )
                    } catch {
                      return null
                    }
                  })}
                </div>
              </details>
            )}
            <Link className="work-back" to={`/openings/${course.id}/lines`}>
              Комментарии по ходам и экспорт PGN
            </Link>
          </div>
        </div>
      )}
      {tab === 'plans' && <PlanPanel course={course} games={games} onOpen={openVariation} />}
      {tab === 'games' && (
        <ModelPanel
          key={databaseGame?.id}
          course={course}
          games={databaseGame ? [databaseGame, ...games.filter((game) => game.id !== databaseGame.id)] : games}
          loadState={gameState}
          onExplore={openVariation}
        />
      )}
      {tab === 'practice' && (
        <OpeningPractice
          key={(practiceSeed ?? []).join(',') + (params.get('repeat') ?? '')}
          course={course}
          graph={graph}
          named={catalog}
          initial={practiceSeed ?? []}
          repeat={params.get('repeat') === '1'}
          onTrain={trainVariation}
        />
      )}
      {tab === 'coverage' && (
        <RepertoireCoverage course={course} path={path} onOpen={openVariation} onTrain={trainVariation} />
      )}
      {tab === 'tactics' && <OpeningTactics course={course} path={path} />}
    </div>
  )
}

export function StudyBoard({
  board,
  orientation,
  onMove,
  onFlip,
  label,
}: {
  board: Chess
  orientation: 'white' | 'black'
  onMove?: (move: BoardMove) => boolean
  onFlip?: () => void
  label: string
}) {
  const last = board.history({ verbose: true }).at(-1)
  return (
    <section className="work-board" aria-label={label}>
      <div className="work-board-top">
        <span className={`turn-piece ${board.turn() === 'b' ? 'black' : ''}`} />
        <span>{board.isGameOver() ? 'Партия завершена' : board.turn() === 'w' ? 'Ход белых' : 'Ход чёрных'}</span>
        {onFlip && (
          <button className="work-icon" aria-label="Перевернуть доску" title="Перевернуть доску" onClick={onFlip}>
            <RotateCcw size={17} />
          </button>
        )}
      </div>
      <ChessBoard
        id="opening-work-board"
        fen={board.fen()}
        orientation={orientation}
        interactive={!!onMove}
        onMove={onMove}
        lastMove={last && { from: last.from, to: last.to }}
        showNotation
      />
    </section>
  )
}

function MoveTimeline({ history, ply, onSeek }: { history: Move[]; ply: number; onSeek: (ply: number) => void }) {
  const [expanded, setExpanded] = useState(false)
  const start = expanded ? 0 : Math.max(0, ply - 6)
  return (
    <div className="work-timeline">
      <div className="timeline-controls">
        <button className="work-icon" aria-label="К началу" title="К началу" onClick={() => onSeek(0)} disabled={!ply}>
          <RotateCcw size={16} />
        </button>
        <button
          className="work-icon"
          aria-label="Предыдущий ход"
          title="Предыдущий ход"
          onClick={() => onSeek(ply - 1)}
          disabled={!ply}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          className="work-icon"
          aria-label="Следующий ход"
          title="Следующий ход"
          onClick={() => onSeek(ply + 1)}
          disabled={ply === history.length}
        >
          <ChevronRight size={18} />
        </button>
        <button className="work-link" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? 'Свернуть запись' : 'Все ходы'}
        </button>
      </div>
      <div className="timeline-moves" aria-label="Запись ходов">
        {history.slice(start, expanded ? undefined : Math.min(history.length, ply + 3)).map((move, i) => (
          <button
            key={start + i}
            className={start + i + 1 === ply ? 'active' : ''}
            onClick={() => onSeek(start + i + 1)}
          >
            {moveLabel(start + i, move.san)}
          </button>
        ))}
        {!history.length && <span>Начальная позиция</span>}
      </div>
    </div>
  )
}

function MoveChoices({
  board,
  path,
  course,
  local,
  authored,
  playedNote,
  against,
  named,
  onNamed,
  prepared,
  onMove,
  database,
  onDatabase,
  onGame,
}: {
  board: Chess
  path: string[]
  course: Course
  local: Branch[]
  authored: Branch[]
  playedNote?: string
  against: string[]
  named: boolean
  onNamed: (active: boolean) => void
  onMove: (uci: string) => boolean
  prepared?: [string, number][]
  database: boolean
  onDatabase: (active: boolean) => void
  onGame: (game: ModelGame) => void
}) {
  const fen = board.fen()
  const legal = board.moves({ verbose: true })
  const saved = useStore(openingStudioStore)
  const key = repertoireKey(course.id, fen)
  const savedMove = saved.moves[key]
  const userTurn = board.turn() === sideToColor(course.side)
  const note = guideNote(course, board)
  const dangerous = useMemo(() => userTurn ? [] : guideReplies(course, board), [course, board, userTurn])
  const [state, setState] = useState<{ status: 'ready' | 'error'; data?: DatabasePosition; message?: string }>()
  const [retry, setRetry] = useState(0)
  const [limit, setLimit] = useState(4)
  const [showLegal, setShowLegal] = useState(false)
  const [calculating, setCalculating] = useState(false)
  const [calculated, setCalculated] = useState<Candidates>()
  const [sampleReply, setSampleReply] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [gettingGame, setGettingGame] = useState<string>()
  const [gameError, setGameError] = useState('')
  const [gameLoad, setGameLoad] = useState<AbortController>()
  const [engineRetry, setEngineRetry] = useState(0)
  const autoCalculate = userTurn && legal.length > 0 && !board.isGameOver() && !authored.length && !savedMove
  useEffect(() => {
    if (!autoCalculate) return
    let current = true
    void calculateOpening(fen).then((result) => {
      if (!current) return
      setCalculated(result.candidates)
      setSampleReply(result.reply)
    }).catch(() => {
      if (current) setError('Расчёт сейчас недоступен. Все легальные ходы можно сыграть на доске.')
    })
    return () => { current = false }
  }, [autoCalculate, fen, engineRetry])
  useEffect(() => () => gameLoad?.abort(), [gameLoad])
  useEffect(() => {
    if (!database || board.isGameOver()) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      const timeout = setTimeout(() => abort.abort('timeout'), 10_000)
      void lookupPosition(path, abort.signal)
        .then((data) => {
          if (!abort.signal.aborted) setState({ status: 'ready', data })
        })
        .catch((e: Error) => {
          if (!abort.signal.aborted || abort.signal.reason === 'timeout')
            setState({ status: 'error', message: abort.signal.aborted ? 'База долго отвечает.' : e.message })
        })
        .finally(() => clearTimeout(timeout))
    }, 360)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [database, path, board, retry])
  const live = database ? state?.data : undefined
  const observed = new Map<string, DatabaseMove>(live?.moves.map((move) => [move.uci, move]))
  const known = new Map(local.map((move) => [move.uci, move]))
  authored.forEach((move) => known.set(move.uci, move))
  const scores = new Map(calculated ? calculated.map((move) => [move.uci, move.score]) : prepared)
  const all = legal.filter(
    (move) =>
      showLegal ||
      dangerous.includes(toUci(move)) ||
      known.has(toUci(move)) ||
      observed.has(toUci(move)) ||
      scores.has(toUci(move)) ||
      savedMove === toUci(move),
  )
  const weight = (move: Move) => {
    const uci = toUci(move)
    return [
      uci === savedMove ? 1 : 0,
      uci === note?.reply ? 1 : 0,
      dangerous.includes(uci) ? 1 : 0,
      known.get(uci)?.source === 'course' ? 1 : 0,
      uci === calculated?.[0]?.uci ? 1 : 0,
      scores.get(uci) ?? -100_000,
      count(observed.get(uci) ?? { white: 0, draws: 0, black: 0 }),
      known.has(uci) ? 1 : 0,
    ]
  }
  all.sort((a, b) => {
    const x = weight(a),
      y = weight(b)
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]
    return a.san.localeCompare(b.san)
  })
  const save = (uci: string) => {
    if (savedMove !== uci) recordOpeningReview(course.id, path)
    openingStudioStore.set((previous) => {
      const moves = { ...previous.moves }
      const positions = { ...previous.positions }
      if (moves[key] === uci) {
        delete moves[key]
        delete positions[key]
      } else {
        moves[key] = uci
        positions[key] = path
      }
      return {
        ...previous,
        moves,
        positions,
        courses: previous.courses.includes(course.id) ? previous.courses : [...previous.courses, course.id],
      }
    })
  }
  const runEngine = async () => {
    setCalculating(true)
    setError('')
    try {
      const result = await calculateOpening(fen)
      setCalculated(result.candidates)
      setSampleReply(result.reply)
    } catch {
      setError('Расчёт не завершился. Попробуйте ещё раз.')
    } finally {
      setCalculating(false)
    }
  }
  const inspectGame = async (gameRef: NonNullable<DatabasePosition['topGames']>[number]) => {
    if (!database) return
    const { id, year, white, black, winner } = gameRef
    const request = new AbortController()
    setGameLoad(request)
    setGettingGame(id)
    setGameError('')
    const timeout = setTimeout(() => request.abort(), 12_000)
    try {
      const moves = await loadDatabaseGame(id, request.signal)
      const game = new Chess()
      const match = moves.findIndex((move) => {
        game.move(move)
        return positionKey(game.fen()) === positionKey(fen)
      })
      if (!request.signal.aborted)
        onGame({
          id,
          white: white.name,
          black: black.name,
          year,
          result: winner === 'white' ? '1–0' : winner === 'black' ? '0–1' : '½–½',
          anchor: Math.min(moves.length - 1, match >= 0 ? match + 1 : path.length),
          moves,
        })
    } catch {
      setGameError('Эта партия сейчас недоступна. Выберите другую или откройте её запись в базе.')
    } finally {
      clearTimeout(timeout)
      setGettingGame(undefined)
    }
  }
  const last = board.history({ verbose: true }).at(-1)
  const first = board.history()[0]
  const outside = first && against.length > 0 && !against.includes(first)
  const best = calculated && legal.find((move) => toUci(move) === calculated[0]?.uci)
  const proposed = legal.find((move) => toUci(move) === (note?.reply ?? authored[0]?.uci)) ?? best
  const threat = last && openingThreat(board, last)
  const explanation = proposed && (authored.find((move) => move.uci === toUci(proposed))?.comment ??
    moveConsequence(new Chess(proposed.after), proposed))
  return (
    <section
      className="work-panel move-panel work-branch-landing"
      id="opening-next-move"
      aria-labelledby="opening-next-move-title"
      tabIndex={-1}
    >
      <div className="work-panel-header">
        <div>
          <h2 id="opening-next-move-title">{userTurn ? 'Ваше продолжение' : 'Ответы соперника'}</h2>
          <p aria-live="polite">
            {last ? `После ${moveLabel(path.length - 1, last.san)}` : 'Начальная позиция'}
            {!board.isGameOver() && (board.turn() === 'w' ? ' · ход белых' : ' · ход чёрных')}
          </p>
        </div>
        <button
          type="button"
          className="work-button outline small back-to-board"
          onClick={() => focusOpeningSection('opening-board-top')}
        >
          К доске
        </button>
      </div>
      <p className="work-tip opening-position-idea">{note?.text ?? playedNote ?? (last
        ? moveConsequence(board, last)
        : against.length
          ? `Курс рассчитан на ${against.map((san) => `1.${notation(san)}`).join(' или ')}. Выберите первый ход белых.`
          : `${course.summary} Сделайте первый ход, чтобы открыть ответы соперника.`)}</p>
      {outside && <p className="work-muted">Первый ход {notation(first)} ведёт в другую систему. Можно исследовать эту позицию или <Link className="work-link" to={`/openings?side=black&against=${encodeURIComponent(first)}`}>открыть подходящие курсы</Link>.</p>}
      {autoCalculate && !calculated && !error && <p className="work-muted" role="status">Подбираем продолжение и возможный ответ соперника…</p>}
      {best && userTurn && (
        <p className="work-tip" role="status">
          <strong>Короткий расчёт · {notation(best.san)}</strong>
          {sampleReply && ` · возможный ответ ${sampleReply}.`}
          {' '}Проверьте оба хода на доске.
        </p>
      )}
      {database && state?.status === 'error' && (
        <p className="work-muted" role="status">
          {state.message}{' '}
          <button
            className="work-link"
            onClick={() => {
              setState(undefined)
              setRetry(retry + 1)
            }}
          >
            Повторить
          </button>
        </p>
      )}
      {error && (
        <p className="work-muted" role="status">
          {error}
          {' '}<button className="work-link" onClick={() => { setError(''); if (autoCalculate) setEngineRetry((n) => n + 1); else void runEngine() }}>Повторить расчёт</button>
        </p>
      )}
      {board.isGameOver() ? (
        <p className="work-tip">Партия окончена. Вернитесь на ход назад, чтобы исследовать другой вариант.</p>
      ) : (
        all.length === 0 && (
          <p className="work-tip">
            Можно сделать свой ход на доске, запросить расчёт или посмотреть все легальные ответы.
          </p>
        )
      )}
      <div className="branch-list">
        {all.slice(0, limit).map((move) => {
          const uci = toUci(move),
            source = known.get(uci),
            stats = observed.get(uci),
            score = scores.get(uci)
          const games = stats ? count(stats) : 0
          return (
            <div className="branch-row" key={uci}>
              <button
                className="branch-main"
                onClick={() => {
                  if (onMove(uci)) {
                    requestAnimationFrame(() => {
                      const mobile = window.matchMedia('(max-width: 720px)').matches
                      focusOpeningSection(mobile ? 'opening-board-top' : 'opening-next-move', mobile)
                    })
                  }
                }}
              >
                <strong>{notation(move.san)}</strong>
                <span className="branch-source" title={source?.comment ?? source?.label}>
                  {dangerous.includes(uci) ? 'Важное отклонение' : source?.comment ??
                    (source
                      ? SOURCE[source.source]
                      : stats
                        ? 'База партий'
                        : score !== undefined
                          ? 'Расчёт'
                          : 'Легальный ход')}
                </span>
                {score !== undefined && (
                  <small className="branch-score">
                    {Math.abs(score) >= 29000
                      ? score > 0
                        ? '+мат'
                        : '−мат'
                      : (score / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2, signDisplay: 'always' })}
                  </small>
                )}
                {games > 0 && (
                  <small className="branch-count" aria-label={`${games} партий`}>
                    {games.toLocaleString('ru-RU')}
                  </small>
                )}
                {stats && games > 0 && (
                  <span
                    className="branch-bar"
                    title={`Белые ${stats.white} · ничьи ${stats.draws} · чёрные ${stats.black}`}
                    aria-hidden="true"
                  >
                    <i style={{ flex: stats.white }} />
                    <i style={{ flex: stats.draws }} />
                    <i style={{ flex: stats.black }} />
                  </span>
                )}
              </button>
              {board.turn() === sideToColor(course.side) && (
                <button
                  className="work-icon"
                  aria-label={`${savedMove === uci ? 'Убрать из репертуара' : 'Запомнить ход'} ${notation(move.san)}`}
                  aria-pressed={savedMove === uci}
                  onClick={() => save(uci)}
                >
                  <Bookmark size={17} fill={savedMove === uci ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <div className="work-toolbar small">
        {all.length > limit && (
          <button className="work-link" onClick={() => setLimit(all.length)}>
            Ещё {all.length - limit}
          </button>
        )}
        {!board.isGameOver() && (
          <button
            className="work-link"
            onClick={() => {
              setShowLegal(!showLegal)
              setLimit(showLegal ? 4 : legal.length)
            }}
          >
            {showLegal ? 'Только варианты' : `Все легальные ходы (${legal.length})`}
          </button>
        )}
      </div>
      {!board.isGameOver() && (last || proposed) && (
        <details className="work-details opening-sources">
          <summary>Что происходит в позиции</summary>
          <dl className="variation-ideas">
            {last && <div><dt>Что изменилось</dt><dd>{moveConsequence(board, last)}</dd></div>}
            {last && <div><dt>На что обратить внимание</dt><dd>{threat ?? 'Проверьте шахи, взятия и фигуры без защиты.'}</dd></div>}
            {userTurn && proposed && <div><dt>Зачем играть {notation(proposed.san)}</dt><dd>{explanation}</dd></div>}
            <div><dt>Следующий план</dt><dd>{userTurn && sampleReply ? `Разыграйте ${sampleReply} и оцените новую позицию.` : 'Выберите ответ соперника и проверьте, можно ли продолжать прежний план.'}</dd></div>
          </dl>
        </details>
      )}
      {!!scores.size && (
        <p className="work-muted">Оценка в пешках с точки зрения стороны, чей ход. Короткий расчёт служит ориентиром.</p>
      )}
      <details className="work-details opening-sources">
        <summary>База партий и расчёт</summary>
        <label className="coverage-filter"><input type="checkbox" checked={named} onChange={(event) => onNamed(event.target.checked)} /> Именованные варианты и ветки из партий курса</label>
        <div className="database-controls">
          <label>
            База партий
            <select
              value={database ? 'masters' : ''}
              onChange={(e) => {
                setState(undefined)
                onDatabase(e.target.value === 'masters')
              }}
            >
              <option value="">Только локальные варианты</option>
              <option value="masters">Партии мастеров</option>
            </select>
          </label>
          <button
            className="work-button outline small"
            disabled={calculating || board.isGameOver()}
            onClick={() => void runEngine()}
          >
            <Sparkles size={16} aria-hidden="true" />
            {calculating ? 'Считаем…' : 'Расчёт ходов'}
          </button>
        </div>
        {database && !board.isGameOver() && !state && (
          <p className="work-muted" role="status">
            Загружаем партии…
          </p>
        )}
        {live?.opening && (
          <p className="work-muted">
            {live.opening.eco} · {live.opening.name}
          </p>
        )}
        {live && (
          <p className="work-muted">
            {count(live)
              ? count(live).toLocaleString('ru-RU') + ' партий из этой позиции'
              : 'Этой позиции в выбранной базе нет'}
          </p>
        )}
        {database && (
          <a className="work-source" href="https://lichess.org/analysis#explorer" target="_blank" rel="noreferrer">
            Источник статистики — Lichess
          </a>
        )}
      </details>
      {live && !!live.topGames?.length && (
        <details className="work-details database-games">
          <summary>Партии из этой позиции</summary>
          {live.topGames.map((game) => (
            <div className="database-game" key={game.id}>
              <span>
                {game.white.name} — {game.black.name} <small>{game.year}</small>
              </span>
              <button className="work-link" disabled={!!gettingGame} onClick={() => void inspectGame(game)}>
                {gettingGame === game.id ? 'Загрузка…' : 'Открыть партию'}
              </button>
            </div>
          ))}
          {gameError && <p role="status">{gameError}</p>}
        </details>
      )}
    </section>
  )
}

export function PositionGameButton({ board, path, course }: { board: Chess; path: string[]; course: Course }) {
  const existing = useStore(botGameStore)
  const navigate = useNavigate()
  return (
    <ConfirmButton
      className="work-button"
      size="lg"
      skipConfirm={!botGameInProgress(existing)}
      confirmLabel="Заменить текущую партию?"
      disabled={board.isGameOver()}
      onConfirm={() => {
        if (startPositionGame(path, sideToColor(course.side), course.name)) navigate('/play')
      }}
    >
      <Play size={16} /> Сыграть эту позицию
    </ConfirmButton>
  )
}

function PlanPanel({
  course,
  games,
  onOpen,
}: {
  course: Course
  games: ModelGame[]
  onOpen: (path: string[]) => void
}) {
  const authored = OPENING_PLANS[course.id]
  return (
    <div className="work-plan-layout">
      <section className="work-panel plan-intro">
        <BookOpen size={22} />
        <h2>Идея дебюта</h2>
        <p>{course.description ?? course.summary}</p>
        {!!course.ideas?.length && (
          <ul>
            {course.ideas.map((idea) => (
              <li key={idea}>{idea}</li>
            ))}
          </ul>
        )}
      </section>
      <div className="work-plan-grid">
        {authored?.map((plan) => {
          const line = course.lines.find((l) => l.id === plan.line)
          return (
            <article className="work-panel plan-card" key={plan.title}>
              <h2>{plan.title}</h2>
              <dl>
                <div>
                  <dt>Ваш план</dt>
                  <dd>{plan.own}</dd>
                </div>
                <div>
                  <dt>План соперника</dt>
                  <dd>{plan.opponent}</dd>
                </div>
                <div>
                  <dt>Что проверить</dt>
                  <dd>{plan.watch}</dd>
                </div>
              </dl>
              {line && (
                <button className="work-button outline" onClick={() => onOpen(line.moves.map(toUci))}>
                  Открыть позицию
                </button>
              )}
            </article>
          )
        })}
        <article className="work-panel plan-card">
          <h2>От дебюта к миттельшпилю</h2>
          <p>
            Найдите пешку, которую можно подорвать. Определите, кто лучше подготовлен к вскрытию линий. Затем проверьте,
            что меняет следующий ход соперника.
          </p>
          <div className="work-line-list">
            {games.map((game) => (
              <button key={game.id} onClick={() => onOpen(game.moves.slice(0, game.anchor))}>
                <span>
                  {game.white} — {game.black}
                </span>
                <small>Ход {Math.floor(game.anchor / 2) + 1}</small>
              </button>
            ))}
          </div>
          <Link className="work-link" to="/strategy">
            Уроки по структурам и планам
          </Link>
        </article>
      </div>
    </div>
  )
}

function ModelPanel({
  course,
  games,
  loadState,
  onExplore,
}: {
  course: Course
  games: ModelGame[]
  loadState: string
  onExplore: (path: string[]) => void
}) {
  const [id, setId] = useState('')
  const game = games.find((g) => g.id === id) ?? games[0]
  return (
    <div>
      <div className="work-panel model-list editorial-model-list">
        <div>
          <h2>Полные партии</h2>
          <p className="work-muted">В ключевых позициях предложите ход на доске, затем сравните его с партией.</p>
        </div>
        {game && (
          <label className="work-field">
            Партия
            <select value={game.id} onChange={(event) => setId(event.target.value)}>
              {games.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.white} — {item.black} · {item.year} · {item.result}
                  {MODEL_STOPS[item.id] ? ' · С пояснениями' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {!game && (
          <p role="status">
            {loadState === 'loading'
              ? 'Загружаем подборку…'
              : 'Подборка не открылась. Реальные партии можно найти на вкладке «Варианты» через базу партий.'}
          </p>
        )}
      </div>
      {game && <ModelBoard key={game.id} course={course} game={game} onExplore={onExplore} />}
    </div>
  )
}

function ModelBoard({
  course,
  game,
  onExplore,
}: {
  course: Course
  game: ModelGame
  onExplore: (path: string[]) => void
}) {
  const allHistory = useMemo(() => boardFrom(game.moves).history({ verbose: true }), [game])
  const remaining = allHistory.length - game.anchor
  const checkpoints =
    MODEL_STOPS[game.id] ??
    [
      {
        ply: game.anchor,
        question: 'Как продолжить после дебюта?',
        answer: 'Сравните ходы. Определите, какие фигуры получают новые поля и какие пешки можно подорвать.',
      },
      {
        ply: game.anchor + 2 * Math.ceil(remaining / 8),
        question: 'Какую угрозу нужно учесть перед своим ходом?',
        answer: 'Проверьте шахи, взятия и прямые угрозы. Затем сравните, как сыгранный ход решил задачи позиции.',
      },
      {
        ply: game.anchor + 2 * Math.ceil(remaining / 4),
        question: 'Какая фигура сейчас важнее всего для вашего плана?',
        answer: 'После хода из партии проверьте, какие поля теперь контролирует фигура и какой ответ есть у соперника.',
      },
    ].filter((point) => point.ply < allHistory.length)
  const [ply, setPly] = useState(checkpoints[0]?.ply ?? 0)
  const [answer, setAnswer] = useState<string>()
  const [reveal, setReveal] = useState(false)
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === '3d' ? '3d' : '2d'
  const setView = (next: '2d' | '3d') => {
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next === '3d') updated.set('view', '3d')
        else updated.delete('view')
        return updated
      },
      { replace: true },
    )
  }
  const stop = checkpoints.find((point) => point.ply === ply)
  const path = game.moves.slice(0, ply)
  const board = boardFrom(path)
  const seek = (next: number) => {
    setPly(next)
    setAnswer(undefined)
    setReveal(false)
  }
  const flatBoard = (
    <StudyBoard
      board={board}
      orientation={course.side}
      label="Доска образцовой партии"
      onMove={
        stop && !reveal
          ? (move) => {
              try {
                setAnswer(new Chess(board.fen()).move(toUci(move)).san)
              } catch {
                /* only legal attempts count */
              }
              return false
            }
          : undefined
      }
    />
  )
  return (
    <div className="work-split opening-split">
      <div>
        <div className="work-toolbar model-view-options" role="group" aria-label="Вид доски">
          <button className="work-button small outline" aria-pressed={view === '2d'} onClick={() => setView('2d')}>
            2D
          </button>
          <button className="work-button small outline" aria-pressed={view === '3d'} onClick={() => setView('3d')}>
            3D
          </button>
        </div>
        {view === '3d' ? (
          <Suspense
            fallback={
              <p className="work-tip" role="status">
                Загружаем объёмную доску…
              </p>
            }
          >
            <ReplayBoard3D board={board} orientation={course.side} />
          </Suspense>
        ) : (
          flatBoard
        )}
        <MoveTimeline history={allHistory} ply={ply} onSeek={seek} />
      </div>
      <div className="work-panel model-position">
        <h2>Моменты партии</h2>
        <div className="work-toolbar small">
          {checkpoints.map((point) => (
            <button
              className={`work-button small outline ${point.ply === ply ? 'is-selected' : ''}`}
              key={point.ply}
              onClick={() => seek(point.ply)}
            >
              {moveLabel(point.ply, allHistory[point.ply].san).split('.').shift()}
              {point.ply % 2 ? '…' : '.'} ход
            </button>
          ))}
        </div>
        {stop ? (
          <>
            <h3>{stop.question}</h3>
            {view === '3d' && !reveal && (
              <button className="work-link" onClick={() => setView('2d')}>
                Предложить ход на 2D-доске
              </button>
            )}
            {answer && (
              <p role="status" className="work-tip">
                Ваш вариант — {notation(answer)}.
              </p>
            )}
            {reveal && (
              <div className="work-tip">
                <strong>В партии сыграли {moveLabel(ply, allHistory[ply].san)}</strong>
                <p>{stop.answer}</p>
              </div>
            )}
            <div className="work-toolbar">
              <button className="work-button" onClick={() => setReveal(true)} disabled={reveal}>
                Показать ход и идею
              </button>
              <button className="work-button outline" onClick={() => seek(ply + 1)}>
                Сделать ход из партии
              </button>
            </div>
          </>
        ) : (
          <p className="work-muted">Листайте запись или выберите момент для самостоятельного решения.</p>
        )}
        <div className="work-toolbar">
          <PositionGameButton board={board} path={path} course={course} />
          <button className="work-link" onClick={() => onExplore(path)}>
            Посмотреть другие ходы
          </button>
        </div>
        <a
          className="work-source"
          href={`https://explorer.lichess.org/masters/pgn/${game.id}`}
          target="_blank"
          rel="noreferrer"
        >
          Источник партии / PGN
        </a>
      </div>
    </div>
  )
}

function OpeningPractice({
  course,
  graph,
  named,
  initial,
  onTrain,
  repeat,
}: {
  course: Course
  graph: ReturnType<typeof courseGraph>
  named?: NamedCatalog
  initial: string[]
  onTrain: (path: string[], repeat: boolean) => void
  repeat: boolean
}) {
  const [path, setPath] = useState(initial)
  const [mode, setMode] = useState<'book' | 'varied'>(repeat ? 'book' : 'varied')
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const [mistakes, setMistakes] = useState(0)
  const [played, setPlayed] = useState(0)
  const [lastTurn, setLastTurn] = useState<Move>()
  const [analysis, setAnalysis] = useState<{ move: Move; text: string }>()
  const [checking, setChecking] = useState(false)
  const analysisRequest = useRef(0)
  const [retry, setRetry] = useState(0)
  const [botFailed, setBotFailed] = useState(false)
  const saved = useStore(openingStudioStore)
  const lineProgress = useStore(progressStore)
  const board = useMemo(() => boardFrom(path), [path])
  const fen = board.fen()
  const side = sideToColor(course.side)
  const branches = useMemo(() => branchesFor(fen, graph, named), [fen, graph, named])
  const savedUci = saved.moves[repertoireKey(course.id, fen)]
  const authored = openingCandidates(course, board, branches)
  const finished = played >= 6 || board.isGameOver()
  const userTurn = !finished && board.turn() === side
  const expect = savedUci ? [savedUci] : authored.map((m) => m.uci)
  const due = dueOpeningReviews(saved, course.id)
  const dueLines = practiceOrder(course.lines, lineProgress).filter((line) => isDue(lineProgress[line.key]))
  useEffect(() => {
    if (finished || board.turn() === side) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const book = openingCandidates(course, board, branches)
        const detour = branches.filter((m) => m.source !== 'course')
        let move: string | null = null
        if (mode === 'varied' && book.length && Math.random() < 0.35) {
          move = (
            await askBot({ kind: 'deviate', startFen: fen, moves: [], level: 2, exclude: book.map((m) => m.uci) })
          ).move
        }
        const pool = book.length ? book : detour
        if (!move && pool.length) move = pool[Math.floor(Math.random() * pool.length)].uci
        if (!move) move = (await askBot({ kind: 'move', startFen: fen, moves: [], level: 2 })).move
        if (!cancelled && move) {
          new Chess(fen).move(move)
          setPath([...path, move])
          setHelp(false)
          setBotFailed(false)
          setNotice(
            book.length && !book.some((m) => m.uci === move)
              ? 'Соперник свернул с учебной линии. Найдите ответ по позиции.'
              : '',
          )
        } else if (!cancelled) {
          setBotFailed(true)
          setNotice('Ответ не найден. Нажмите «Повторить ответ».')
        }
      } catch {
        if (!cancelled) {
          setBotFailed(true)
          setNotice('Расчёт прервался. Нажмите «Повторить ответ».')
        }
      }
    }, 550)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [board, side, branches, fen, path, mode, retry, course, finished])
  const play = (input: BoardMove) => {
    if (!userTurn) return false
    const uci = toUci(input)
    let move: Move
    try {
      move = new Chess(fen).move(uci)
    } catch {
      return false
    }
    const matches = expect.includes(uci)
    const alternate = authored.some((step) => step.uci === uci)
    if (mode === 'book' && expect.length) {
      if (!matches) setMistakes((n) => n + 1)
      recordOpeningReview(course.id, path, matches && !help ? 0 : 1)
    }
    setPath([...path, uci])
    setHelp(false)
    setPlayed((n) => n + 1)
    setLastTurn(move)
    setNotice(
      matches
        ? `Ход из репертуара. ${authored.find((m) => m.uci === uci)?.comment ?? ''}`
        : alternate
          ? 'Ход есть в учебных вариантах. В вашем репертуаре сохранён другой ответ.'
          : expect.length
            ? `${notation(move.san)} — другой ход. Разберите его и сравните с записью.`
            : 'Ответ в репертуаре пока не задан. Позицию можно разобрать и сохранить свой ход.',
    )
    if (mode === 'book' && !matches) void analyseTurn(move)
    return true
  }
  const analyseTurn = async (move: Move) => {
    const request = ++analysisRequest.current
    setChecking(true)
    try {
      const best = await askBot({ kind: 'best', startFen: move.before, moves: [], timeMs: 450 })
      const recommendation = best.move ? new Chess(move.before).move(best.move) : null
      const after = new Chess(move.after)
      const reply = after.isGameOver()
        ? { move: null, score: after.isCheckmate() ? -30000 : 0 }
        : await askBot({ kind: 'best', startFen: move.after, moves: [], timeMs: 450 })
      if (request !== analysisRequest.current) return
      const answer = reply.move ? new Chess(move.after).move(reply.move) : null
      const loss = Math.max(0, best.score + reply.score)
      const description = recommendation ? describeMoment(move, recommendation.san, reply.move) : undefined
      const comparison =
        !recommendation || recommendation.san === move.san
          ? 'Ваш ход совпал с первым выбором движка.'
          : loss < 75
            ? `Разумная альтернатива по короткому расчёту. Сравните её с ${notation(recommendation.san)}.`
            : `${description?.skill === 'king' || description?.skill === 'safety' ? 'Пропущена угроза. ' : ''}${description?.explanation ?? ''} Рекомендация — ${notation(recommendation.san)}.`
      setAnalysis({ move, text: answer ? `${comparison} Один из ответов — ${notation(answer.san)}.` : comparison })
    } catch {
      if (request === analysisRequest.current) setAnalysis({ move, text: 'Расчёт прервался. Попробуйте ещё раз.' })
    } finally {
      if (request === analysisRequest.current) setChecking(false)
    }
  }
  return (
    <div className="work-split opening-split">
      <div>
        <StudyBoard
          board={board}
          orientation={course.side}
          label="Дебютная тренировка"
          onMove={userTurn ? play : undefined}
        />
        <div className="work-toolbar">
          <button
            className="work-button outline"
            onClick={() => {
              setPath(initial)
              setPlayed(0)
              setMistakes(0)
              setNotice('')
              setHelp(false)
              setLastTurn(undefined)
              setAnalysis(undefined)
              analysisRequest.current++
              setChecking(false)
              setBotFailed(false)
            }}
          >
            <RotateCcw size={16} /> Заново
          </button>
          <PositionGameButton board={board} path={path} course={course} />
        </div>
      </div>
      <section className="work-panel training-panel">
        <h2>Разыграйте вариант</h2>
        <label className="work-field">
          Режим
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as typeof mode)
              setNotice('')
            }}
          >
            <option value="varied">Практика с отклонениями</option>
            <option value="book">Проверка репертуара</option>
          </select>
        </label>
        <p>
          {mode === 'book'
            ? 'В знакомых позициях воспроизведите сохранённый или учебный ход.'
            : 'Бот меняет ответы. Если он вышел из знакомой линии, проверьте угрозы и продолжайте игру.'}
        </p>
        {userTurn && mode === 'book' && !expect.length && <p className="work-tip">Позиция ещё не в репертуаре. Сыграйте ход для разбора. Он не будет оценён как повторение.</p>}
        <p className="work-tip" role="status">
          {finished ? (board.isGameOver() ? 'Позиция доиграна.' : 'Учебный отрезок завершён. Разберите последний ход или выберите новую позицию.') : notice ||
            (board.isGameOver()
              ? 'Партия окончена.'
              : userTurn
                ? 'Ваш ход. Что изменил последний ход соперника?'
                : 'Соперник выбирает ответ…')}
        </p>
        <div className="work-toolbar">
          <button className="work-button outline" disabled={!userTurn || !expect.length} onClick={() => setHelp(true)}>
            <CircleHelp size={16} /> Вспомнить ответ
          </button>
          {!userTurn && botFailed && !finished && (
            <button
              className="work-link"
              onClick={() => {
                setNotice('')
                setBotFailed(false)
                setRetry(retry + 1)
              }}
            >
              Повторить ответ
            </button>
          )}
        </div>
        {lastTurn && (
          <div className="work-toolbar">
            <button className="work-button outline" disabled={checking} onClick={() => void analyseTurn(lastTurn)}>
              <Sparkles size={16} />
              {checking ? 'Считаем…' : 'Разобрать мой последний ход'}
            </button>
          </div>
        )}
        {lastTurn && analysis?.move === lastTurn && (
          <p className="work-tip" role="status">
            {analysis.text}
          </p>
        )}
        {help && userTurn && (
          <div className="work-tip">
            {expect
              .map((uci) => {
                try {
                  return notation(new Chess(fen).move(uci).san)
                } catch {
                  return null
                }
              })
              .filter(Boolean)
              .join(' или ')}
          </div>
        )}
        <p className="work-muted">
          Ваших ходов: {played} из 6
          {mode === 'book' ? ` · ходов вне записи: ${mistakes}` : ''}
        </p>
        <details className="work-details">
          <summary>Ввести ход</summary>
          <form
            className="work-toolbar"
            onSubmit={(event) => {
              event.preventDefault()
              const input = new FormData(event.currentTarget).get('move')
              try {
                if (typeof input === 'string' && play(new Chess(fen).move(input.trim()))) event.currentTarget.reset()
              } catch {
                setNotice('Введите легальный ход, например Nf3 или e2e4.')
              }
            }}
          >
            <input name="move" placeholder="Например, e2e4" aria-label="Ход в тренировке" disabled={!userTurn} />
            <button className="work-button outline" disabled={!userTurn}>
              Сделать ход
            </button>
          </form>
        </details>
        <details className="work-details opening-repeat" open>
          <summary>К повторению · {due.length + dueLines.length}</summary>
          {due.length === 0 && dueLines.length === 0 && <p className="work-muted">Изучайте или сохраняйте ответы. Они появятся здесь, когда придёт время повторить их с доски.</p>}
          <div className="work-line-list">
            {due.slice(0, 6).map(([key, item]) => {
              let label = 'Начальная позиция'
              try { label = boardFrom(item.path).history().slice(-3).map(notation).join(' ') || label } catch { return null }
              return <button key={key} onClick={() => onTrain(item.path, true)}><span>{label}</span><small>{item.progress.mistakes ? `Ошибок: ${item.progress.mistakes}` : 'Повторить'}</small></button>
            })}
          </div>
          {dueLines.length > 0 && <Link className="work-back" to={`/openings/${course.id}/train?mode=practice`}>Повторить записанные линии · {dueLines.length}</Link>}
          <Link className="work-back" to={`/openings/${course.id}/train?mode=learn`}><ScanLine size={17} /> Пройти записанную линию с подсказками</Link>
        </details>
      </section>
    </div>
  )
}

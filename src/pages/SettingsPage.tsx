import { useRef, useState } from 'react'
import { DownloadIcon, TrashIcon, UploadIcon } from '../components/icons'
import { EditorialBackdrop } from '../components/EditorialPhoto'
import { Button, Card, ConfirmButton, PageHeader, Segmented, Toggle } from '../components/ui'
import { useStore } from '../lib/storage'
import { EMPTY_LEARNING, learningStore } from '../lib/learning'
import { endingStore } from '../lib/endgames'
import { applyBackup, prepareBackup } from '../lib/backup'
import { openingStudioStore } from '../lib/openingStudio'
import { openingTacticsStore } from '../lib/openingTactics'
import { personalStore, strategyStore } from '../lib/personalPractice'
import {
  activityStore,
  ALL_STORES,
  BOARD_THEMES,
  botGameStore,
  botStatsStore,
  coordStore,
  progressStore,
  repertoireStore,
  settingsStore,
  type BoardTheme,
  type Settings,
} from '../store'

export function SettingsPage() {
  const settings = useStore(settingsStore)
  const set = (patch: Partial<Settings>) => settingsStore.set((s) => ({ ...s, ...patch }))
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [staged, setStaged] = useState<{ name: string; entries: ReturnType<typeof prepareBackup> }>()
  const [clearHistory, setClearHistory] = useState(false)
  const [clearNotes, setClearNotes] = useState(false)
  const [clearRepertoire, setClearRepertoire] = useState(false)

  const exportBackup = () => {
    const data = Object.fromEntries(ALL_STORES.map((s) => [s.key, s.get()]))
    const blob = new Blob(
      [JSON.stringify({ app: 'chess-trainer', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)],
      {
        type: 'application/json',
      },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chess-trainer-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const importBackup = async (file: File) => {
    setStaged(undefined)
    setMessage(null)
    try {
      if (file.size > 8_000_000) throw new Error('Резервная копия слишком большая.')
      setStaged({ name: file.name, entries: prepareBackup(JSON.parse(await file.text())) })
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'Файл не похож на резервную копию Chessboard.' : error instanceof Error ? error.message : 'Не удалось проверить резервную копию.')
    }
  }

  const restoreBackup = () => {
    if (!staged) return
    try {
      applyBackup(staged.entries, window.localStorage)
      setMessage('Данные восстановлены из резервной копии.')
      setStaged(undefined)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось восстановить данные.')
    }
  }

  const resetProgress = () => {
    learningStore.set((state) => ({ ...EMPTY_LEARNING, journal: clearNotes ? [] : state.journal }))
    endingStore.reset()
    progressStore.reset()
    openingTacticsStore.reset()
    strategyStore.reset()
    openingStudioStore.set((state) => ({
      ...state, reviews: {}, recent: {}, last: null,
      ...(clearRepertoire ? { courses: [], positions: {}, moves: {} } : {}),
    }))
    if (clearRepertoire) repertoireStore.reset()
    if (clearNotes) personalStore.reset()
    if (clearHistory) {
      coordStore.set((d) => ({ ...d, sessions: [], best: {}, squares: {} }))
      activityStore.reset()
      botStatsStore.reset()
      botGameStore.reset()
    }
    setMessage('Учебный прогресс сброшен. Выбранные дополнительные данные очищены.')
  }

  const deleteRepertoire = () => {
    const ids = new Set(repertoireStore.get().map((c) => c.id))
    const forRemainingCourses = <T,>(entries: Record<string, T>) =>
      Object.fromEntries(Object.entries(entries).filter(([key]) => !ids.has(key.split('/')[0])))
    repertoireStore.reset()
    progressStore.set(forRemainingCourses)
    openingStudioStore.set((state) => ({
      courses: state.courses.filter((id) => !ids.has(id)),
      moves: forRemainingCourses(state.moves),
      positions: forRemainingCourses(state.positions),
      reviews: forRemainingCourses(state.reviews),
      recent: forRemainingCourses(state.recent),
      last: state.last && !ids.has(state.last.courseId) ? state.last : null,
    }))
    setMessage('Собственные курсы удалены.')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="chess-photo-banner chess-photo-banner--compact chess-setup-photo">
        <EditorialBackdrop photo="board-overhead" position="62% 48%" />
        <PageHeader title="Настройки" />
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">Доска</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((key) => {
            const t = BOARD_THEMES[key]
            const active = settings.boardTheme === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => set({ boardTheme: key })}
                className={`rounded-xl border p-2 text-left transition ${active ? 'border-accent bg-surface-2' : 'border-line hover:bg-surface-2'}`}
              >
                <div className="grid aspect-square grid-cols-4 overflow-hidden rounded-md">
                  {Array.from({ length: 16 }, (_, i) => (
                    <div key={i} style={{ backgroundColor: (Math.floor(i / 4) + i) % 2 ? t.dark : t.light }} />
                  ))}
                </div>
                <div className={`mt-1.5 text-sm font-medium ${active ? 'text-accent' : 'text-muted'}`}>{t.name}</div>
              </button>
            )
          })}
        </div>
        <div className="mt-4 space-y-2">
          <Toggle
            checked={settings.showNotation}
            onChange={(showNotation) => set({ showNotation })}
            label="Подписи клеток (a–h, 1–8) на доске дебютов"
          />
          <Toggle checked={settings.animations} onChange={(animations) => set({ animations })} label="Анимация фигур и обложки" />
          <Toggle checked={settings.sound} onChange={(sound) => set({ sound })} label="Звуки ходов в партии" />
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-3 font-semibold">Дебютный тренажёр</h2>
        <div className="mb-3">
          <div className="mb-1.5 text-sm text-muted">Скорость ответа компьютера</div>
          <Segmented<number>
            value={settings.opponentDelay}
            onChange={(opponentDelay) => set({ opponentDelay })}
            options={[
              { value: 150, label: 'Быстро' },
              { value: 450, label: 'Обычно' },
              { value: 900, label: 'Медленно' },
            ]}
          />
        </div>
        <Toggle
          checked={settings.showComments}
          onChange={(showComments) => set({ showComments })}
          label="Показывать комментарии к ходам"
        />
      </Card>

      <Card className="mt-4">
        <h2 className="mb-1 font-semibold">Данные</h2>
        <p className="mb-3 text-sm text-muted">
          Прогресс, рекорды и репертуар хранятся в этом браузере. Сделайте резервную копию, чтобы
          перенести их на другое устройство.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={exportBackup}>
            <DownloadIcon size={16} /> Скачать резервную копию
          </Button>
          <Button onClick={() => fileRef.current?.click()}>
            <UploadIcon size={16} /> Восстановить
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importBackup(f)
              e.target.value = ''
            }}
          />
        </div>
        {staged && (
          <div className="work-tip">
            <strong>{staged.name}</strong>
            <p>Проверено разделов: {staged.entries.length}. Восстановление заменит данные в этих разделах.</p>
            <div className="work-toolbar">
              <Button onClick={restoreBackup}>Восстановить данные</Button>
              <Button variant="ghost" onClick={() => setStaged(undefined)}>Отмена</Button>
            </div>
          </div>
        )}
        <details className="mt-4 border-t border-line pt-4">
          <summary className="font-semibold">Сброс и удаление данных</summary>
          <p className="mt-2 text-sm text-muted">Сброс очищает результаты уроков, стратегии, дебютов, тактики и окончаний. При необходимости выберите дополнительные данные.</p>
          <div className="mt-3 space-y-2">
            <Toggle checked={clearHistory} onChange={setClearHistory} label="Партии с ботом, координаты и история активности" />
            <Toggle checked={clearNotes} onChange={setClearNotes} label="Личные позиции и заметки из разбора" />
            <Toggle checked={clearRepertoire} onChange={setClearRepertoire} label="Курсы, закладки и сохранённые ответы" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <ConfirmButton variant="danger" onConfirm={resetProgress} confirmLabel="Подтвердить сброс?">
              <TrashIcon size={16} /> Сбросить выбранные данные
            </ConfirmButton>
            <ConfirmButton variant="danger" onConfirm={deleteRepertoire} confirmLabel="Удалить все мои курсы?">
              <TrashIcon size={16} /> Удалить только мои курсы
            </ConfirmButton>
          </div>
        </details>
        {message && <p className="mt-3 text-sm text-accent" role="status">{message}</p>}
      </Card>
    </div>
  )
}

import { describe, expect, it } from 'vitest'
import { ALL_STORES, botPrefsStore, settingsStore } from '../store'
import { applyBackup, prepareBackup } from './backup'

const backup = (data: Record<string, unknown>) => ({ app: 'chess-trainer', version: 1, data })

describe('Chessboard backup', () => {
  it('can stage an export with every section', () => {
    const data = Object.fromEntries(ALL_STORES.map((store) => [store.key, store.get()]))
    expect(prepareBackup(backup(data))).toHaveLength(ALL_STORES.length)
  })

  it('restores board and piece preferences and accepts backups made before piece sets', () => {
    const [previous] = prepareBackup(backup({ [settingsStore.key]: { boardTheme: 'green' } }))
    const [current] = prepareBackup(backup({ [settingsStore.key]: { boardTheme: 'moss', pieceSet: 'celtic' } }))

    expect(previous.value).toMatchObject({ boardTheme: 'green', pieceSet: 'classic' })
    expect(current.value).toMatchObject({ boardTheme: 'moss', pieceSet: 'celtic' })
    expect(() => prepareBackup(backup({ [settingsStore.key]: { pieceSet: 'missing' } }))).toThrow('settings')
  })

  it('rejects a bad section before applying any of the backup', () => {
    const current = settingsStore.get()
    expect(() => prepareBackup(backup({
      [settingsStore.key]: { sound: !current.sound },
      [botPrefsStore.key]: { level: 'broken' },
    }))).toThrow('bot-prefs')
    expect(() => prepareBackup(backup({ [settingsStore.key]: { boardTheme: 'missing' } }))).toThrow('settings')
    expect(settingsStore.get()).toBe(current)
  })

  it('rolls back saved values and keeps the live state when a write fails', () => {
    const current = settingsStore.get()
    const values = new Map([[settingsStore.key, JSON.stringify(current)]])
    const staged = prepareBackup(backup({ [settingsStore.key]: { sound: !current.sound }, [botPrefsStore.key]: { level: 2 } }))
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (key === botPrefsStore.key) throw new Error('quota')
        values.set(key, value)
      },
      removeItem: (key: string) => { values.delete(key) },
    }
    expect(() => applyBackup(staged, storage)).toThrow('Хранилище браузера')
    expect(values.get(settingsStore.key)).toBe(JSON.stringify(current))
    expect(settingsStore.get()).toBe(current)
  })
})

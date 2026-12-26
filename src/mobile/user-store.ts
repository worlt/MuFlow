import type { UserState } from '../contract/types'
import { extra } from '../copy.extra'
import type { PandaBridge } from '../shared/api'
import { initialUserState, parseUserState, reduceUser } from '../shared/user-state'
import { storageRead, storageWrite } from './native-bridge'
import { RouteLibrary, validMobileId } from './route-library'

const primaryKey = 'user-state'
const backupKey = 'user-state-backup'

export function mobileUserStore(library = new RouteLibrary()): PandaBridge['user'] {
  let saved: string | null
  let state: UserState | undefined
  let corrupt: string | undefined
  let archiveId = 0
  let queue: Promise<unknown> = Promise.resolve()
  const listeners = new Set<(state: UserState) => void>()

  function run<T>(action: () => Promise<T>): Promise<T> {
    const result = queue.then(action)
    queue = result.catch(() => {})
    return result
  }

  async function load(): Promise<UserState> {
    if (state) return state
    try { saved = await storageRead(primaryKey) }
    catch { throw new Error(extra.stateCorrupt) }
    corrupt = undefined
    try {
      const loaded = saved === null ? initialUserState() : parseUserState(saved, validMobileId)
      if (saved) library.restore(saved, loaded)
      return state = loaded
    } catch {
      corrupt = saved ?? undefined
      throw new Error(extra.stateCorrupt)
    }
  }

  async function backup(restore = false): Promise<UserState | undefined> {
    try {
      const value = await storageRead(backupKey)
      if (value === null) return
      const parsed = parseUserState(value, validMobileId)
      if (restore) library.restore(value, parsed)
      return parsed
    } catch { return undefined }
  }

  async function persist(next: UserState, beforeWrite: (encoded: string) => Promise<void>): Promise<UserState> {
    const records = library.snapshot(next)
    const encoded = JSON.stringify(records.size ? { ...next, routeRecords: [...records.values()] } : next)
    try {
      await beforeWrite(encoded)
      await storageWrite(primaryKey, encoded)
    } catch { throw new Error(extra.saveError) }
    library.commit(records)
    saved = encoded
    corrupt = undefined
    state = next
    for (const listener of listeners) {
      try { listener(parseUserState(encoded, validMobileId)) }
      catch (error) { console.error('User state subscriber failed', error) }
    }
    return parseUserState(encoded, validMobileId)
  }

  return {
    get: () => run(async () => {
      await load()
      return saved === null ? initialUserState() : parseUserState(saved, validMobileId)
    }),
    dispatch: action => run(async () => {
      const next = reduceUser(await load(), action, validMobileId)
      return persist(next, encoded => storageWrite(backupKey, saved ?? encoded))
    }),
    subscribe: listener => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    recovery: () => run(async () => ({ needed: corrupt !== undefined, canRestore: corrupt !== undefined && !!await backup(), canExport: false })),
    recover: restore => run(async () => {
      const original = corrupt
      if (original === undefined) throw new Error(extra.stateCorrupt)
      const next = restore ? await backup(true) : initialUserState()
      if (!next) throw new Error(extra.stateCorrupt)
      return persist(next, () => storageWrite(`user-state-corrupt-${Date.now()}-${++archiveId}`, original))
    }),
    exportRecovery: async () => ({ status: 'cancelled' }),
  }
}

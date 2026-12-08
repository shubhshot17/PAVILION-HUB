/* Offline-first scoring storage.
 *
 * Persists two things per match in IndexedDB:
 *  - `snapshot`: the last MatchDetail the server returned, so the scorer and
 *    scorecard open instantly (and work fully offline).
 *  - `queue`: pending actions (balls, undos, crease changes) recorded while
 *    offline, replayed against the API when the connection returns.
 *
 * The queue holds raw API calls so replay is a straight loop; ball actions
 * also carry the local crease so the offline scorer can advance state exactly
 * like backend/services/matches.js does.
 */

import type { BallInput, MatchDetail } from './types'
import type { Crease, StoredBall } from './scoring'

export type OfflineAction =
  | { kind: 'ball'; ball: BallInput; crease: Crease; inningsIndex: number }
  | { kind: 'undo' }
  | { kind: 'crease'; data: { strikerId?: string; nonStrikerId?: string; bowlerId?: string } }
  | { kind: 'next-innings'; data: { strikerId: string; nonStrikerId: string; bowlerId: string } }
  | { kind: 'end-innings' }

interface OfflineEntry {
  matchId: string
  snapshot: MatchDetail | null
  /** The last ball seq the server has confirmed (snapshot.innings-derived). */
  queue: OfflineAction[]
  storedBalls: StoredBall[]
  savedAt: number
}

const DB_NAME = 'pavilion-hub'
const STORE = 'offline-matches'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB unavailable'))
  })
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode)
        const request = run(transaction.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('IndexedDB error'))
      }),
  )
}

const get = (matchId: string) => tx<OfflineEntry | undefined>('readonly', (s) => s.get(matchId))
const put = (entry: OfflineEntry) => tx('readwrite', (s) => s.put(entry, entry.matchId))

/** IndexedDB is unavailable (private mode, old WebView): fall back to in-memory only. */
const memory = new Map<string, OfflineEntry>()
const inMemory = (matchId: string) => memory.get(matchId)

function entry(matchId: string): OfflineEntry {
  return { matchId, snapshot: null, queue: [], storedBalls: [], savedAt: 0 }
}

/** Loads the cached snapshot + pending queue for a match, or null if nothing cached. */
export async function loadOffline(matchId: string): Promise<OfflineEntry | null> {
  try {
    return (await get(matchId)) ?? inMemory(matchId) ?? null
  } catch {
    return inMemory(matchId) ?? null
  }
}

/** Saves/overwrites the cached server snapshot and clears the queue (server is authoritative). */
export async function saveSnapshot(match: MatchDetail, storedBalls: StoredBall[] = []) {
  const existing = (await loadOffline(match.id)) ?? entry(match.id)
  const next: OfflineEntry = { matchId: match.id, snapshot: match, queue: [], storedBalls, savedAt: Date.now() }
  void existing // queue cleared: the snapshot is newer than any queued action
  return write(next)
}

function write(next: OfflineEntry) {
  memory.set(next.matchId, next)
  return put(next).catch(() => undefined) // memory copy still works if IDB fails
}

/** Appends an action taken while offline and updates the cached snapshot in place. */
export async function enqueue(matchId: string, action: OfflineAction, snapshot: MatchDetail, storedBalls: StoredBall[]) {
  const current = (await loadOffline(matchId)) ?? entry(matchId)
  return write({ ...current, queue: [...current.queue, action], snapshot, storedBalls, savedAt: Date.now() })
}

/** Drops the whole queue after a successful sync. */
export async function clearQueue(matchId: string) {
  const current = (await loadOffline(matchId))
  if (!current) return
  return write({ ...current, queue: [], savedAt: Date.now() })
}

export async function pendingCount(matchId: string): Promise<number> {
  return (await loadOffline(matchId))?.queue.length ?? 0
}

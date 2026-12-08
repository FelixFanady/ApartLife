type CacheEntry = {
  data: unknown
  fetchedAt: number
}

/** Rentang waktu data dianggap segar (ms) sebelum revalidasi di latar belakang. */
export const CACHE_FRESH_MS = 20_000

const entries = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<unknown>>()
let generation = 0

export function cacheGeneration() {
  return generation
}

export function getCached<T>(key: string): { data: T; fresh: boolean } | null {
  const hit = entries.get(key)
  if (!hit) return null
  return {
    data: hit.data as T,
    fresh: Date.now() - hit.fetchedAt < CACHE_FRESH_MS,
  }
}

export function setCached(key: string, data: unknown, gen: number) {
  if (gen !== generation) return
  entries.set(key, { data, fetchedAt: Date.now() })
}

export function dedupedFetch<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<T> {
  if (!force) {
    const pending = inflight.get(key)
    if (pending) return pending as Promise<T>
  }
  const gen = generation
  const p = fetcher()
    .then((data) => {
      setCached(key, data, gen)
      return data
    })
    .finally(() => {
      if (inflight.get(key) === p) inflight.delete(key)
    })
  inflight.set(key, p)
  return p
}

export function markApiCacheStale() {
  for (const entry of entries.values()) {
    entry.fetchedAt = 0
  }
}

export function clearApiCache() {
  generation++
  entries.clear()
  inflight.clear()
}

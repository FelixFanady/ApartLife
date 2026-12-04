import { useSyncExternalStore } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type PwaState = {
  isStandalone: boolean
  isIos: boolean
  isAndroid: boolean
  isOnline: boolean
  canInstall: boolean
  dismissed: boolean
  updateReady: boolean
}

const DISMISS_KEY = 'hunianhub.pwa.dismissed'

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function detectAndroid(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android/i.test(navigator.userAgent)
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let waitingWorker: ServiceWorker | null = null

let state: PwaState = {
  isStandalone: detectStandalone(),
  isIos: detectIos(),
  isAndroid: detectAndroid(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  canInstall: false,
  dismissed: typeof localStorage !== 'undefined' && localStorage.getItem(DISMISS_KEY) === '1',
  updateReady: false,
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const patch = (next: Partial<PwaState>) => {
  state = { ...state, ...next }
  emit()
}

let initialized = false

export function registerPwa() {
  if (typeof window === 'undefined' || initialized) return
  initialized = true

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    patch({ canInstall: true })
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    patch({ isStandalone: true, canInstall: false })
  })

  const mq = window.matchMedia('(display-mode: standalone)')
  mq.addEventListener?.('change', (e) => patch({ isStandalone: e.matches || detectStandalone() }))

  window.addEventListener('online', () => patch({ isOnline: true }))
  window.addEventListener('offline', () => patch({ isOnline: false }))

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) {
            waitingWorker = reg.waiting
            patch({ updateReady: true })
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing
            if (!installing) return
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                waitingWorker = installing
                patch({ updateReady: true })
              }
            })
          })
        })
        .catch(() => {
          // Abaikan jika browser memblokir SW di mode non-HTTPS / dev tertentu
        })
    })
  }
}

export async function triggerInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable'
  await deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  if (outcome === 'accepted') {
    deferredPrompt = null
    patch({ canInstall: false })
  }
  return outcome
}

export function dismissInstallBanner() {
  localStorage.setItem(DISMISS_KEY, '1')
  patch({ dismissed: true })
}

export function resetInstallBanner() {
  localStorage.removeItem(DISMISS_KEY)
  patch({ dismissed: false })
}

export function applyPwaUpdate() {
  if (!waitingWorker) {
    window.location.reload()
    return
  }
  waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => window.location.reload(),
    { once: true },
  )
}

export function usePwa(): PwaState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

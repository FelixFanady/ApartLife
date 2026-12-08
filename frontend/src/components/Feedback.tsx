import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

export type ToastTone = 'success' | 'error' | 'info'

type ToastItem = {
  id: number
  message: string
  tone: ToastTone
}

type FeedbackContextValue = {
  busy: boolean
  toast: (message: string, tone?: ToastTone) => void
  runWithLock: <T>(fn: () => Promise<T>, label?: string) => Promise<T | undefined>
}

const FeedbackCtx = createContext<FeedbackContextValue | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const lockRef = useRef(false)
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = nextId.current++
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }])
      window.setTimeout(() => dismiss(id), 3800)
    },
    [dismiss],
  )

  const runWithLock = useCallback(
    async <T,>(fn: () => Promise<T>, label = 'Memproses permintaan...'): Promise<T | undefined> => {
      if (lockRef.current) return undefined
      lockRef.current = true
      setBusyLabel(label)
      try {
        return await fn()
      } finally {
        lockRef.current = false
        setBusyLabel(null)
      }
    },
    [],
  )

  return (
    <FeedbackCtx.Provider value={{ busy: busyLabel !== null, toast, runWithLock }}>
      {children}

      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item toast-${t.tone}`}>
              <Icon name={t.tone === 'error' ? 'alert' : t.tone === 'success' ? 'check' : 'bell'} size={18} />
              <span className="toast-msg">{t.message}</span>
              <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Tutup notifikasi">
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {busyLabel !== null && (
        <div className="loading-blocker" role="alertdialog" aria-busy="true" aria-label={busyLabel}>
          <div className="loading-blocker-card">
            <span className="spinner" aria-hidden="true" />
            <span>{busyLabel}</span>
          </div>
        </div>
      )}
    </FeedbackCtx.Provider>
  )
}

export function useFeedback() {
  const ctx = useContext(FeedbackCtx)
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider')
  return ctx
}

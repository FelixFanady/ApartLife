import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

export type ToastTone = 'success' | 'error' | 'info'

type ToastItem = {
  id: number
  message: string
  tone: ToastTone
}

export type ConfirmOptions = {
  title: string
  item: string
  message?: string
}

type ConfirmState = ConfirmOptions & {
  step: 1 | 2
  resolve: (ok: boolean) => void
}

type FeedbackContextValue = {
  busy: boolean
  toast: (message: string, tone?: ToastTone) => void
  runWithLock: <T>(fn: () => Promise<T>, label?: string) => Promise<T | undefined>
  confirmDelete: (opts: ConfirmOptions) => Promise<boolean>
}

const FeedbackCtx = createContext<FeedbackContextValue | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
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

  const confirmDelete = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState({ ...opts, step: 1, resolve })
    })
  }, [])

  const closeConfirm = useCallback((result: boolean) => {
    setConfirmState((prev) => {
      if (prev) prev.resolve(result)
      return null
    })
  }, [])

  useEffect(() => {
    if (!confirmState) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeConfirm(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [confirmState, closeConfirm])

  return (
    <FeedbackCtx.Provider value={{ busy: busyLabel !== null, toast, runWithLock, confirmDelete }}>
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

      {confirmState && (
        <div className="confirm-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onClick={() => closeConfirm(false)}>
          <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-head">
              <span className="confirm-icon">
                <Icon name="alert" size={22} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 id="confirm-title" className="confirm-title">{confirmState.title}</h3>
                <p className="confirm-desc">
                  {confirmState.message ?? 'Tindakan ini akan menghapus data dari sistem secara permanen.'}
                </p>
              </div>
            </div>

            <div className="confirm-target">{confirmState.item}</div>

            {confirmState.step === 2 && (
              <div className="confirm-step2">
                <Icon name="alert" size={16} />
                <span>Konfirmasi kedua: klik <b>Ya, Hapus Permanen</b> untuk melanjutkan.</span>
              </div>
            )}

            <div className="confirm-actions">
              <button type="button" className="btn btn-ghost" onClick={() => closeConfirm(false)}>
                Batal
              </button>
              {confirmState.step === 1 ? (
                <button
                  type="button"
                  className="btn confirm-btn-step1"
                  onClick={() => setConfirmState((prev) => (prev ? { ...prev, step: 2 } : null))}
                >
                  Lanjutkan Hapus
                </button>
              ) : (
                <button
                  type="button"
                  className="btn confirm-btn-step2"
                  onClick={() => closeConfirm(true)}
                >
                  Ya, Hapus Permanen
                </button>
              )}
            </div>
          </div>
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

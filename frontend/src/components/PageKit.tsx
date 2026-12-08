import { useEffect, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { TODAY } from '@/lib/constants'
import '@/styles/services.css'
import '@/styles/pages.css'

export const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dateOf = (iso: string) => new Date(`${iso}T00:00`)
export const fmtLong = (iso: string) => dateOf(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtDate = (iso: string) => dateOf(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
export const daysFromToday = (iso: string) => Math.round((dateOf(iso).getTime() - dateOf(TODAY).getTime()) / 86_400_000)
export const relDay = (iso: string) => {
  const d = daysFromToday(iso)
  if (d === 0) return 'Hari ini'
  if (d === 1) return 'Besok'
  if (d === -1) return 'Kemarin'
  return d > 0 ? `${d} hari lagi` : `${-d} hari lalu`
}
export function nextDays(n: number) {
  const [y, m, d] = TODAY.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => new Date(y, m - 1, d + i))
}

export const isMobile = () => window.matchMedia('(max-width: 1023.98px)').matches

export function PageHead({ title, desc, action }: { title: string; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="svc-head">
      <div>
        <h1 className="h-page">{title}</h1>
        {desc && <div className="text-sm text-muted">{desc}</div>}
      </div>
      {action}
    </div>
  )
}

export function FormPanel({
  open,
  onClose,
  title,
  sub,
  icon,
  tone = 'green',
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  sub?: string
  icon: IconName
  tone?: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    if (isMobile()) document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  return (
    <>
      {open && <div className="scrim m-only" onClick={onClose} />}
      <section className={`card svc-side side-panel fac-sheet ${open ? 'open' : ''}`} role="dialog" aria-label={title}>
        <div className="sheet-grip m-only" />
        <div className={`bp-head tone-${tone}`}>
          <span className="fac-cover-icon" style={{ width: 44, height: 44 }}>
            <Icon name={icon} size={20} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="bp-title">{title}</div>
            {sub && <div className="bp-sub">{sub}</div>}
          </div>
          <button type="button" className="bp-close m-only" aria-label="Tutup" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </section>
    </>
  )
}

export function MobileAction({ label, icon = 'plus', onClick }: { label: string; icon?: IconName; onClick: () => void }) {
  return (
    <button className="btn btn-primary btn-block m-only" style={{ height: 50 }} onClick={onClick}>
      <Icon name={icon} size={18} /> {label}
    </button>
  )
}

export function Toast({ text, onClose }: { text: string | null; onClose: () => void }) {
  if (!text) return null
  return (
    <div className="notice" role="status" style={{ alignItems: 'flex-start' }}>
      <Icon name="check" size={18} style={{ flex: 'none', marginTop: 2 }} />
      <span style={{ flex: 1 }}>{text}</span>
      <button aria-label="Tutup pesan" onClick={onClose} style={{ color: 'inherit', flex: 'none' }}>
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}

export function EmptyState({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <div className="card empty">
      <span className="row-icon">
        <Icon name={icon} />
      </span>
      <div className="h-card">{title}</div>
      {text && <p className="text-sm text-muted">{text}</p>}
    </div>
  )
}

export function TextField({
  label,
  icon,
  value,
  onChange,
  placeholder,
  type = 'text',
  maxLength,
  hint,
  uppercase,
}: {
  label: string
  icon?: IconName
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  maxLength?: number
  hint?: string
  uppercase?: boolean
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input">
        {icon && <Icon name={icon} size={18} />}
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          onChange={(e) => onChange(uppercase ? e.target.value.toUpperCase() : e.target.value)}
        />
      </span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

function formatThousandsID(raw: string): string {
  if (!raw) return ''
  const [intPart, decPart] = raw.split('.')
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return decPart !== undefined ? `${formattedInt},${decPart}` : formattedInt
}

export function CurrencyField({
  label,
  value,
  onChange,
  placeholder = '0',
  hint,
  allowDecimal = false,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  hint?: string
  allowDecimal?: boolean
}) {
  const handleChange = (input: string) => {
    if (allowDecimal) {
      const cleaned = input.replace(/[^0-9,]/g, '')
      const parts = cleaned.split(',')
      const intDigits = parts[0].replace(/^0+(?=\d)/, '')
      if (parts.length > 1) {
        onChange(`${intDigits || '0'}.${parts[1].slice(0, 2)}`)
      } else {
        onChange(intDigits)
      }
      return
    }
    const digits = input.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    onChange(digits)
  }

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input">
        <span style={{ fontWeight: 700, color: 'var(--muted)', fontSize: 13 }}>Rp</span>
        <input
          type="text"
          inputMode={allowDecimal ? 'decimal' : 'numeric'}
          value={formatThousandsID(value)}
          placeholder={placeholder}
          onChange={(e) => handleChange(e.target.value)}
        />
      </span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function TextArea({ label, value, onChange, placeholder, maxLength = 300 }: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  maxLength?: number
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        <span className="text-xs text-muted" style={{ fontWeight: 600 }}>
          {value.length}/{maxLength}
        </span>
      </span>
      <textarea className="textarea" value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((o) => (
          <button type="button" key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function TileChoice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; icon: IconName; tone: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="tile-grid" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button type="button" key={o.value} role="radio" aria-checked={value === o.value} className="tile" onClick={() => onChange(o.value)}>
            <span className={`tile-icon soft-${o.tone}`}>
              <Icon name={o.icon} size={18} />
            </span>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Upload({ label, file, onFile, maxMb = 5 }: { label: string; file: File | null; onFile: (f: File | null) => void; maxMb?: number }) {
  return (
    <label className={`upload ${file ? 'has-file' : ''}`}>
      <input
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null
          onFile(f && f.size <= maxMb * 1024 * 1024 ? f : null)
        }}
      />
      <span className="row-icon">
        <Icon name={file ? 'check' : 'plus'} size={20} />
      </span>
      <div style={{ minWidth: 0 }}>
        <div className="row-title">{file ? file.name : label}</div>
        <div className="text-xs text-muted">{file ? 'Klik untuk mengganti' : `JPG atau PNG, maks. ${maxMb} MB`}</div>
      </div>
    </label>
  )
}

export function Stepper({
  steps,
  current,
  labels,
  icons,
  light,
}: {
  steps: string[]
  current: number
  labels: Record<string, string>
  icons: Record<string, IconName>

  light?: boolean
}) {
  return (
    <ol className={`stepper ${light ? 'compact' : 'on-dark'}`} style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => (
        <li key={s} className={i < current ? 'done' : i === current ? 'current' : ''} aria-current={i === current ? 'step' : undefined}>
          <span className="step-dot">
            <Icon name={i < current ? 'check' : icons[s]} size={14} strokeWidth={i < current ? 3 : 2} />
          </span>
          {labels[s]}
        </li>
      ))}
    </ol>
  )
}

export function QrArt({ value, size = 120 }: { value: string; size?: number }) {
  const n = 21
  const cells: [number, number][] = []
  let h = 2166136261
  const finder = (x: number, y: number) => {
    for (const [cx, cy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      const dx = x - cx
      const dy = y - cy
      if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) {
        if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return 0
        const edge = dx === 0 || dx === 6 || dy === 0 || dy === 6
        const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
        return edge || core ? 1 : 0
      }
    }
    return -1
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      h ^= value.charCodeAt((x + y * n) % value.length) + x * 7 + y
      h = Math.imul(h, 16777619)
      const f = finder(x, y)
      if (f === 1 || (f === -1 && ((h >>> 0) & 7) < 4)) cells.push([x, y])
    }
  return (
    <svg width={size} height={size} viewBox={`-1 -1 ${n + 2} ${n + 2}`} shapeRendering="crispEdges" aria-label={`Kode QR ${value}`} role="img">
      <rect x={-1} y={-1} width={n + 2} height={n + 2} fill="#fff" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0e3b32" />
      ))}
    </svg>
  )
}

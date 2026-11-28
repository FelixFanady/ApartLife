import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

export function Badge({ tone, children, pill }: { tone: Tone; children: ReactNode; pill?: boolean }) {
  return <span className={`badge ${tone} ${pill ? 'badge-pill' : ''}`}>{children}</span>
}

export function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="between" style={{ marginBottom: 12 }}>
      <h2 className="h-section">{title}</h2>
      {action}
    </div>
  )
}

/** Bar tersegmen seperti indikator "Charging" di referensi. */
export function SegmentBar({ percent, segments = 10, small }: { percent: number; segments?: number; small?: boolean }) {
  const on = Math.round((percent / 100) * segments)
  return (
    <div className={`segbar ${small ? 'sm' : ''}`} role="meter" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={i < on ? 'on' : ''} />
      ))}
    </div>
  )
}

/** Grafik batang membulat dengan garis rata-rata putus-putus. */
export function BarChart({
  data,
  highlight,
  unit,
  onSelect,
}: {
  data: { label: string; value: number }[]
  highlight?: number
  unit?: string
  /** Kalau diisi, tiap batang bisa dipencet */
  onSelect?: (index: number) => void
}) {
  const max = Math.max(...data.map((d) => d.value)) * 1.1
  const avg = data.reduce((s, d) => s + d.value, 0) / data.length
  const hi = highlight ?? data.length - 1
  return (
    <div className="bars">
      <div className="bars-avg" style={{ bottom: `${25 + (avg / max) * 130}px` }} />
      {data.map((d, i) => (
        <div
          key={d.label}
          className={`bar-col ${onSelect ? 'clickable' : ''}`}
          role={onSelect ? 'button' : undefined}
          tabIndex={onSelect ? 0 : undefined}
          aria-pressed={onSelect ? i === hi : undefined}
          aria-label={onSelect ? `${d.label}: ${d.value} ${unit ?? ''}` : undefined}
          onClick={onSelect ? () => onSelect(i) : undefined}
          onKeyDown={
            onSelect
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(i)
                  }
                }
              : undefined
          }
        >
          <div className={`bar ${i === hi ? 'hi' : ''}`} style={{ height: `${(d.value / max) * 130}px` }}>
            {i === hi && (
              <span className="bar-tip">
                {d.value}
                <span className="text-muted text-xs"> {unit}</span>
              </span>
            )}
          </div>
          <span className="bar-label">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

export function StatTile({ icon, value, label, link }: { icon: IconName; value: string; label: string; link?: boolean }) {
  return (
    <div className="card stat">
      <div className="stat-top">
        <span className="stat-icon">
          <Icon name={icon} size={18} />
        </span>
        {link && <Icon name="arrowUpRight" size={18} />}
      </div>
      <div>
        <div className="num-lg">{value}</div>
        <div className="text-xs text-muted">{label}</div>
      </div>
    </div>
  )
}

export function ListRow({
  icon,
  title,
  sub,
  end,
}: {
  icon: IconName
  title: ReactNode
  sub?: ReactNode
  end?: ReactNode
}) {
  return (
    <div className="row">
      <span className="row-icon">
        <Icon name={icon} size={20} />
      </span>
      <div className="row-main">
        <div className="row-title">{title}</div>
        {sub && <div className="row-sub">{sub}</div>}
      </div>
      {end && <div className="row-end">{end}</div>}
    </div>
  )
}

export function Toggle({
  on,
  onChange,
  label,
  light,
}: {
  on: boolean
  onChange: (v: boolean) => void
  label: string
  /** true kalau toggle diletakkan di atas latar terang */
  light?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      style={{
        width: 56,
        height: 30,
        borderRadius: 999,
        background: on ? 'var(--green-600)' : light ? 'var(--line-strong)' : 'rgba(255,255,255,.18)',
        position: 'relative',
        flex: 'none',
        transition: 'background .2s',
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: 3,
          left: on ? 29 : 3,
          width: 24,
          height: 24,
          borderRadius: '50%',
          background: '#fff',
          transition: 'left .2s',
        }}
      />
    </button>
  )
}

export const rupiah = (n: number) => 'Rp' + n.toLocaleString('id-ID')

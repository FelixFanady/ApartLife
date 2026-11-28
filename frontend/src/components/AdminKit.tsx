// Komponen bersama halaman admin: ringkasan angka, tab, tabel, dan panel detail.
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { Icon } from './Icon'
import { Toggle } from './ui'
import { EmptyState, isMobile } from './PageKit'
import '@/styles/admin.css'

export { PageHead, TextField, TextArea, Segmented, Upload, Toast, EmptyState, fmtDate, fmtLong, relDay, daysFromToday, Stepper } from './PageKit'

/* ---------- Ringkasan angka ---------- */

export type Kpi = { label: string; value: ReactNode; sub?: ReactNode; tone?: 'danger' | 'warning' | 'success' }

export function Kpis({ items }: { items: Kpi[] }) {
  return (
    <div className="kpis" style={{ '--kpi-cols': items.length } as CSSProperties}>
      {items.map((k) => (
        <div key={k.label} className="kpi">
          <div className="kpi-label">{k.label}</div>
          <div className={`kpi-value ${k.tone ?? ''}`}>{k.value}</div>
          {k.sub && <div className="kpi-sub">{k.sub}</div>}
        </div>
      ))}
    </div>
  )
}

/* ---------- Tab dan pencarian ---------- */

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="chips scroll" role="tablist">
      {items.map((i) => (
        <button key={i.value} role="tab" aria-selected={value === i.value} aria-pressed={value === i.value} className="chip" onClick={() => onChange(i.value)}>
          {i.label}
          {i.count !== undefined && <span className="chip-count">{i.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="input adm-search">
      <Icon name="search" size={18} />
      <input value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="toolbar">{children}</div>
}

export const match = (q: string, ...fields: (string | number | undefined | null)[]) => {
  const s = q.trim().toLowerCase()
  return !s || fields.some((f) => String(f ?? '').toLowerCase().includes(s))
}

/* ---------- Tabel ---------- */

export type Col<T> = { label: string; render: (r: T) => ReactNode; num?: boolean }

export function Cell({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <>
      <div className="cell-main">{main}</div>
      {sub && <div className="cell-sub">{sub}</div>}
    </>
  )
}

export function DataTable<T extends { id: string }>({
  rows,
  cols,
  onRow,
  selectedId,
  mobile,
  emptyText = 'Tidak ada data',
}: {
  rows: T[]
  cols: Col<T>[]
  onRow?: (r: T) => void
  selectedId?: string | null
  mobile: (r: T) => { title: ReactNode; sub?: ReactNode; end?: ReactNode }
  emptyText?: string
}) {
  if (!rows.length) return <EmptyState icon="search" title={emptyText} text="Coba ubah kata kunci atau filter." />
  return (
    <>
      <div className="card table-card desktop-table">
        <div className="table-wrap">
          <table className="table adm-table">
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c.label} className={c.num ? 'num' : ''}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className={`${onRow ? 'clickable' : ''} ${selectedId === r.id ? 'sel' : ''}`}
                  onClick={onRow ? () => onRow(r) : undefined}
                  tabIndex={onRow ? 0 : undefined}
                  onKeyDown={onRow ? (e) => e.key === 'Enter' && onRow(r) : undefined}
                >
                  {cols.map((c) => (
                    <td key={c.label} className={c.num ? 'num' : ''}>
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="list mobile-list">
        {rows.map((r) => {
          const m = mobile(r)
          return (
            <button key={r.id} className={`row adm-row ${selectedId === r.id ? 'sel' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
              <div className="row-main">
                <div className="row-title">{m.title}</div>
                {m.sub && <div className="row-sub">{m.sub}</div>}
              </div>
              {m.end && <div className="row-end">{m.end}</div>}
            </button>
          )
        })}
      </div>
    </>
  )
}

/* ---------- Layout dengan panel detail ---------- */

export function AdminLayout({ panelOpen, children }: { panelOpen: boolean; children: ReactNode }) {
  return <div className={`adm-layout ${panelOpen ? 'has-panel' : ''}`}>{children}</div>
}

/** Panel kanan di desktop, popup dari bawah di HP. */
export function SidePanel({ open, onClose, title, sub, children }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode }) {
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
      <aside className={`adm-panel ${open ? 'open' : ''}`} aria-hidden={!open} role="dialog" aria-label={typeof title === 'string' ? title : 'Detail'}>
        <div className="sheet-handle m-only" />
        <div className="adm-panel-head">
          <div style={{ minWidth: 0 }}>
            <div className="h-card" style={{ fontSize: 17 }}>
              {title}
            </div>
            {sub && <div className="text-xs text-muted">{sub}</div>}
          </div>
          <button className="icon-btn" aria-label="Tutup panel" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        {open && <div className="stack adm-panel-body">{children}</div>}
      </aside>
    </>
  )
}

/* ---------- Input tambahan ---------- */

export function SelectField({ label, value, onChange, options, hint }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input">
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={16} />
      </span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function ToggleRow({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="toggle-row">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="toggle-title">{label}</div>
        {sub && <div className="text-xs text-muted">{sub}</div>}
      </div>
      <Toggle on={on} onChange={onChange} label={label} light />
    </div>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="adm-actions">{children}</div>
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="kv">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="adm-section">
      <div className="detail-label">{title}</div>
      {children}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, rupiah } from '@/components/ui'
import { TODAY, invoiceTypeLabel, invoices as seed, paymentStatus, unit, type Invoice } from '@/data/mock'
import '@/styles/bills.css'

type Filter = 'all' | 'unpaid' | 'pending_verification' | 'paid'
type DueTone = 'neutral' | 'warning' | 'danger'

const typeIcon: Record<string, IconName> = {
  ipl: 'receipt',
  water: 'droplet',
  electricity_token: 'bolt',
  laundry: 'shirt',
  card_replacement: 'card',
  permit_deposit: 'building',
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const MAX_MB = 5

const daysUntil = (iso: string) => Math.round((new Date(iso).getTime() - new Date(TODAY).getTime()) / 86_400_000)
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const periodOf = (inv: Invoice) => {
  const [, y, m] = inv.invoice_number.split('/')
  return `${MONTHS[Number(m) - 1]} ${y}`
}
const vaNumber = (inv: Invoice) =>
  ('8808' + unit.unit_number.replace(/\D/g, '') + inv.invoice_number.slice(-4)).replace(/(\d{4})(?=\d)/g, '$1 ')

function dueInfo(inv: Invoice): { text: string; tone: DueTone } {
  if (inv.payment_status === 'paid') return { text: `Lunas ${inv.paid_at ? fmtDate(inv.paid_at) : ''}`, tone: 'neutral' }
  if (inv.payment_status === 'pending_verification') return { text: 'Sedang diverifikasi admin', tone: 'neutral' }
  const d = daysUntil(inv.due_date)
  if (d < 0) return { text: `Terlambat ${-d} hari`, tone: 'danger' }
  if (d === 0) return { text: 'Jatuh tempo hari ini', tone: 'danger' }
  if (d <= 3) return { text: `Jatuh tempo ${d} hari lagi`, tone: 'warning' }
  return { text: `Jatuh tempo ${fmtDate(inv.due_date)}`, tone: 'neutral' }
}

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Belum dibayar' },
  { key: 'pending_verification', label: 'Verifikasi' },
  { key: 'paid', label: 'Lunas' },
]

export default function Bills() {
  const [list, setList] = useState<Invoice[]>(seed)
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState(seed[0].id)
  // Detail baru muncul setelah tagihan dipencet
  const [active, setActive] = useState(false)
  const [sentId, setSentId] = useState<string | null>(null)

  // Tutup dengan Esc; di mobile kunci scroll halaman selama bottom sheet terbuka
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setActive(false)
    document.addEventListener('keydown', onKey)
    const mobile = window.matchMedia('(max-width: 1023.98px)').matches
    if (mobile) document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [active])

  const sorted = useMemo(() => [...list].sort((a, b) => b.invoice_number.localeCompare(a.invoice_number)), [list])
  const unpaid = sorted.filter((i) => i.payment_status === 'unpaid').sort((a, b) => a.due_date.localeCompare(b.due_date))
  const pending = sorted.filter((i) => i.payment_status === 'pending_verification')
  const paid = sorted.filter((i) => i.payment_status === 'paid')
  const total = unpaid.reduce((s, i) => s + i.total_amount, 0)
  const nearest = unpaid[0]
  const count: Record<Filter, number> = { all: sorted.length, unpaid: unpaid.length, pending_verification: pending.length, paid: paid.length }

  const shown = filter === 'all' ? sorted : sorted.filter((i) => i.payment_status === filter)
  const groups = useMemo(() => {
    const map = new Map<string, Invoice[]>()
    shown.forEach((inv) => map.set(periodOf(inv), [...(map.get(periodOf(inv)) ?? []), inv]))
    return [...map.entries()]
  }, [shown])

  const selected = list.find((i) => i.id === selectedId) ?? sorted[0]

  const open = (id: string) => {
    // Pencet tagihan yang sama sekali lagi untuk menutup detail
    if (active && id === selectedId) return setActive(false)
    setSelectedId(id)
    setActive(true)
  }

  const submitProof = (id: string, fileName: string) => {
    setList((l) => l.map((i) => (i.id === id ? { ...i, payment_status: 'pending_verification', proof_name: fileName } : i)))
    setSentId(id)
  }

  const heroStats: { key: Filter; icon: IconName; value: string; label: string }[] = [
    { key: 'unpaid', icon: 'receipt', value: `${unpaid.length} tagihan`, label: 'Belum dibayar' },
    { key: 'pending_verification', icon: 'clock', value: `${pending.length} tagihan`, label: 'Menunggu verifikasi' },
    { key: 'paid', icon: 'check', value: `${paid.length} tagihan`, label: 'Sudah lunas' },
  ]

  return (
    <div className={`bills ${active ? 'has-panel' : ''}`}>
      <div className="bills-head full">
        <div>
          <h1 className="h-page">Tagihan</h1>
          <div className="text-sm text-muted">
            Unit {unit.unit_number} · {unit.tower_block}
          </div>
        </div>
      </div>

      {/* Ringkasan */}
      <section className="card-hero bills-hero full">
        <div>
          <div className="text-sm text-muted">Total belum dibayar</div>
          <div className="bills-total">{rupiah(total)}</div>
          {nearest ? (
            <div className="inner-dark">
              <Icon name="clock" style={{ color: 'var(--green-200)', flex: 'none' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{invoiceTypeLabel[nearest.invoice_type]} · {rupiah(nearest.total_amount)}</div>
                <div className="text-xs text-muted">{dueInfo(nearest).text}</div>
              </div>
              <button className="btn btn-sm" style={{ background: '#fff', color: 'var(--green-900)' }} onClick={() => open(nearest.id)}>
                Bayar
              </button>
            </div>
          ) : (
            <div className="inner-dark">
              <Icon name="check" style={{ color: 'var(--green-200)' }} />
              <div className="text-sm">Semua tagihan sudah dibayar.</div>
            </div>
          )}
        </div>
        <div className="bills-hero-stats">
          {heroStats.map((s) => (
            <button key={s.key} className={`hero-stat ${filter === s.key ? 'on' : ''}`} onClick={() => setFilter(filter === s.key ? 'all' : s.key)}>
              <span className="hero-stat-icon">
                <Icon name={s.icon} size={18} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="hero-stat-val">{s.value}</div>
                <div className="text-xs text-muted">{s.label}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Daftar tagihan */}
      <div className="stack">
        <div className="chips scroll" role="group" aria-label="Filter tagihan">
          {filters.map((f) => (
            <button key={f.key} className="chip" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
              {f.label}
              <span className="chip-count">{count[f.key]}</span>
            </button>
          ))}
        </div>

        {groups.length === 0 && (
          <div className="card empty">
            <span className="row-icon">
              <Icon name="check" />
            </span>
            <div className="h-card">Tidak ada tagihan</div>
            <p className="text-sm text-muted">Belum ada tagihan dengan status ini.</p>
          </div>
        )}

        {groups.map(([period, items]) => (
          <section key={period} className="bill-group">
            <div className="between bill-group-head">
              <span>{period}</span>
              <span>{rupiah(items.reduce((s, i) => s + i.total_amount, 0))}</span>
            </div>
            <div className="list">
              {items.map((inv) => {
                const due = dueInfo(inv)
                const st = paymentStatus[inv.payment_status]
                return (
                  <button
                    key={inv.id}
                    className={`row bill-row ${active && inv.id === selected.id ? 'selected' : ''}`}
                    onClick={() => open(inv.id)}
                    aria-expanded={active && inv.id === selected.id}
                  >
                    <span className={`row-icon ti-${inv.invoice_type}`}>
                      <Icon name={typeIcon[inv.invoice_type] ?? 'receipt'} size={20} />
                    </span>
                    <div className="row-main">
                      <div className="row-title">{invoiceTypeLabel[inv.invoice_type]}</div>
                      <div className={`row-sub due-${due.tone}`}>{due.text}</div>
                    </div>
                    <div className="row-end">
                      <b style={{ fontSize: 15 }}>{rupiah(inv.total_amount)}</b>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Detail: panel kanan di desktop, bottom sheet di mobile */}
      {active && <div className="scrim m-only" onClick={() => setActive(false)} />}
      <aside className={`bill-panel ${active ? 'open' : ''}`} aria-label="Detail tagihan" aria-hidden={!active}>
        <div className="sheet-handle m-only" />
        <InvoiceDetail
          key={selected.id}
          inv={selected}
          justSent={sentId === selected.id}
          onClose={() => setActive(false)}
          onSubmit={submitProof}
        />
      </aside>
    </div>
  )
}

function InvoiceDetail({
  inv,
  justSent,
  onClose,
  onSubmit,
}: {
  inv: Invoice
  justSent: boolean
  onClose: () => void
  onSubmit: (id: string, fileName: string) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const st = paymentStatus[inv.payment_status]
  const due = dueInfo(inv)
  const va = vaNumber(inv)

  const copy = () => {
    navigator.clipboard?.writeText(va.replace(/\s/g, '')).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  const pick = (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`Ukuran file lebih dari ${MAX_MB} MB.`)
      setFile(null)
      return
    }
    setError('')
    setFile(f)
  }

  return (
    <div className="stack bill-detail">
      <div className="between">
        <div className="row-flex" style={{ gap: 12, minWidth: 0 }}>
          <span className={`row-icon ti-${inv.invoice_type}`}>
            <Icon name={typeIcon[inv.invoice_type] ?? 'receipt'} size={20} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="h-card">{invoiceTypeLabel[inv.invoice_type]}</div>
            <div className="text-xs text-muted">{inv.invoice_number}</div>
          </div>
        </div>
        <button className="icon-btn" aria-label="Tutup detail" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>

      <div className="bill-amount">
        <div className="text-xs text-muted">Total tagihan</div>
        <div className="num-xl">{rupiah(inv.total_amount)}</div>
        <Badge tone={st.tone} pill>
          {st.label}
        </Badge>
      </div>

      <dl className="kv">
        <div>
          <dt>Unit</dt>
          <dd>{unit.unit_number}</dd>
        </div>
        <div>
          <dt>Periode</dt>
          <dd>{periodOf(inv)}</dd>
        </div>
        <div>
          <dt>Jatuh tempo</dt>
          <dd className={inv.payment_status === 'unpaid' ? `due-${due.tone}` : ''}>{fmtDate(inv.due_date)}</dd>
        </div>
        {inv.paid_at && (
          <div>
            <dt>Dibayar</dt>
            <dd>{fmtDate(inv.paid_at)}</dd>
          </div>
        )}
      </dl>

      <div>
        <div className="detail-label">Rincian biaya</div>
        <div className="breakdown">
          {inv.items.map((it) => (
            <div className="between" key={it.label}>
              <span className="text-muted">{it.label}</span>
              <span>{rupiah(it.amount)}</span>
            </div>
          ))}
          <div className="divider" />
          <div className="between">
            <b>Total</b>
            <b>{rupiah(inv.total_amount)}</b>
          </div>
        </div>
      </div>

      {inv.payment_status === 'unpaid' && (
        <>
          <div className="divider" />
          <div className="detail-label">Cara bayar</div>
          <div className="pay-box">
            <div className="text-xs text-muted">1. Transfer ke Virtual Account BCA</div>
            <div className="between">
              <span className="va">{va}</span>
              <button className="btn btn-soft btn-sm" onClick={copy}>
                <Icon name={copied ? 'check' : 'copy'} size={15} />
                {copied ? 'Tersalin' : 'Salin'}
              </button>
            </div>
          </div>
          <div className="text-xs text-muted">2. Upload bukti transfer</div>
          <label className={`dropzone ${file ? 'has-file' : ''}`}>
            <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => pick(e.target.files?.[0])} />
            <span className="row-icon">
              <Icon name={file ? 'check' : 'plus'} size={20} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="row-title">{file ? file.name : 'Pilih foto atau PDF'}</div>
              <div className="text-xs text-muted">
                {file ? `${Math.max(1, Math.round(file.size / 1024))} KB · klik untuk mengganti` : `JPG, PNG, atau PDF, maks. ${MAX_MB} MB`}
              </div>
            </div>
          </label>
          {error && <div className="text-xs due-danger">{error}</div>}
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!file} onClick={() => file && onSubmit(inv.id, file.name)}>
            Kirim bukti pembayaran
          </button>
        </>
      )}

      {inv.payment_status === 'pending_verification' && (
        <>
          {justSent && (
            <div className="notice">
              <Icon name="check" size={18} />
              Bukti pembayaran terkirim.
            </div>
          )}
          <div className="divider" />
          <div className="detail-label">Status pembayaran</div>
          <ol className="timeline">
            <li className="done">
              <span className="tl-dot">
                <Icon name="check" size={12} strokeWidth={3} />
              </span>
              <div>
                <div className="tl-title">Bukti pembayaran dikirim</div>
                <div className="text-xs text-muted">{inv.proof_name ?? 'bukti_transfer.jpg'}</div>
              </div>
            </li>
            <li className="current">
              <span className="tl-dot" />
              <div>
                <div className="tl-title">Diverifikasi admin</div>
                <div className="text-xs text-muted">Biasanya selesai dalam 1×24 jam</div>
              </div>
            </li>
            <li>
              <span className="tl-dot" />
              <div>
                <div className="tl-title">Tagihan lunas</div>
                <div className="text-xs text-muted">Kuitansi bisa diunduh</div>
              </div>
            </li>
          </ol>
        </>
      )}

      {inv.payment_status === 'paid' && (
        <button className="btn btn-ghost btn-block">
          <Icon name="download" size={18} /> Unduh kuitansi
        </button>
      )}
    </div>
  )
}

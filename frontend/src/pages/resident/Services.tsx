import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Navigate, useLocation, useParams } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, ListRow, SectionHead, Toggle, rupiah } from '@/components/ui'
import {
  TODAY,
  facilities,
  laundryOrders,
  laundryPrices,
  laundryService,
  laundryStatus,
  laundrySteps,
  packages,
  unit,
} from '@/data/mock'
import '@/styles/services.css'

type Tab = 'paket' | 'laundry' | 'fasilitas'

const tabs: { key: Tab; label: string; icon: IconName; desc: string }[] = [
  { key: 'paket', label: 'Paket', icon: 'box', desc: 'Paket yang diterima front desk' },
  { key: 'laundry', label: 'Laundry', icon: 'shirt', desc: 'Pesan dan lacak cucian' },
  { key: 'fasilitas', label: 'Fasilitas', icon: 'calendar', desc: 'Booking fasilitas bersama' },
]

export default function Services() {
  const { tab } = useParams()
  const current = tabs.find((t) => t.key === tab)
  if (!current) return <Navigate to="/app/layanan/paket" replace />

  return (
    <div className="svc">
      <ServiceHeader current={current} />
      {current.key === 'paket' && <Packages />}
      {current.key === 'laundry' && <Laundry />}
      {current.key === 'fasilitas' && <Facilities />}
    </div>
  )
}

/* ---------- Header + dropdown pemilih layanan ---------- */

function ServiceHeader({ current }: { current: (typeof tabs)[number] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="svc-head">
      <div>
        <div className="svc-crumb">
          Layanan <Icon name="chevronRight" size={14} /> {current.label}
        </div>
        <h1 className="h-page">{current.label}</h1>
        <div className="text-sm text-muted">{current.desc}</div>
      </div>

      <div className={`svc-switch ${open ? 'open' : ''}`} ref={ref}>
        <button className="svc-switch-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={current.icon} size={18} />
          Ganti layanan
          <Icon name="chevronDown" size={16} className="chev" />
        </button>
        <div className="svc-menu" role="menu">
          {tabs.map((t) => (
            <NavLink key={t.key} to={`/app/layanan/${t.key}`} role="menuitem" className="svc-menu-item">
              <span className="row-icon">
                <Icon name={t.icon} size={18} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="row-title">{t.label}</div>
                <div className="row-sub">{t.desc}</div>
              </div>
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- Paket ---------- */

function Packages() {
  const waiting = packages.filter((p) => p.status === 'waiting_pickup')
  const history = packages.filter((p) => p.status === 'collected')
  const [copied, setCopied] = useState<string | null>(null)

  const copy = (id: string, text: string) =>
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(id)
      setTimeout(() => setCopied(null), 1500)
    })

  return (
    <div className="svc-grid">
      <section className="card-hero svc-hero svc-full">
        <div className="stack" style={{ gap: 14 }}>
          <div className="text-sm text-muted">Menunggu diambil</div>
          <div className="svc-hero-big">
            {waiting.length}
            <span>paket</span>
          </div>
          <div className="svc-facts">
            <span className="svc-fact">
              <Icon name="pin" size={14} /> Front desk lobby Tower A
            </span>
            <span className="svc-fact">
              <Icon name="clock" size={14} /> Buka 24 jam
            </span>
            <span className="svc-fact">
              <Icon name="card" size={14} /> Bawa kartu akses
            </span>
          </div>
        </div>
        <div className="pickup-code">
          <span>Sebutkan kode unit</span>
          <b>{unit.unit_number}</b>
          <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>saat mengambil paket</span>
        </div>
      </section>

      <section className="svc-main stack">
        <SectionHead title="Menunggu diambil" action={<span className="text-sm text-muted">{waiting.length} paket</span>} />
        {waiting.length === 0 ? (
          <div className="card empty">
            <span className="row-icon">
              <Icon name="check" />
            </span>
            <div className="h-card">Tidak ada paket</div>
            <p className="text-sm text-muted">Semua paket sudah diambil.</p>
          </div>
        ) : (
          <div className="pkg-grid">
            {waiting.map((p) => (
              <article key={p.id} className="card pkg-card">
                <div className="pkg-photo" aria-label={`Foto paket ${p.courier_name}`}>
                  <Icon name="box" size={30} />
                  <span className="pkg-courier">{p.courier_name}</span>
                </div>
                <div className="pkg-body">
                  <div className="between">
                    <div className="h-card">{p.courier_name}</div>
                    <Badge tone="warning">Belum diambil</Badge>
                  </div>
                  <dl className="kv small">
                    <div>
                      <dt>Resi</dt>
                      <dd className="mono">{p.receipt_number}</dd>
                    </div>
                    <div>
                      <dt>Penerima</dt>
                      <dd>{p.recipient_name}</dd>
                    </div>
                    <div>
                      <dt>Diterima</dt>
                      <dd>{p.received_at}</dd>
                    </div>
                  </dl>
                  <button className="btn btn-soft btn-sm btn-block" onClick={() => copy(p.id, p.receipt_number)}>
                    <Icon name={copied === p.id ? 'check' : 'copy'} size={15} />
                    {copied === p.id ? 'Resi tersalin' : 'Salin nomor resi'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="card svc-aside">
        <div className="card-head">
          <div className="h-card">Riwayat pengambilan</div>
          <span className="text-sm text-muted">{history.length} paket</span>
        </div>
        <div className="mini-list">
          {history.map((p) => (
            <div className="mini-row" key={p.id}>
              <span className="row-icon">
                <Icon name="check" size={18} />
              </span>
              <div className="row-main">
                <div className="row-title">{p.courier_name}</div>
                <div className="row-sub">
                  Diambil {p.collected_at} · {p.recipient_name}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/* ---------- Laundry ---------- */

type Order = (typeof laundryOrders)[number] & { notes?: string; express?: boolean }

const stepIcon: Record<string, IconName> = {
  order_placed: 'receipt',
  received: 'box',
  washing: 'droplet',
  ironing: 'shirt',
  ready_for_pickup: 'check',
  completed: 'sparkle',
}

const serviceIcon: Record<string, IconName> = {
  kiloan_cuci_setrika: 'shirt',
  kiloan_cuci_kering: 'droplet',
  satuan_dry_clean: 'sparkle',
}

function Laundry() {
  const [orders, setOrders] = useState<Order[]>(laundryOrders)
  const [service, setService] = useState('kiloan_cuci_setrika')
  const [notes, setNotes] = useState('')
  const [express, setExpress] = useState(false)
  const [notice, setNotice] = useState(false)

  const active = orders.find((o) => o.status !== 'completed')
  const activeIdx = active ? laundrySteps.indexOf(active.status) : -1
  const price = laundryPrices[service]
  const unitPrice = Math.round(price.price * (express ? 1.5 : 1))

  const submit = () => {
    setOrders((o) => [
      { id: `l${o.length + 1}`, service_type: service, weight_kg: null, total_cost: 0, status: 'order_placed', created_at: 'Hari ini', notes, express },
      ...o,
    ])
    setNotes('')
    setExpress(false)
    setNotice(true)
  }

  const nextStep = active && activeIdx < laundrySteps.length - 2 ? laundryStatus[laundrySteps[activeIdx + 1]].label : null

  return (
    <>
      {/* Pesanan aktif: kartu hijau selebar halaman, gaya sama dengan hero Paket */}
      {active ? (
        <section className="card-hero svc-hero laundry-hero">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <div className="text-sm text-muted">Pesanan aktif · {active.created_at}</div>
              <div className="laundry-title">{laundryService[active.service_type]}</div>
            </div>
            <ol className="stepper on-dark" aria-label="Progres laundry">
              {laundrySteps.map((s, i) => (
                <li key={s} className={i < activeIdx ? 'done' : i === activeIdx ? 'current' : ''} aria-current={i === activeIdx ? 'step' : undefined}>
                  <span className="step-dot">
                    <Icon name={i < activeIdx ? 'check' : stepIcon[s]} size={14} strokeWidth={i < activeIdx ? 3 : 2} />
                  </span>
                  {laundryStatus[s].label}
                </li>
              ))}
            </ol>
            <div className="svc-facts">
              <span className="svc-fact">
                <Icon name="box" size={14} /> {active.weight_kg ? `${active.weight_kg} kg` : 'Belum ditimbang'}
              </span>
              <span className="svc-fact">
                <Icon name="receipt" size={14} /> {active.total_cost ? rupiah(active.total_cost) : 'Menunggu timbang'}
              </span>
              <span className="svc-fact">
                <Icon name="clock" size={14} /> Estimasi {active.express ? '1 hari' : laundryPrices[active.service_type].eta}
              </span>
            </div>
          </div>
          <div className="pickup-code">
            <span>Status sekarang</span>
            <b className="status-big">{laundryStatus[active.status].label}</b>
            <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
              {nextStep ? `Berikutnya: ${nextStep}` : 'Ambil di ruang laundry B1'}
            </span>
          </div>
        </section>
      ) : (
        <section className="card empty">
          <span className="row-icon">
            <Icon name="shirt" />
          </span>
          <div className="h-card">Tidak ada pesanan aktif</div>
        </section>
      )}

    <div className="svc-grid">
      <div className="svc-col">

      <section className="svc-late stack">
        <SectionHead title="Riwayat pesanan" action={<span className="text-sm text-muted">{orders.length} pesanan</span>} />
        <div className="list">
          {orders.map((o) => (
            <ListRow
              key={o.id}
              icon={serviceIcon[o.service_type]}
              title={laundryService[o.service_type]}
              sub={`${o.created_at}${o.weight_kg ? ` · ${o.weight_kg} kg` : ''}${o.express ? ' · Express' : ''}`}
              end={
                <>
                  <Badge tone={laundryStatus[o.status].tone}>{laundryStatus[o.status].label}</Badge>
                  <span className="text-xs" style={{ fontWeight: 700 }}>
                    {o.total_cost ? rupiah(o.total_cost) : 'Belum ditimbang'}
                  </span>
                </>
              }
            />
          ))}
        </div>
      </section>
      </div>

      <section className="card svc-side side-panel">
        <div className="card-head">
          <div>
            <div className="h-card">Pesan laundry</div>
            <div className="text-xs text-muted">Staf menjemput cucian ke unit {unit.unit_number}</div>
          </div>
        </div>

        <div className="opt-list" role="radiogroup" aria-label="Jenis layanan">
          {Object.entries(laundryService).map(([key, label]) => (
            <button key={key} role="radio" aria-checked={service === key} className="opt" onClick={() => setService(key)}>
              <span className="row-icon">
                <Icon name={serviceIcon[key]} size={18} />
              </span>
              <div className="row-main">
                <div className="row-title">{label}</div>
                <div className="row-sub">
                  {rupiah(laundryPrices[key].price)} / {laundryPrices[key].unit} · {laundryPrices[key].eta}
                </div>
              </div>
              <span className="opt-radio" />
            </button>
          ))}
        </div>

        <label className="field">
          <span className="field-label">Catatan (opsional)</span>
          <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: pisahkan baju putih" maxLength={200} />
        </label>

        <div className="switch-row">
          <Icon name="sparkle" size={20} style={{ color: 'var(--warning)', flex: 'none' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Layanan express</div>
            <div className="text-xs text-muted">Selesai 1 hari, harga +50%</div>
          </div>
          <Toggle on={express} onChange={setExpress} label="Layanan express" light />
        </div>

        <div className="sum">
          <div className="between">
            <span className="text-muted">Harga</span>
            <span>
              {rupiah(unitPrice)} / {price.unit}
            </span>
          </div>
          <div className="between">
            <span className="text-muted">Estimasi selesai</span>
            <span>{express ? '1 hari' : price.eta}</span>
          </div>
          <div className="divider" />
          <div className="text-xs text-muted">Total final dihitung setelah cucian ditimbang staf.</div>
        </div>

        <button className="btn btn-primary btn-block" style={{ height: 48 }} onClick={submit}>
          Pesan & jadwalkan jemput
        </button>
        {notice && (
          <div className="notice">
            <Icon name="check" size={18} /> Pesanan dibuat. Staf akan menjemput hari ini.
          </div>
        )}
      </section>
    </div>
    </>
  )
}

/* ---------- Fasilitas ---------- */

type Booking = { id: string; facility_id: string; date: string; start: string; end: string; status: 'confirmed' | 'cancelled' }
type Facility = (typeof facilities)[number]
type Slot = { start: string; end: string; off: boolean }

const NOW_MIN = 15 * 60 + 55 // jam demo 15:55, slot sebelum ini hari ini sudah lewat
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateOf = (iso: string) => new Date(`${iso}T00:00`)
const fmtLong = (iso: string) => dateOf(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
const daysFromToday = (iso: string) => Math.round((dateOf(iso).getTime() - dateOf(TODAY).getTime()) / 86_400_000)
const relDay = (iso: string) => {
  const d = daysFromToday(iso)
  return d === 0 ? 'Hari ini' : d === 1 ? 'Besok' : `${d} hari lagi`
}

const [ty, tm, td] = TODAY.split('-').map(Number)
const days = Array.from({ length: 7 }, (_, i) => new Date(ty, tm - 1, td + i))

const periods = [
  { label: 'Pagi', from: 0, to: 11 * 60 },
  { label: 'Siang', from: 11 * 60, to: 15 * 60 },
  { label: 'Sore', from: 15 * 60, to: 18 * 60 },
  { label: 'Malam', from: 18 * 60, to: 24 * 60 },
]

/** Slot yang sudah dipesan penghuni lain (data contoh, acak tapi tetap sama setiap render, ~30% terisi). */
function takenByOthers(fid: string, date: string, start: string) {
  let h = 2166136261
  for (const c of fid + date + start) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 10 < 3
}

function buildSlots(f: Facility, date: string, bookings: Booking[]): Slot[] {
  const dur = f.slot_duration_minutes
  const out: Slot[] = []
  for (let s = toMin(f.open_time); s + dur <= toMin(f.close_time); s += dur) {
    const start = toTime(s)
    const mine = bookings.some((b) => b.status === 'confirmed' && b.facility_id === f.id && b.date === date && b.start === start)
    const past = date === TODAY && s < NOW_MIN
    out.push({ start, end: toTime(s + dur), off: mine || past || takenByOthers(f.id, date, start) })
  }
  return out
}

function Facilities() {
  const [bookings, setBookings] = useState<Booking[]>([
    { id: 'b1', facility_id: 'f1', date: '2026-11-29', start: '07:00', end: '08:00', status: 'confirmed' },
  ])
  const [fid, setFid] = useState<string>('f1')
  const [date, setDate] = useState(isoOf(days[0]))
  const [slot, setSlot] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const f = facilities.find((x) => x.id === fid) ?? facilities[0]
  const slots = useMemo(() => buildSlots(f, date, bookings), [f, date, bookings])
  const chosen = slots.find((s) => s.start === slot)
  const freeCount = slots.filter((s) => !s.off).length
  const upcoming = bookings
    .filter((b) => b.status === 'confirmed')
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length

  // HP: form booking muncul sebagai popup dari bawah setelah kartu fasilitas dipencet
  const [sheet, setSheet] = useState(false)
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [sheet])

  const pickFacility = (id: string) => {
    setFid(id)
    setSlot(null)
    setNotice(null)
    if (window.matchMedia('(max-width: 1023.98px)').matches) setSheet(true)
  }
  const pickDate = (iso: string) => {
    setDate(iso)
    setSlot(null)
    setNotice(null)
  }
  const confirm = () => {
    if (!chosen) return
    setBookings((b) => [...b, { id: `b${b.length + 1}`, facility_id: f.id, date, start: chosen.start, end: chosen.end, status: 'confirmed' }])
    setNotice(`${f.name}, ${fmtLong(date)} pukul ${chosen.start}–${chosen.end}`)
    setSlot(null)
  }
  const cancel = (id: string) => setBookings((b) => b.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)))

  return (
    <div className="svc-grid">
      <div className="svc-col">
        {/* Pilih fasilitas */}
        <section className="stack">
          <SectionHead
            title="Pilih fasilitas"
            action={<span className="text-sm text-muted">{facilities.filter((x) => x.is_active).length} dari {facilities.length} buka</span>}
          />
          <div className="fac-grid">
            {facilities.map((x) => {
              const today = buildSlots(x, TODAY, bookings)
              const free = today.filter((s) => !s.off).length
              const selected = x.id === fid
              return (
                <button
                  key={x.id}
                  className={`fac-card ${selected ? 'on' : ''}`}
                  aria-pressed={selected}
                  disabled={!x.is_active}
                  onClick={() => pickFacility(x.id)}
                >
                  <div className={`fac-cover tone-${x.tone}`}>
                    <span className="fac-cover-icon">
                      <Icon name={x.icon} size={26} />
                    </span>
                    <span className={`fac-status ${x.is_active ? 'open' : 'closed'}`}>{x.is_active ? 'Buka' : 'Tutup'}</span>
                    {selected && (
                      <span className="fac-check" aria-hidden="true">
                        <Icon name="check" size={14} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div className="fac-body">
                    <div>
                      <div className="h-card">{x.name}</div>
                      <div className="fac-note">
                        <Icon name="pin" size={12} /> {x.note}
                      </div>
                    </div>
                    <div className="fac-meta">
                      <span>
                        <Icon name="users" size={13} /> Maks {x.max_capacity}
                      </span>
                      <span>
                        <Icon name="clock" size={13} /> {x.open_time}–{x.close_time}
                      </span>
                    </div>
                    {x.is_active ? (
                      <div className="fac-avail">
                        <div className="between text-xs">
                          <span className="text-muted">Sisa slot hari ini</span>
                          <b>
                            {free}/{today.length}
                          </b>
                        </div>
                        <div className="avail-bar">
                          <span style={{ width: `${today.length ? (free / today.length) * 100 : 0}%` }} />
                        </div>
                      </div>
                    ) : (
                      <div className="fac-closed">Perawatan, buka lagi 5 Des 2026</div>
                    )}
                    {x.is_active && (
                      <span className="fac-cta m-only">
                        Booking <Icon name="chevronRight" size={14} />
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Info fasilitas terpilih */}
        <section className="card fac-about">
          <div className="text-xs text-muted">Tentang fasilitas</div>
          <div className="h-card" style={{ marginBottom: 14 }}>
            {f.name}
          </div>
          <div className="fac-about-grid">
            <div className="stack" style={{ gap: 10 }}>
              <div className="detail-label">Yang tersedia</div>
              <div className="chips">
                {f.amenities.map((a) => (
                  <span key={a} className="amenity">
                    <Icon name="check" size={13} strokeWidth={2.6} /> {a}
                  </span>
                ))}
              </div>
            </div>
            <div className="stack" style={{ gap: 10 }}>
              <div className="detail-label">Aturan pemakaian</div>
              <ol className="rules">
                {f.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Booking saya */}
        <section className="svc-late stack">
          <SectionHead
            title="Booking saya"
            action={
              <span className="text-sm text-muted">
                {upcoming.length} aktif{cancelledCount ? ` · ${cancelledCount} dibatalkan` : ''}
              </span>
            }
          />
          {upcoming.length === 0 ? (
            <div className="card empty">
              <span className="row-icon">
                <Icon name="calendar" />
              </span>
              <div className="h-card">Belum ada booking</div>
              <p className="text-sm text-muted">Pilih fasilitas, tanggal, dan jam di panel booking.</p>
            </div>
          ) : (
            <div className="list">
              {upcoming.map((b) => {
                const fx = facilities.find((x) => x.id === b.facility_id) ?? facilities[0]
                const d = dateOf(b.date)
                return (
                  <article key={b.id} className="ticket">
                    <div className={`ticket-date soft-${fx.tone}`}>
                      <span>{d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                      <b>{d.getDate()}</b>
                      <span>{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                    </div>
                    <div className="ticket-body">
                      <div className="between">
                        <div className="row-title">{fx.name}</div>
                        <Badge tone={daysFromToday(b.date) <= 1 ? 'warning' : 'success'} pill>
                          {relDay(b.date)}
                        </Badge>
                      </div>
                      <div className="ticket-info">
                        <span>
                          <Icon name="clock" size={13} /> {b.start}–{b.end}
                        </span>
                        <span>
                          <Icon name="pin" size={13} /> {fx.note}
                        </span>
                      </div>
                      <div className="ticket-foot">
                        <span>
                          <Icon name="card" size={13} /> Tap kartu akses di pintu masuk
                        </span>
                        <button className="ticket-cancel" onClick={() => cancel(b.id)}>
                          Batalkan
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Panel booking: kolom kanan di desktop, popup dari bawah di HP */}
      {sheet && <div className="scrim m-only" onClick={() => setSheet(false)} />}
      <section
        className={`card svc-side side-panel fac-sheet ${sheet ? 'open' : ''}`}
        aria-label="Form booking"
        role="dialog"
        aria-modal={sheet || undefined}
      >
        <div className="sheet-grip m-only" />
        <div className={`bp-head tone-${f.tone}`}>
          <span className="fac-cover-icon" style={{ width: 44, height: 44 }}>
            <Icon name={f.icon} size={20} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="bp-title">Booking {f.name}</div>
            <div className="bp-sub">
              Slot {f.slot_duration_minutes} menit · maks {f.max_capacity} orang · gratis
            </div>
          </div>
          <button className="bp-close m-only" aria-label="Tutup" onClick={() => setSheet(false)}>
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="field">
          <span className="field-label">1. Pilih tanggal</span>
          <div className="date-row" role="group" aria-label="Pilih tanggal">
            {days.map((d) => {
              const iso = isoOf(d)
              const free = buildSlots(f, iso, bookings).filter((s) => !s.off).length
              return (
                <button key={iso} className="date-chip" aria-pressed={iso === date} onClick={() => pickDate(iso)}>
                  <span>{iso === TODAY ? 'Hari ini' : d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                  <b>{d.getDate()}</b>
                  <i className={free === 0 ? 'none' : ''}>{free === 0 ? 'Penuh' : `${free} slot`}</i>
                </button>
              )
            })}
          </div>
        </div>

        <div className="field">
          <span className="field-label">
            2. Pilih jam
            <span className="text-xs text-muted" style={{ fontWeight: 600 }}>
              {freeCount} tersedia
            </span>
          </span>
          {freeCount === 0 ? (
            <div className="slot-empty">
              <Icon name="calendar" size={18} />
              Semua slot di tanggal ini sudah penuh atau lewat. Coba tanggal lain.
            </div>
          ) : (
            periods.map((p) => {
              const list = slots.filter((s) => toMin(s.start) >= p.from && toMin(s.start) < p.to)
              if (!list.length) return null
              // Kelompok yang semua slotnya penuh/lewat cukup satu baris, supaya panel tidak panjang
              if (list.every((s) => s.off))
                return (
                  <div key={p.label} className="slot-group-label slot-group-off">
                    {p.label}
                    <span>
                      {date === TODAY && toMin(list[list.length - 1].start) < NOW_MIN ? 'Sudah lewat' : 'Penuh'} · {list[0].start}–
                      {list[list.length - 1].end}
                    </span>
                  </div>
                )
              return (
                <div key={p.label} className="slot-group">
                  <div className="slot-group-label">
                    {p.label}
                    <span>{list.filter((s) => !s.off).length} tersedia</span>
                  </div>
                  <div className="slot-grid">
                    {list.map((s) => (
                      <button key={s.start} className="slot" disabled={s.off} aria-pressed={slot === s.start} onClick={() => setSlot(s.start)}>
                        <b>{s.start}</b>
                        <span>s/d {s.end}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="sum">
          <div className="between">
            <span className="text-muted">Tanggal</span>
            <span>{fmtLong(date)}</span>
          </div>
          <div className="between">
            <span className="text-muted">Jam</span>
            <span>{chosen ? `${chosen.start}–${chosen.end}` : 'Belum dipilih'}</span>
          </div>
          <div className="between">
            <span className="text-muted">Biaya</span>
            <b style={{ color: 'var(--success)' }}>Gratis</b>
          </div>
        </div>

        <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!chosen} onClick={confirm}>
          {chosen ? `Booking ${chosen.start}–${chosen.end}` : 'Pilih jam dulu'}
        </button>
        {notice && (
          <div className="notice" style={{ alignItems: 'flex-start' }}>
            <Icon name="check" size={18} style={{ flex: 'none', marginTop: 2 }} />
            <span>Booking terkonfirmasi: {notice}</span>
          </div>
        )}
        {notice && (
          <button className="btn btn-ghost btn-block m-only" onClick={() => setSheet(false)}>
            Lihat di Booking saya
          </button>
        )}
      </section>
    </div>
  )
}

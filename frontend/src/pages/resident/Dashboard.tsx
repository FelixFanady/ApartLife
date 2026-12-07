import { Link } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, BarChart, ListRow, SectionHead, StatTile, rupiah } from '@/components/ui'
import { Stepper } from '@/components/PageKit'
import {
  electricityUsage,
  facilities as mockFacilities,
  invoiceTypeLabel,
  residentAccessCards,
  ticketStatus,
  unit,
  useFacilityBookings,
  useInvoices,
  useTokenPurchases,
  waterUsage,
} from '@/data/mock'
import { useResidentTickets } from '@/data/resident'
import { useAuth } from '@/auth/AuthContext'
import { useApiInvoices, useApiTokenPurchases, useApiBookings, useApiTickets } from '@/lib/hooks'

const quick: { to: string; icon: IconName; label: string }[] = [
  { to: '/app/tagihan', icon: 'receipt', label: 'Tagihan' },
  { to: '/app/utilitas?tab=electricity', icon: 'bolt', label: 'Token' },
  { to: '/app/utilitas?tab=water', icon: 'droplet', label: 'Meter Air' },
  { to: '/app/fasilitas', icon: 'calendar', label: 'Fasilitas' },
  { to: '/app/maintenance', icon: 'wrench', label: 'Lapor' },
  { to: '/app/kartu', icon: 'card', label: 'Kartu RFID' },
]

const invoiceIcon: Record<string, IconName> = {
  ipl: 'receipt',
  water: 'droplet',
  electricity_token: 'bolt',
}

const ticketSteps = ['open', 'assigned', 'in_progress', 'resolved']
const ticketStepLabels: Record<string, string> = { open: 'Dilaporkan', assigned: 'Ditugaskan', in_progress: 'Dikerjakan', resolved: 'Selesai' }
const ticketStepIcons: Record<string, IconName> = { open: 'receipt', assigned: 'user', in_progress: 'wrench', resolved: 'check' }

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export default function ResidentDashboard() {
  const { session } = useAuth()
  const uid = session?.unitId

  const { data: apiInvoices } = useApiInvoices(uid ? { unit_id: uid } : undefined)
  const { data: apiTokens } = useApiTokenPurchases(uid ? { unit_id: uid } : undefined)
  const { data: apiBookings } = useApiBookings({ status: 'confirmed' })
  const { data: apiTickets } = useApiTickets(uid ? { unit_id: uid } : undefined)

  const mockInvoices = useInvoices()
  const mockTokens = useTokenPurchases()
  const mockBookings = useFacilityBookings()
  const mockTickets = useResidentTickets()

  // Pakai API jika ada, fallback ke mock
  const invoices = apiInvoices && apiInvoices.length > 0
    ? apiInvoices.map((i) => ({ id: i.id, invoice_type: i.invoice_type, total_amount: parseFloat(i.total_amount), due_date: i.due_date, payment_status: i.payment_status }))
    : mockInvoices

  const tokens = apiTokens && apiTokens.length > 0
    ? apiTokens.map((t) => ({ id: t.id, nominal: parseFloat(t.nominal), token_code: t.token_code ?? null, invoice_number: t.invoice_number, status: t.status as 'pending' | 'success' | 'failed' }))
    : mockTokens

  const bookings = apiBookings && apiBookings.length > 0
    ? apiBookings.map((b) => ({ id: b.id, facility_id: b.facility_id, booking_date: b.booking_date, start_time: b.start_time, end_time: b.end_time, status: b.status as 'confirmed' | 'cancelled' | 'completed', created_at: b.created_at }))
    : mockBookings

  const tickets = apiTickets && apiTickets.length > 0
    ? apiTickets.map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, technician: t.technician_name ?? undefined }))
    : mockTickets

  const unpaid = invoices.filter((i) => i.payment_status === 'unpaid')
  const unpaidTotal = unpaid.reduce((s, i) => s + i.total_amount, 0)
  const nearestDue = unpaid.map((i) => i.due_date).sort()[0]

  const upcomingBooking = bookings
    .filter((b) => b.status === 'confirmed')
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))[0]
  const bookingFacility = upcomingBooking ? mockFacilities.find((f) => f.id === upcomingBooking.facility_id) ?? mockFacilities[0] : null
  const bookingDateObj = upcomingBooking ? new Date(`${upcomingBooking.booking_date}T00:00`) : null

  const activeTicket = tickets.find((t) => ['open', 'assigned', 'in_progress'].includes(t.status)) ?? tickets[0]
  const usageAvg = Math.round(electricityUsage.reduce((s, d) => s + d.value, 0) / electricityUsage.length)
  const latestWater = waterUsage[waterUsage.length - 1]

  const heroStats: { to: string; icon: IconName; value: string; label: string }[] = [
    { to: '/app/kartu', icon: 'card', value: `${residentAccessCards.length} kartu`, label: `Akses lt. ${unit.floor}` },
    {
      to: '/app/fasilitas',
      icon: 'calendar',
      value: upcomingBooking && bookingDateObj
        ? `${bookingDateObj.toLocaleDateString('id-ID', { weekday: 'short' })}, ${upcomingBooking.start_time}`
        : 'Belum ada',
      label: bookingFacility?.name ?? 'Booking fasilitas',
    },
    {
      to: '/app/maintenance',
      icon: 'wrench',
      value: activeTicket ? ticketStatus[activeTicket.status].label : 'Aman',
      label: 'Tiket maintenance',
    },
  ]

  return (
    <div className="home">
      {/* Hero unit */}
      <section className="card-hero stack home-hero" style={{ gap: 18 }}>
        <div className="between">
          <div>
            <Badge tone="success">Dihuni</Badge>
            <div className="num-xl" style={{ marginTop: 6 }}>
              Unit {unit.unit_number}
            </div>
            <div className="text-sm text-muted">
              Tower {unit.tower_block} · Lantai {unit.floor}
            </div>
          </div>
          <span className="row-icon" style={{ background: 'rgba(255,255,255,.1)', borderColor: 'rgba(255,255,255,.15)', color: '#fff' }}>
            <Icon name="building" />
          </span>
        </div>

        {/* Mobile: ringkasan tagihan di dalam hero */}
        <div className="inner-dark m-only">
          <Icon name="receipt" style={{ color: 'var(--green-200)' }} />
          <div style={{ flex: 1 }}>
            <div className="text-xs text-muted">Tagihan belum dibayar ({unpaid.length})</div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{rupiah(unpaidTotal)}</div>
          </div>
          <Link to="/app/tagihan" className="btn btn-sm" style={{ background: '#fff', color: 'var(--green-900)' }}>
            Bayar
          </Link>
        </div>

        {/* Desktop: ringkasan aktivitas */}
        <div className="hero-stats d-only">
          {heroStats.map((s) => (
            <Link key={s.label} to={s.to} className="hero-stat">
              <span className="hero-stat-icon">
                <Icon name={s.icon} size={18} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="hero-stat-val">{s.value}</div>
                <div className="text-xs text-muted">{s.label}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Desktop: rincian tagihan */}
      <section className="card home-bills d-only">
        <div className="between">
          <div className="h-card">Tagihan belum dibayar</div>
          <Badge tone={unpaid.length ? 'danger' : 'success'} pill>
            {unpaid.length} tagihan
          </Badge>
        </div>
        <div>
          <div className="num-xl">{rupiah(unpaidTotal)}</div>
          <div className="text-xs text-muted">{nearestDue ? `Jatuh tempo terdekat ${fmtDate(nearestDue)}` : 'Semua tagihan sudah dibayar'}</div>
        </div>
        <div className="list" style={{ gap: 8 }}>
          {unpaid.map((i) => (
            <div key={i.id} className="bill-line">
              <span className="stat-icon" style={{ width: 34, height: 34 }}>
                <Icon name={invoiceIcon[i.invoice_type] ?? 'receipt'} size={16} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{invoiceTypeLabel[i.invoice_type]}</div>
                <div className="text-xs text-muted">{fmtDate(i.due_date)}</div>
              </div>
              <b style={{ fontSize: 14 }}>{rupiah(i.total_amount)}</b>
            </div>
          ))}
        </div>
        <Link to="/app/tagihan" className="btn btn-primary btn-block" style={{ marginTop: 'auto' }}>
          {unpaid.length ? 'Bayar sekarang' : 'Lihat riwayat tagihan'}
        </Link>
      </section>

      {/* Quick actions */}
      <section className="home-qa">
        <div className="qa-grid">
          {quick.map((q) => (
            <Link key={q.label} to={q.to} className="qa">
              <span className="row-icon">
                <Icon name={q.icon} size={19} />
              </span>
              {q.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Kartu akses RFID (Modul A) */}
      <section className="card home-third home-col">
        <div className="card-head">
          <div>
            <div className="h-card">Kartu akses RFID</div>
            <div className="text-xs text-muted">
              Unit {unit.unit_number} · Akses lantai {unit.floor}
            </div>
          </div>
          <Badge tone="success">{residentAccessCards.length} aktif</Badge>
        </div>
        <div className="list" style={{ gap: 8 }}>
          {residentAccessCards.map((c) => (
            <div key={c.id} className="bill-line">
              <span className="stat-icon" style={{ width: 34, height: 34 }}>
                <Icon name="card" size={16} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{c.holder_name}</div>
                <div className="text-xs text-muted">
                  UID {c.rfid_uid.slice(0, 4)} •••• · Lt. {c.authorized_floor}
                </div>
              </div>
              <Badge tone="success" pill>
                Aktif
              </Badge>
            </div>
          ))}
        </div>
        <Link to="/app/kartu" className="btn btn-soft btn-sm btn-block d-only" style={{ marginTop: 'auto' }}>
          Lihat status kartu
        </Link>
      </section>

      {/* Desktop: booking mendatang (Modul C) */}
      <section className="card home-third home-col d-only">
        <div className="card-head">
          <div>
            <div className="h-card">Booking mendatang</div>
            <div className="text-xs text-muted">{bookingFacility?.name ?? 'Belum ada jadwal'}</div>
          </div>
          {upcomingBooking && <Badge tone="success">Terkonfirmasi</Badge>}
        </div>
        {upcomingBooking && bookingDateObj ? (
          <div className="row-flex" style={{ gap: 14 }}>
            <div className="date-tile">
              <span>{bookingDateObj.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
              <b>{bookingDateObj.getDate()}</b>
              <span>{bookingDateObj.toLocaleDateString('id-ID', { month: 'short' })}</span>
            </div>
            <div>
              <div className="num-lg">
                {upcomingBooking.start_time}–{upcomingBooking.end_time}
              </div>
              <div className="text-xs text-muted">{bookingFacility?.note}</div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted">Belum ada pemesanan fasilitas bersama yang aktif.</div>
        )}
        <Link to="/app/fasilitas" className="btn btn-soft btn-sm btn-block" style={{ marginTop: 'auto' }}>
          {upcomingBooking ? 'Lihat fasilitas' : 'Pesan fasilitas'}
        </Link>
      </section>

      {/* Desktop: status maintenance (Modul C) */}
      <section className="card home-third home-col d-only">
        <div className="card-head">
          <div style={{ minWidth: 0 }}>
            <div className="h-card">Maintenance</div>
            <div className="text-xs text-muted">{activeTicket?.title ?? 'Tidak ada laporan'}</div>
          </div>
          {activeTicket && <Badge tone={ticketStatus[activeTicket.status].tone}>{ticketStatus[activeTicket.status].label}</Badge>}
        </div>
        {activeTicket && (
          <>
            <Stepper
              light
              steps={ticketSteps}
              current={Math.min(ticketSteps.length - 1, Math.max(0, ticketSteps.indexOf(activeTicket.status)))}
              labels={ticketStepLabels}
              icons={ticketStepIcons}
            />
            <div className="between text-xs text-muted">
              <span>
                Teknisi <b style={{ color: 'var(--ink)' }}>{activeTicket.technician ?? 'Menunggu'}</b>
              </span>
              <span>Prioritas {activeTicket.priority}</span>
            </div>
          </>
        )}
        <Link to="/app/maintenance" className="btn btn-soft btn-sm btn-block" style={{ marginTop: 'auto' }}>
          Lihat detail
        </Link>
      </section>

      {/* Mobile: dua tile ringkas */}
      <div className="grid-2 m-only">
        <Link to="/app/fasilitas">
          <StatTile
            icon="calendar"
            value={upcomingBooking ? upcomingBooking.start_time : '-'}
            label={upcomingBooking && bookingFacility ? `${bookingFacility.name}` : 'Booking fasilitas'}
            link
          />
        </Link>
        <Link to="/app/maintenance">
          <StatTile icon="wrench" value={activeTicket ? ticketStatus[activeTicket.status].label : 'Aman'} label="Tiket maintenance" link />
        </Link>
      </div>

      {/* Desktop: grafik pemakaian listrik */}
      <section className="card home-usage d-only">
        <div className="card-head">
          <div>
            <div className="h-card">Pemakaian listrik</div>
            <div className="text-xs text-muted">6 bulan terakhir · rata-rata {usageAvg} kWh</div>
          </div>
          <Link to="/app/utilitas" className="link">
            Detail
          </Link>
        </div>
        <BarChart data={electricityUsage} unit="kWh" />
      </section>

      {/* Ringkasan token listrik & air (Modul B) */}
      <section className="home-packages">
        <SectionHead title="Token listrik & air" action={<Link to="/app/utilitas" className="link">Lihat semua</Link>} />
        <div className="list">
          {tokens.slice(0, 2).map((t) => (
            <ListRow
              key={t.id}
              icon="bolt"
              title={`Token ${rupiah(t.nominal)}`}
              sub={t.token_code ? t.token_code : `Invoice ${t.invoice_number}`}
              end={
                <Badge tone={t.status === 'success' ? 'success' : t.status === 'failed' ? 'danger' : 'warning'}>
                  {t.status === 'success' ? 'Berhasil' : t.status === 'failed' ? 'Gagal' : 'Pending'}
                </Badge>
              }
            />
          ))}
          <ListRow
            icon="droplet"
            title={`Pemakaian air ${latestWater.label}`}
            sub={`Tercatat ${latestWater.value} m³`}
            end={<Badge tone="info">Meter air</Badge>}
          />
        </div>
      </section>
    </div>
  )
}

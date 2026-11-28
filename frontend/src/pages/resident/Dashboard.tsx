import { Link } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, BarChart, ListRow, SectionHead, StatTile, rupiah } from '@/components/ui'
import { Stepper } from '@/components/PageKit'
import {
  announcementTone,
  announcements,
  bookings,
  electricityUsage,
  invoiceTypeLabel,
  invoices,
  laundryOrders,
  laundryService,
  laundryStatus,
  laundrySteps,
  packages,
  ticketStatus,
  tickets,
  unit,
} from '@/data/mock'

const quick: { to: string; icon: IconName; label: string; danger?: boolean }[] = [
  { to: '/app/tagihan', icon: 'receipt', label: 'Bayar' },
  { to: '/app/utilitas', icon: 'bolt', label: 'Token' },
  { to: '/app/layanan/laundry', icon: 'shirt', label: 'Laundry' },
  { to: '/app/layanan/fasilitas', icon: 'calendar', label: 'Booking' },
  { to: '/app/tamu', icon: 'qr', label: 'Tamu' },
  { to: '/app/maintenance', icon: 'wrench', label: 'Lapor' },
  { to: '/app/kendaraan', icon: 'car', label: 'Kendaraan' },
  { to: '/app/darurat', icon: 'alert', label: 'Darurat', danger: true },
]

const invoiceIcon: Record<string, IconName> = {
  ipl: 'receipt',
  water: 'droplet',
  laundry: 'shirt',
  electricity_token: 'bolt',
}

const ticketSteps = ['open', 'assigned', 'in_progress', 'resolved']
const ticketStepLabels: Record<string, string> = { open: 'Dilaporkan', assigned: 'Ditugaskan', in_progress: 'Dikerjakan', resolved: 'Selesai' }
const ticketStepIcons: Record<string, IconName> = { open: 'receipt', assigned: 'user', in_progress: 'wrench', resolved: 'check' }
const laundryStepIcons: Record<string, IconName> = {
  order_placed: 'receipt',
  received: 'box',
  washing: 'droplet',
  ironing: 'shirt',
  ready_for_pickup: 'check',
  completed: 'sparkle',
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export default function ResidentDashboard() {
  const unpaid = invoices.filter((i) => i.payment_status === 'unpaid')
  const unpaidTotal = unpaid.reduce((s, i) => s + i.total_amount, 0)
  const nearestDue = unpaid.map((i) => i.due_date).sort()[0]
  const waiting = packages.filter((p) => p.status === 'waiting_pickup')
  const laundry = laundryOrders[0]
  const booking = bookings[0]
  const [bookDay, bookRest] = booking.booking_date.split(', ')
  const [bookDate, bookMonth] = bookRest.split(' ')
  const ticket = tickets[0]
  const usageAvg = Math.round(electricityUsage.reduce((s, d) => s + d.value, 0) / electricityUsage.length)

  const heroStats: { to: string; icon: IconName; value: string; label: string }[] = [
    { to: '/app/layanan/paket', icon: 'box', value: `${waiting.length} paket`, label: 'Menunggu diambil' },
    { to: '/app/layanan/fasilitas', icon: 'calendar', value: `${bookDay}, ${booking.start_time}`, label: booking.facility },
    { to: '/app/maintenance', icon: 'wrench', value: ticketStatus[ticket.status].label, label: 'Tiket maintenance' },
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
              {unit.tower_block} · Lantai {unit.floor}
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
          <Badge tone="danger" pill>
            {unpaid.length} tagihan
          </Badge>
        </div>
        <div>
          <div className="num-xl">{rupiah(unpaidTotal)}</div>
          <div className="text-xs text-muted">Jatuh tempo terdekat {fmtDate(nearestDue)}</div>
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
          Bayar sekarang
        </Link>
      </section>

      {/* Quick actions */}
      <section className="home-qa">
        <div className="qa-grid">
          {quick.map((q) => (
            <Link key={q.label} to={q.to} className={`qa ${q.danger ? 'danger' : ''}`}>
              <span className="row-icon">
                <Icon name={q.icon} size={19} />
              </span>
              {q.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Laundry progress */}
      <section className="card home-third home-col">
        <div className="card-head">
          <div>
            <div className="h-card">Laundry</div>
            <div className="text-xs text-muted">
              {laundryService[laundry.service_type]} · {laundry.weight_kg} kg
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <Badge tone={laundryStatus[laundry.status].tone}>{laundryStatus[laundry.status].label}</Badge>
            <div className="text-xs text-muted">{rupiah(laundry.total_cost)}</div>
          </div>
        </div>
        <Stepper
          light
          steps={laundrySteps}
          current={laundrySteps.indexOf(laundry.status)}
          labels={Object.fromEntries(laundrySteps.map((s) => [s, laundryStatus[s].label]))}
          icons={laundryStepIcons}
        />
        <Link to="/app/layanan/laundry" className="btn btn-soft btn-sm btn-block d-only" style={{ marginTop: 'auto' }}>
          Lacak pesanan
        </Link>
      </section>

      {/* Desktop: booking mendatang */}
      <section className="card home-third home-col d-only">
        <div className="card-head">
          <div>
            <div className="h-card">Booking mendatang</div>
            <div className="text-xs text-muted">{booking.facility}</div>
          </div>
          <Badge tone="success">Terkonfirmasi</Badge>
        </div>
        <div className="row-flex" style={{ gap: 14 }}>
          <div className="date-tile">
            <span>{bookDay}</span>
            <b>{bookDate}</b>
            <span>{bookMonth}</span>
          </div>
          <div>
            <div className="num-lg">
              {booking.start_time}–{booking.end_time}
            </div>
            <div className="text-xs text-muted">Durasi 1 jam</div>
          </div>
        </div>
        <Link to="/app/layanan" className="btn btn-soft btn-sm btn-block" style={{ marginTop: 'auto' }}>
          Lihat fasilitas
        </Link>
      </section>

      {/* Desktop: status maintenance */}
      <section className="card home-third home-col d-only">
        <div className="card-head">
          <div style={{ minWidth: 0 }}>
            <div className="h-card">Maintenance</div>
            <div className="text-xs text-muted">{ticket.title}</div>
          </div>
          <Badge tone={ticketStatus[ticket.status].tone}>{ticketStatus[ticket.status].label}</Badge>
        </div>
        <Stepper light steps={ticketSteps} current={ticketSteps.indexOf(ticket.status)} labels={ticketStepLabels} icons={ticketStepIcons} />
        <div className="between text-xs text-muted">
          <span>
            Teknisi <b style={{ color: 'var(--ink)' }}>{ticket.technician}</b>
          </span>
          <span>Prioritas {ticket.priority}</span>
        </div>
        <Link to="/app/maintenance" className="btn btn-soft btn-sm btn-block" style={{ marginTop: 'auto' }}>
          Lihat detail
        </Link>
      </section>

      {/* Mobile: dua tile ringkas */}
      <div className="grid-2 m-only">
        <StatTile icon="box" value={`${waiting.length} paket`} label="Menunggu diambil" link />
        <StatTile icon="calendar" value={booking.start_time} label={`${booking.facility} · ${booking.booking_date}`} link />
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

      <section className="home-packages">
        <SectionHead title="Paket masuk" action={<Link to="/app/layanan" className="link">Lihat semua</Link>} />
        <div className="list">
          {waiting.map((p) => (
            <ListRow
              key={p.id}
              icon="box"
              title={p.courier_name}
              sub={`Resi ${p.receipt_number}`}
              end={
                <>
                  <Badge tone="warning">Belum diambil</Badge>
                  <span className="text-xs text-muted">{p.received_at}</span>
                </>
              }
            />
          ))}
          <div className="pickup-hint d-only">
            <Icon name="building" size={18} />
            <span className="text-sm">Ambil di front desk lobby Tower A dengan menyebutkan nomor unit.</span>
          </div>
        </div>
      </section>

      <section className="home-ann">
        <SectionHead title="Pengumuman" action={<Link to="/app/pengumuman" className="link">Lihat semua</Link>} />
        <div className="list home-ann-grid">
          {announcements.map((a) => (
            <div className="card" key={a.id} style={{ padding: 16 }}>
              <div className="between" style={{ marginBottom: 6 }}>
                <Badge tone={announcementTone[a.category]} pill>
                  {a.category}
                </Badge>
                <span className="text-xs text-muted">{a.date}</span>
              </div>
              <div style={{ fontWeight: 700 }}>{a.title}</div>
              <p className="text-sm text-muted">{a.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

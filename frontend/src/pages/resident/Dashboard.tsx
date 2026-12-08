import { Link } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, BarChart, ListRow, SectionHead, StatTile, rupiah } from '@/components/ui'
import { Stepper } from '@/components/PageKit'
import { SkeletonDashboard } from '@/components/Skeleton'
import { invoiceTypeLabel, ticketStatus } from '@/lib/constants'
import { useAuth } from '@/auth/AuthContext'
import {
  useApiBookings,
  useApiFacilities,
  useApiInvoices,
  useApiMe,
  useApiTickets,
  useApiTokenPurchases,
  useApiUtilityRecords,
} from '@/lib/hooks'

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
  const { data: me, status: meStatus } = useApiMe()
  const uid = session?.unitId ?? me?.unit?.id ?? undefined

  const { data: apiInvoices } = useApiInvoices(uid ? { unit_id: uid } : undefined)
  const { data: apiTokens } = useApiTokenPurchases(uid ? { unit_id: uid } : undefined)
  const { data: apiBookings } = useApiBookings({ status: 'confirmed' })
  const { data: apiTickets } = useApiTickets()
  const { data: apiFacilities } = useApiFacilities()
  const { data: apiElec } = useApiUtilityRecords(uid ? { unit_id: uid, utility_type: 'electricity' } : undefined)
  const { data: apiWater } = useApiUtilityRecords(uid ? { unit_id: uid, utility_type: 'water' } : undefined)

  if (meStatus === 'loading' && !me) return <SkeletonDashboard variant="resident" />

  const unit = me?.unit
  const cards = me?.access_cards ?? []
  const invoices = apiInvoices ?? []
  const tokens = apiTokens ?? []
  const bookings = apiBookings ?? []
  const tickets = apiTickets ?? []
  const facilities = apiFacilities ?? []

  const electricityUsage = (apiElec ?? [])
    .slice(0, 6)
    .reverse()
    .map((r) => ({
      label: new Date(r.reading_date).toLocaleDateString('id-ID', { month: 'short' }),
      value: parseFloat(r.usage_total),
    }))
  const waterUsage = (apiWater ?? [])
    .slice(0, 6)
    .reverse()
    .map((r) => ({
      label: new Date(r.reading_date).toLocaleDateString('id-ID', { month: 'short' }),
      value: parseFloat(r.usage_total),
    }))
  const latestWater = apiWater && apiWater.length > 0 ? apiWater[0] : null

  const unpaid = invoices.filter((i) => i.payment_status === 'unpaid')
  const unpaidTotal = unpaid.reduce((s, i) => s + parseFloat(i.total_amount), 0)
  const nearestDue = unpaid.map((i) => i.due_date).sort()[0]

  const upcomingBooking = bookings
    .filter((b) => b.status === 'confirmed')
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))[0]
  const bookingFacility = upcomingBooking ? facilities.find((f) => f.id === upcomingBooking.facility_id) : null
  const bookingDateObj = upcomingBooking ? new Date(`${upcomingBooking.booking_date}T00:00`) : null

  const activeTicket = tickets.find((t) => ['open', 'assigned', 'in_progress'].includes(t.status)) ?? tickets[0]
  const usageAvg = electricityUsage.length > 0 ? Math.round(electricityUsage.reduce((s, d) => s + d.value, 0) / electricityUsage.length) : 0
  const waterAvg = waterUsage.length > 0 ? Math.round((waterUsage.reduce((s, d) => s + d.value, 0) / waterUsage.length) * 10) / 10 : 0

  const heroStats: { to: string; icon: IconName; value: string; label: string }[] = [
    { to: '/app/kartu', icon: 'card', value: `${cards.length} kartu`, label: unit ? `Akses lt. ${unit.floor}` : 'Kartu RFID' },
    {
      to: '/app/fasilitas',
      icon: 'calendar',
      value:
        upcomingBooking && bookingDateObj
          ? `${bookingDateObj.toLocaleDateString('id-ID', { weekday: 'short' })}, ${upcomingBooking.start_time.slice(0, 5)}`
          : 'Belum ada',
      label: bookingFacility?.name ?? 'Booking fasilitas',
    },
    {
      to: '/app/maintenance',
      icon: 'wrench',
      value: activeTicket ? (ticketStatus[activeTicket.status]?.label ?? activeTicket.status) : 'Aman',
      label: 'Tiket maintenance',
    },
  ]

  return (
    <div className="home">
      <section className="card-hero stack home-hero" style={{ gap: 18 }}>
        <div className="between">
          <div>
            <Badge tone="success">{unit?.status === 'occupied' ? 'Dihuni' : unit ? 'Kosong' : 'Penghuni'}</Badge>
            <div className="num-xl" style={{ marginTop: 6 }}>
              {unit ? `Unit ${unit.unit_number}` : `Halo, ${session?.name ?? 'Penghuni'}`}
            </div>
            <div className="text-sm text-muted">
              {unit ? `Tower ${unit.tower_block} · Lantai ${unit.floor}` : 'Portal Penghuni ApartLife'}
            </div>
          </div>
          <span className="row-icon" style={{ background: 'rgba(255,255,255,.1)', borderColor: 'rgba(255,255,255,.15)', color: '#fff' }}>
            <Icon name="building" />
          </span>
        </div>

        <div className="home-hero-stats">
          {heroStats.map((s) => (
            <Link key={s.to} to={s.to} className="hero-stat">
              <span className="hero-stat-icon">
                <Icon name={s.icon} size={17} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="hero-stat-val">{s.value}</div>
                <div className="text-xs text-muted">{s.label}</div>
              </div>
            </Link>
          ))}
        </div>

        <div className="home-hero-bill">
          <div>
            <div className="text-xs text-muted">{unpaid.length} tagihan belum dibayar</div>
            <div className="num-lg">{rupiah(unpaidTotal)}</div>
            <div className="text-xs text-muted">
              {nearestDue ? `Jatuh tempo terdekat ${fmtDate(nearestDue)}` : 'Semua tagihan lunas'}
            </div>
          </div>
          <Link to="/app/tagihan" className="btn btn-sm" style={{ background: '#fff', color: 'var(--green-900)' }}>
            {unpaid.length > 0 ? 'Bayar sekarang' : 'Lihat tagihan'}
          </Link>
        </div>
      </section>

      <div className="home-quick">
        {quick.map((q) => (
          <Link key={q.to} to={q.to} className="tile">
            <span className="tile-icon">
              <Icon name={q.icon} size={22} />
            </span>
            <span className="tile-label">{q.label}</span>
          </Link>
        ))}
      </div>

      <div className="home-charts">
        <section className="card stack">
          <SectionHead
            title="Pemakaian listrik"
            action={
              <Link to="/app/utilitas?tab=electricity" className="link">
                Detail & token
              </Link>
            }
          />
          <div className="text-xs text-muted">
            {electricityUsage.length > 0 ? `${electricityUsage.length} bulan terakhir · rata-rata ${usageAvg} kWh` : 'Belum ada data pemakaian'}
          </div>
          {electricityUsage.length > 0 ? (
            <BarChart data={electricityUsage} highlight={electricityUsage.length - 1} unit="kWh" />
          ) : (
            <div className="text-sm text-muted" style={{ padding: '24px 0', textAlign: 'center' }}>
              Belum ada pencatatan meter listrik.
            </div>
          )}
        </section>

        <section className="card stack">
          <SectionHead
            title="Pemakaian air"
            action={
              <Link to="/app/utilitas?tab=water" className="link">
                Detail & tagihan
              </Link>
            }
          />
          <div className="text-xs text-muted">
            {waterUsage.length > 0 ? `${waterUsage.length} bulan terakhir · rata-rata ${waterAvg} m³` : 'Belum ada data pemakaian'}
          </div>
          {waterUsage.length > 0 ? (
            <BarChart data={waterUsage} highlight={waterUsage.length - 1} unit="m³" />
          ) : (
            <div className="text-sm text-muted" style={{ padding: '24px 0', textAlign: 'center' }}>
              Belum ada pencatatan meter air.
            </div>
          )}
        </section>
      </div>

      <div className="home-aside stack">
        <div className="grid-2">
          <Link to="/app/utilitas?tab=water">
            <StatTile icon="droplet" value={latestWater ? `${parseFloat(latestWater.usage_total)} m³` : '0 m³'} label="Air bulan ini" link />
          </Link>
          <Link to="/app/utilitas?tab=electricity">
            <StatTile icon="bolt" value={`${tokens.length}x`} label="Riwayat token" link />
          </Link>
        </div>

        <section className="card stack">
          <SectionHead
            title="Tiket maintenance"
            action={
              <Link to="/app/maintenance" className="link">
                Semua
              </Link>
            }
          />
          {activeTicket ? (
            <>
              <div>
                <div className="row-title">{activeTicket.title}</div>
                <div className="text-xs text-muted">{activeTicket.location ?? (unit ? `Unit ${unit.unit_number}` : '-')}</div>
              </div>
              <Stepper
                steps={ticketSteps}
                current={activeTicket.status === 'closed' ? ticketSteps.length : Math.max(0, ticketSteps.indexOf(activeTicket.status))}
                labels={ticketStepLabels}
                icons={ticketStepIcons}
                light
              />
            </>
          ) : (
            <div className="text-sm text-muted">Tidak ada tiket maintenance aktif.</div>
          )}
        </section>

        <section className="card stack">
          <SectionHead
            title="Tagihan terbaru"
            action={
              <Link to="/app/tagihan" className="link">
                Semua
              </Link>
            }
          />
          {unpaid.length === 0 ? (
            <div className="text-sm text-muted">Tidak ada tagihan yang belum dibayar.</div>
          ) : (
            <div className="list">
              {unpaid.slice(0, 3).map((inv) => (
                <Link key={inv.id} to="/app/tagihan">
                  <ListRow
                    icon={invoiceIcon[inv.invoice_type] ?? 'receipt'}
                    title={invoiceTypeLabel[inv.invoice_type] ?? inv.invoice_type}
                    sub={inv.invoice_number}
                    end={<b>{rupiah(parseFloat(inv.total_amount))}</b>}
                  />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

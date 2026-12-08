import { Link } from 'react-router-dom'
import { Badge, ListRow, SectionHead, SegmentBar, StatTile } from '@/components/ui'
import { SkeletonDashboard } from '@/components/Skeleton'
import { TODAY, ticketStatus } from '@/lib/constants'
import { useApiBookingsAdmin, useApiInvoicesAdmin, useApiProfiles, useApiTicketsAll, useApiUnits } from '@/lib/hooks'

const priorityTone = { low: 'neutral', medium: 'info', high: 'warning', urgent: 'danger' } as const

export default function AdminDashboard() {
  const { data: apiUnits, status: uStatus } = useApiUnits()
  const { data: apiProfiles } = useApiProfiles({ role: 'resident' })
  const { data: apiInvoices } = useApiInvoicesAdmin()
  const { data: apiTickets } = useApiTicketsAll()
  const { data: apiBookings } = useApiBookingsAdmin()

  if (uStatus === 'loading' && !apiUnits) return <SkeletonDashboard variant="admin" />

  const units = apiUnits ?? []
  const residents = apiProfiles ?? []
  const invoices = apiInvoices ?? []
  const tickets = apiTickets ?? []
  const bookings = apiBookings ?? []

  const totalUnits = units.length
  const occupied = units.filter((u) => u.status === 'occupied').length
  const vacant = totalUnits - occupied
  const occ = totalUnits > 0 ? Math.round((occupied / totalUnits) * 100) : 0

  const unpaidCount = invoices.filter((i) => i.payment_status === 'unpaid').length
  const pendingPay = invoices.filter((i) => i.payment_status === 'pending_verification').length
  const paidCount = invoices.filter((i) => i.payment_status === 'paid').length
  const openTickets = tickets.filter((t) => t.status !== 'closed' && t.status !== 'resolved').length
  const activeBookings = bookings.filter((b) => b.status === 'confirmed').length

  return (
    <div className="stack">
      <div className="between">
        <h1 className="h-page">Dashboard</h1>
        <span className="text-sm text-muted">{TODAY}</span>
      </div>

      <div className="grid-4">
        <Link to="/app/unit">
          <StatTile icon="building" value={`${totalUnits}`} label="Total unit" link />
        </Link>
        <Link to="/app/pengguna">
          <StatTile icon="users" value={`${residents.length}`} label="Penghuni" link />
        </Link>
        <Link to="/app/tagihan">
          <StatTile icon="receipt" value={`${unpaidCount}`} label="Tagihan belum lunas" link />
        </Link>
        <Link to="/app/maintenance">
          <StatTile icon="wrench" value={`${openTickets}`} label="Tiket aktif" link />
        </Link>
      </div>

      <div className="grid-main">
        <div className="stack">
          <section className="card stack">
            <SectionHead
              title="Status unit hunian"
              action={
                <Link to="/app/unit" className="link">
                  Kelola unit
                </Link>
              }
            />
            <SegmentBar percent={occ} />
            <div className="text-xs text-muted">
              Okupansi {occ}% ({occupied} dari {totalUnits} unit terisi · {vacant} kosong)
            </div>
          </section>

          <section className="card stack">
            <SectionHead
              title="Tiket maintenance terbaru"
              action={
                <Link to="/app/maintenance" className="link">
                  Semua tiket
                </Link>
              }
            />
            {tickets.length === 0 ? (
              <div className="text-sm text-muted">Belum ada tiket maintenance.</div>
            ) : (
              <div className="list">
                {tickets.slice(0, 5).map((t) => {
                  const st = ticketStatus[t.status] ?? { label: t.status, tone: 'neutral' as const }
                  const pt = priorityTone[t.priority as keyof typeof priorityTone] ?? 'neutral'
                  return (
                    <Link key={t.id} to="/app/maintenance">
                      <ListRow
                        icon="wrench"
                        title={t.title}
                        sub={`${t.location ?? '-'} · ${t.technician_name ?? 'Belum ditugaskan'}`}
                        end={
                          <div className="row-flex" style={{ gap: 6 }}>
                            <Badge tone={pt}>{t.priority}</Badge>
                            <Badge tone={st.tone}>{st.label}</Badge>
                          </div>
                        }
                      />
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="card stack">
            <SectionHead
              title="Antrean verifikasi"
              action={
                <Link to="/app/tagihan" className="link">
                  Periksa
                </Link>
              }
            />
            <div className="list">
              <Link to="/app/tagihan">
                <ListRow
                  icon="clock"
                  title="Pembayaran menunggu verifikasi"
                  sub="Bukti transfer perlu disetujui"
                  end={<Badge tone={pendingPay > 0 ? 'warning' : 'neutral'}>{pendingPay}</Badge>}
                />
              </Link>
              <Link to="/app/tagihan">
                <ListRow
                  icon="check"
                  title="Tagihan lunas"
                  sub="Total invoice berstatus paid"
                  end={<Badge tone="success">{paidCount}</Badge>}
                />
              </Link>
              <Link to="/app/fasilitas">
                <ListRow
                  icon="calendar"
                  title="Booking fasilitas aktif"
                  sub="Reservasi penghuni berstatus confirmed"
                  end={<Badge tone="info">{activeBookings}</Badge>}
                />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

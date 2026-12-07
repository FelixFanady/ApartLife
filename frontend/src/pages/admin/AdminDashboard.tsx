import { Link } from 'react-router-dom'
import { Badge, BarChart, ListRow, SectionHead, SegmentBar, StatTile } from '@/components/ui'
import { adminStats as s, collectionTrend, ticketStatus, tickets as mockTickets } from '@/data/mock'
import { useApiTicketsAll, useApiInvoicesAdmin, useApiUnits } from '@/lib/hooks'

const priorityTone = { low: 'neutral', medium: 'info', high: 'warning', urgent: 'danger' } as const

export default function AdminDashboard() {
  const { data: apiUnits } = useApiUnits()
  const { data: apiInvoices } = useApiInvoicesAdmin()
  const { data: apiTickets } = useApiTicketsAll()

  // Stat dari API jika ada, fallback ke mock
  const totalUnits = apiUnits?.length ?? s.totalUnits
  const outstanding = apiInvoices?.filter((i) => i.payment_status === 'unpaid').length ?? s.outstanding
  const pendingPay = apiInvoices?.filter((i) => i.payment_status === 'pending_verification').length ?? s.pendingPayments
  const openTickets = apiTickets?.filter((t) => t.status !== 'closed' && t.status !== 'resolved').length ?? s.openTickets
  const occ = Math.round((s.occupied / totalUnits) * 100)

  const displayTickets = apiTickets
    ? apiTickets.slice(0, 5).map((t) => ({ id: t.id, title: t.title, unit: t.location ?? '-', priority: t.priority, technician: t.technician_name ?? '-', status: t.status }))
    : mockTickets

  return (
    <div className="stack">
      <div className="between">
        <h1 className="h-page">Dashboard</h1>
        <span className="text-sm text-muted">Sabtu, 28 Nov 2026</span>
      </div>

      <div className="grid-4">
        <Link to="/app/unit">
          <StatTile icon="building" value={`${totalUnits}`} label="Total unit" link />
        </Link>
        <Link to="/app/pengguna">
          <StatTile icon="users" value={s.residents.toLocaleString('id-ID')} label="Penghuni" link />
        </Link>
        <Link to="/app/tagihan">
          <StatTile icon="receipt" value={`${outstanding}`} label="Tagihan belum lunas" link />
        </Link>
        <Link to="/app/maintenance">
          <StatTile icon="wrench" value={`${openTickets}`} label="Tiket maintenance" link />
        </Link>
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <div className="h-card">Invoice lunas per bulan</div>
              <div className="text-xs text-muted">Garis oranye = rata-rata</div>
            </div>
            <span className="chip">6 bulan</span>
          </div>
          <BarChart data={collectionTrend} unit="inv" />
        </section>

        <div className="stack">
          <section className="card-hero stack" style={{ gap: 14 }}>
            <div className="between">
              <div>
                <div className="text-sm text-muted">Tingkat hunian</div>
                <div className="num-xl">{occ}%</div>
              </div>
              <div style={{ textAlign: 'right' }} className="text-sm">
                <div>{s.occupied} dihuni</div>
                <div className="text-muted">{totalUnits - s.occupied} kosong</div>
              </div>
            </div>
            <SegmentBar percent={occ} segments={12} small />
          </section>
          <section className="card between">
            <div>
              <div className="num-lg">{pendingPay}</div>
              <div className="text-xs text-muted">Bukti bayar menunggu verifikasi</div>
            </div>
            <Link to="/app/tagihan" className="btn btn-primary btn-sm">
              Verifikasi
            </Link>
          </section>
        </div>
      </div>

      <section>
        <SectionHead title="Tiket maintenance terbaru" action={<Link to="/app/maintenance" className="link">Lihat semua</Link>} />
        <div className="card table-wrap desktop-table">
          <table className="table">
            <thead>
              <tr>
                <th>Judul</th>
                <th>Unit</th>
                <th>Prioritas</th>
                <th>Teknisi</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {displayTickets.map((t) => (
                <tr key={t.id}>
                  <td style={{ fontWeight: 700 }}>{t.title}</td>
                  <td>{t.unit}</td>
                  <td>
                    <Badge tone={priorityTone[t.priority as keyof typeof priorityTone]} pill>
                      {t.priority}
                    </Badge>
                  </td>
                  <td>{t.technician}</td>
                  <td>
                    <Badge tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="list mobile-list">
          {displayTickets.map((t) => (
            <ListRow
              key={t.id}
              icon="wrench"
              title={t.title}
              sub={`${t.unit} · ${t.technician}`}
              end={<Badge tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge>}
            />
          ))}
        </div>
      </section>
    </div>
  )
}

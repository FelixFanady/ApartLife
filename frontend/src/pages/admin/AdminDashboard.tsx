import { Link } from 'react-router-dom'
import { Badge, BarChart, ListRow, SectionHead, SegmentBar, StatTile } from '@/components/ui'
import { adminStats as s, collectionTrend, ticketStatus, tickets } from '@/data/mock'

const priorityTone = { low: 'neutral', medium: 'info', high: 'warning', urgent: 'danger' } as const

export default function AdminDashboard() {
  const occ = Math.round((s.occupied / s.totalUnits) * 100)

  return (
    <div className="stack">
      <div className="between">
        <h1 className="h-page">Dashboard</h1>
        <span className="text-sm text-muted">Sabtu, 28 Nov 2026</span>
      </div>

      <div className="grid-4">
        <Link to="/app/unit">
          <StatTile icon="building" value={`${s.totalUnits}`} label="Total unit" link />
        </Link>
        <Link to="/app/pengguna">
          <StatTile icon="users" value={s.residents.toLocaleString('id-ID')} label="Penghuni" link />
        </Link>
        <Link to="/app/tagihan">
          <StatTile icon="receipt" value={`${s.outstanding}`} label="Tagihan belum lunas" link />
        </Link>
        <Link to="/app/maintenance">
          <StatTile icon="wrench" value={`${s.openTickets}`} label="Tiket maintenance" link />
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
                <div className="text-muted">{s.totalUnits - s.occupied} kosong</div>
              </div>
            </div>
            <SegmentBar percent={occ} segments={12} small />
          </section>
          <section className="card between">
            <div>
              <div className="num-lg">{s.pendingPayments}</div>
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
        {/* Desktop: tabel */}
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
              {tickets.map((t) => (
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
        {/* Mobile: daftar */}
        <div className="list mobile-list">
          {tickets.map((t) => (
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

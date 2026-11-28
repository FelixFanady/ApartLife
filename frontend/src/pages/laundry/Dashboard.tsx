import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { Badge, rupiah } from '@/components/ui'
import { PageHead, Toast, fmtLong, relDay } from '@/components/PageKit'
import { QuickAction, stepIcon, whenText } from '@/components/LaundryKit'
import { useAuth } from '@/auth/AuthContext'
import { TODAY, laundryService, laundryStatus } from '@/data/mock'
import { advanceOrder, byPriority, qtyText, useLaundryOrders, type LOrder, type LStatus } from '@/data/laundry'
import { doneMessage } from './Queue'

const board: { status: LStatus; label: string }[] = [
  { status: 'order_placed', label: 'Order baru' },
  { status: 'received', label: 'Diterima' },
  { status: 'washing', label: 'Dicuci' },
  { status: 'ironing', label: 'Disetrika' },
  { status: 'ready_for_pickup', label: 'Siap diambil' },
  { status: 'completed', label: 'Selesai hari ini' },
]

export default function LaundryDashboard() {
  const orders = useLaundryOrders()
  const { session } = useAuth()
  const me = session?.name ?? 'Staf laundry'
  const navigate = useNavigate()
  const [toast, setToast] = useState<string | null>(null)

  const today = orders.filter((o) => o.created_at === TODAY)
  const doneToday = orders.filter((o) => o.status === 'completed' && o.created_at === TODAY)
  const countOf = (s: LStatus) => (s === 'completed' ? doneToday.length : orders.filter((o) => o.status === s).length)
  const toWeigh = orders.filter((o) => o.status === 'order_placed' || (o.status === 'received' && o.weight_kg == null && o.item_count == null))
  const kgToday = today.reduce((s, o) => s + (o.weight_kg ?? 0), 0)
  const omzetToday = today.reduce((s, o) => s + o.total_cost, 0)
  const work = orders.filter((o) => ['order_placed', 'received', 'washing', 'ironing'].includes(o.status)).sort(byPriority)
  const ready = orders.filter((o) => o.status === 'ready_for_pickup').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const staff = ['Maya Lestari', 'Tono Wibowo'].map((name) => {
    const mine = orders.filter((o) => o.staff === name && o.status !== 'completed')
    return { name, active: mine.length, kg: mine.reduce((s, o) => s + (o.weight_kg ?? 0), 0) }
  })

  const open = (o: LOrder) => navigate(`/app/antrian?open=${o.id}`)
  const advance = (o: LOrder) => {
    const to = advanceOrder(o, me)
    if (to) setToast(doneMessage(o, to))
  }

  return (
    <div className="svc">
      <PageHead title="Laundry" desc={`${fmtLong(TODAY)} · Ruang laundry B1`} />
      <Toast text={toast} onClose={() => setToast(null)} />

      <section className="card-hero svc-hero laundry-hero">
        <div className="stack" style={{ gap: 16 }}>
          <div>
            <div className="text-sm text-muted">Order masuk hari ini</div>
            <div className="svc-hero-big">
              {today.length}
              <span>order</span>
            </div>
          </div>
          <div className="svc-facts">
            <span className="svc-fact">
              <Icon name="box" size={14} /> {String(kgToday).replace('.', ',')} kg ditimbang
            </span>
            <span className="svc-fact">
              <Icon name="clock" size={14} /> {orders.filter((o) => o.express && o.status !== 'completed').length} express aktif
            </span>
            <span className="svc-fact">
              <Icon name="receipt" size={14} /> {rupiah(omzetToday)} hari ini
            </span>
          </div>
        </div>
        <div className="pickup-code">
          <span>Perlu ditimbang</span>
          <b>{toWeigh.length}</b>
          <Link to="/app/antrian?status=order_placed" className="btn btn-sm btn-primary" style={{ marginTop: 4 }}>
            Buka antrian
          </Link>
        </div>
      </section>

      <div className="lq-board">
        {board.map((b) => (
          <Link key={b.status} to={`/app/antrian?status=${b.status}`} className="lq-tile">
            <span className="lq-tile-icon">
              <Icon name={stepIcon[b.status]} size={18} />
            </span>
            <b>{countOf(b.status)}</b>
            <span>{b.label}</span>
          </Link>
        ))}
      </div>

      <div className="svc-grid">
        <section className="svc-main">
          <div className="card lq-list">
            <div className="between lq-list-head">
              <div className="h-card">Kerjakan berikutnya</div>
              <Link to="/app/antrian" className="link text-sm">
                Lihat antrian
              </Link>
            </div>
            {work.slice(0, 6).map((o) => (
              <div key={o.id} className="lq-row" role="button" tabIndex={0} onClick={() => open(o)} onKeyDown={(e) => e.key === 'Enter' && open(o)}>
                <div className="row-main">
                  <div className="row-title">
                    {o.unit} · {laundryService[o.service_type]}
                    {o.express && <span className="lq-express">Express</span>}
                  </div>
                  <div className="row-sub">
                    {laundryStatus[o.status].label} · {qtyText(o)} · masuk {whenText(o)}
                  </div>
                </div>
                <QuickAction order={o} onAdvance={advance} onOpen={open} small />
              </div>
            ))}
            {work.length === 0 && <p className="text-sm text-muted">Semua pesanan sudah dikerjakan.</p>}
          </div>
        </section>

        <aside className="svc-aside stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="between" style={{ marginBottom: 6 }}>
              <div className="h-card">Menunggu diambil</div>
              <span className="text-sm text-muted">{ready.length} pesanan</span>
            </div>
            <div className="mini-list">
              {ready.map((o) => (
                <div key={o.id} className="mini-row">
                  <div className="row-main">
                    <div className="row-title">
                      {o.unit} · {o.resident}
                    </div>
                    <div className="row-sub">
                      {laundryService[o.service_type]} · {rupiah(o.total_cost)}
                    </div>
                  </div>
                  {o.created_at < TODAY ? <Badge tone="warning">{relDay(o.created_at)}</Badge> : <Badge tone="success">Hari ini</Badge>}
                </div>
              ))}
              {ready.length === 0 && <p className="text-sm text-muted">Tidak ada cucian yang menunggu.</p>}
            </div>
          </section>

          <section className="card">
            <div className="h-card" style={{ marginBottom: 6 }}>
              Beban kerja staf
            </div>
            <div className="mini-list">
              {staff.map((s) => (
                <div key={s.name} className="mini-row">
                  <span className="avatar sm">
                    {s.name
                      .split(' ')
                      .map((w) => w[0])
                      .join('')}
                  </span>
                  <div className="row-main">
                    <div className="row-title">
                      {s.name}
                      {s.name === me && <span className="text-xs text-muted"> (kamu)</span>}
                    </div>
                    <div className="row-sub">{String(s.kg).replace('.', ',')} kg sedang diproses</div>
                  </div>
                  <span className="text-sm" style={{ fontWeight: 700 }}>
                    {s.active} order
                  </span>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

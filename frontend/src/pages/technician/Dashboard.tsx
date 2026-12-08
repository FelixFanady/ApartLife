import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { EmptyState, PageHead, Stepper, fmtLong } from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { SkeletonDashboard } from '@/components/Skeleton'
import { CatIcon, PrioBadge, TSTEPS, TicketAction, byWorkOrder, isActiveTicket, stepIndex, tStepIcon, tStepLabel } from '@/components/TechKit'
import { TODAY, priorityInfo, ticketCategory } from '@/lib/constants'
import type { ApiTicket } from '@/lib/api'
import { apiUpdateTicketStatus, useApiTicketsAll } from '@/lib/hooks'

export default function TechDashboard() {
  const { data: apiTickets, status: loadStatus, reload } = useApiTicketsAll()
  const { busy, toast, runWithLock } = useFeedback()
  const navigate = useNavigate()

  if (loadStatus === 'loading' && !apiTickets) return <SkeletonDashboard variant="tech" />

  const tickets = apiTickets ?? []
  const active = tickets.filter(isActiveTicket).sort(byWorkOrder)
  const current = active[0]
  const done = tickets.filter((t) => !isActiveTicket(t))

  const tiles = [
    { icon: 'bell' as const, value: tickets.filter((t) => t.status === 'assigned').length, label: 'Tugas baru', to: 'assigned' },
    { icon: 'wrench' as const, value: tickets.filter((t) => t.status === 'in_progress').length, label: 'Dikerjakan', to: 'in_progress' },
    { icon: 'alert' as const, value: active.filter((t) => t.priority === 'urgent').length, label: 'Urgent', to: 'urgent', danger: true },
    { icon: 'check' as const, value: done.length, label: 'Selesai', to: 'done' },
  ]

  const open = (t: ApiTicket) => navigate(`/app/tiket?open=${t.id}`)

  const start = async (t: ApiTicket) => {
    await runWithLock(async () => {
      try {
        await apiUpdateTicketStatus(t.id, 'in_progress')
        reload()
        toast(`${t.title} sekarang berstatus Dikerjakan.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal memperbarui status tiket.', 'error')
      }
    }, 'Memperbarui status tiket...')
  }

  return (
    <div className="svc">
      <PageHead title="Tugas saya" desc={`${fmtLong(TODAY)} · ${active.length} tiket aktif`} />

      {current ? (
        <section className="card-hero svc-hero laundry-hero">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <div className="text-sm text-muted">
                {current.status === 'in_progress' ? 'Sedang dikerjakan' : 'Tugas berikutnya'} · {current.id}
              </div>
              <div className="laundry-title">{current.title}</div>
            </div>
            <Stepper steps={TSTEPS} current={stepIndex(current.status)} labels={tStepLabel} icons={tStepIcon} />
            <div className="svc-facts">
              <span className="svc-fact">
                <Icon name="pin" size={14} /> {current.location ?? '-'}
              </span>
              <span className="svc-fact">
                <Icon name={(ticketCategory[current.category] ?? ticketCategory['no issue']).icon} size={14} />{' '}
                {(ticketCategory[current.category] ?? ticketCategory['no issue']).label}
              </span>
              <span className="svc-fact">
                <Icon name="alert" size={14} /> Prioritas {(priorityInfo[current.priority] ?? priorityInfo.medium).label.toLowerCase()}
              </span>
            </div>
          </div>
          <div className="pickup-code tk-slot">
            <span>Dilaporkan</span>
            <b>{current.created_at.slice(0, 10)}</b>
            <button className="btn btn-sm btn-primary" style={{ marginTop: 6 }} onClick={() => open(current)}>
              Buka tiket
            </button>
          </div>
        </section>
      ) : (
        <EmptyState icon="check" title="Tidak ada tiket aktif" text="Tiket baru dari admin akan muncul di sini." />
      )}

      <div className="tk-board">
        {tiles.map((b) => (
          <Link key={b.label} to={`/app/tiket?status=${b.to}`} className={`lq-tile ${b.danger && b.value ? 'danger' : ''}`}>
            <span className="lq-tile-icon">
              <Icon name={b.icon} size={18} />
            </span>
            <b>{b.value}</b>
            <span>{b.label}</span>
          </Link>
        ))}
      </div>

      <div className="svc-grid">
        <section className="svc-main">
          <div className="card lq-list tk-agenda">
            <div className="between" style={{ marginBottom: 12 }}>
              <div className="h-card">Daftar tugas aktif</div>
              <Link to="/app/tiket" className="link">
                Semua tiket
              </Link>
            </div>
            {active.length === 0 ? (
              <div className="text-sm text-muted">Belum ada tugas aktif.</div>
            ) : (
              <div className="list">
                {active.map((t) => (
                  <div key={t.id} className="row" role="button" tabIndex={0} onClick={() => open(t)}>
                    <CatIcon category={t.category} />
                    <div className="row-main">
                      <div className="row-title">{t.title}</div>
                      <div className="row-sub">{t.location ?? '-'} · {t.created_at.slice(0, 10)}</div>
                    </div>
                    <PrioBadge priority={t.priority} />
                    <TicketAction ticket={t} busy={busy} onStart={(x) => void start(x)} onOpen={open} small />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

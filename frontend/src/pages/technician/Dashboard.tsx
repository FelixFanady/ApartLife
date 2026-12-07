import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { PageHead, Stepper, Toast, fmtLong, relDay } from '@/components/PageKit'
import { CatIcon, PrioBadge, TicketAction, scheduleText, stepIndex, tStepIcon, tStepLabel } from '@/components/TechKit'
import { TODAY } from '@/data/mock'
import { priorityInfo, ticketCategory } from '@/data/resident'
import { TSTEPS, byWork, isActive, startWork, useTickets, type TTicket } from '@/data/technician'
import { useApiTicketsAll, apiUpdateTicketStatus } from '@/lib/hooks'

export default function TechDashboard() {
  const { data: apiTickets } = useApiTicketsAll()
  const mockTickets = useTickets()

  // Jika backend hidup, buat TTicket minimal dari ApiTicket untuk counter dan list
  // Field yang tidak ada di API (is_public, reporter_phone, history) diisi default
  const tickets: TTicket[] = apiTickets && apiTickets.length > 0
    ? apiTickets.map((t) => ({
        id: t.id,
        code: `MT-${t.id.slice(0, 8).toUpperCase()}`,
        title: t.title,
        description: t.description,
        location: t.location ?? '',
        category: t.category as TTicket['category'],
        priority: (t.priority as TTicket['priority']) ?? 'medium',
        status: (t.status as TTicket['status']) ?? 'assigned',
        is_public: false,
        reporter: '',
        reporter_phone: '',
        schedule_date: null,
        schedule_time: null,
        resolved_at: t.resolved_at ?? undefined,
        resolution_notes: t.resolution_notes ?? undefined,
        created_at: t.created_at,
        history: [],
      }))
    : mockTickets
  const navigate = useNavigate()
  const [toast, setToast] = useState<string | null>(null)

  const active = tickets.filter(isActive).sort(byWork)
  const current = active[0]
  const todays = active.filter((t) => t.schedule_date === TODAY).sort((a, b) => (a.schedule_time ?? '').localeCompare(b.schedule_time ?? ''))
  const upcoming = active.filter((t) => t.schedule_date && t.schedule_date > TODAY).sort((a, b) => a.schedule_date!.localeCompare(b.schedule_date!))
  const done = tickets.filter((t) => !isActive(t))
  const doneWeek = done.filter((t) => (t.schedule_date ?? '') >= '2026-11-22')

  const tiles = [
    { icon: 'bell' as const, value: tickets.filter((t) => t.status === 'assigned').length, label: 'Tugas baru', to: 'assigned' },
    { icon: 'wrench' as const, value: tickets.filter((t) => t.status === 'in_progress').length, label: 'Dikerjakan', to: 'in_progress' },
    { icon: 'alert' as const, value: active.filter((t) => t.priority === 'urgent').length, label: 'Urgent', to: 'active', danger: true },
    { icon: 'check' as const, value: doneWeek.length, label: 'Selesai minggu ini', to: 'done' },
  ]

  const open = (t: TTicket) => navigate(`/app/tiket?open=${t.id}`)
  const start = (t: TTicket) => {
    startWork(t)
    apiUpdateTicketStatus(String(t.id), 'in_progress').catch(() => {})
    setToast(`${t.title} sekarang berstatus Dikerjakan. Pelapor mendapat notifikasi.`)
  }

  return (
    <div className="svc">
      <PageHead title="Tugas saya" desc={`${fmtLong(TODAY)} · ${active.length} tiket aktif`} />
      <Toast text={toast} onClose={() => setToast(null)} />

      {current ? (
        <section className="card-hero svc-hero laundry-hero">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <div className="text-sm text-muted">
                {current.status === 'in_progress' ? 'Sedang dikerjakan' : 'Tugas berikutnya'} · {current.code}
              </div>
              <div className="laundry-title">{current.title}</div>
            </div>
            <Stepper steps={TSTEPS} current={stepIndex(current.status)} labels={tStepLabel} icons={tStepIcon} />
            <div className="svc-facts">
              <span className="svc-fact">
                <Icon name="pin" size={14} /> {current.location}
              </span>
              <span className="svc-fact">
                <Icon name={ticketCategory[current.category].icon} size={14} /> {ticketCategory[current.category].label}
              </span>
              <span className="svc-fact">
                <Icon name="alert" size={14} /> Prioritas {priorityInfo[current.priority].label.toLowerCase()}
              </span>
            </div>
          </div>
          <div className="pickup-code tk-slot">
            <span>Jadwal</span>
            <b>{current.schedule_time ?? '-'}</b>
            <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>{current.schedule_date ? (current.schedule_date === TODAY ? 'Hari ini' : relDay(current.schedule_date)) : 'Belum dijadwalkan'}</span>
            <button className="btn btn-sm btn-primary" style={{ marginTop: 6 }} onClick={() => open(current)}>
              Buka tiket
            </button>
          </div>
        </section>
      ) : (
        <section className="card empty">
          <span className="row-icon">
            <Icon name="check" />
          </span>
          <div className="h-card">Tidak ada tiket aktif</div>
          <p className="text-sm text-muted">Tiket baru dari admin akan muncul di sini.</p>
        </section>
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
            <div className="between lq-list-head">
              <div className="h-card">Jadwal hari ini</div>
              <Link to="/app/tiket" className="link text-sm">
                Semua tiket
              </Link>
            </div>
            {todays.map((t) => (
              <div key={t.id} className="lq-row" role="button" tabIndex={0} onClick={() => open(t)} onKeyDown={(e) => e.key === 'Enter' && open(t)}>
                <div className="tk-agenda-time">
                  {t.schedule_time?.split('-')[0]}
                  <span>s/d {t.schedule_time?.split('-')[1]}</span>
                </div>
                <div className="row-main">
                  <div className="row-title">
                    {t.title}
                    {t.priority === 'urgent' && <span className="tk-urgent-tag">Urgent</span>}
                  </div>
                  <div className="row-sub">{t.location}</div>
                </div>
                <TicketAction ticket={t} onStart={start} onOpen={open} small />
              </div>
            ))}
            {todays.length === 0 && <p className="text-sm text-muted" style={{ padding: '12px 0' }}>Tidak ada jadwal hari ini.</p>}
          </div>
        </section>

        <aside className="svc-aside stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="between" style={{ marginBottom: 6 }}>
              <div className="h-card">Jadwal berikutnya</div>
              <span className="text-sm text-muted">{upcoming.length} tiket</span>
            </div>
            <div className="mini-list">
              {upcoming.map((t) => (
                <button key={t.id} className="mini-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => open(t)}>
                  <CatIcon category={t.category} size={36} />
                  <div className="row-main">
                    <div className="row-title">{t.title}</div>
                    <div className="row-sub">{scheduleText(t)}</div>
                  </div>
                  <PrioBadge priority={t.priority} />
                </button>
              ))}
              {upcoming.length === 0 && <p className="text-sm text-muted">Belum ada jadwal lain.</p>}
            </div>
          </section>

          <section className="card">
            <div className="h-card" style={{ marginBottom: 6 }}>
              Baru selesai
            </div>
            <div className="mini-list">
              {done.slice(0, 3).map((t) => (
                <button key={t.id} className="mini-row" style={{ width: '100%', textAlign: 'left', alignItems: 'flex-start' }} onClick={() => open(t)}>
                  <div className="row-main">
                    <div className="row-title">{t.title}</div>
                    <div className="row-sub">
                      {t.location} · {t.resolved_at}
                    </div>
                    <p className="text-xs text-muted tk-note">{t.resolution_notes}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

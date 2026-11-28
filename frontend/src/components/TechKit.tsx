// Komponen bersama halaman teknisi: kartu tiket dan tombol aksi cepat.
// Gaya kartu, papan angka, dan riwayat dipakai bersama dengan halaman staf laundry.
import type { MouseEvent } from 'react'
import { Icon, type IconName } from './Icon'
import { Badge } from './ui'
import { relDay } from './PageKit'
import { TODAY, ticketStatus } from '@/data/mock'
import { priorityInfo, ticketCategory } from '@/data/resident'
import type { TStatus, TTicket } from '@/data/technician'
import '@/styles/laundry.css'
import '@/styles/technician.css'

export const tStepIcon: Record<string, IconName> = { assigned: 'user', in_progress: 'wrench', resolved: 'check' }
export const tStepLabel: Record<string, string> = { assigned: 'Ditugaskan', in_progress: 'Dikerjakan', resolved: 'Selesai' }
export const stepIndex = (s: TStatus) => (s === 'closed' ? 3 : ['assigned', 'in_progress', 'resolved'].indexOf(s))

export const scheduleText = (t: TTicket) => {
  if (!t.schedule_date) return 'Belum dijadwalkan'
  const day = t.schedule_date === TODAY ? 'Hari ini' : relDay(t.schedule_date)
  return `${day}, ${t.schedule_time}`
}

export function CatIcon({ category, size = 40 }: { category: string; size?: number }) {
  const c = ticketCategory[category]
  return (
    <span className={`tile-icon soft-${c.tone}`} style={{ width: size, height: size }} title={c.label}>
      <Icon name={c.icon} size={size > 36 ? 20 : 17} />
    </span>
  )
}

export function PrioBadge({ priority }: { priority: string }) {
  const p = priorityInfo[priority]
  return <Badge tone={p.tone}>{p.label}</Badge>
}

/** "Mulai kerjakan" langsung mengubah status; "Selesaikan" membuka detail untuk mengisi catatan. */
export function TicketAction({ ticket, onStart, onOpen, small }: { ticket: TTicket; onStart: (t: TTicket) => void; onOpen: (t: TTicket) => void; small?: boolean }) {
  if (ticket.status !== 'assigned' && ticket.status !== 'in_progress') return null
  const click = (e: MouseEvent) => {
    e.stopPropagation()
    if (ticket.status === 'assigned') onStart(ticket)
    else onOpen(ticket)
  }
  return (
    <button className={`btn ${small ? 'btn-sm' : ''} btn-primary`} onClick={click}>
      {ticket.status === 'assigned' ? 'Mulai kerjakan' : 'Selesaikan'}
    </button>
  )
}

export function TicketCard({ ticket: t, selected, onOpen, onStart }: { ticket: TTicket; selected?: boolean; onOpen: (t: TTicket) => void; onStart: (t: TTicket) => void }) {
  const st = ticketStatus[t.status]
  return (
    <article
      className={`lq-card tk-card ${selected ? 'sel' : ''} ${t.priority === 'urgent' && t.status !== 'resolved' && t.status !== 'closed' ? 'urgent' : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onOpen(t)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(t)}
    >
      <div className="lq-card-top">
        <span className="mono">{t.code}</span>
        <PrioBadge priority={t.priority} />
      </div>
      <div className="tk-card-head">
        <CatIcon category={t.category} />
        <div style={{ minWidth: 0 }}>
          <div className="tk-title">{t.title}</div>
          <div className="text-sm text-muted">{t.location}</div>
        </div>
      </div>
      <div className="tk-when">
        <Icon name={t.status === 'resolved' || t.status === 'closed' ? 'check' : 'clock'} size={14} />
        {t.status === 'resolved' || t.status === 'closed' ? `Selesai ${t.resolved_at}` : scheduleText(t)}
      </div>
      <div className="lq-card-foot">
        <Badge tone={st.tone}>{st.label}</Badge>
        <TicketAction ticket={t} onStart={onStart} onOpen={onOpen} small />
      </div>
    </article>
  )
}

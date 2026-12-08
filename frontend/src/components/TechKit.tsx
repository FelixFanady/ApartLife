import type { MouseEvent } from 'react'
import { Icon, type IconName } from './Icon'
import { Badge } from './ui'
import { priorityInfo, ticketCategory, ticketStatus } from '@/lib/constants'
import type { ApiTicket } from '@/lib/api'
import '@/styles/laundry.css'
import '@/styles/technician.css'

export const TSTEPS = ['assigned', 'in_progress', 'resolved']
export const tStepIcon: Record<string, IconName> = { assigned: 'user', in_progress: 'wrench', resolved: 'check' }
export const tStepLabel: Record<string, string> = { assigned: 'Ditugaskan', in_progress: 'Dikerjakan', resolved: 'Selesai' }
export const stepIndex = (s: string) => (s === 'closed' ? 3 : Math.max(0, TSTEPS.indexOf(s)))

export const isActiveTicket = (t: ApiTicket) => t.status === 'open' || t.status === 'assigned' || t.status === 'in_progress'

export const byWorkOrder = (a: ApiTicket, b: ApiTicket) => {
  if (a.status === 'in_progress' && b.status !== 'in_progress') return -1
  if (b.status === 'in_progress' && a.status !== 'in_progress') return 1
  const wa = priorityInfo[a.priority]?.weight ?? 1
  const wb = priorityInfo[b.priority]?.weight ?? 1
  if (wa !== wb) return wb - wa
  return a.created_at.localeCompare(b.created_at)
}

export function CatIcon({ category, size = 40 }: { category: string; size?: number }) {
  const c = ticketCategory[category] ?? ticketCategory['no issue']
  return (
    <span className="tile-icon" style={{ width: size, height: size }} title={c.label}>
      <Icon name={c.icon} size={size > 36 ? 20 : 17} />
    </span>
  )
}

export function PrioBadge({ priority }: { priority: string }) {
  const p = priorityInfo[priority] ?? priorityInfo.medium
  return <Badge tone={p.tone}>{p.label}</Badge>
}

export function TicketAction({
  ticket,
  busy,
  onStart,
  onOpen,
  small,
}: {
  ticket: ApiTicket
  busy?: boolean
  onStart: (t: ApiTicket) => void
  onOpen: (t: ApiTicket) => void
  small?: boolean
}) {
  if (ticket.status !== 'assigned' && ticket.status !== 'in_progress') return null
  const click = (e: MouseEvent) => {
    e.stopPropagation()
    if (ticket.status === 'assigned') onStart(ticket)
    else onOpen(ticket)
  }
  return (
    <button className={`btn ${small ? 'btn-sm' : ''} btn-primary`} disabled={busy} onClick={click}>
      {ticket.status === 'assigned' ? 'Mulai kerjakan' : 'Selesaikan'}
    </button>
  )
}

export function TicketCard({
  ticket: t,
  selected,
  busy,
  onOpen,
  onFocus,
  onStart,
}: {
  ticket: ApiTicket
  selected?: boolean
  busy?: boolean
  onOpen: (t: ApiTicket) => void
  onFocus?: (t: ApiTicket) => void
  onStart: (t: ApiTicket) => void
}) {
  const st = ticketStatus[t.status] ?? { label: t.status, tone: 'neutral' as const }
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
        <CatIcon category={t.category} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="row-title">{t.title}</div>
          <div className="row-sub">{t.location ?? 'Area hunian'}</div>
        </div>
        <PrioBadge priority={t.priority} />
      </div>
      {t.description && (
        <div className="text-xs text-muted tk-note" style={{ overflowWrap: 'anywhere' }}>
          {t.description}
        </div>
      )}
      <div className="lq-card-meta">
        <span>{t.created_at.slice(0, 10)}</span>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <div className="lq-card-foot">
        <span className="text-xs text-muted">{t.id}</span>
        <TicketAction ticket={t} busy={busy} onStart={onStart} onOpen={onFocus ?? onOpen} small />
      </div>
    </article>
  )
}

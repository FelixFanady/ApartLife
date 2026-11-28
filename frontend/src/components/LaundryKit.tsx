// Komponen bersama halaman staf laundry: kartu pesanan dan tombol aksi cepat.
import type { MouseEvent } from 'react'
import { Icon, type IconName } from './Icon'
import { Badge, rupiah } from './ui'
import { relDay } from './PageKit'
import { TODAY, laundryService, laundryStatus } from '@/data/mock'
import { needsWeight, nextAction, qtyText, type LOrder, type LStatus } from '@/data/laundry'
import '@/styles/laundry.css'

export const stepIcon: Record<LStatus, IconName> = {
  order_placed: 'receipt',
  received: 'box',
  washing: 'droplet',
  ironing: 'shirt',
  ready_for_pickup: 'check',
  completed: 'sparkle',
}

export const whenText = (o: LOrder) => (o.created_at === TODAY ? o.time : `${relDay(o.created_at)}, ${o.time}`)

/** Tombol untuk memindahkan pesanan ke status berikutnya. Kalau belum ditimbang, tombolnya membuka detail. */
export function QuickAction({ order, onAdvance, onOpen, small }: { order: LOrder; onAdvance: (o: LOrder) => void; onOpen: (o: LOrder) => void; small?: boolean }) {
  const label = nextAction[order.status]
  if (!label) return null
  const weigh = needsWeight(order)
  const click = (e: MouseEvent) => {
    e.stopPropagation()
    if (weigh) onOpen(order)
    else onAdvance(order)
  }
  return (
    <button className={`btn ${small ? 'btn-sm' : ''} ${weigh ? 'btn-ghost' : 'btn-primary'}`} onClick={click}>
      {weigh ? 'Timbang dulu' : label}
    </button>
  )
}

export function OrderCard({ order: o, selected, onOpen, onAdvance }: { order: LOrder; selected?: boolean; onOpen: (o: LOrder) => void; onAdvance: (o: LOrder) => void }) {
  const st = laundryStatus[o.status]
  return (
    <article
      className={`lq-card ${selected ? 'sel' : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onOpen(o)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(o)}
    >
      <div className="lq-card-top">
        <span className="mono">{o.code}</span>
        <span>{whenText(o)}</span>
      </div>
      <div>
        <div className="lq-unit">
          {o.unit}
          {o.express && <span className="lq-express">Express</span>}
        </div>
        <div className="text-sm text-muted">{o.resident}</div>
      </div>
      <div className="lq-meta">
        <span>{laundryService[o.service_type]}</span>
        <span>
          {qtyText(o)}
          {o.total_cost > 0 && ` · ${rupiah(o.total_cost)}`}
        </span>
      </div>
      {o.notes && <p className="lq-note">{o.notes}</p>}
      <div className="lq-card-foot">
        <Badge tone={st.tone}>{st.label}</Badge>
        <QuickAction order={o} onAdvance={onAdvance} onOpen={onOpen} small />
        {o.status === 'completed' && (
          <span className="text-xs text-muted">
            <Icon name="check" size={13} /> Diserahkan
          </span>
        )}
      </div>
    </article>
  )
}

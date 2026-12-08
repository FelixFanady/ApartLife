import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, Stepper, Tabs, TextArea, fmtDate, match } from '@/components/AdminKit'
import { useFeedback } from '@/components/Feedback'
import { SkeletonCards } from '@/components/Skeleton'
import { TSTEPS, TicketCard, byWorkOrder, isActiveTicket, stepIndex, tStepIcon, tStepLabel } from '@/components/TechKit'
import { priorityInfo, ticketCategory, ticketStatus } from '@/lib/constants'
import type { ApiTicket } from '@/lib/api'
import { apiUpdateTicketStatus, useApiTickets } from '@/lib/hooks'
import { isImageProof } from '@/lib/fileProof'

type Filter = 'active' | 'urgent' | 'assigned' | 'in_progress' | 'done'

const filters: { value: Filter; label: string }[] = [
  { value: 'active', label: 'Semua aktif' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'assigned', label: 'Ditugaskan' },
  { value: 'in_progress', label: 'Dikerjakan' },
  { value: 'done', label: 'Selesai' },
]

const inFilter = (t: ApiTicket, f: Filter) =>
  f === 'active'
    ? isActiveTicket(t)
    : f === 'urgent'
      ? isActiveTicket(t) && t.priority === 'urgent'
      : f === 'done'
        ? !isActiveTicket(t)
        : t.status === f

export default function TechTickets() {
  const { data: apiTicketData, status: loadStatus, reload } = useApiTickets()
  const { busy, toast, runWithLock } = useFeedback()
  const tickets = apiTicketData ?? []

  const [params, setParams] = useSearchParams()
  const initial = params.get('status') as Filter | null
  const [filter, setFilter] = useState<Filter>(initial && filters.some((f) => f.value === initial) ? initial : 'active')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(params.get('open'))
  const close = useCallback(() => setSelId(null), [])

  useEffect(() => {
    if (params.has('open') || params.has('status')) setParams({}, { replace: true })
  }, [params, setParams])

  const rows = useMemo(() => {
    const list = tickets.filter((t) => inFilter(t, filter) && match(q, t.title, t.location ?? '', t.id))
    return filter === 'done' ? list : [...list].sort(byWorkOrder)
  }, [tickets, filter, q])

  const sel = tickets.find((t) => t.id === selId) ?? null

  if (loadStatus === 'loading' && !apiTicketData) return <SkeletonCards count={4} />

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

  const resolve = async (t: ApiTicket, notes: string) => {
    await runWithLock(async () => {
      try {
        await apiUpdateTicketStatus(t.id, 'resolved', notes.trim())
        reload()
        toast(`Tiket ${t.title} ditandai selesai.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyelesaikan tiket.', 'error')
      }
    }, 'Menyelesaikan tiket...')
  }

  return (
    <div className="adm">
      <PageHead title="Tiket saya" desc="Tiket yang sedang dikerjakan tampil paling atas, lalu prioritas tertinggi." />

      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <SearchBox value={q} onChange={setQ} placeholder="Cari judul, lokasi, atau ID tiket" />
          <div className="lq-filters">
            <Tabs value={filter} onChange={setFilter} items={filters.map((f) => ({ ...f, count: tickets.filter((t) => inFilter(t, f.value)).length }))} />
          </div>
          {rows.length === 0 ? (
            <EmptyState icon="wrench" title="Tidak ada tiket" text={q ? 'Coba kata kunci lain.' : 'Belum ada tiket dengan status ini.'} />
          ) : (
            <div className="lq-grid">
              {rows.map((t) => (
                <TicketCard
                  key={t.id}
                  ticket={t}
                  selected={t.id === selId}
                  busy={busy}
                  onOpen={(x) => setSelId(selId === x.id ? null : x.id)}
                  onStart={(x) => void start(x)}
                />
              ))}
            </div>
          )}
        </div>

        <SidePanel open={!!sel} onClose={close} title={sel?.title ?? ''} sub={sel ? `${sel.id} · dilaporkan ${fmtDate(sel.created_at.slice(0, 10))}` : undefined}>
          {sel && <TicketDetail key={sel.id} ticket={sel} busy={busy} onStart={(t) => void start(t)} onResolve={(t, n) => void resolve(t, n)} />}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function TicketDetail({
  ticket: t,
  busy,
  onStart,
  onResolve,
}: {
  ticket: ApiTicket
  busy: boolean
  onStart: (t: ApiTicket) => void
  onResolve: (t: ApiTicket, notes: string) => void
}) {
  const [notes, setNotes] = useState(t.resolution_notes ?? '')
  const notesOk = notes.trim().length >= 5
  const st = ticketStatus[t.status] ?? { label: t.status, tone: 'neutral' as const }
  const pr = priorityInfo[t.priority] ?? priorityInfo.medium
  const cat = ticketCategory[t.category] ?? ticketCategory['no issue']

  return (
    <>
      <Stepper steps={TSTEPS} current={stepIndex(t.status)} labels={tStepLabel} icons={tStepIcon} light />

      <Section title="Detail laporan">
        <div className="quote">{t.description}</div>
        <KV
          items={[
            ['ID Tiket', t.id],
            ['Lokasi', t.location ?? '-'],
            ['Kategori', cat.label],
            ['Prioritas', <Badge key="p" tone={pr.tone}>{pr.label}</Badge>],
            ['Status', <Badge key="s" tone={st.tone}>{st.label}</Badge>],
          ]}
        />
        {t.photo_url && isImageProof(t.photo_url) && (
          <img
            src={t.photo_url}
            alt={`Foto ${t.title}`}
            style={{ display: 'block', width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 'var(--r-md)', border: '1px solid var(--line)', background: 'var(--surface-2)' }}
          />
        )}
      </Section>

      {t.status === 'assigned' && (
        <Actions>
          <button className="btn btn-primary btn-block" disabled={busy} onClick={() => onStart(t)}>
            {busy ? 'Memproses...' : 'Mulai kerjakan'}
          </button>
        </Actions>
      )}

      {t.status === 'in_progress' && (
        <Section title="Selesaikan pekerjaan">
          <TextArea
            label="Catatan penyelesaian"
            value={notes}
            onChange={setNotes}
            placeholder="Jelaskan tindakan perbaikan yang telah dilakukan..."
          />
          <Actions>
            <button className="btn btn-primary btn-block" disabled={busy || !notesOk} onClick={() => onResolve(t, notes)}>
              {busy ? 'Menyimpan...' : 'Tandai selesai'}
            </button>
          </Actions>
        </Section>
      )}

      {(t.status === 'resolved' || t.status === 'closed') && t.resolution_notes && (
        <Section title="Catatan penyelesaian">
          <div className="quote good">{t.resolution_notes}</div>
        </Section>
      )}
    </>
  )
}

import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, SummaryStrip, Tabs, fmtDate, match } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { Pagination, usePagination } from '@/components/Pagination'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { priorityInfo, ticketCategory, ticketStatus } from '@/lib/constants'
import { apiAssignTicket, apiUpdateTicketStatus, useApiProfiles, useApiTicketsAll } from '@/lib/hooks'
import { isImageProof } from '@/lib/fileProof'

type StatusFilter = 'all' | 'open' | 'assigned' | 'in_progress' | 'resolved'

export default function AdminMaintenance() {
  const { data: apiTickets, status: loadStatus, reload } = useApiTicketsAll()
  const { data: apiTechs } = useApiProfiles({ role: 'technician' })
  const { busy, toast, runWithLock } = useFeedback()

  const tickets = apiTickets ?? []
  const technicians = apiTechs ?? []

  const [status, setStatus] = useState<StatusFilter>('all')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(null)
  const [techId, setTechId] = useState('')

  const close = useCallback(() => setSelId(null), [])

  const rows = useMemo(
    () =>
      tickets.filter(
        (t) =>
          (status === 'all' || t.status === status) &&
          match(q, t.title, t.location ?? '', t.technician_name ?? '', t.id),
      ),
    [tickets, status, q],
  )

  const sel = tickets.find((t) => t.id === selId) ?? null
  const pager = usePagination(rows, [status, q])

  if (loadStatus === 'loading' && !apiTickets) return <SkeletonAdminTable cols={5} />

  const assign = async () => {
    if (!sel || !techId) return
    await runWithLock(async () => {
      try {
        await apiAssignTicket(sel.id, techId)
        reload()
        toast('Teknisi berhasil ditugaskan.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menugaskan teknisi.', 'error')
      }
    }, 'Menugaskan teknisi...')
  }

  const closeTicket = async (id: string) => {
    await runWithLock(async () => {
      try {
        await apiUpdateTicketStatus(id, 'closed')
        reload()
        toast('Tiket ditutup.', 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menutup tiket.', 'error')
      }
    }, 'Menutup tiket...')
  }

  return (
    <div className="adm">
      <PageHead title="Maintenance" desc="Kelola laporan kerusakan dan penugasan teknisi." />

      <SummaryStrip
        items={[
          { label: 'Total tiket', value: tickets.length },
          { label: 'Menunggu teknisi', value: tickets.filter((t) => t.status === 'open').length },
          { label: 'Dalam pengerjaan', value: tickets.filter((t) => t.status === 'assigned' || t.status === 'in_progress').length },
        ]}
      />

      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Tabs
              value={status}
              onChange={setStatus}
              items={[
                { value: 'all', label: 'Semua', count: tickets.length },
                { value: 'open', label: 'Baru', count: tickets.filter((t) => t.status === 'open').length },
                { value: 'assigned', label: 'Ditugaskan', count: tickets.filter((t) => t.status === 'assigned').length },
                { value: 'in_progress', label: 'Dikerjakan', count: tickets.filter((t) => t.status === 'in_progress').length },
                { value: 'resolved', label: 'Selesai', count: tickets.filter((t) => t.status === 'resolved').length },
              ]}
            />
            <SearchBox value={q} onChange={setQ} placeholder="Cari judul, lokasi, atau teknisi..." />
          </div>

          {rows.length === 0 ? (
            <EmptyState icon="wrench" title="Tidak ada tiket" text="Laporan kerusakan dari penghuni akan tampil di sini." />
          ) : (
            <DataTable
              rows={pager.pagedItems}
              selectedId={selId}
              onRow={(t) => {
                setSelId(selId === t.id ? null : t.id)
                setTechId(t.assigned_technician_id ?? '')
              }}
              cols={[
                { label: 'Judul', render: (t) => <b>{t.title}</b> },
                { label: 'Lokasi', render: (t) => t.location ?? '-' },
                { label: 'Prioritas', render: (t) => <Badge tone={(priorityInfo[t.priority] ?? priorityInfo.medium).tone}>{(priorityInfo[t.priority] ?? priorityInfo.medium).label}</Badge> },
                { label: 'Teknisi', render: (t) => t.technician_name ?? '-' },
                { label: 'Status', render: (t) => <Badge tone={(ticketStatus[t.status] ?? { tone: 'neutral' as const }).tone}>{(ticketStatus[t.status] ?? { label: t.status }).label}</Badge> },
              ]}
              mobile={(t) => ({
                title: <b>{t.title}</b>,
                sub: `${t.location ?? '-'} · ${t.technician_name ?? 'Belum ada teknisi'}`,
                end: <Badge tone={(ticketStatus[t.status] ?? { tone: 'neutral' as const }).tone}>{(ticketStatus[t.status] ?? { label: t.status }).label}</Badge>,
              })}
            />
          )}
          <Pagination
            page={pager.page}
            pageSize={pager.pageSize}
            total={pager.total}
            onPageChange={pager.setPage}
            onPageSizeChange={pager.setPageSize}
          />
        </div>

        <SidePanel open={!!sel} onClose={close} title={sel?.title ?? ''} sub={sel ? `${sel.id} · ${fmtDate(sel.created_at.slice(0, 10))}` : undefined}>
          {sel && (
            <div className="stack">
              {(sel.status === 'open' || sel.status === 'assigned') && (
                <Section title="Tugaskan teknisi">
                  <div className="field">
                    <span className="field-label">Pilih teknisi</span>
                    <Select
                      value={techId}
                      onChange={setTechId}
                      placeholder="Pilih teknisi..."
                      options={technicians.map((t) => ({ value: t.id, label: t.full_name }))}
                    />
                  </div>
                  <Actions>
                    <button className="btn btn-primary btn-block" disabled={busy || !techId} onClick={() => void assign()}>
                      {busy ? 'Menugaskan...' : 'Simpan penugasan'}
                    </button>
                  </Actions>
                </Section>
              )}

              <Section title="Detail laporan">
                <div className="quote">{sel.description}</div>
                <KV
                  items={[
                    ['Lokasi', sel.location ?? '-'],
                    ['Kategori', (ticketCategory[sel.category] ?? ticketCategory['no issue']).label],
                    ['Prioritas', <Badge key="p" tone={(priorityInfo[sel.priority] ?? priorityInfo.medium).tone}>{(priorityInfo[sel.priority] ?? priorityInfo.medium).label}</Badge>],
                    ['Status', <Badge key="s" tone={(ticketStatus[sel.status] ?? { tone: 'neutral' as const }).tone}>{(ticketStatus[sel.status] ?? { label: sel.status }).label}</Badge>],
                    ['Teknisi', sel.technician_name ?? 'Belum ditugaskan'],
                  ]}
                />
                {sel.photo_url && isImageProof(sel.photo_url) && (
                  <img
                    src={sel.photo_url}
                    alt={`Foto ${sel.title}`}
                    style={{ display: 'block', width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 'var(--r-md)', border: '1px solid var(--line)', background: 'var(--surface-2)' }}
                  />
                )}
              </Section>

              {sel.resolution_notes && (
                <Section title="Catatan teknisi">
                  <div className="quote good">{sel.resolution_notes}</div>
                </Section>
              )}

              {sel.status === 'resolved' && (
                <Actions>
                  <button className="btn btn-soft btn-block" disabled={busy} onClick={() => void closeTicket(sel.id)}>
                    {busy ? 'Memproses...' : 'Tutup tiket'}
                  </button>
                </Actions>
              )}
            </div>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

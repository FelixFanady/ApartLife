import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, Cell, DataTable, KV, Kpis, PageHead, SearchBox, Section, Segmented, SelectField, SidePanel, Tabs, TextArea, Toast, Toolbar, fmtDate, match } from '@/components/AdminKit'
import { ticketStatus } from '@/data/mock'
import { priorityInfo, ticketCategory } from '@/data/resident'
import { aTickets, technicians, type ATicket } from '@/data/admin'
import { useApiTicketsAll, useApiProfiles, apiAssignTicket, apiUpdateTicketStatus } from '@/lib/hooks'

type Filter = 'all' | 'unassigned' | ATicket['status']
const prioRank = { urgent: 0, high: 1, medium: 2, low: 3 }

export default function AdminMaintenance() {
  const { data: apiTickets, reload } = useApiTicketsAll()
  const { data: apiProfiles } = useApiProfiles({ role: 'technician' })

  // Ambil nama teknisi dari profiles API jika ada
  const techList = apiProfiles && apiProfiles.length > 0
    ? apiProfiles.map((p) => p.full_name)
    : technicians

  const apiList: ATicket[] | null = apiTickets && apiTickets.length > 0
    ? apiTickets.map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        priority: t.priority as ATicket['priority'],
        status: t.status as ATicket['status'],
        location: t.location ?? '-',
        reporter: '-',
        technician: t.technician_name ?? null,
        created_at: t.created_at.slice(0, 10),
        resolved_at: t.resolved_at?.slice(0, 10),
        description: t.description,
        resolution_notes: t.resolution_notes ?? undefined,
      }))
    : null

  const [localList, setLocalList] = useState<ATicket[]>(aTickets)
  const list = apiList ?? localList

  useEffect(() => {
    if (apiTickets && apiTickets.length > 0) {
      setLocalList(apiTickets.map((t) => ({
        id: t.id, title: t.title, category: t.category,
        priority: t.priority as ATicket['priority'], status: t.status as ATicket['status'],
        location: t.location ?? '-', reporter: '-', technician: t.technician_name ?? null,
        created_at: t.created_at.slice(0, 10), resolved_at: t.resolved_at?.slice(0, 10),
        description: t.description, resolution_notes: t.resolution_notes ?? undefined,
      })))
    }
  }, [apiTickets])
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  const inF = (t: ATicket, f: Filter) => (f === 'all' ? true : f === 'unassigned' ? t.status === 'open' : t.status === f)
  const rows = useMemo(
    () =>
      list
        .filter((t) => inF(t, filter) && match(q, t.title, t.location, t.reporter, t.technician))
        .sort((a, b) => Number(a.status === 'closed') - Number(b.status === 'closed') || prioRank[a.priority] - prioRank[b.priority]),
    [list, filter, q],
  )
  const sel = list.find((t) => t.id === selId) ?? null
  const count = (f: Filter) => list.filter((t) => inF(t, f)).length
  const load = (name: string) => list.filter((t) => t.technician === name && ['assigned', 'in_progress'].includes(t.status)).length

  const update = async (t: ATicket, msg: string) => {
    try {
      const orig = list.find((x) => x.id === t.id)
      if (orig && orig.technician !== t.technician && t.technician) {
        const techProfile = apiProfiles?.find((p) => p.full_name === t.technician)
        if (techProfile) await apiAssignTicket(t.id, techProfile.id)
      }
      if (orig && orig.status !== t.status) {
        await apiUpdateTicketStatus(t.id, t.status, t.resolution_notes)
      }
      reload()
    } catch {
      setLocalList((l) => l.map((x) => (x.id === t.id ? t : x)))
    }
    setToast(msg)
  }

  return (
    <div className="adm">
      <PageHead title="Maintenance" desc="Laporan kerusakan unit dan area publik" />
      <Kpis
        items={[
          { label: 'Belum ditugaskan', value: count('unassigned'), tone: count('unassigned') ? 'danger' : undefined, sub: `${list.filter((t) => t.status === 'open' && t.priority === 'urgent').length} darurat` },
          { label: 'Ditugaskan', value: count('assigned') },
          { label: 'Dikerjakan', value: count('in_progress'), tone: 'warning' },
          { label: 'Selesai bulan ini', value: count('resolved') + count('closed'), tone: 'success' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari judul, lokasi, pelapor, atau teknisi" />
          </Toolbar>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={(
              [
                ['all', 'Semua'],
                ['unassigned', 'Belum ditugaskan'],
                ['assigned', 'Ditugaskan'],
                ['in_progress', 'Dikerjakan'],
                ['resolved', 'Selesai'],
                ['closed', 'Ditutup'],
              ] as [Filter, string][]
            ).map(([value, label]) => ({ value, label, count: count(value) }))}
          />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={(t) => setSelId(selId === t.id ? null : t.id)}
            cols={[
              { label: 'Laporan', render: (t) => <Cell main={t.title} sub={`${ticketCategory[t.category].label} · ${fmtDate(t.created_at)}`} /> },
              { label: 'Lokasi', render: (t) => <Cell main={t.location} sub={t.reporter} /> },
              { label: 'Prioritas', render: (t) => <Badge tone={priorityInfo[t.priority].tone} pill>{priorityInfo[t.priority].label}</Badge> },
              { label: 'Teknisi', render: (t) => t.technician ?? <span className="due-danger">Belum ada</span> },
              { label: 'Status', render: (t) => <Badge tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge> },
            ]}
            mobile={(t) => ({
              title: t.title,
              sub: `${t.location} · ${t.technician ?? 'Belum ditugaskan'}`,
              end: (
                <>
                  <Badge tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge>
                  <Badge tone={priorityInfo[t.priority].tone} pill>{priorityInfo[t.priority].label}</Badge>
                </>
              ),
            })}
          />
        </div>

        <SidePanel open={!!sel} onClose={close} title={sel?.title ?? ''} sub={sel ? `${sel.location} · dilaporkan ${sel.reporter}` : undefined}>
          {sel && <TicketDetail key={sel.id} t={sel} load={load} techList={techList} onUpdate={(t, msg) => void update(t, msg)} />}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function TicketDetail({ t, load, techList, onUpdate }: { t: ATicket; load: (n: string) => number; techList: string[]; onUpdate: (t: ATicket, msg: string) => void }) {
  const [tech, setTech] = useState(t.technician ?? [...techList].sort((a, b) => load(a) - load(b))[0])
  const [prio, setPrio] = useState<ATicket['priority']>(t.priority)
  const [notes, setNotes] = useState('')

  return (
    <>
      <div className="quote">{t.description}</div>
      <div className="proof" style={{ height: 120 }}>
        <Icon name="search" size={22} />
        Foto kerusakan dari pelapor
      </div>
      <KV
        items={[
          ['Kategori', ticketCategory[t.category].label],
          ['Dilaporkan', fmtDate(t.created_at)],
          ...(t.resolved_at ? ([['Selesai', fmtDate(t.resolved_at)]] as [string, string][]) : []),
          ['Status', <Badge key="s" tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge>],
          ['Teknisi', t.technician ?? 'Belum ada'],
        ]}
      />
      {t.resolution_notes && <div className="quote good"><b>Catatan teknisi:</b> {t.resolution_notes}</div>}

      {['open', 'assigned'].includes(t.status) && (
        <Section title={t.status === 'open' ? 'Tugaskan teknisi' : 'Ganti teknisi'}>
          <SelectField label="Teknisi" value={tech} onChange={setTech} options={techList.map((n) => ({ value: n, label: `${n} · ${load(n)} tugas aktif` }))} />
          <Segmented label="Prioritas" value={prio} onChange={setPrio} options={(Object.keys(priorityInfo) as ATicket['priority'][]).map((p) => ({ value: p, label: priorityInfo[p].label }))} />
          <Actions>
            <button className="btn btn-primary" onClick={() => onUpdate({ ...t, technician: tech, priority: prio, status: 'assigned' }, `${t.title} ditugaskan ke ${tech}.`)}>
              {t.status === 'open' ? 'Tugaskan' : 'Simpan'}
            </button>
          </Actions>
        </Section>
      )}

      {t.status === 'resolved' && (
        <Section title="Tutup tiket">
          <div className="text-sm text-muted">Pastikan pelapor sudah mengonfirmasi perbaikan.</div>
          <Actions>
            <button className="btn btn-primary" onClick={() => onUpdate({ ...t, status: 'closed' }, 'Tiket ditutup.')}>
              Tutup tiket
            </button>
            <button className="btn btn-ghost" onClick={() => onUpdate({ ...t, status: 'in_progress' }, 'Tiket dibuka lagi untuk teknisi.')}>
              Buka lagi
            </button>
          </Actions>
        </Section>
      )}

      {t.status === 'in_progress' && (
        <Section title="Catatan admin">
          <TextArea label="Catatan untuk teknisi" value={notes} onChange={setNotes} maxLength={200} />
          <Actions>
            <button className="btn btn-soft" disabled={notes.trim().length < 3} onClick={() => onUpdate(t, `Catatan dikirim ke ${t.technician}.`)}>
              Kirim catatan
            </button>
          </Actions>
        </Section>
      )}
    </>
  )
}

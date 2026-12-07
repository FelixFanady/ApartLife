import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, Stepper, Tabs, TextArea, Toast, ToggleRow, Upload, fmtDate, match } from '@/components/AdminKit'
import { CatIcon, PrioBadge, TicketCard, scheduleText, stepIndex, tStepIcon, tStepLabel } from '@/components/TechKit'
import { ticketStatus } from '@/data/mock'
import { ticketCategory } from '@/data/resident'
import { NOW, TSTEPS, byWork, isActive, resolveTicket, startWork, updateTicket, useTickets, type TTicket } from '@/data/technician'
import { useApiTickets, apiUpdateTicketStatus } from '@/lib/hooks'

type Filter = 'active' | 'assigned' | 'in_progress' | 'done'

const filters: { value: Filter; label: string }[] = [
  { value: 'active', label: 'Semua aktif' },
  { value: 'assigned', label: 'Ditugaskan' },
  { value: 'in_progress', label: 'Dikerjakan' },
  { value: 'done', label: 'Selesai' },
]

const inFilter = (t: TTicket, f: Filter) => (f === 'active' ? isActive(t) : f === 'done' ? !isActive(t) : t.status === f)

export default function TechTickets() {
  const mockTickets = useTickets()
  const { data: apiTicketData } = useApiTickets()

  // Konversi ApiTicket → TTicket
  const apiMapped: TTicket[] | null = apiTicketData && apiTicketData.length > 0
    ? apiTicketData.map((t) => ({
        id: t.id, code: t.id.slice(0, 10).toUpperCase(),
        title: t.title, description: t.description,
        category: t.category, priority: t.priority as TTicket['priority'],
        status: (t.status === 'open' ? 'assigned' : t.status) as TTicket['status'],
        location: t.location ?? '-', is_public: false,
        reporter: '-', reporter_phone: '-',
        created_at: t.created_at.slice(0, 10),
        schedule_date: null, schedule_time: null,
        resolution_notes: t.resolution_notes ?? undefined,
        resolved_at: t.resolved_at?.slice(0, 10),
        history: [],
      }))
    : null

  const tickets = apiMapped ?? mockTickets
  const [params, setParams] = useSearchParams()
  const initial = params.get('status') as Filter | null
  const [filter, setFilter] = useState<Filter>(initial && filters.some((f) => f.value === initial) ? initial : 'active')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(params.get('open'))
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  // Parameter dari Dashboard cukup dipakai sekali
  useEffect(() => {
    if (params.has('open') || params.has('status')) setParams({}, { replace: true })
  }, [params, setParams])

  const rows = useMemo(() => {
    const list = tickets.filter((t) => inFilter(t, filter) && match(q, t.title, t.location, t.reporter, t.code))
    return filter === 'done' ? list : [...list].sort(byWork)
  }, [tickets, filter, q])
  const sel = tickets.find((t) => t.id === selId) ?? null

  const start = async (t: TTicket) => {
    try {
      await apiUpdateTicketStatus(t.id, 'in_progress')
    } catch {
      startWork(t)
    }
    setToast(`${t.title} sekarang berstatus Dikerjakan. Pelapor mendapat notifikasi.`)
  }

  return (
    <div className="adm">
      <PageHead title="Tiket saya" desc="Tiket yang sedang dikerjakan tampil paling atas, lalu prioritas tertinggi." />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <SearchBox value={q} onChange={setQ} placeholder="Cari judul, lokasi, pelapor, atau kode" />
          <div className="lq-filters">
            <Tabs value={filter} onChange={setFilter} items={filters.map((f) => ({ ...f, count: tickets.filter((t) => inFilter(t, f.value)).length }))} />
          </div>
          {rows.length === 0 ? (
            <EmptyState icon="wrench" title="Tidak ada tiket" text={q ? 'Coba kata kunci lain.' : 'Belum ada tiket dengan status ini.'} />
          ) : (
            <div className="lq-grid">
              {rows.map((t) => (
                <TicketCard key={t.id} ticket={t} selected={t.id === selId} onOpen={(x) => setSelId(selId === x.id ? null : x.id)} onStart={(t) => void start(t)} />
              ))}
            </div>
          )}
        </div>

        <SidePanel open={!!sel} onClose={close} title={sel?.title ?? ''} sub={sel ? `${sel.code} · dilaporkan ${fmtDate(sel.created_at)}` : undefined}>
          {sel && <TicketDetail key={sel.id} ticket={sel} onStart={(t) => void start(t)} onToast={setToast} />}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function TicketDetail({ ticket: t, onStart, onToast }: { ticket: TTicket; onStart: (t: TTicket) => void; onToast: (s: string) => void }) {
  const [notes, setNotes] = useState(t.resolution_notes ?? '')
  const [photo, setPhoto] = useState<File | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [time, setTime] = useState(NOW)
  const [checked, setChecked] = useState(true)
  const notesOk = notes.trim().length >= 10
  const tel = `tel:${t.reporter_phone.replace(/-/g, '')}`

  return (
    <>
      <Stepper steps={TSTEPS} current={stepIndex(t.status)} labels={tStepLabel} icons={tStepIcon} light />

      <div className="tk-photos">
        <div className="proof">
          <Icon name="eye" size={18} />
          Foto kerusakan 1
        </div>
        <div className="proof">
          <Icon name="eye" size={18} />
          Foto kerusakan 2
        </div>
      </div>

      <div className="tk-card-head">
        <CatIcon category={t.category} size={36} />
        <p className="text-sm" style={{ color: 'var(--ink-2)', lineHeight: 1.6 }}>
          {t.description}
        </p>
      </div>

      <KV
        items={[
          ['Lokasi', t.location],
          ['Kategori', ticketCategory[t.category].label],
          ['Prioritas', <PrioBadge key="p" priority={t.priority} />],
          ['Jadwal', scheduleText(t)],
          ['Pelapor', t.reporter],
          [
            'Telepon',
            <a key="t" className="link" href={tel}>
              {t.reporter_phone}
            </a>,
          ],
        ]}
      />

      {t.status === 'assigned' && (
        <Section title="Pekerjaan">
          <p className="text-sm text-muted">
            {t.is_public ? 'Area publik. Koordinasi dengan pengelola gedung sebelum mulai.' : 'Hubungi pelapor sebelum datang ke unit.'} Pencet Mulai kerjakan saat kamu sudah di lokasi.
          </p>
          <Actions>
            <a className="btn btn-ghost" href={tel}>
              <Icon name="phone" size={16} /> Telepon
            </a>
            <button className="btn btn-primary" onClick={() => onStart(t)}>
              Mulai kerjakan
            </button>
          </Actions>
        </Section>
      )}

      {t.status === 'in_progress' && (
        <Section title="Catatan perbaikan">
          <TextArea label="Tindakan dan hasil pekerjaan" value={notes} onChange={setNotes} placeholder="Contoh: selang pembuangan AC tersumbat, sudah dibersihkan dan dites 15 menit." />
          <Upload label="Foto hasil perbaikan" file={photo} onFile={setPhoto} />
          {!confirming ? (
            <Actions>
              <button
                className="btn btn-soft"
                disabled={notes === (t.resolution_notes ?? '')}
                onClick={() => {
                  updateTicket(t.id, { resolution_notes: notes })
                  onToast('Catatan perbaikan disimpan.')
                }}
              >
                Simpan catatan
              </button>
              <button className="btn btn-primary" disabled={!notesOk} onClick={() => setConfirming(true)}>
                Selesaikan pekerjaan
              </button>
            </Actions>
          ) : (
            <div className="tk-confirm">
              <div className="h-card" style={{ fontSize: 15 }}>
                Konfirmasi penyelesaian
              </div>
              <label className="field">
                <span className="field-label">Waktu selesai</span>
                <span className="input">
                  <Icon name="clock" size={18} />
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Waktu selesai" />
                </span>
              </label>
              <ToggleRow label="Pelapor sudah mengecek hasil" sub={t.is_public ? 'Untuk area publik, verifikasi bersama pengelola gedung' : 'Penghuni ada di unit saat pekerjaan selesai'} on={checked} onChange={setChecked} />
              <Actions>
                <button className="btn btn-ghost" onClick={() => setConfirming(false)}>
                  Batal
                </button>
                <button
                  className="btn btn-primary"
                  disabled={!time}
                  onClick={() => {
                    void apiUpdateTicketStatus(t.id, 'resolved', notes.trim()).catch(() => resolveTicket(t, notes.trim(), time, checked))
                    resolveTicket(t, notes.trim(), time, checked)
                    onToast(`${t.title} ditandai selesai pukul ${time}. Admin akan menutup tiketnya.`)
                  }}
                >
                  Konfirmasi selesai
                </button>
              </Actions>
            </div>
          )}
          {!notesOk && <p className="text-xs text-muted">Tulis catatan minimal 10 huruf sebelum menyelesaikan pekerjaan.</p>}
        </Section>
      )}

      {(t.status === 'resolved' || t.status === 'closed') && (
        <Section title="Hasil pekerjaan">
          <div className="quote good">{t.resolution_notes}</div>
          <KV items={[['Selesai', t.resolved_at ?? '-'], ['Status', <Badge key="s" tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge>]]} />
          <p className="text-xs text-muted">{t.status === 'resolved' ? 'Menunggu admin menutup tiket.' : 'Tiket sudah ditutup admin.'}</p>
        </Section>
      )}

      <Section title="Riwayat status">
        <ol className="lq-history">
          {[...t.history].reverse().map((h, i) => (
            <li key={`${h.status}-${i}`}>
              <span className="tk-agenda-time" style={{ width: 84 }}>
                {h.at}
              </span>
              <div>
                <div className="row-title">{ticketStatus[h.status].label}</div>
                {h.note && <div className="text-xs text-muted">{h.note}</div>}
              </div>
              {i === 0 && <Badge tone={ticketStatus[h.status].tone}>Sekarang</Badge>}
            </li>
          ))}
        </ol>
      </Section>
    </>
  )
}

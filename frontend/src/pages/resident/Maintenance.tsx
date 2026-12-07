import { useCallback, useState } from 'react'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import {
  EmptyState,
  FormPanel,
  MobileAction,
  PageHead,
  Segmented,
  Stepper,
  TextArea,
  TextField,
  TileChoice,
  Toast,
  Upload,
} from '@/components/PageKit'
import { ticketStatus, unit } from '@/data/mock'
import { addResidentTicket, priorityInfo, ticketCategory, useResidentTickets, type Ticket } from '@/data/resident'
import { useAuth } from '@/auth/AuthContext'
import { useApiTickets, apiCreateTicket } from '@/lib/hooks'

const steps = ['open', 'assigned', 'in_progress', 'resolved', 'closed']
const stepIcons: Record<string, IconName> = { open: 'receipt', assigned: 'user', in_progress: 'wrench', resolved: 'check', closed: 'sparkle' }
const stepLabels: Record<string, string> = { open: 'Dilaporkan', assigned: 'Ditugaskan', in_progress: 'Dikerjakan', resolved: 'Selesai', closed: 'Ditutup' }
const isActive = (t: Ticket) => ['open', 'assigned', 'in_progress'].includes(t.status)

type Filter = 'all' | 'active' | 'done'

export default function Maintenance() {
  const { session } = useAuth()
  const { data: apiTickets, reload } = useApiTickets(session?.unitId ? { unit_id: session.unitId } : undefined)
  const mockList = useResidentTickets()

  // Konversi ApiTicket → Ticket (format mock)
  const apiList: Ticket[] | null = apiTickets && apiTickets.length > 0
    ? apiTickets.map((t) => ({
        id: t.id,
        category: t.category,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: t.status,
        created_at: t.created_at.slice(0, 10),
        resolved_at: t.resolved_at ?? undefined,
        location: t.location ?? `Unit ${unit.unit_number}`,
        technician: t.technician_name ?? undefined,
        resolution_notes: t.resolution_notes ?? undefined,
        photo_url: t.photo_url ?? undefined,
      }))
    : null

  const list = apiList ?? mockList
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // form
  const [where, setWhere] = useState<'unit' | 'public'>('unit')
  const [cat, setCat] = useState('plumbing')
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [prio, setPrio] = useState('medium')
  const [photo, setPhoto] = useState<File | null>(null)

  const closeSheet = useCallback(() => setSheet(false), [])
  const active = list.find(isActive)
  const activeIdx = active ? steps.indexOf(active.status) : -1
  const shown = list.filter((t) => filter === 'all' || (filter === 'active' ? isActive(t) : !isActive(t)))
  const counts = { all: list.length, active: list.filter(isActive).length, done: list.filter((t) => !isActive(t)).length }
  const canSubmit = title.trim().length >= 4 && desc.trim().length >= 10

  const submit = async () => {
    if (!canSubmit) return
    try {
      await apiCreateTicket({
        title: title.trim(),
        description: desc.trim(),
        category: cat,
        priority: prio,
        location: where === 'unit' ? `Unit ${unit.unit_number}` : 'Area publik',
        photo_url: photo?.name,
      })
      reload()
    } catch {
      // fallback ke mock jika backend mati
      addResidentTicket({
        category: cat,
        title: title.trim(),
        description: desc.trim(),
        priority: prio,
        location: where === 'unit' ? `Unit ${unit.unit_number}` : 'Area publik',
        photo_url: photo?.name,
      })
    }
    setTitle('')
    setDesc('')
    setPhoto(null)
    setPrio('medium')
    setSheet(false)
    setToast(`Laporan "${title.trim()}" terkirim. Admin akan menugaskan teknisi.`)
  }

  return (
    <div className="svc">
      <PageHead title="Maintenance" desc={`Laporan kerusakan unit ${unit.unit_number} dan area umum`} />

      {active ? (
        <section className="card-hero svc-hero laundry-hero">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <div className="text-sm text-muted">
                Tiket aktif · {active.created_at} · {active.location}
              </div>
              <div className="laundry-title">{active.title}</div>
            </div>
            <Stepper steps={steps} current={activeIdx} labels={stepLabels} icons={stepIcons} />
            <div className="svc-facts">
              <span className="svc-fact">
                <Icon name={ticketCategory[active.category].icon} size={14} /> {ticketCategory[active.category].label}
              </span>
              <span className="svc-fact">
                <Icon name="alert" size={14} /> Prioritas {priorityInfo[active.priority].label.toLowerCase()}
              </span>
            </div>
          </div>
          <div className="pickup-code">
            <span>Teknisi</span>
            <b className="status-big">{active.technician ?? 'Belum ada'}</b>
            <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
              {active.technician ? ticketStatus[active.status].label : 'Menunggu penugasan admin'}
            </span>
          </div>
        </section>
      ) : (
        <section className="card-hero svc-hero">
          <div>
            <div className="text-sm text-muted">Status unit</div>
            <div className="laundry-title">Tidak ada kerusakan aktif</div>
          </div>
        </section>
      )}

      <div className="svc-grid">
        <div className="svc-col">
          <MobileAction label="Lapor kerusakan" onClick={() => setSheet(true)} />
          <Toast text={toast} onClose={() => setToast(null)} />
          <section className="stack">
            <SectionHead title="Laporan saya" />
            <div className="chips" role="group" aria-label="Filter laporan">
              {(
                [
                  ['all', 'Semua'],
                  ['active', 'Aktif'],
                  ['done', 'Selesai'],
                ] as [Filter, string][]
              ).map(([k, l]) => (
                <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {l}
                  <span className="chip-count">{counts[k]}</span>
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <EmptyState icon="check" title="Tidak ada laporan" />
            ) : (
              <div className="list">
                {shown.map((t) => {
                  const c = ticketCategory[t.category]
                  const open = openId === t.id
                  return (
                    <article key={t.id} className={`item-card ${open ? 'open' : ''}`}>
                      <button className="item-head" aria-expanded={open} onClick={() => setOpenId(open ? null : t.id)}>
                        <span className={`tile-icon soft-${c.tone}`}>
                          <Icon name={c.icon} size={20} />
                        </span>
                        <div className="row-main">
                          <div className="row-title">{t.title}</div>
                          <div className="row-sub">
                            {t.created_at} · {t.location}
                          </div>
                        </div>
                        <div className="row-end">
                          <Badge tone={ticketStatus[t.status].tone}>{ticketStatus[t.status].label}</Badge>
                          <Badge tone={priorityInfo[t.priority].tone} pill>
                            {priorityInfo[t.priority].label}
                          </Badge>
                        </div>
                        <Icon name="chevronDown" size={18} className="chev" />
                      </button>
                      {open && (
                        <div className="item-body">
                          <div className="quote">{t.description}</div>
                          <dl className="kv small">
                            <div>
                              <dt>Kategori</dt>
                              <dd>{c.label}</dd>
                            </div>
                            <div>
                              <dt>Teknisi</dt>
                              <dd>{t.technician ?? 'Menunggu penugasan'}</dd>
                            </div>
                            {t.resolved_at && (
                              <div>
                                <dt>Waktu selesai</dt>
                                <dd>{t.resolved_at}</dd>
                              </div>
                            )}
                            {t.photo_url && (
                              <div>
                                <dt>Foto</dt>
                                <dd>{t.photo_url}</dd>
                              </div>
                            )}
                          </dl>
                          {t.resolution_notes && (
                            <div className="quote good">
                              <b>Catatan teknisi:</b> {t.resolution_notes}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <FormPanel open={sheet} onClose={closeSheet} title="Lapor kerusakan" sub="Teknisi ditugaskan admin untuk menangani laporan Anda" icon="wrench">
          <Segmented
            label="Lokasi kerusakan"
            value={where}
            onChange={setWhere}
            options={[
              { value: 'unit', label: `Unit ${unit.unit_number}` },
              { value: 'public', label: 'Area publik' },
            ]}
          />
          <TileChoice
            label="Kategori"
            value={cat}
            onChange={setCat}
            options={Object.entries(ticketCategory).map(([value, m]) => ({ value, ...m }))}
          />
          <TextField label="Judul laporan" value={title} onChange={setTitle} placeholder="Contoh: Lampu kamar mandi mati" maxLength={150} />
          <TextArea label="Deskripsi" value={desc} onChange={setDesc} placeholder="Jelaskan kerusakan, sejak kapan, dan lokasinya" />
          <Segmented
            label="Prioritas"
            value={prio}
            onChange={setPrio}
            options={Object.entries(priorityInfo).map(([value, p]) => ({ value, label: p.label }))}
          />
          <Upload label="Tambahkan foto kerusakan" file={photo} onFile={setPhoto} />
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!canSubmit} onClick={() => void submit()}>
            Kirim laporan
          </button>
          {!canSubmit && <div className="text-xs text-muted">Isi judul (min. 4 huruf) dan deskripsi (min. 10 huruf).</div>}
        </FormPanel>
      </div>
    </div>
  )
}

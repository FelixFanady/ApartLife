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
  Upload,
} from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { Pagination, usePagination } from '@/components/Pagination'
import { SkeletonCards } from '@/components/Skeleton'
import { priorityInfo, ticketCategory, ticketStatus } from '@/lib/constants'
import { useAuth } from '@/auth/AuthContext'
import { apiCreateTicket, useApiMe, useApiTickets, type ApiTicket } from '@/lib/hooks'
import { fileToProofDataUrl, isImageProof } from '@/lib/fileProof'

const steps = ['open', 'assigned', 'in_progress', 'resolved', 'closed']
const stepIcons: Record<string, IconName> = { open: 'receipt', assigned: 'user', in_progress: 'wrench', resolved: 'check', closed: 'sparkle' }
const stepLabels: Record<string, string> = { open: 'Dilaporkan', assigned: 'Ditugaskan', in_progress: 'Dikerjakan', resolved: 'Selesai', closed: 'Ditutup' }
const isActive = (t: ApiTicket) => ['open', 'assigned', 'in_progress'].includes(t.status)

type Filter = 'all' | 'active' | 'done'

export default function Maintenance() {
  const { session } = useAuth()
  const { busy, toast, runWithLock } = useFeedback()
  const { data: me } = useApiMe()
  const unitLabel = me?.unit ? `Unit ${me.unit.unit_number}` : 'Unit saya'
  const { data: apiTickets, status: loadStatus, reload } = useApiTickets()

  const list = apiTickets ?? []
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)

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
  const pager = usePagination(shown, [filter])
  const counts = { all: list.length, active: list.filter(isActive).length, done: list.filter((t) => !isActive(t)).length }
  const canSubmit = title.trim().length >= 4 && desc.trim().length >= 10

  if (loadStatus === 'loading' && !apiTickets) return <SkeletonCards count={3} />

  const submit = async () => {
    if (!canSubmit) return
    await runWithLock(async () => {
      try {
        const submittedTitle = title.trim()
        const photoUrl = photo ? await fileToProofDataUrl(photo) : undefined
        await apiCreateTicket({
          unit_id: where === 'unit' ? (me?.unit?.id ?? session?.unitId ?? null) : null,
          title: submittedTitle,
          description: desc.trim(),
          category: cat,
          priority: prio,
          location: where === 'unit' ? unitLabel : 'Area publik',
          photo_url: photoUrl,
        })
        reload()
        setTitle('')
        setDesc('')
        setPhoto(null)
        setPrio('medium')
        setSheet(false)
        toast(`Laporan "${submittedTitle}" terkirim. Admin akan menugaskan teknisi.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal mengirim laporan.', 'error')
      }
    }, 'Mengirim laporan...')
  }

  return (
    <div className="svc">
      <PageHead title="Maintenance" desc={`Laporan kerusakan ${unitLabel} dan area umum`} />

      {active ? (
        <section className="card-hero svc-hero laundry-hero">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <div className="text-sm text-muted">
                Tiket aktif · {active.created_at.slice(0, 10)} · {active.location ?? unitLabel}
              </div>
              <div className="laundry-title">{active.title}</div>
            </div>
            <Stepper steps={steps} current={activeIdx} labels={stepLabels} icons={stepIcons} />
            <div className="svc-facts">
              <span className="svc-fact">
                <Icon name={(ticketCategory[active.category] ?? ticketCategory['no issue']).icon} size={14} />{' '}
                {(ticketCategory[active.category] ?? ticketCategory['no issue']).label}
              </span>
              <span className="svc-fact">
                <Icon name="alert" size={14} /> Prioritas {(priorityInfo[active.priority] ?? priorityInfo.medium).label.toLowerCase()}
              </span>
            </div>
          </div>
          <div className="pickup-code">
            <span>Teknisi</span>
            <b className="status-big">{active.technician_name ?? 'Belum ada'}</b>
            <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
              {active.technician_name ? (ticketStatus[active.status]?.label ?? active.status) : 'Menunggu penugasan admin'}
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
                {pager.pagedItems.map((t) => {
                  const c = ticketCategory[t.category] ?? ticketCategory['no issue']
                  const st = ticketStatus[t.status] ?? { label: t.status, tone: 'neutral' as const }
                  const open = openId === t.id
                  return (
                    <article key={t.id} className={`item-card ${open ? 'open' : ''}`}>
                      <button className="item-head" aria-expanded={open} onClick={() => setOpenId(open ? null : t.id)}>
                        <span className="tile-icon">
                          <Icon name={c.icon} size={20} />
                        </span>
                        <div className="row-main">
                          <div className="row-title">{t.title}</div>
                          <div className="row-sub">
                            {t.created_at.slice(0, 10)} · {t.location ?? unitLabel}
                          </div>
                        </div>
                        <div className="row-end">
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </div>
                        <Icon name="chevronDown" size={18} className="chev" />
                      </button>
                      {open && (
                        <div className="item-body">
                          <Stepper
                            steps={steps}
                            current={t.status === 'closed' ? steps.length : Math.max(0, steps.indexOf(t.status))}
                            labels={stepLabels}
                            icons={stepIcons}
                            light
                          />
                          <div className="quote" style={{ overflowWrap: 'anywhere' }}>{t.description}</div>
                          <dl className="kv small">
                            <div>
                              <dt>Lokasi</dt>
                              <dd>{t.location ?? unitLabel}</dd>
                            </div>
                            <div>
                              <dt>Kategori</dt>
                              <dd>{c.label}</dd>
                            </div>
                            <div>
                              <dt>Teknisi</dt>
                              <dd>{t.technician_name ?? 'Menunggu penugasan'}</dd>
                            </div>
                            <div>
                              <dt>Dilaporkan</dt>
                              <dd>{new Date(t.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</dd>
                            </div>
                            {t.resolved_at && (
                              <div>
                                <dt>Selesai pada</dt>
                                <dd>{new Date(t.resolved_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</dd>
                              </div>
                            )}
                            {t.photo_url && (
                              <div>
                                <dt>Foto</dt>
                                <dd>
                                  {isImageProof(t.photo_url) ? (
                                    <img
                                      src={t.photo_url}
                                      alt="Foto kerusakan"
                                      style={{ display: 'block', maxWidth: '100%', maxHeight: 180, borderRadius: 'var(--r-sm)', border: '1px solid var(--line)' }}
                                    />
                                  ) : (
                                    t.photo_url
                                  )}
                                </dd>
                              </div>
                            )}
                          </dl>
                          {t.resolution_notes && (
                            <div className="quote good" style={{ overflowWrap: 'anywhere' }}>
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
            <Pagination
              page={pager.page}
              pageSize={pager.pageSize}
              total={pager.total}
              onPageChange={pager.setPage}
              onPageSizeChange={pager.setPageSize}
            />
          </section>
        </div>

        <FormPanel open={sheet} onClose={closeSheet} title="Lapor kerusakan" sub="Teknisi ditugaskan admin untuk menangani laporan Anda" icon="wrench">
          <Segmented
            label="Lokasi kerusakan"
            value={where}
            onChange={setWhere}
            options={[
              { value: 'unit', label: unitLabel },
              { value: 'public', label: 'Area publik' },
            ]}
          />
          <TileChoice
            label="Kategori"
            value={cat}
            onChange={setCat}
            options={Object.entries(ticketCategory).map(([value, m]) => ({ value, label: m.label, icon: m.icon, tone: m.tone }))}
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
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={busy || !canSubmit} onClick={() => void submit()}>
            {busy ? 'Mengirim...' : 'Kirim laporan'}
          </button>
          {!canSubmit && <div className="text-xs text-muted">Isi judul (min. 4 huruf) dan deskripsi (min. 10 huruf).</div>}
        </FormPanel>
      </div>
    </div>
  )
}

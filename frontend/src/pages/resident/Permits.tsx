import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, SectionHead, rupiah } from '@/components/ui'
import { FormPanel, MobileAction, PageHead, Stepper, TextArea, TextField, TileChoice, Toast, daysFromToday, fmtDate } from '@/components/PageKit'
import { TODAY, unit } from '@/data/mock'
import { permitStatus, permitSteps, permitType, permits as seed, type Permit } from '@/data/resident'

const stepIcons: Record<string, IconName> = { submitted: 'receipt', approved: 'check', in_progress: 'wrench', completed: 'sparkle', deposit_refunded: 'wallet' }
const stepLabels: Record<string, string> = { submitted: 'Diajukan', approved: 'Disetujui', in_progress: 'Berjalan', completed: 'Selesai', deposit_refunded: 'Deposit kembali' }
const MIN_NOTICE_DAYS = 3

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Permits() {
  const [list, setList] = useState<Permit[]>(seed)
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const earliest = addDays(TODAY, MIN_NOTICE_DAYS)
  const [type, setType] = useState('renovation')
  const [start, setStart] = useState(earliest)
  const [end, setEnd] = useState(addDays(earliest, 6))
  const [contractor, setContractor] = useState('')
  const [workers, setWorkers] = useState(2)
  const [notes, setNotes] = useState('')

  const closeSheet = useCallback(() => setSheet(false), [])
  const active = list.find((p) => ['submitted', 'approved', 'in_progress'].includes(p.status))
  const meta = permitType[type]
  const days = Math.max(0, daysFromToday(end) - daysFromToday(start)) + 1
  const dateError = start < earliest ? `Ajukan paling lambat ${MIN_NOTICE_DAYS} hari sebelum mulai.` : end < start ? 'Tanggal selesai harus setelah tanggal mulai.' : ''
  const canSubmit = !dateError && (type !== 'renovation' || contractor.trim().length >= 3)

  const submit = () => {
    if (!canSubmit) return
    const p: Permit = {
      id: `pm${list.length + 1}`,
      permit_type: type,
      start_date: start,
      end_date: end,
      contractor_name: contractor.trim(),
      worker_count: workers,
      deposit_amount: meta.deposit,
      deposit_paid: false,
      status: 'submitted',
      notes: notes.trim(),
      created_at: 'Hari ini',
    }
    setList((l) => [p, ...l])
    setContractor('')
    setNotes('')
    setSheet(false)
    setToast(`Pengajuan ${meta.label.toLowerCase()} terkirim. Invoice deposit ${rupiah(meta.deposit)} muncul di Tagihan setelah disetujui.`)
  }

  return (
    <div className="svc">
      <PageHead title="Pindahan & Renovasi" desc={`Izin aktivitas untuk unit ${unit.unit_number}`} />

      {active ? (
        <section className="card-hero svc-hero laundry-hero">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <div className="text-sm text-muted">
                Izin aktif · {fmtDate(active.start_date)} – {fmtDate(active.end_date)}
              </div>
              <div className="laundry-title">{permitType[active.permit_type].label}</div>
            </div>
            <Stepper steps={permitSteps} current={permitSteps.indexOf(active.status)} labels={stepLabels} icons={stepIcons} />
            <div className="svc-facts">
              {active.contractor_name && (
                <span className="svc-fact">
                  <Icon name="building" size={14} /> {active.contractor_name}
                </span>
              )}
              <span className="svc-fact">
                <Icon name="users" size={14} /> {active.worker_count} pekerja
              </span>
              <span className="svc-fact">
                <Icon name="clock" size={14} /> Jam kerja 08.00–17.00
              </span>
            </div>
          </div>
          <div className="pickup-code">
            <span>Deposit</span>
            <b className="status-big">{rupiah(active.deposit_amount)}</b>
            <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
              {active.deposit_paid ? 'Lunas · kembali setelah selesai' : 'Menunggu pembayaran'}
            </span>
          </div>
        </section>
      ) : (
        <section className="card-hero svc-hero">
          <div>
            <div className="text-sm text-muted">Izin aktif</div>
            <div className="laundry-title">Tidak ada izin yang berjalan</div>
          </div>
        </section>
      )}

      <div className="svc-grid">
        <div className="svc-col">
          <MobileAction label="Ajukan izin" onClick={() => setSheet(true)} />
          <Toast text={toast} onClose={() => setToast(null)} />
          <section className="stack">
            <SectionHead title="Riwayat pengajuan" action={<span className="text-sm text-muted">{list.length} pengajuan</span>} />
            <div className="list">
              {list.map((p) => {
                const t = permitType[p.permit_type]
                const st = permitStatus[p.status]
                return (
                  <article key={p.id} className="item-card">
                    <div className="item-head" style={{ cursor: 'default' }}>
                      <span className={`tile-icon soft-${t.tone}`}>
                        <Icon name={t.icon} size={20} />
                      </span>
                      <div className="row-main">
                        <div className="row-title">{t.label}</div>
                        <div className="row-sub">
                          {fmtDate(p.start_date)}
                          {p.end_date !== p.start_date ? ` – ${fmtDate(p.end_date)}` : ''}
                          {p.contractor_name ? ` · ${p.contractor_name}` : ''}
                        </div>
                      </div>
                      <div className="row-end">
                        <Badge tone={st.tone}>{st.label}</Badge>
                        <span className="text-xs text-muted">Deposit {rupiah(p.deposit_amount)}</span>
                      </div>
                    </div>
                    {p.notes && (
                      <div className="item-body">
                        <div className="quote">{p.notes}</div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </section>

          <section className="card svc-late">
            <div className="h-card" style={{ marginBottom: 12 }}>
              Ketentuan
            </div>
            <ol className="rules">
              <li>Ajukan paling lambat {MIN_NOTICE_DAYS} hari sebelum aktivitas dimulai.</li>
              <li>Pekerjaan hanya Senin–Sabtu pukul 08.00–17.00. Minggu dan hari libur tidak diizinkan.</li>
              <li>Barang besar lewat lift barang dan pintu servis, bukan lobby.</li>
              <li>
                <span>
                  Deposit dikembalikan setelah area dicek tidak rusak. Pembayaran lewat{' '}
                  <Link to="/app/tagihan" className="link">
                    Tagihan
                  </Link>
                  .
                </span>
              </li>
            </ol>
          </section>
        </div>

        <FormPanel open={sheet} onClose={closeSheet} title="Ajukan izin" sub="Disetujui pengelola dalam 1–2 hari kerja" icon="building">
          <TileChoice
            label="Jenis izin"
            value={type}
            onChange={setType}
            options={Object.entries(permitType).map(([value, m]) => ({ value, label: m.label, icon: m.icon, tone: m.tone }))}
          />
          <div className="field">
            <span className="field-label">Tanggal</span>
            <div className="date-pair">
              <label className="input">
                <input type="date" aria-label="Tanggal mulai" value={start} min={earliest} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label className="input">
                <input type="date" aria-label="Tanggal selesai" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
              </label>
            </div>
            <span className={`text-xs ${dateError ? 'due-danger' : 'text-muted'}`}>{dateError || `${days} hari kerja`}</span>
          </div>
          <TextField
            label={type === 'renovation' ? 'Nama kontraktor' : 'Jasa angkut (opsional)'}
            icon="building"
            value={contractor}
            onChange={setContractor}
            placeholder={type === 'renovation' ? 'Contoh: CV Rumah Rapi' : 'Contoh: Jasa Angkut Prima'}
            maxLength={100}
          />
          <div className="field">
            <span className="field-label">Jumlah pekerja</span>
            <div className="counter" role="group" aria-label="Jumlah pekerja">
              <button type="button" aria-label="Kurangi" disabled={workers <= 1} onClick={() => setWorkers((w) => w - 1)}>
                <Icon name="minus" size={16} />
              </button>
              <b>{workers}</b>
              <button type="button" aria-label="Tambah" disabled={workers >= 15} onClick={() => setWorkers((w) => w + 1)}>
                <Icon name="plus" size={16} />
              </button>
            </div>
            <span className="text-xs text-muted">Pekerja didaftarkan di pos security saat datang.</span>
          </div>
          <TextArea label="Catatan" value={notes} onChange={setNotes} placeholder="Apa yang dikerjakan atau barang apa yang dipindahkan" />
          <div className="sum">
            <div className="between">
              <span className="text-muted">Deposit jaminan</span>
              <b>{rupiah(meta.deposit)}</b>
            </div>
            <div className="divider" />
            <div className="text-xs text-muted">Invoice deposit dibuat setelah izin disetujui dan dikembalikan setelah pengecekan.</div>
          </div>
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!canSubmit} onClick={submit}>
            Kirim pengajuan
          </button>
        </FormPanel>
      </div>
    </div>
  )
}

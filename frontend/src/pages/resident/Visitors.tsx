import { useCallback, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import {
  EmptyState,
  FormPanel,
  MobileAction,
  PageHead,
  QrArt,
  TextField,
  Toast,
  daysFromToday,
  fmtLong,
  isoOf,
  nextDays,
  relDay,
} from '@/components/PageKit'
import { TODAY, unit } from '@/data/mock'
import { visitorPasses, visitorStatus, type VisitorPass } from '@/data/resident'

type Filter = 'upcoming' | 'history'
const days = nextDays(7)
const upcomingStatus = ['active', 'checked_in']

export default function Visitors() {
  const [list, setList] = useState<VisitorPass[]>(visitorPasses)
  const [filter, setFilter] = useState<Filter>('upcoming')
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [plate, setPlate] = useState('')
  const [date, setDate] = useState(TODAY)

  const closeSheet = useCallback(() => setSheet(false), [])
  const today = list.filter((v) => v.valid_date === TODAY && v.status !== 'cancelled')
  const inside = list.filter((v) => v.status === 'checked_in')
  const nextPass = list
    .filter((v) => v.status === 'active')
    .sort((a, b) => a.valid_date.localeCompare(b.valid_date))[0]
  const upcoming = list.filter((v) => upcomingStatus.includes(v.status)).sort((a, b) => a.valid_date.localeCompare(b.valid_date))
  const history = list.filter((v) => !upcomingStatus.includes(v.status))
  const shown = filter === 'upcoming' ? upcoming : history
  const canSubmit = name.trim().length >= 3 && phone.replace(/\D/g, '').length >= 9

  const copy = (v: VisitorPass) =>
    navigator.clipboard
      ?.writeText(`Izin masuk ${unit.tower_block} unit ${unit.unit_number}, ${fmtLong(v.valid_date)}. PIN: ${v.pass_code}`)
      .then(() => {
        setCopied(v.id)
        setTimeout(() => setCopied(null), 1500)
      })

  const submit = () => {
    if (!canSubmit) return
    const code = String(Math.floor(100_000 + Math.random() * 900_000))
    const v: VisitorPass = {
      id: `v${list.length + 1}`,
      visitor_name: name.trim(),
      visitor_phone: phone.trim(),
      vehicle_number: plate.trim(),
      pass_code: code,
      valid_date: date,
      status: 'active',
    }
    setList((l) => [v, ...l])
    setName('')
    setPhone('')
    setPlate('')
    setSheet(false)
    setFilter('upcoming')
    setToast(`Izin untuk ${v.visitor_name} dibuat. PIN ${code} berlaku ${relDay(date).toLowerCase()}. Bagikan PIN ke tamu.`)
  }

  const cancel = (id: string) => setList((l) => l.map((v) => (v.id === id ? { ...v, status: 'cancelled' } : v)))

  return (
    <div className="svc">
      <PageHead title="Izin Tamu" desc="Buat PIN/QR supaya tamu bisa masuk lewat gerbang" />

      <section className="card-hero svc-hero">
        <div className="stack" style={{ gap: 14 }}>
          <div className="text-sm text-muted">Tamu hari ini</div>
          <div className="svc-hero-big">
            {today.length}
            <span>tamu</span>
          </div>
          <div className="svc-facts">
            <span className="svc-fact">
              <Icon name="users" size={14} /> {inside.length} sedang di dalam
            </span>
            <span className="svc-fact">
              <Icon name="shield" size={14} /> Verifikasi di pos security
            </span>
            <span className="svc-fact">
              <Icon name="clock" size={14} /> PIN berlaku 1 hari
            </span>
          </div>
        </div>
        {nextPass && (
          <div className="qr-tile">
            <span>Tamu berikutnya</span>
            <QrArt value={nextPass.pass_code} size={96} />
            <b>{nextPass.pass_code}</b>
            <div className="text-xs" style={{ fontWeight: 600 }}>
              {nextPass.visitor_name} · {relDay(nextPass.valid_date)}
            </div>
          </div>
        )}
      </section>

      <div className="svc-grid">
        <div className="svc-col">
          <MobileAction label="Buat izin tamu" onClick={() => setSheet(true)} />
          <Toast text={toast} onClose={() => setToast(null)} />
          <section className="stack">
            <SectionHead title="Daftar izin" />
            <div className="chips" role="group" aria-label="Filter izin">
              <button className="chip" aria-pressed={filter === 'upcoming'} onClick={() => setFilter('upcoming')}>
                Aktif & mendatang<span className="chip-count">{upcoming.length}</span>
              </button>
              <button className="chip" aria-pressed={filter === 'history'} onClick={() => setFilter('history')}>
                Riwayat<span className="chip-count">{history.length}</span>
              </button>
            </div>
            {shown.length === 0 ? (
              <EmptyState icon="qr" title="Belum ada izin" text="Buat izin supaya tamu tidak perlu menunggu di pos." />
            ) : (
              <div className="list">
                {shown.map((v) => {
                  const st = visitorStatus[v.status]
                  const live = upcomingStatus.includes(v.status)
                  return (
                    <article key={v.id} className={`pass ${live ? '' : 'dim'}`}>
                      <div className="pass-qr">
                        <QrArt value={v.pass_code} size={72} />
                      </div>
                      <div className="pass-body">
                        <div className="between" style={{ alignItems: 'flex-start' }}>
                          <div style={{ minWidth: 0 }}>
                            <div className="row-title">{v.visitor_name}</div>
                            <div className="row-sub">
                              {fmtLong(v.valid_date)}
                              {live && daysFromToday(v.valid_date) >= 0 ? ` · ${relDay(v.valid_date)}` : ''}
                            </div>
                          </div>
                          <Badge tone={st.tone} pill>
                            {st.label}
                          </Badge>
                        </div>
                        <div className="info-line">
                          <span>
                            <Icon name="phone" size={13} /> {v.visitor_phone}
                          </span>
                          {v.vehicle_number && (
                            <span>
                              <Icon name="car" size={13} /> {v.vehicle_number}
                            </span>
                          )}
                          {v.check_in_time && (
                            <span>
                              <Icon name="clock" size={13} /> Masuk {v.check_in_time}
                              {v.check_out_time ? ` · keluar ${v.check_out_time}` : ''}
                            </span>
                          )}
                        </div>
                        {live && (
                          <div className="pass-pin">
                            <div>
                              <div className="text-xs text-muted">PIN gerbang</div>
                              <b>{v.pass_code}</b>
                            </div>
                            <div className="row-flex" style={{ gap: 6 }}>
                              <button className="btn btn-soft btn-sm" onClick={() => copy(v)}>
                                <Icon name={copied === v.id ? 'check' : 'copy'} size={15} />
                                {copied === v.id ? 'Tersalin' : 'Bagikan'}
                              </button>
                              {v.status === 'active' && (
                                <button className="ticket-cancel" onClick={() => cancel(v.id)}>
                                  Batalkan
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <FormPanel open={sheet} onClose={closeSheet} title="Buat izin tamu" sub={`Tujuan: unit ${unit.unit_number}, ${unit.tower_block}`} icon="qr">
          <TextField label="Nama tamu" icon="user" value={name} onChange={setName} placeholder="Nama lengkap" maxLength={100} />
          <TextField label="Nomor telepon" icon="phone" type="tel" value={phone} onChange={setPhone} placeholder="08xx xxxx xxxx" maxLength={20} />
          <TextField
            label="Plat kendaraan (opsional)"
            icon="car"
            value={plate}
            onChange={setPlate}
            placeholder="B 1234 ABC"
            maxLength={20}
            uppercase
            hint="Isi kalau tamu membawa kendaraan dan perlu parkir."
          />
          <div className="field">
            <span className="field-label">Tanggal kunjungan</span>
            <div className="date-row" role="group" aria-label="Pilih tanggal">
              {days.map((d) => {
                const iso = isoOf(d)
                return (
                  <button key={iso} className="date-chip" aria-pressed={iso === date} onClick={() => setDate(iso)}>
                    <span>{iso === TODAY ? 'Hari ini' : d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                    <b>{d.getDate()}</b>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="sum">
            <div className="between">
              <span className="text-muted">Berlaku</span>
              <span>{fmtLong(date)}</span>
            </div>
            <div className="between">
              <span className="text-muted">Jam masuk</span>
              <span>06:00–22:00</span>
            </div>
            <div className="divider" />
            <div className="text-xs text-muted">PIN 6 digit dan QR dibuat otomatis setelah izin disimpan.</div>
          </div>
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!canSubmit} onClick={submit}>
            Buat PIN & QR
          </button>
        </FormPanel>
      </div>
    </div>
  )
}

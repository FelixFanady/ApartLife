import { useEffect, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { PageHead } from '@/components/PageKit'
import { unit } from '@/data/mock'
import { alertHistory, alertType, emergencyContacts } from '@/data/resident'

type Phase = 'idle' | 'confirm' | 'triggered' | 'responding' | 'resolved' | 'false_alarm'

const historyStatus: Record<string, { label: string; tone: 'success' | 'neutral' }> = {
  resolved: { label: 'Selesai', tone: 'success' },
  false_alarm: { label: 'Alarm palsu', tone: 'neutral' },
}

export default function Emergency() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [type, setType] = useState<string | null>(null)
  const [sentAt, setSentAt] = useState('')

  // Simulasi respons petugas: setelah 4 detik security mengonfirmasi menuju unit
  useEffect(() => {
    if (phase !== 'triggered') return
    const t = setTimeout(() => setPhase('responding'), 4000)
    return () => clearTimeout(t)
  }, [phase])

  const choose = (k: string) => {
    if (phase !== 'idle' && phase !== 'confirm') return
    setType(k)
    setPhase('confirm')
  }
  const send = () => {
    setSentAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))
    setPhase('triggered')
  }
  const reset = () => {
    setPhase('idle')
    setType(null)
  }

  const live = phase === 'triggered' || phase === 'responding'
  const t = type ? alertType[type] : null

  return (
    <div className="svc">
      <PageHead title="Darurat" desc="Kirim peringatan langsung ke security dan pengelola" />

      <div className="svc-grid">
        <div className="svc-col">
          <section className="sos-hero" aria-live="polite">
            <div>
              <div className="text-sm text-muted">Tombol darurat · Unit {unit.unit_number}, {unit.tower_block} lantai {unit.floor}</div>
              <div className="laundry-title">
                {live ? 'Peringatan terkirim' : phase === 'resolved' || phase === 'false_alarm' ? 'Kejadian ditutup' : 'Apa yang terjadi?'}
              </div>
            </div>

            {!live && phase !== 'resolved' && phase !== 'false_alarm' && (
              <div className="sos-types" role="group" aria-label="Jenis keadaan darurat">
                {Object.entries(alertType).map(([k, a]) => (
                  <button key={k} className="sos-btn" aria-pressed={type === k} onClick={() => choose(k)}>
                    <span className="sos-icon">
                      <Icon name={a.icon} size={28} />
                    </span>
                    {a.label}
                    <span className="text-xs" style={{ fontWeight: 500, opacity: 0.8 }}>
                      {a.desc}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {phase === 'confirm' && t && (
              <div className="sos-confirm">
                <div className="text-sm">
                  Kirim peringatan <b>{t.label.toLowerCase()}</b> ke security? Petugas akan langsung menuju unit {unit.unit_number}.
                </div>
                <button className="btn btn-block sos-send" onClick={send}>
                  <Icon name="alert" size={20} /> Kirim peringatan sekarang
                </button>
                <button className="btn btn-sm" style={{ color: '#fff', background: 'transparent' }} onClick={reset}>
                  Batal
                </button>
              </div>
            )}

            {live && t && (
              <div className="sos-live">
                <div className="row-flex">
                  <span className="pulse" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800 }}>
                      {t.label} · dikirim {sentAt}
                    </div>
                    <div className="text-sm text-muted">
                      {phase === 'triggered' ? 'Menunggu petugas merespons…' : 'Joko Prasetyo (security) menuju unit kamu, perkiraan 3 menit.'}
                    </div>
                  </div>
                  <Badge tone={phase === 'triggered' ? 'danger' : 'warning'} pill>
                    {phase === 'triggered' ? 'Terkirim' : 'Ditangani'}
                  </Badge>
                </div>
                <div className="divider" />
                <div className="text-sm">Tetap tenang. Buka pintu unit jika aman, dan jauhi sumber bahaya.</div>
                <div className="grid-2">
                  <button className="btn btn-ghost" onClick={() => setPhase('false_alarm')}>
                    Alarm palsu
                  </button>
                  <button className="btn btn-primary" disabled={phase === 'triggered'} onClick={() => setPhase('resolved')}>
                    Sudah aman
                  </button>
                </div>
              </div>
            )}

            {(phase === 'resolved' || phase === 'false_alarm') && (
              <div className="sos-live">
                <div className="row-flex">
                  <Icon name="check" size={22} style={{ color: 'var(--success)' }} />
                  <div style={{ flex: 1, fontWeight: 700 }}>
                    {phase === 'resolved' ? 'Kejadian ditandai selesai. Terima kasih sudah melapor.' : 'Ditandai alarm palsu. Security sudah diberi tahu.'}
                  </div>
                </div>
                <button className="btn btn-ghost btn-block" onClick={reset}>
                  Kembali
                </button>
              </div>
            )}
          </section>

          <section className="stack svc-late">
            <SectionHead title="Riwayat laporan darurat" />
            <div className="list">
              {alertHistory.map((h) => {
                const a = alertType[h.alert_type]
                const st = historyStatus[h.status]
                return (
                  <div key={h.id} className="row">
                    <span className="tile-icon" style={{ width: 44, height: 44, background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                      <Icon name={a.icon} size={20} />
                    </span>
                    <div className="row-main">
                      <div className="row-title">{a.label}</div>
                      <div className="row-sub">
                        {h.created_at} · ditangani {h.handled_by} dalam {h.response}
                      </div>
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="svc-side stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="h-card">Kontak darurat</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>
              Pencet untuk langsung menelepon
            </div>
            {emergencyContacts.map((c) => (
              <a key={c.number} href={`tel:${c.number.replace(/\D/g, '')}`} className="contact">
                <span className={`tile-icon soft-${c.tone}`}>
                  <Icon name={c.icon} size={18} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="row-title">{c.label}</div>
                  <div className="row-sub">{c.sub}</div>
                </div>
                <span className="btn btn-soft btn-sm contact-call">
                  <Icon name="phone" size={14} /> {c.number}
                </span>
              </a>
            ))}
          </section>
          <section className="card">
            <div className="h-card" style={{ marginBottom: 12 }}>
              Titik kumpul evakuasi
            </div>
            <div className="slot-box">
              <Icon name="pin" size={20} style={{ color: 'var(--danger)', flex: 'none' }} />
              <div>
                <b style={{ fontSize: 15 }}>Taman tengah, sisi timur</b>
                <div className="text-xs text-muted">Turun lewat tangga darurat, jangan gunakan lift.</div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { EmptyState, PageHead } from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { SkeletonCards } from '@/components/Skeleton'
import { useApiAccessCards, useApiMe } from '@/lib/hooks'
import '@/styles/pages.css'
import '@/styles/services.css'

const maskUid = (uid: string) => (uid.startsWith('*') ? '••••••••' : `${uid.slice(0, 4)} ••••`)

export default function ResidentAccessCards() {
  const { toast } = useFeedback()
  const { data: me, status: meStatus } = useApiMe()
  const unit = me?.unit
  const { data: apiCards, status: cardsStatus } = useApiAccessCards(unit?.id ? { unit_id: unit.id } : undefined)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [copiedId, setCopiedId] = useState<string | null>(null)

  if ((meStatus === 'loading' && !me) || (cardsStatus === 'loading' && !apiCards)) return <SkeletonCards count={2} />

  const cards = apiCards ?? me?.access_cards ?? []

  const toggleReveal = (id: string) => setRevealed((r) => ({ ...r, [id]: !r[id] }))

  const copyUid = (id: string, uid: string) => {
    navigator.clipboard?.writeText(uid).then(() => {
      setCopiedId(id)
      toast(uid.startsWith('*') ? `UID tersensor (${uid}) disalin.` : `UID RFID ${uid} disalin.`, 'info')
      setTimeout(() => setCopiedId(null), 1500)
    })
  }

  return (
    <div className="svc">
      <PageHead
        title="Kartu Akses"
        desc={unit ? `Status kartu akses RFID terdaftar untuk unit ${unit.unit_number}` : 'Status kartu akses RFID terdaftar'}
      />

      <section className="card-hero svc-hero">
        <div className="stack" style={{ gap: 14 }}>
          <div className="text-sm text-muted">Kartu RFID terdaftar</div>
          <div className="svc-hero-big">
            {cards.length}
            <span>kartu aktif</span>
          </div>
          <div className="svc-facts">
            <span className="svc-fact">
              <Icon name="building" size={14} /> Unit {unit?.unit_number ?? '-'}
            </span>
            <span className="svc-fact">
              <Icon name="pin" size={14} /> {unit ? `Tower ${unit.tower_block}` : '-'}
            </span>
            <span className="svc-fact">
              <Icon name="shield" size={14} /> Akses Lift & Lobby
            </span>
          </div>
        </div>
        <div className="pickup-code">
          <span>Lantai akses</span>
          <b>{unit ? `Lt. ${unit.floor}` : '-'}</b>
          <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
            {unit ? `Tower ${unit.tower_block}` : 'Belum ada unit'}
          </span>
        </div>
      </section>

      <div className="svc-grid">
        <div className="svc-col">
          <section className="stack">
            <SectionHead title="Kartu milik unit" action={<span className="text-sm text-muted">{cards.length} kartu</span>} />
            {cards.length === 0 ? (
              <EmptyState icon="card" title="Belum ada kartu RFID terdaftar" />
            ) : (
              <div className="veh-grid">
                {cards.map((c) => {
                  const show = !!revealed[c.id]
                  return (
                    <article key={c.id} className="card veh-card">
                      <div className="veh-top">
                        <span className="row-icon">
                          <Icon name="card" size={20} />
                        </span>
                        <Badge tone="success" pill>
                          Aktif
                        </Badge>
                      </div>
                      <div>
                        <div className="row-title" style={{ fontSize: 16 }}>
                          {c.holder_name}
                        </div>
                        <div className="row-sub">
                          {unit ? `Unit ${unit.unit_number} · Tower ${unit.tower_block}` : `Unit #${c.unit_id}`}
                        </div>
                      </div>
                      <div className="slot-box">
                        <Icon name="key" size={18} style={{ color: 'var(--muted)', flex: 'none' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="text-xs text-muted">UID RFID</div>
                          <b className="mono">{show ? c.rfid_uid : maskUid(c.rfid_uid)}</b>
                        </div>
                        <button type="button" className="btn btn-ghost btn-sm" aria-label={show ? 'Sembunyikan UID' : 'Tampilkan UID'} onClick={() => toggleReveal(c.id)}>
                          <Icon name={show ? 'eyeOff' : 'eye'} size={15} />
                        </button>
                        <button type="button" className="btn btn-soft btn-sm" onClick={() => copyUid(c.id, c.rfid_uid)}>
                          <Icon name={copiedId === c.id ? 'check' : 'copy'} size={15} />
                        </button>
                      </div>
                      <dl className="kv small">
                        <div>
                          <dt>Akses lantai</dt>
                          <dd>Lantai {c.authorized_floor}</dd>
                        </div>
                        <div>
                          <dt>Akses gedung</dt>
                          <dd>{unit ? `Lobby & Tower ${unit.tower_block}` : 'Lobby'}</dd>
                        </div>
                      </dl>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="svc-side stack">
          <section className="card">
            <div className="h-card" style={{ marginBottom: 12 }}>
              Informasi kartu RFID
            </div>
            <ol className="rules">
              <li>Kartu hanya dapat mengakses lobby utama, fasilitas gedung, dan lantai {unit?.floor ?? '-'} pada {unit ? `Tower ${unit.tower_block}` : 'tower unit Anda'}.</li>
              <li>Simpan UID kartu Anda untuk keperluan verifikasi apabila kartu hilang atau rusak.</li>
              <li>Untuk penerbitan kartu tambahan atau penggantian kartu hilang, silakan hubungi Admin (Pengelola Properti).</li>
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}

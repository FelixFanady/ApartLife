import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { PageHead, Toast } from '@/components/PageKit'
import { residentAccessCards, unit } from '@/data/mock'
import { useAuth } from '@/auth/AuthContext'
import { listAccessCards } from '@/lib/api'
import { useEffect } from 'react'
import type { ApiAccessCard } from '@/lib/api'

const maskUid = (uid: string) => `${uid.slice(0, 4)} ••••`

export default function ResidentAccessCards() {
  const { session } = useAuth()
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [apiCards, setApiCards] = useState<ApiAccessCard[] | null>(null)

  useEffect(() => {
    if (!session?.unitId) return
    listAccessCards({ unit_id: session.unitId })
      .then((p) => setApiCards(p.items))
      .catch(() => setApiCards(null))
  }, [session?.unitId])

  // Konversi ApiAccessCard → format yang dipakai UI (sama dengan mock)
  const cards = apiCards && apiCards.length > 0
    ? apiCards.map((c) => ({
        id: c.id,
        unit_id: String(c.unit_id),
        rfid_uid: c.rfid_uid,
        holder_name: c.holder_name,
        authorized_floor: c.authorized_floor,
      }))
    : residentAccessCards

  const toggleReveal = (id: string) => setRevealed((r) => ({ ...r, [id]: !r[id] }))

  const copyUid = (id: string, uid: string) => {
    navigator.clipboard?.writeText(uid).then(() => {
      setCopiedId(id)
      setToast(`UID RFID ${uid} disalin.`)
      setTimeout(() => setCopiedId(null), 1500)
    })
  }

  return (
    <div className="svc">
      <PageHead title="Kartu Akses" desc={`Status kartu akses RFID terdaftar untuk unit ${unit.unit_number}`} />

      <section className="card-hero svc-hero">
        <div className="stack" style={{ gap: 14 }}>
          <div className="text-sm text-muted">Kartu RFID terdaftar</div>
          <div className="svc-hero-big">
            {cards.length}
            <span>kartu aktif</span>
          </div>
          <div className="svc-facts">
            <span className="svc-fact">
              <Icon name="building" size={14} /> Unit {unit.unit_number}
            </span>
            <span className="svc-fact">
              <Icon name="pin" size={14} /> Tower {unit.tower_block}
            </span>
            <span className="svc-fact">
              <Icon name="shield" size={14} /> Akses Lift & Lobby
            </span>
          </div>
        </div>
        <div className="pickup-code">
          <span>Lantai akses</span>
          <b>Lt. {unit.floor}</b>
          <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>Tower {unit.tower_block}</span>
        </div>
      </section>

      <div className="svc-grid">
        <div className="svc-col">
          <Toast text={toast} onClose={() => setToast(null)} />
          <section className="stack">
            <SectionHead title="Kartu milik unit" action={<span className="text-sm text-muted">{cards.length} kartu</span>} />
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
                        Unit {unit.unit_number} · Tower {unit.tower_block}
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
                        <dd>Lobby & Tower {unit.tower_block}</dd>
                      </div>
                    </dl>
                  </article>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="svc-side stack">
          <section className="card">
            <div className="h-card" style={{ marginBottom: 12 }}>
              Informasi kartu RFID
            </div>
            <ol className="rules">
              <li>Kartu hanya dapat mengakses lobby utama, fasilitas gedung, dan lantai {unit.floor} pada Tower {unit.tower_block}.</li>
              <li>Simpan UID kartu Anda untuk keperluan verifikasi apabila kartu hilang atau rusak.</li>
              <li>Untuk penerbitan kartu tambahan atau penggantian kartu hilang, silakan hubungi Admin (Pengelola Properti).</li>
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}

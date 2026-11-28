import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { SectionHead } from '@/components/ui'
import { EmptyState, PageHead, dateOf, daysFromToday, fmtDate, fmtLong, relDay } from '@/components/PageKit'
import { annCategory, announcementsFull } from '@/data/resident'

export default function Announcements() {
  const [cat, setCat] = useState('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [readIds, setReadIds] = useState<string[]>([])

  const pinned = announcementsFull.find((a) => a.pinned)
  // Pengumuman yang disematkan tetap masuk daftar supaya hitungan kategori benar
  const sorted = [...announcementsFull].sort((a, b) => b.date.localeCompare(a.date))
  const shown = sorted.filter((a) => cat === 'all' || a.category === cat)
  const events = announcementsFull
    .filter((a) => a.category === 'event' && daysFromToday(a.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  const count = (k: string) => (k === 'all' ? sorted.length : sorted.filter((a) => a.category === k).length)

  const toggle = (id: string) => {
    setOpenId(openId === id ? null : id)
    if (!readIds.includes(id)) setReadIds((r) => [...r, id])
  }

  return (
    <div className="svc">
      <PageHead title="Pengumuman" desc="Informasi resmi dari pengelola gedung" />

      {/* Pengumuman disematkan: kartu polos, teks saja */}
      {pinned && (
        <section className="pin-card">
          <p className="pin-kicker">
            Disematkan · <span className={`pin-cat cat-${pinned.category}`}>{annCategory[pinned.category].label}</span> · {fmtLong(pinned.date)}
          </p>
          <h2 className="pin-title">{pinned.title}</h2>
          <p className="pin-text">{pinned.content}</p>
          <p className="pin-from">{pinned.author}</p>
        </section>
      )}

      <div className="svc-grid">
        <div className="svc-col">
          <section className="stack">
            <SectionHead title="Semua pengumuman" action={<span className="text-sm text-muted">{sorted.length - readIds.filter((id) => sorted.some((a) => a.id === id)).length} belum dibaca</span>} />
            <div className="chips scroll" role="group" aria-label="Kategori">
              {['all', ...Object.keys(annCategory)].map((k) => (
                <button key={k} className="chip" aria-pressed={cat === k} onClick={() => setCat(k)}>
                  {k === 'all' ? 'Semua' : annCategory[k].label}
                  <span className="chip-count">{count(k)}</span>
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <EmptyState icon="megaphone" title="Belum ada pengumuman" />
            ) : (
              <div className="ann-list">
                {shown.map((a) => {
                  const open = openId === a.id
                  const unread = !readIds.includes(a.id)
                  return (
                    <article key={a.id} className={`ann-row ${unread ? 'unread' : ''}`}>
                      <button className="ann-row-btn" aria-expanded={open} onClick={() => toggle(a.id)}>
                        <p className="pin-kicker">
                          <span className={`pin-cat cat-${a.category}`}>{annCategory[a.category].label}</span> · {fmtDate(a.date)}
                          {unread && <span className="sr-only"> · belum dibaca</span>}
                        </p>
                        <h3 className="ann-row-title">{a.title}</h3>
                        <p className={`ann-row-text ${open ? '' : 'clamp'}`}>{a.content}</p>
                      </button>
                      {open && <p className="pin-from">{a.author}</p>}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="svc-side stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="h-card" style={{ marginBottom: 14 }}>
              Agenda acara
            </div>
            {events.length === 0 ? (
              <p className="text-sm text-muted">Belum ada acara terjadwal.</p>
            ) : (
              <div className="agenda">
                {events.map((e) => {
                  const d = dateOf(e.date)
                  return (
                    <div key={e.id} className="agenda-row">
                      <div className="date-tile">
                        <span>{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                        <b>{d.getDate()}</b>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="row-title">{e.title}</div>
                        <div className="row-sub">{relDay(e.date)}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
          <section className="card">
            <div className="h-card" style={{ marginBottom: 10 }}>
              Kategori
            </div>
            <div className="mini-list">
              {Object.entries(annCategory).map(([k, c]) => (
                <button key={k} className="mini-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => setCat(k)}>
                  <span className={`tile-icon soft-${c.tone === 'warning' ? 'orange' : c.tone === 'success' ? 'green' : c.tone === 'danger' ? 'orange' : 'blue'}`}>
                    <Icon name={c.icon} size={16} />
                  </span>
                  <span className="row-main row-title">{c.label}</span>
                  <span className="text-sm text-muted">{count(k)}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

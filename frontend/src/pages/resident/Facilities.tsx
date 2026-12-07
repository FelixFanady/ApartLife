import { useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { PageHead } from '@/components/PageKit'
import {
  TODAY,
  facilities as mockFacilities,
  useFacilityBookings,
  cancelFacilityBooking,
  createFacilityBooking,
  type Facility,
  type FacilityBooking,
} from '@/data/mock'
import { useApiFacilities, useApiBookings, apiCreateBooking, apiCancelBooking } from '@/lib/hooks'
import '@/styles/services.css'

type Slot = { start: string; end: string; off: boolean }

const NOW_MIN = 15 * 60 + 55 // jam demo 15:55, slot sebelum ini hari ini sudah lewat
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateOf = (iso: string) => new Date(`${iso}T00:00`)
const fmtLong = (iso: string) => dateOf(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
const daysFromToday = (iso: string) => Math.round((dateOf(iso).getTime() - dateOf(TODAY).getTime()) / 86_400_000)
const relDay = (iso: string) => {
  const d = daysFromToday(iso)
  return d === 0 ? 'Hari ini' : d === 1 ? 'Besok' : d < 0 ? `${-d} hari lalu` : `${d} hari lagi`
}

const [ty, tm, td] = TODAY.split('-').map(Number)
const days = Array.from({ length: 7 }, (_, i) => new Date(ty, tm - 1, td + i))

const periods = [
  { label: 'Pagi', from: 0, to: 11 * 60 },
  { label: 'Siang', from: 11 * 60, to: 15 * 60 },
  { label: 'Sore', from: 15 * 60, to: 18 * 60 },
  { label: 'Malam', from: 18 * 60, to: 24 * 60 },
]

/** Slot yang sudah dipesan penghuni lain (data contoh, acak tapi tetap sama setiap render, ~30% terisi). */
function takenByOthers(fid: string, date: string, start: string) {
  let h = 2166136261
  for (const c of fid + date + start) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 10 < 3
}

function buildSlots(f: Facility, date: string, bookings: FacilityBooking[]): Slot[] {
  const dur = f.slot_duration_minutes
  const out: Slot[] = []
  for (let s = toMin(f.open_time); s + dur <= toMin(f.close_time); s += dur) {
    const start = toTime(s)
    const mine = bookings.some((b) => b.status === 'confirmed' && b.facility_id === f.id && b.booking_date === date && b.start_time === start)
    const past = date === TODAY && s < NOW_MIN
    out.push({ start, end: toTime(s + dur), off: mine || past || takenByOthers(f.id, date, start) })
  }
  return out
}

export default function ResidentFacilities() {
  const { data: apiFacilities } = useApiFacilities()
  const { data: apiBookings, reload: reloadBookings } = useApiBookings({ status: 'confirmed' })
  const mockBookings = useFacilityBookings()

  // Pakai data API jika ada, fallback ke mock
  const facilities: Facility[] = useMemo(() => {
    if (apiFacilities && apiFacilities.length > 0) {
      return apiFacilities.map((f) => ({
        ...f,
        icon: (mockFacilities.find((m) => m.id === f.id)?.icon ?? 'sparkle') as Facility['icon'],
        tone: mockFacilities.find((m) => m.id === f.id)?.tone ?? 'green',
        note: mockFacilities.find((m) => m.id === f.id)?.note ?? '',
        amenities: mockFacilities.find((m) => m.id === f.id)?.amenities ?? [],
        rules: mockFacilities.find((m) => m.id === f.id)?.rules ?? [],
      }))
    }
    return mockFacilities
  }, [apiFacilities])

  const bookings: FacilityBooking[] = useMemo(() => {
    if (apiBookings && apiBookings.length > 0) {
      return apiBookings.map((b) => ({
        id: b.id,
        facility_id: b.facility_id,
        booking_date: b.booking_date,
        start_time: b.start_time,
        end_time: b.end_time,
        status: b.status as FacilityBooking['status'],
        created_at: b.created_at.slice(0, 10),
      }))
    }
    return mockBookings
  }, [apiBookings, mockBookings])
  const [fid, setFid] = useState<string>('f1')
  const [date, setDate] = useState(isoOf(days[0]))
  const [slot, setSlot] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const f = facilities.find((x) => x.id === fid) ?? facilities[0]
  const slots = useMemo(() => buildSlots(f, date, bookings), [f, date, bookings])
  const chosen = slots.find((s) => s.start === slot)
  const freeCount = slots.filter((s) => !s.off).length
  const upcoming = bookings
    .filter((b) => b.status === 'confirmed')
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length

  // HP: form booking muncul sebagai popup dari bawah setelah kartu fasilitas dipencet
  const [sheet, setSheet] = useState(false)
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [sheet])

  const pickFacility = (id: string) => {
    setFid(id)
    setSlot(null)
    setNotice(null)
    if (window.matchMedia('(max-width: 1023.98px)').matches) setSheet(true)
  }
  const pickDate = (iso: string) => {
    setDate(iso)
    setSlot(null)
    setNotice(null)
  }
  const confirm = async () => {
    if (!chosen) return
    try {
      await apiCreateBooking({ facility_id: f.id, booking_date: date, start_time: chosen.start, end_time: chosen.end })
      reloadBookings()
    } catch {
      createFacilityBooking(f.id, date, chosen.start, chosen.end)
    }
    setNotice(`${f.name}, ${fmtLong(date)} pukul ${chosen.start}–${chosen.end}`)
    setSlot(null)
  }

  return (
    <div className="svc">
      <PageHead title="Fasilitas" desc="Pesan slot fasilitas bersama gedung" />

      <div className="svc-grid">
        <div className="svc-col">
          {/* Pilih fasilitas */}
          <section className="stack">
            <SectionHead
              title="Pilih fasilitas"
              action={<span className="text-sm text-muted">{facilities.filter((x) => x.is_active).length} dari {facilities.length} buka</span>}
            />
            <div className="fac-grid">
              {facilities.map((x) => {
                const today = buildSlots(x, TODAY, bookings)
                const free = today.filter((s) => !s.off).length
                const selected = x.id === fid
                return (
                  <button
                    key={x.id}
                    className={`fac-card ${selected ? 'on' : ''}`}
                    aria-pressed={selected}
                    disabled={!x.is_active}
                    onClick={() => pickFacility(x.id)}
                  >
                    <div className={`fac-cover tone-${x.tone}`}>
                      <span className="fac-cover-icon">
                        <Icon name={x.icon} size={26} />
                      </span>
                      <span className={`fac-status ${x.is_active ? 'open' : 'closed'}`}>{x.is_active ? 'Buka' : 'Tutup'}</span>
                      {selected && (
                        <span className="fac-check" aria-hidden="true">
                          <Icon name="check" size={14} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div className="fac-body">
                      <div>
                        <div className="h-card">{x.name}</div>
                        <div className="fac-note">
                          <Icon name="pin" size={12} /> {x.note}
                        </div>
                      </div>
                      <div className="fac-meta">
                        <span>
                          <Icon name="users" size={13} /> Maks {x.max_capacity}
                        </span>
                        <span>
                          <Icon name="clock" size={13} /> {x.open_time}–{x.close_time}
                        </span>
                      </div>
                      {x.is_active ? (
                        <div className="fac-avail">
                          <div className="between text-xs">
                            <span className="text-muted">Sisa slot hari ini</span>
                            <b>
                              {free}/{today.length}
                            </b>
                          </div>
                          <div className="avail-bar">
                            <span style={{ width: `${today.length ? (free / today.length) * 100 : 0}%` }} />
                          </div>
                        </div>
                      ) : (
                        <div className="fac-closed">Sedang dalam perawatan berkala</div>
                      )}
                      {x.is_active && (
                        <span className="fac-cta m-only">
                          Booking <Icon name="chevronRight" size={14} />
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Info fasilitas terpilih */}
          <section className="card fac-about">
            <div className="text-xs text-muted">Tentang fasilitas</div>
            <div className="h-card" style={{ marginBottom: 14 }}>
              {f.name}
            </div>
            <div className="fac-about-grid">
              <div className="stack" style={{ gap: 10 }}>
                <div className="detail-label">Yang tersedia</div>
                <div className="chips">
                  {f.amenities.map((a) => (
                    <span key={a} className="amenity">
                      <Icon name="check" size={13} strokeWidth={2.6} /> {a}
                    </span>
                  ))}
                </div>
              </div>
              <div className="stack" style={{ gap: 10 }}>
                <div className="detail-label">Aturan pemakaian</div>
                <ol className="rules">
                  {f.rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ol>
              </div>
            </div>
          </section>

          {/* Booking saya */}
          <section className="svc-late stack">
            <SectionHead
              title="Booking saya"
              action={
                <span className="text-sm text-muted">
                  {upcoming.length} aktif{cancelledCount ? ` · ${cancelledCount} dibatalkan` : ''}
                </span>
              }
            />
            {upcoming.length === 0 ? (
              <div className="card empty">
                <span className="row-icon">
                  <Icon name="calendar" />
                </span>
                <div className="h-card">Belum ada booking</div>
                <p className="text-sm text-muted">Pilih fasilitas, tanggal, dan jam di panel booking.</p>
              </div>
            ) : (
              <div className="list">
                {upcoming.map((b) => {
                  const fx = facilities.find((x) => x.id === b.facility_id) ?? facilities[0]
                  const d = dateOf(b.booking_date)
                  return (
                    <article key={b.id} className="ticket">
                      <div className={`ticket-date soft-${fx.tone}`}>
                        <span>{d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                        <b>{d.getDate()}</b>
                        <span>{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                      </div>
                      <div className="ticket-body">
                        <div className="between">
                          <div className="row-title">{fx.name}</div>
                          <Badge tone={daysFromToday(b.booking_date) <= 1 ? 'warning' : 'success'} pill>
                            {relDay(b.booking_date)}
                          </Badge>
                        </div>
                        <div className="ticket-info">
                          <span>
                            <Icon name="clock" size={13} /> {b.start_time}–{b.end_time}
                          </span>
                          <span>
                            <Icon name="pin" size={13} /> {fx.note}
                          </span>
                        </div>
                        <div className="ticket-foot">
                          <span>
                            <Icon name="card" size={13} /> Tap kartu akses RFID di pintu masuk
                          </span>
                          <button className="ticket-cancel" onClick={() => { void (apiCancelBooking(b.id).then(reloadBookings).catch(() => cancelFacilityBooking(b.id))) }}>
                            Batalkan
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* Panel booking: kolom kanan di desktop, popup dari bawah di HP */}
        {sheet && <div className="scrim m-only" onClick={() => setSheet(false)} />}
        <section
          className={`card svc-side side-panel fac-sheet ${sheet ? 'open' : ''}`}
          aria-label="Form booking"
          role="dialog"
          aria-modal={sheet || undefined}
        >
          <div className="sheet-grip m-only" />
          <div className={`bp-head tone-${f.tone}`}>
            <span className="fac-cover-icon" style={{ width: 44, height: 44 }}>
              <Icon name={f.icon} size={20} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="bp-title">Booking {f.name}</div>
              <div className="bp-sub">
                Slot {f.slot_duration_minutes} menit · maks {f.max_capacity} orang · gratis
              </div>
            </div>
            <button className="bp-close m-only" aria-label="Tutup" onClick={() => setSheet(false)}>
              <Icon name="close" size={18} />
            </button>
          </div>

          <div className="field">
            <span className="field-label">1. Pilih tanggal</span>
            <div className="date-row" role="group" aria-label="Pilih tanggal">
              {days.map((d) => {
                const iso = isoOf(d)
                const free = buildSlots(f, iso, bookings).filter((s) => !s.off).length
                return (
                  <button key={iso} className="date-chip" aria-pressed={iso === date} onClick={() => pickDate(iso)}>
                    <span>{iso === TODAY ? 'Hari ini' : d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                    <b>{d.getDate()}</b>
                    <i className={free === 0 ? 'none' : ''}>{free === 0 ? 'Penuh' : `${free} slot`}</i>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="field">
            <span className="field-label">
              2. Pilih jam
              <span className="text-xs text-muted" style={{ fontWeight: 600 }}>
                {freeCount} tersedia
              </span>
            </span>
            {freeCount === 0 ? (
              <div className="slot-empty">
                <Icon name="calendar" size={18} />
                Semua slot di tanggal ini sudah penuh atau lewat. Coba tanggal lain.
              </div>
            ) : (
              periods.map((p) => {
                const list = slots.filter((s) => toMin(s.start) >= p.from && toMin(s.start) < p.to)
                if (!list.length) return null
                if (list.every((s) => s.off))
                  return (
                    <div key={p.label} className="slot-group-label slot-group-off">
                      {p.label}
                      <span>
                        {date === TODAY && toMin(list[list.length - 1].start) < NOW_MIN ? 'Sudah lewat' : 'Penuh'} · {list[0].start}–
                        {list[list.length - 1].end}
                      </span>
                    </div>
                  )
                return (
                  <div key={p.label} className="slot-group">
                    <div className="slot-group-label">
                      {p.label}
                      <span>{list.filter((s) => !s.off).length} tersedia</span>
                    </div>
                    <div className="slot-grid">
                      {list.map((s) => (
                        <button key={s.start} className="slot" disabled={s.off} aria-pressed={slot === s.start} onClick={() => setSlot(s.start)}>
                          <b>{s.start}</b>
                          <span>s/d {s.end}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="sum">
            <div className="between">
              <span className="text-muted">Tanggal</span>
              <span>{fmtLong(date)}</span>
            </div>
            <div className="between">
              <span className="text-muted">Jam</span>
              <span>{chosen ? `${chosen.start}–${chosen.end}` : 'Belum dipilih'}</span>
            </div>
            <div className="between">
              <span className="text-muted">Biaya</span>
              <b style={{ color: 'var(--success)' }}>Gratis</b>
            </div>
          </div>

          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!chosen} onClick={() => void confirm()}>
            {chosen ? `Booking ${chosen.start}–${chosen.end}` : 'Pilih jam dulu'}
          </button>
          {notice && (
            <div className="notice" style={{ alignItems: 'flex-start' }}>
              <Icon name="check" size={18} style={{ flex: 'none', marginTop: 2 }} />
              <span>Booking terkonfirmasi: {notice}</span>
            </div>
          )}
          {notice && (
            <button className="btn btn-ghost btn-block m-only" onClick={() => setSheet(false)}>
              Lihat di Booking saya
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

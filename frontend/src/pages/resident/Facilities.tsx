import { useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { EmptyState, PageHead } from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { SkeletonCards } from '@/components/Skeleton'
import { TODAY } from '@/lib/constants'
import { apiCancelBooking, apiCreateBooking, useApiBookings, useApiFacilities, useApiFacilityAvailability } from '@/lib/hooks'
import '@/styles/services.css'

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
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

export default function ResidentFacilities() {
  const { busy, toast, runWithLock } = useFeedback()
  const { data: apiFacilities, status: fStatus } = useApiFacilities()
  const { data: apiBookings, reload: reloadBookings } = useApiBookings()

  const facilities = apiFacilities ?? []
  const bookings = apiBookings ?? []

  const [fid, setFid] = useState<string>('')
  const [date, setDate] = useState(isoOf(days[0]))
  const [slot, setSlot] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    if (!fid && facilities.length > 0) setFid(facilities[0].id)
  }, [fid, facilities])

  const f = facilities.find((x) => x.id === fid) ?? facilities[0]
  const { data: apiSlots, reload: reloadSlots } = useApiFacilityAvailability(f?.id ?? '', date)

  const slots = useMemo(
    () =>
      (apiSlots ?? []).map((s) => ({
        start: s.start_time.slice(0, 5),
        end: s.end_time.slice(0, 5),
        off: !s.is_available,
      })),
    [apiSlots],
  )

  const chosen = slots.find((s) => s.start === slot)
  const freeCount = slots.filter((s) => !s.off).length
  const upcoming = bookings
    .filter((b) => b.status === 'confirmed')
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length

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

  if (fStatus === 'loading' && !apiFacilities) return <SkeletonCards count={4} />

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
    if (!f || !chosen) return
    await runWithLock(async () => {
      try {
        await apiCreateBooking({ facility_id: f.id, booking_date: date, start_time: chosen.start, end_time: chosen.end })
        reloadBookings()
        reloadSlots()
        const msg = `${f.name}, ${fmtLong(date)} pukul ${chosen.start}–${chosen.end}`
        setNotice(msg)
        setSlot(null)
        toast(`Booking ${f.name} berhasil dikonfirmasi.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal membuat booking fasilitas.', 'error')
      }
    }, 'Membuat booking...')
  }

  const cancelBooking = async (id: string) => {
    await runWithLock(async () => {
      try {
        await apiCancelBooking(id)
        reloadBookings()
        reloadSlots()
        toast('Booking berhasil dibatalkan.', 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal membatalkan booking.', 'error')
      }
    }, 'Membatalkan booking...')
  }

  return (
    <div className="svc">
      <PageHead title="Fasilitas" desc="Pesan slot fasilitas bersama gedung" />

      <div className="svc-grid">
        <div className="svc-col">
          <section className="stack">
            <SectionHead
              title="Pilih fasilitas"
              action={<span className="text-sm text-muted">{facilities.filter((x) => x.is_active).length} dari {facilities.length} buka</span>}
            />
            {facilities.length === 0 ? (
              <EmptyState icon="calendar" title="Belum ada fasilitas tersedia" />
            ) : (
              <div className="fac-grid">
                {facilities.map((x) => {
                  const selected = f?.id === x.id
                  return (
                    <button
                      key={x.id}
                      className={`fac-card ${selected ? 'on' : ''}`}
                      disabled={!x.is_active}
                      aria-pressed={selected}
                      onClick={() => pickFacility(x.id)}
                    >
                      <div className="fac-cover tone-green">
                        <span className="fac-cover-icon">
                          <Icon name="sparkle" size={20} />
                        </span>
                        <Badge tone={x.is_active ? 'success' : 'neutral'} pill>
                          {x.is_active ? 'Tersedia' : 'Tutup'}
                        </Badge>
                      </div>
                      <div className="fac-body">
                        <div className="row-title">{x.name}</div>
                        <div className="text-xs text-muted">
                          Maks. {x.max_capacity} orang · {x.open_time.slice(0, 5)}–{x.close_time.slice(0, 5)}
                        </div>
                        <div className="fac-foot">
                          <span>Slot {x.slot_duration_minutes} menit</span>
                          <span className="fac-cta">{selected ? 'Dipilih' : 'Pilih'}</span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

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
                  const fx = facilities.find((x) => x.id === b.facility_id)
                  const d = dateOf(b.booking_date)
                  return (
                    <article key={b.id} className="ticket">
                      <div className="ticket-date soft-green">
                        <span>{d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                        <b>{d.getDate()}</b>
                        <span>{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                      </div>
                      <div className="ticket-body">
                        <div className="between">
                          <div className="row-title">{fx?.name ?? b.facility_id}</div>
                          <Badge tone={daysFromToday(b.booking_date) <= 1 ? 'warning' : 'success'} pill>
                            {relDay(b.booking_date)}
                          </Badge>
                        </div>
                        <div className="ticket-info">
                          <span>
                            <Icon name="clock" size={13} /> {b.start_time.slice(0, 5)}–{b.end_time.slice(0, 5)}
                          </span>
                        </div>
                        <div className="ticket-foot">
                          <span>
                            <Icon name="card" size={13} /> Tap kartu akses RFID di pintu masuk
                          </span>
                          <button className="ticket-cancel" disabled={busy} onClick={() => void cancelBooking(b.id)}>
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

        {f && (
          <>
            {sheet && <div className="scrim m-only" onClick={() => setSheet(false)} />}
            <section
              className={`card svc-side side-panel fac-sheet ${sheet ? 'open' : ''}`}
              aria-label="Form booking"
              role="dialog"
              aria-modal={sheet || undefined}
            >
              <div className="sheet-grip m-only" />
              <div className="bp-head tone-green">
                <span className="fac-cover-icon" style={{ width: 44, height: 44 }}>
                  <Icon name="sparkle" size={20} />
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
                    return (
                      <button key={iso} className="date-chip" aria-pressed={iso === date} onClick={() => pickDate(iso)}>
                        <span>{iso === TODAY ? 'Hari ini' : d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                        <b>{d.getDate()}</b>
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
                    Semua slot di tanggal ini sudah penuh atau belum tersedia. Coba tanggal lain.
                  </div>
                ) : (
                  periods.map((p) => {
                    const list = slots.filter((s) => toMin(s.start) >= p.from && toMin(s.start) < p.to)
                    if (!list.length) return null
                    if (list.every((s) => s.off)) return null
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

              <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={busy || !chosen} onClick={() => void confirm()}>
                {busy ? 'Memproses...' : chosen ? `Booking ${chosen.start}–${chosen.end}` : 'Pilih jam dulu'}
              </button>
              {notice && (
                <div className="notice" style={{ alignItems: 'flex-start' }}>
                  <Icon name="check" size={18} style={{ flex: 'none', marginTop: 2 }} />
                  <span>Booking terkonfirmasi: {notice}</span>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}

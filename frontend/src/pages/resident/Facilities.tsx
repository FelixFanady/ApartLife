import { useEffect, useMemo, useState } from 'react'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { EmptyState, PageHead } from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { Pagination, usePagination } from '@/components/Pagination'
import { SkeletonCards } from '@/components/Skeleton'
import { TODAY } from '@/lib/constants'
import { apiCancelBooking, apiCreateBooking, useApiBookings, useApiFacilities, useApiFacilityAvailability } from '@/lib/hooks'
import '@/styles/services.css'

const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateOf = (iso: string) => new Date(`${iso}T00:00`)
const fmtLong = (iso: string) => dateOf(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
const daysFromToday = (iso: string) => Math.round((dateOf(iso).getTime() - dateOf(TODAY).getTime()) / 86_400_000)
const relDay = (iso: string) => {
  const d = daysFromToday(iso)
  return d === 0 ? 'Hari ini' : d === 1 ? 'Besok' : d < 0 ? `${-d} hari lalu` : `${d} hari lagi`
}

const [ty, tm] = TODAY.split('-').map(Number)
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

type FacTone = 'green' | 'orange' | 'blue' | 'purple' | 'teal' | 'rose'
const facilityRules: { re: RegExp; icon: IconName; tone: FacTone }[] = [
  { re: /aerobics|gym|fitness/i, icon: 'dumbbell', tone: 'teal' },
  { re: /pool|swim|jaccuzi|steam|sea|water front/i, icon: 'waves', tone: 'blue' },
  { re: /water|rain/i, icon: 'droplet', tone: 'blue' },
  { re: /garden|park|terrace|hilltop|canopy|open space|golf/i, icon: 'trees', tone: 'green' },
  { re: /air condition|\bac\b/i, icon: 'snow', tone: 'blue' },
  { re: /barbeque|bbq|fire/i, icon: 'flame', tone: 'orange' },
  { re: /\bbar\b|lounge|wine|coffee/i, icon: 'wine', tone: 'rose' },
  { re: /cafeteria|food|restaurant|kitchen/i, icon: 'utensils', tone: 'orange' },
  { re: /banquet|event|amphitheatre|club ?house|clubhouse|community/i, icon: 'users', tone: 'purple' },
  { re: /cycling|jogging|strolling/i, icon: 'bike', tone: 'teal' },
  { re: /court|tennis|badminton|squash/i, icon: 'ball', tone: 'orange' },
  { re: /cinema|television|dth/i, icon: 'tv', tone: 'purple' },
  { re: /dance/i, icon: 'music', tone: 'rose' },
  { re: /library|study|conference|business/i, icon: 'book', tone: 'purple' },
  { re: /wifi|wi-fi|internet/i, icon: 'wifi', tone: 'blue' },
  { re: /intercom|smart home/i, icon: 'smartphone', tone: 'teal' },
  { re: /parking|garage/i, icon: 'car', tone: 'blue' },
  { re: /security|earth quake/i, icon: 'shield', tone: 'green' },
  { re: /fingerprint/i, icon: 'key', tone: 'teal' },
  { re: /laundry/i, icon: 'shirt', tone: 'purple' },
  { re: /power|electric/i, icon: 'bolt', tone: 'orange' },
  { re: /maintenance|waste/i, icon: 'wrench', tone: 'teal' },
  { re: /kids|meditation|puja|vaastu/i, icon: 'heart', tone: 'rose' },
  { re: /retail|store/i, icon: 'box', tone: 'orange' },
  { re: /helipad|skydeck|skyline|lift/i, icon: 'pinTop', tone: 'blue' },
  { re: /lobby|guest|mansion|villa|servant|concierge|house help|glass|marble|balcony|architectures|furnished/i, icon: 'building', tone: 'green' },
]

function facilityVisual(name: string): { icon: IconName; tone: FacTone } {
  for (const r of facilityRules) {
    if (r.re.test(name)) return { icon: r.icon, tone: r.tone }
  }
  const tones: FacTone[] = ['green', 'teal', 'blue', 'purple', 'orange', 'rose']
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return { icon: 'sparkle', tone: tones[hash % tones.length] }
}

export default function ResidentFacilities() {
  const { busy, toast, runWithLock } = useFeedback()
  const { data: apiFacilities, status: fStatus } = useApiFacilities()
  const { data: apiBookings, reload: reloadBookings } = useApiBookings()

  const facilities = apiFacilities ?? []
  const bookings = apiBookings ?? []

  const [fid, setFid] = useState<string>('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [date, setDate] = useState(TODAY)
  const [calMonth, setCalMonth] = useState({ year: ty, month: tm - 1 })
  const [slot, setSlot] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    if (!fid && facilities.length > 0) setFid(facilities[0].id)
  }, [fid, facilities])

  const PAGE_SIZE = 6
  const f = facilities.find((x) => x.id === fid) ?? facilities[0]
  const filteredFacilities = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? facilities.filter((x) => x.name.toLowerCase().includes(s)) : facilities
  }, [facilities, q])
  const totalPages = Math.max(1, Math.ceil(filteredFacilities.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIdx = (safePage - 1) * PAGE_SIZE
  const pagedFacilities = filteredFacilities.slice(startIdx, startIdx + PAGE_SIZE)
  const { data: apiSlots, reload: reloadSlots } = useApiFacilityAvailability(f?.id ?? '', date)

  const slots = useMemo(
    () =>
      (apiSlots ?? []).map((s) => {
        const start = s.start_time.slice(0, 5)
        const end = s.end_time.slice(0, 5)
        const available = s.is_available !== undefined ? s.is_available : (s.remaining ?? 0) > 0
        const alreadyBooked = bookings.some(
          (b) =>
            b.status === 'confirmed' &&
            b.facility_id === f?.id &&
            b.booking_date === date &&
            b.start_time.slice(0, 5) < end &&
            b.end_time.slice(0, 5) > start,
        )
        return {
          start,
          end,
          off: !available || alreadyBooked,
        }
      }),
    [apiSlots, bookings, f?.id, date],
  )

  const calTitle = new Date(calMonth.year, calMonth.month, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  })
  const calOffset = (new Date(calMonth.year, calMonth.month, 1).getDay() + 6) % 7
  const calDaysCount = new Date(calMonth.year, calMonth.month + 1, 0).getDate()
  const isFirstCalMonth = calMonth.year === ty && calMonth.month === tm - 1
  const shiftMonth = (delta: number) => {
    const next = new Date(calMonth.year, calMonth.month + delta, 1)
    setCalMonth({ year: next.getFullYear(), month: next.getMonth() })
  }

  const chosen = slots.find((s) => s.start === slot)
  const freeCount = slots.filter((s) => !s.off).length
  const upcoming = bookings
    .filter((b) => b.status === 'confirmed')
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time))
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length
  const bookPager = usePagination(upcoming, [])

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
            {facilities.length > 0 && (
              <label className="input">
                <Icon name="search" size={18} />
                <input
                  value={q}
                  placeholder="Cari nama fasilitas..."
                  aria-label="Cari nama fasilitas"
                  onChange={(e) => {
                    setQ(e.target.value)
                    setPage(1)
                  }}
                />
                {q && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setQ('')
                      setPage(1)
                    }}
                    style={{ display: 'inline-flex', color: 'var(--muted)' }}
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </label>
            )}
            {facilities.length === 0 ? (
              <EmptyState icon="calendar" title="Belum ada fasilitas tersedia" />
            ) : filteredFacilities.length === 0 ? (
              <EmptyState icon="search" title="Fasilitas tidak ditemukan" text="Coba ubah kata kunci pencarian Anda." />
            ) : (
              <>
                <div className="fac-grid">
                  {pagedFacilities.map((x) => {
                  const selected = f?.id === x.id
                  const vis = facilityVisual(x.name)
                  return (
                    <button
                      key={x.id}
                      className={`fac-card ${selected ? 'on' : ''}`}
                      disabled={!x.is_active}
                      aria-pressed={selected}
                      onClick={() => pickFacility(x.id)}
                    >
                      <div className={`fac-cover tone-${vis.tone}`}>
                        <span className={`fac-status ${x.is_active ? 'open' : 'closed'}`}>
                          {x.is_active ? 'Tersedia' : 'Tutup'}
                        </span>
                        {selected && (
                          <span className="fac-check" aria-hidden="true">
                            <Icon name="check" size={14} strokeWidth={2.5} />
                          </span>
                        )}
                        <span className="fac-cover-icon">
                          <Icon name={vis.icon} size={22} />
                        </span>
                      </div>
                      <div className="fac-body">
                        <div className="row-title">{x.name}</div>
                        <div className="text-xs text-muted">
                          Maks. {x.max_capacity} orang · {x.open_time.slice(0, 5)}–{x.close_time.slice(0, 5)}
                        </div>
                        <div className="fac-foot">
                          <span>Slot {x.slot_duration_minutes} menit</span>
                        </div>
                      </div>
                    </button>
                  )
                })}
                </div>
                {totalPages > 1 && (
                  <div className="between" style={{ flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
                    <span className="text-xs text-muted">
                      Menampilkan {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filteredFacilities.length)} dari {filteredFacilities.length} fasilitas
                    </span>
                    <div className="row-flex" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <Icon name="chevronRight" size={15} style={{ transform: 'rotate(180deg)' }} />
                        Sebelumnya
                      </button>
                      <span className="text-xs text-muted" style={{ fontWeight: 700, padding: '0 4px' }}>
                        {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Berikutnya
                        <Icon name="chevronRight" size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </>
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
                {bookPager.pagedItems.map((b) => {
                  const fx = facilities.find((x) => x.id === b.facility_id)
                  const fxVis = facilityVisual(fx?.name ?? b.facility_id)
                  const d = dateOf(b.booking_date)
                  return (
                    <article key={b.id} className="ticket">
                      <div className={`ticket-date soft-${fxVis.tone}`}>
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
            <Pagination
              page={bookPager.page}
              pageSize={bookPager.pageSize}
              total={bookPager.total}
              onPageChange={bookPager.setPage}
              onPageSizeChange={bookPager.setPageSize}
            />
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
              <div className={`bp-head tone-${facilityVisual(f.name).tone}`}>
                <span className="fac-cover-icon" style={{ width: 38, height: 38 }}>
                  <Icon name={facilityVisual(f.name).icon} size={18} />
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="bp-title" style={{ fontSize: 15 }}>Booking {f.name}</div>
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
                <div className="cal" role="group" aria-label="Kalender tanggal booking">
                  <div className="cal-head">
                    <button
                      type="button"
                      className="cal-nav"
                      disabled={isFirstCalMonth}
                      aria-label="Bulan sebelumnya"
                      onClick={() => shiftMonth(-1)}
                    >
                      <Icon name="chevronRight" size={16} style={{ transform: 'rotate(180deg)' }} />
                    </button>
                    <span className="cal-title">{calTitle}</span>
                    <button
                      type="button"
                      className="cal-nav"
                      aria-label="Bulan berikutnya"
                      onClick={() => shiftMonth(1)}
                    >
                      <Icon name="chevronRight" size={16} />
                    </button>
                  </div>
                  <div className="cal-week" aria-hidden="true">
                    {WEEKDAYS.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>
                  <div className="cal-grid">
                    {Array.from({ length: calOffset }, (_, i) => (
                      <span key={`empty-${i}`} />
                    ))}
                    {Array.from({ length: calDaysCount }, (_, i) => {
                      const day = i + 1
                      const iso = isoOf(new Date(calMonth.year, calMonth.month, day))
                      const past = iso < TODAY
                      return (
                        <button
                          key={iso}
                          type="button"
                          disabled={past}
                          aria-pressed={iso === date}
                          className={`cal-day ${iso === TODAY ? 'today' : ''}`}
                          onClick={() => pickDate(iso)}
                        >
                          {day}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="field">
                <span className="field-label">
                  2. Pilih jam
                  <span className="text-xs text-muted" style={{ fontWeight: 600 }}>
                    Scroll · {freeCount} tersedia
                  </span>
                </span>
                {freeCount === 0 ? (
                  <div className="slot-empty">
                    <Icon name="calendar" size={18} />
                    Semua slot di tanggal ini sudah penuh atau belum tersedia. Coba tanggal lain.
                  </div>
                ) : (
                  <div className="time-scroll" role="listbox" aria-label="Pilih jam booking">
                    {slots.map((s) => {
                      const active = slot === s.start
                      return (
                        <button
                          key={s.start}
                          type="button"
                          role="option"
                          aria-selected={active}
                          aria-pressed={active}
                          disabled={s.off}
                          className="time-opt"
                          onClick={() => setSlot(s.start)}
                        >
                          <span className="row-flex" style={{ gap: 8 }}>
                            <Icon name="clock" size={15} />
                            <b>
                              {s.start} – {s.end}
                            </b>
                          </span>
                          {(s.off || active) && (
                            <span className="time-opt-meta">
                              {s.off ? 'Penuh' : null}
                              {active && <Icon name="check" size={15} />}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="sum" style={{ padding: '10px 12px', gap: 4, fontSize: 13 }}>
                <div className="between">
                  <span className="text-muted">Jadwal</span>
                  <b>
                    {fmtLong(date)} · {chosen ? `${chosen.start}–${chosen.end}` : 'Pilih jam'}
                  </b>
                </div>
                <div className="between">
                  <span className="text-muted">Biaya</span>
                  <b style={{ color: 'var(--success)' }}>Gratis</b>
                </div>
              </div>

              <button className="btn btn-primary btn-block" style={{ height: 42 }} disabled={busy || !chosen} onClick={() => void confirm()}>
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

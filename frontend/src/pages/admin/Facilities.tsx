import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, SummaryStrip, Tabs, TextField, fmtDate, match } from '@/components/AdminKit'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { bookingStatus } from '@/lib/constants'
import { createFacilityApi, updateFacilityApi } from '@/lib/api'
import { apiCancelBooking, apiCompleteBooking, useApiBookingsAdmin, useApiFacilities } from '@/lib/hooks'

type Tab = 'bookings' | 'facilities'

export default function AdminFacilities() {
  const { data: apiFacilities, reload: reloadFacilities } = useApiFacilities()
  const { data: apiBookings, status: loadStatus, reload: reloadBookings } = useApiBookingsAdmin()
  const { busy, toast, runWithLock } = useFeedback()

  const facilities = apiFacilities ?? []
  const bookings = apiBookings ?? []
  const facMap = useMemo(() => new Map(facilities.map((f) => [f.id, f.name])), [facilities])

  const [tab, setTab] = useState<Tab>('bookings')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const [name, setName] = useState('')
  const [cap, setCap] = useState('10')
  const [openTime, setOpenTime] = useState('08:00')
  const [closeTime, setCloseTime] = useState('22:00')
  const [dur, setDur] = useState('60')

  const close = useCallback(() => {
    setSelId(null)
    setAdding(false)
  }, [])

  const selBooking = bookings.find((b) => b.id === selId) ?? null
  const bookingRows = useMemo(
    () =>
      bookings.filter((b) =>
        match(q, facMap.get(b.facility_id) ?? b.facility_id, b.resident_name ?? b.resident_id ?? b.user_id ?? '', b.booking_date, b.id),
      ),
    [bookings, facMap, q],
  )
  const facilityRows = useMemo(() => facilities.filter((f) => match(q, f.name, f.id)), [facilities, q])

  if (loadStatus === 'loading' && !apiBookings) return <SkeletonAdminTable cols={5} />

  const createFac = async () => {
    if (!name.trim()) return
    await runWithLock(async () => {
      try {
        await createFacilityApi({
          name: name.trim(),
          max_capacity: Number(cap) || 10,
          open_time: openTime,
          close_time: closeTime,
          slot_duration_minutes: Number(dur) || 60,
          is_active: true,
        })
        reloadFacilities()
        setName('')
        setAdding(false)
        toast(`Fasilitas ${name.trim()} ditambahkan.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menambah fasilitas.', 'error')
      }
    }, 'Menyimpan fasilitas...')
  }

  const toggleFacility = async (id: string, active: boolean) => {
    await runWithLock(async () => {
      try {
        await updateFacilityApi(id, { is_active: !active })
        reloadFacilities()
        toast(`Status fasilitas diperbarui.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal mengubah status fasilitas.', 'error')
      }
    }, 'Memperbarui fasilitas...')
  }

  const complete = async (id: string) => {
    await runWithLock(async () => {
      try {
        await apiCompleteBooking(id)
        reloadBookings()
        toast('Booking ditandai selesai.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyelesaikan booking.', 'error')
      }
    }, 'Menyelesaikan booking...')
  }

  const cancel = async (id: string) => {
    await runWithLock(async () => {
      try {
        await apiCancelBooking(id)
        reloadBookings()
        toast('Booking dibatalkan.', 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal membatalkan booking.', 'error')
      }
    }, 'Membatalkan booking...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Fasilitas & Booking"
        desc="Kelola fasilitas bersama dan reservasi penghuni."
        action={
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setSelId(null)
              setAdding(true)
            }}
          >
            + Tambah fasilitas
          </button>
        }
      />

      <SummaryStrip
        items={[
          { label: 'Fasilitas aktif', value: facilities.filter((f) => f.is_active).length },
          { label: 'Booking aktif', value: bookings.filter((b) => b.status === 'confirmed').length },
          { label: 'Total booking', value: bookings.length },
        ]}
      />

      <AdminLayout panelOpen={!!selBooking || adding}>
        <div className="adm-main">
          <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: 'bookings', label: 'Daftar Booking', count: bookings.length },
                { value: 'facilities', label: 'Fasilitas', count: facilities.length },
              ]}
            />
            <SearchBox
              value={q}
              onChange={setQ}
              placeholder={tab === 'bookings' ? 'Cari fasilitas, penghuni, atau tanggal...' : 'Cari nama fasilitas...'}
            />
          </div>

          {tab === 'bookings' &&
            (bookingRows.length === 0 ? (
              <EmptyState
                icon="calendar"
                title={q ? 'Booking tidak ditemukan' : 'Belum ada booking'}
                text={q ? 'Coba ubah kata kunci pencarian.' : 'Booking dari penghuni akan tampil di sini.'}
              />
            ) : (
              <DataTable
                rows={bookingRows}
                selectedId={selId}
                onRow={(b) => {
                  setAdding(false)
                  setSelId(selId === b.id ? null : b.id)
                }}
                cols={[
                  { label: 'Fasilitas', render: (b) => <b>{facMap.get(b.facility_id) ?? b.facility_id}</b> },
                  { label: 'Penghuni', render: (b) => b.resident_name ?? b.resident_id ?? b.user_id ?? '-' },
                  { label: 'Tanggal', render: (b) => fmtDate(b.booking_date) },
                  { label: 'Jam', render: (b) => `${b.start_time.slice(0, 5)}–${b.end_time.slice(0, 5)}` },
                  {
                    label: 'Status',
                    render: (b) => {
                      const st = bookingStatus[b.status] ?? { label: b.status, tone: 'neutral' as const }
                      return <Badge tone={st.tone}>{st.label}</Badge>
                    },
                  },
                ]}
                mobile={(b) => {
                  const st = bookingStatus[b.status] ?? { label: b.status, tone: 'neutral' as const }
                  return {
                    title: <b>{facMap.get(b.facility_id) ?? b.facility_id}</b>,
                    sub: `${fmtDate(b.booking_date)} · ${b.start_time.slice(0, 5)}–${b.end_time.slice(0, 5)}`,
                    end: <Badge tone={st.tone}>{st.label}</Badge>,
                  }
                }}
              />
            ))}

          {tab === 'facilities' &&
            (facilityRows.length === 0 ? (
              <EmptyState icon="sparkle" title={q ? 'Fasilitas tidak ditemukan' : 'Belum ada fasilitas'} />
            ) : (
              <DataTable
                rows={facilityRows}
                cols={[
                  { label: 'Nama', render: (f) => <b>{f.name}</b> },
                  { label: 'Kapasitas', render: (f) => `${f.max_capacity} orang` },
                  { label: 'Jam buka', render: (f) => `${f.open_time.slice(0, 5)}–${f.close_time.slice(0, 5)}` },
                  { label: 'Slot', render: (f) => `${f.slot_duration_minutes} menit` },
                  {
                    label: 'Status',
                    render: (f) => (
                      <button
                        className="btn btn-soft btn-sm"
                        disabled={busy}
                        onClick={(e) => {
                          e.stopPropagation()
                          void toggleFacility(f.id, f.is_active)
                        }}
                      >
                        <Badge tone={f.is_active ? 'success' : 'neutral'}>{f.is_active ? 'Aktif' : 'Tutup'}</Badge>
                      </button>
                    ),
                  },
                ]}
                mobile={(f) => ({
                  title: <b>{f.name}</b>,
                  sub: `${f.open_time.slice(0, 5)}–${f.close_time.slice(0, 5)} · ${f.max_capacity} orang`,
                  end: <Badge tone={f.is_active ? 'success' : 'neutral'}>{f.is_active ? 'Aktif' : 'Tutup'}</Badge>,
                })}
              />
            ))}
        </div>

        <SidePanel open={!!selBooking || adding} onClose={close} title={adding ? 'Tambah fasilitas' : 'Detail booking'}>
          {adding ? (
            <div className="stack">
              <TextField label="Nama fasilitas" value={name} onChange={setName} placeholder="Contoh: Ruang Fitness" />
              <TextField label="Kapasitas maksimal" type="number" value={cap} onChange={setCap} />
              <TextField label="Jam buka" type="time" value={openTime} onChange={setOpenTime} />
              <TextField label="Jam tutup" type="time" value={closeTime} onChange={setCloseTime} />
              <TextField label="Durasi slot (menit)" type="number" value={dur} onChange={setDur} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !name.trim()} onClick={() => void createFac()}>
                  {busy ? 'Menyimpan...' : 'Simpan fasilitas'}
                </button>
              </Actions>
            </div>
          ) : selBooking ? (
            <div className="stack">
              <Section title="Informasi reservasi">
                <KV
                  items={[
                    ['ID', selBooking.id],
                    ['Fasilitas', facMap.get(selBooking.facility_id) ?? selBooking.facility_id],
                    ['Penghuni', selBooking.resident_name ?? selBooking.resident_id ?? selBooking.user_id ?? '-'],
                    ['Tanggal', fmtDate(selBooking.booking_date)],
                    ['Jam', `${selBooking.start_time.slice(0, 5)}–${selBooking.end_time.slice(0, 5)}`],
                    [
                      'Status',
                      <Badge key="s" tone={(bookingStatus[selBooking.status] ?? { tone: 'neutral' as const }).tone}>
                        {(bookingStatus[selBooking.status] ?? { label: selBooking.status }).label}
                      </Badge>,
                    ],
                  ]}
                />
              </Section>
              {selBooking.status === 'confirmed' && (
                <Actions>
                  <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void complete(selBooking.id)}>
                    {busy ? 'Memproses...' : 'Tandai selesai'}
                  </button>
                  <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void cancel(selBooking.id)}>
                    Batalkan booking
                  </button>
                </Actions>
              )}
            </div>
          ) : null}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

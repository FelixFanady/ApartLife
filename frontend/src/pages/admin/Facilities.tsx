import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, KV, PageHead, Section, SidePanel, SummaryStrip, Tabs, TextField, fmtDate } from '@/components/AdminKit'
import { useFeedback } from '@/components/Feedback'
import { Pagination, usePagination } from '@/components/Pagination'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { bookingStatus } from '@/lib/constants'
import { createFacilityApi, deleteFacilityApi, updateFacilityApi, type ApiFacility } from '@/lib/api'
import { apiCancelBooking, apiCompleteBooking, useApiBookingsAdmin, useApiFacilities } from '@/lib/hooks'

type Tab = 'bookings' | 'facilities'

export default function AdminFacilities() {
  const { data: apiFacilities, reload: reloadFacilities } = useApiFacilities()
  const { data: apiBookings, status: loadStatus, reload: reloadBookings } = useApiBookingsAdmin()
  const { busy, toast, runWithLock, confirmDelete } = useFeedback()

  const facilities = apiFacilities ?? []
  const bookings = apiBookings ?? []
  const facMap = useMemo(() => new Map(facilities.map((f) => [f.id, f.name])), [facilities])

  const [tab, setTab] = useState<Tab>('bookings')
  const [selId, setSelId] = useState<string | null>(null)
  const [facMode, setFacMode] = useState<'closed' | 'create' | 'edit'>('closed')
  const [editFacId, setEditFacId] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [cap, setCap] = useState('10')
  const [openTime, setOpenTime] = useState('08:00')
  const [closeTime, setCloseTime] = useState('22:00')
  const [dur, setDur] = useState('60')

  const close = useCallback(() => {
    setSelId(null)
    setFacMode('closed')
    setEditFacId(null)
  }, [])

  const openCreateFac = () => {
    setSelId(null)
    setEditFacId(null)
    setName('')
    setCap('10')
    setOpenTime('08:00')
    setCloseTime('22:00')
    setDur('60')
    setFacMode('create')
  }

  const openEditFac = (f: ApiFacility) => {
    setSelId(null)
    setEditFacId(f.id)
    setName(f.name)
    setCap(String(f.max_capacity))
    setOpenTime(f.open_time.slice(0, 5))
    setCloseTime(f.close_time.slice(0, 5))
    setDur(String(f.slot_duration_minutes))
    setFacMode('edit')
  }

  const selBooking = bookings.find((b) => b.id === selId) ?? null
  const bookingsPager = usePagination(bookings, [tab])
  const facPager = usePagination(facilities, [tab])

  if (loadStatus === 'loading' && !apiBookings) return <SkeletonAdminTable cols={5} />

  const saveFac = async () => {
    if (!name.trim()) return
    await runWithLock(async () => {
      try {
        if (facMode === 'create') {
          await createFacilityApi({
            name: name.trim(),
            max_capacity: Number(cap) || 10,
            open_time: openTime,
            close_time: closeTime,
            slot_duration_minutes: Number(dur) || 60,
            is_active: true,
          })
          toast(`Fasilitas ${name.trim()} ditambahkan.`, 'success')
        } else if (facMode === 'edit' && editFacId) {
          await updateFacilityApi(editFacId, {
            name: name.trim(),
            max_capacity: Number(cap) || 10,
            open_time: openTime,
            close_time: closeTime,
            slot_duration_minutes: Number(dur) || 60,
          })
          toast(`Fasilitas ${name.trim()} diperbarui.`, 'success')
        }
        reloadFacilities()
        close()
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyimpan fasilitas.', 'error')
      }
    }, 'Menyimpan fasilitas...')
  }

  const removeFac = async (f: ApiFacility) => {
    const ok = await confirmDelete({
      title: `Hapus fasilitas ${f.name}?`,
      item: `${f.name} · Kapasitas ${f.max_capacity} orang`,
      message: 'Seluruh jadwal dan riwayat booking fasilitas ini akan ikut terhapus.',
    })
    if (!ok) return
    await runWithLock(async () => {
      try {
        await deleteFacilityApi(f.id)
        reloadFacilities()
        if (editFacId === f.id) close()
        toast(`Fasilitas ${f.name} dihapus.`, 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menghapus fasilitas.', 'error')
      }
    }, 'Menghapus fasilitas...')
  }

  const toggleFacility = async (id: string, active: boolean) => {
    await runWithLock(async () => {
      try {
        await updateFacilityApi(id, { is_active: !active })
        reloadFacilities()
        toast('Status fasilitas diperbarui.', 'success')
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
        desc="Kelola fasilitas bersama (Tambah, Edit, Hapus) dan reservasi penghuni."
        action={
          <button className="btn btn-primary btn-sm" onClick={openCreateFac}>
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

      <AdminLayout panelOpen={!!selBooking || facMode !== 'closed'}>
        <div className="adm-main">
          <Tabs
            value={tab}
            onChange={(t) => {
              setTab(t)
              close()
            }}
            items={[
              { value: 'bookings', label: 'Daftar Booking', count: bookings.length },
              { value: 'facilities', label: 'Fasilitas', count: facilities.length },
            ]}
          />

          {tab === 'bookings' &&
            (bookings.length === 0 ? (
              <EmptyState icon="calendar" title="Belum ada booking" text="Booking dari penghuni akan tampil di sini." />
            ) : (
              <>
                <DataTable
                  rows={bookingsPager.pagedItems}
                  selectedId={selId}
                onRow={(b) => {
                  setFacMode('closed')
                  setSelId(selId === b.id ? null : b.id)
                }}
                cols={[
                  { label: 'Fasilitas', render: (b) => <b>{facMap.get(b.facility_id) ?? b.facility_id}</b> },
                  { label: 'Penghuni', render: (b) => b.resident_id ?? '-' },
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
              <Pagination
                page={bookingsPager.page}
                pageSize={bookingsPager.pageSize}
                total={bookingsPager.total}
                onPageChange={bookingsPager.setPage}
                onPageSizeChange={bookingsPager.setPageSize}
              />
            </>
            ))}

          {tab === 'facilities' &&
            (facilities.length === 0 ? (
              <EmptyState icon="sparkle" title="Belum ada fasilitas" />
            ) : (
              <>
                <DataTable
                  rows={facPager.pagedItems}
                  selectedId={editFacId}
                onRow={openEditFac}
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
                  {
                    label: 'Aksi',
                    render: (f) => (
                      <div className="row-flex" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => openEditFac(f)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void removeFac(f)}>
                          Hapus
                        </button>
                      </div>
                    ),
                  },
                ]}
                mobile={(f) => ({
                  title: <b>{f.name}</b>,
                  sub: `${f.open_time.slice(0, 5)}–${f.close_time.slice(0, 5)} · ${f.max_capacity} orang`,
                  end: <Badge tone={f.is_active ? 'success' : 'neutral'}>{f.is_active ? 'Aktif' : 'Tutup'}</Badge>,
                })}
              />
              <Pagination
                page={facPager.page}
                pageSize={facPager.pageSize}
                total={facPager.total}
                onPageChange={facPager.setPage}
                onPageSizeChange={facPager.setPageSize}
              />
            </>
            ))}
        </div>

        <SidePanel
          open={!!selBooking || facMode !== 'closed'}
          onClose={close}
          title={facMode === 'create' ? 'Tambah fasilitas' : facMode === 'edit' ? `Edit ${name}` : 'Detail booking'}
        >
          {facMode !== 'closed' ? (
            <div className="stack">
              <TextField label="Nama fasilitas" value={name} onChange={setName} placeholder="Contoh: Ruang Fitness" />
              <TextField label="Kapasitas maksimal" type="number" value={cap} onChange={setCap} />
              <TextField label="Jam buka" type="time" value={openTime} onChange={setOpenTime} />
              <TextField label="Jam tutup" type="time" value={closeTime} onChange={setCloseTime} />
              <TextField label="Durasi slot (menit)" type="number" value={dur} onChange={setDur} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !name.trim()} onClick={() => void saveFac()}>
                  {busy ? 'Menyimpan...' : facMode === 'create' ? 'Simpan fasilitas' : 'Simpan perubahan'}
                </button>
                {facMode === 'edit' && editFacId && (
                  <button
                    className="btn btn-ghost btn-block"
                    style={{ color: 'var(--danger)' }}
                    disabled={busy}
                    onClick={() => {
                      const target = facilities.find((f) => f.id === editFacId)
                      if (target) void removeFac(target)
                    }}
                  >
                    Hapus fasilitas
                  </button>
                )}
              </Actions>
            </div>
          ) : selBooking ? (
            <div className="stack">
              <Section title="Informasi reservasi">
                <KV
                  items={[
                    ['ID', selBooking.id],
                    ['Fasilitas', facMap.get(selBooking.facility_id) ?? selBooking.facility_id],
                    ['Penghuni', selBooking.resident_id ?? '-'],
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

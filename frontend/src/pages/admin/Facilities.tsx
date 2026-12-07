import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, Cell, DataTable, KV, Kpis, PageHead, SearchBox, Section, SidePanel, Tabs, TextField, Toast, ToggleRow, Toolbar, fmtDate, fmtLong, match } from '@/components/AdminKit'
import { TODAY } from '@/data/mock'
import { aBookings, aFacilities, bookingStatus, type ABooking, type AFacility } from '@/data/admin'
import { useApiFacilities, useApiBookingsAdmin } from '@/lib/hooks'
import { createFacilityApi, updateFacilityApi, cancelBookingApi } from '@/lib/api'

export default function AdminFacilities() {
  const { data: apiFacs, reload: reloadFacs } = useApiFacilities()
  const { data: apiBookings, reload: reloadBookings } = useApiBookingsAdmin()

  const apiFacList: AFacility[] | null = apiFacs && apiFacs.length > 0 ? apiFacs : null
  const apiBookList: ABooking[] | null = apiBookings && apiBookings.length > 0
    ? apiBookings.map((b) => ({
        id: b.id, facility_id: b.facility_id,
        resident: '-', unit: '-',
        date: b.booking_date, start: b.start_time, end: b.end_time,
        status: b.status as ABooking['status'], created_at: b.created_at.slice(0, 10),
      }))
    : null

  const [localFacs, setLocalFacs] = useState<AFacility[]>(aFacilities)
  const [localBookings, setLocalBookings] = useState<ABooking[]>(aBookings)
  const facs = apiFacList ?? localFacs
  const bookings = apiBookList ?? localBookings

  useEffect(() => {
    if (apiFacs && apiFacs.length > 0) setLocalFacs(apiFacs)
  }, [apiFacs])
  useEffect(() => {
    if (apiBookings && apiBookings.length > 0) {
      setLocalBookings(apiBookings.map((b) => ({
        id: b.id, facility_id: b.facility_id, resident: '-', unit: '-',
        date: b.booking_date, start: b.start_time, end: b.end_time,
        status: b.status as ABooking['status'], created_at: b.created_at.slice(0, 10),
      })))
    }
  }, [apiBookings])
  const [q, setQ] = useState('')
  const [fFilter, setFFilter] = useState('all')
  const [bFilter, setBFilter] = useState<'upcoming' | 'all'>('upcoming')
  const [sel, setSel] = useState<{ kind: 'facility' | 'booking'; id: string } | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSel(null)
    setCreating(false)
  }, [])

  const rows = useMemo(
    () =>
      bookings
        .filter((b) => (fFilter === 'all' || b.facility_id === fFilter) && (bFilter === 'all' || (b.date >= TODAY && b.status === 'confirmed')) && match(q, b.resident, b.unit))
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    [bookings, fFilter, bFilter, q],
  )
  const selFac = sel?.kind === 'facility' ? facs.find((f) => f.id === sel.id) ?? null : null
  const selBook = sel?.kind === 'booking' ? bookings.find((b) => b.id === sel.id) ?? null : null
  const today = bookings.filter((b) => b.date === TODAY && b.status === 'confirmed').length
  const fname = (id: string) => facs.find((f) => f.id === id)?.name ?? '-'

  const saveFac = async (f: AFacility) => {
    try {
      const isNew = !facs.some((x) => x.id === f.id)
      if (isNew) {
        await createFacilityApi({ name: f.name, max_capacity: f.max_capacity, open_time: f.open_time, close_time: f.close_time, slot_duration_minutes: f.slot_duration_minutes, is_active: f.is_active })
      } else {
        await updateFacilityApi(f.id, { name: f.name, max_capacity: f.max_capacity, open_time: f.open_time, close_time: f.close_time, slot_duration_minutes: f.slot_duration_minutes, is_active: f.is_active })
      }
      reloadFacs()
    } catch {
      setLocalFacs((l) => (l.some((x) => x.id === f.id) ? l.map((x) => (x.id === f.id ? f : x)) : [...l, f]))
    }
    setToast(creating ? `${f.name} ditambahkan.` : `${f.name} diperbarui.`)
    setCreating(false)
    setSel({ kind: 'facility', id: f.id })
  }

  return (
    <div className="adm">
      <PageHead
        title="Fasilitas"
        desc="Master fasilitas bersama gedung dan jadwal reservasi penghuni"
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setSel(null)
              setCreating(true)
            }}
          >
            <Icon name="plus" size={18} /> Tambah fasilitas
          </button>
        }
      />
      <Kpis
        items={[
          { label: 'Fasilitas aktif', value: `${facs.filter((f) => f.is_active).length}/${facs.length}` },
          { label: 'Booking hari ini', value: today },
          { label: 'Booking mendatang', value: bookings.filter((b) => b.date > TODAY && b.status === 'confirmed').length },
          { label: 'Dibatalkan', value: bookings.filter((b) => b.status === 'cancelled').length },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!selFac || !!selBook || creating}>
        <div className="adm-main">
          <div className="adm-cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {facs.map((f) => (
              <button
                key={f.id}
                className={`adm-card ${selFac?.id === f.id ? 'sel' : ''} ${f.is_active ? '' : 'off'}`}
                onClick={() => {
                  setCreating(false)
                  setSel(selFac?.id === f.id ? null : { kind: 'facility', id: f.id })
                }}
              >
                <div className="between">
                  <div className="h-card">{f.name}</div>
                  <Badge tone={f.is_active ? 'success' : 'danger'}>{f.is_active ? 'Aktif' : 'Tutup'}</Badge>
                </div>
                <div className="text-xs text-muted">
                  {f.open_time}–{f.close_time} · slot {f.slot_duration_minutes} menit · maks {f.max_capacity}
                </div>
                <div className="text-sm">
                  <b>{bookings.filter((b) => b.facility_id === f.id && b.date >= TODAY && b.status === 'confirmed').length}</b> booking mendatang
                </div>
              </button>
            ))}
          </div>

          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari penghuni atau unit" />
            <Tabs
              value={bFilter}
              onChange={setBFilter}
              items={[
                { value: 'upcoming', label: 'Mendatang' },
                { value: 'all', label: 'Semua' },
              ]}
            />
          </Toolbar>
          <Tabs value={fFilter} onChange={setFFilter} items={[{ value: 'all', label: 'Semua fasilitas' }, ...facs.map((f) => ({ value: f.id, label: f.name }))]} />
          <DataTable
            rows={rows}
            selectedId={selBook?.id}
            onRow={(b) => {
              setCreating(false)
              setSel(selBook?.id === b.id ? null : { kind: 'booking', id: b.id })
            }}
            emptyText="Tidak ada booking"
            cols={[
              { label: 'Tanggal', render: (b) => <Cell main={fmtLong(b.date)} sub={b.date === TODAY ? 'Hari ini' : undefined} /> },
              { label: 'Jam', render: (b) => `${b.start}–${b.end}` },
              { label: 'Fasilitas', render: (b) => fname(b.facility_id) },
              { label: 'Penghuni', render: (b) => <Cell main={b.resident} sub={b.unit} /> },
              { label: 'Status', render: (b) => <Badge tone={bookingStatus[b.status].tone} pill>{bookingStatus[b.status].label}</Badge> },
            ]}
            mobile={(b) => ({
              title: `${fname(b.facility_id)} · ${b.start}–${b.end}`,
              sub: `${fmtLong(b.date)} · ${b.unit}`,
              end: <Badge tone={bookingStatus[b.status].tone}>{bookingStatus[b.status].label}</Badge>,
            })}
          />
        </div>

        <SidePanel
          open={!!selFac || !!selBook || creating}
          onClose={close}
          title={creating ? 'Tambah fasilitas' : selFac ? selFac.name : selBook ? fname(selBook.facility_id) : ''}
          sub={selFac ? `${selFac.open_time}–${selFac.close_time} · maks ${selFac.max_capacity} orang` : selBook ? `${fmtLong(selBook.date)} · ${selBook.start}–${selBook.end}` : undefined}
        >
          {(creating || selFac) && <FacilityForm key={creating ? 'new' : selFac?.id} fac={creating ? null : selFac} onSave={(f) => void saveFac(f)} />}
          {selBook && (
            <>
              <KV
                items={[
                  ['Penghuni', selBook.resident],
                  ['Unit', selBook.unit],
                  ['Dibuat', fmtDate(selBook.created_at)],
                  ['Status', <Badge key="s" tone={bookingStatus[selBook.status].tone}>{bookingStatus[selBook.status].label}</Badge>],
                ]}
              />
              {selBook.status === 'confirmed' && (
                <Actions>
                  <button
                    className="btn btn-danger"
                    onClick={() => {
                      void (cancelBookingApi(selBook.id)
                        .then(reloadBookings)
                        .catch(() => setLocalBookings((l) => l.map((b) => (b.id === selBook.id ? { ...b, status: 'cancelled' } : b)))))
                      setToast(`Booking ${selBook.resident} dibatalkan. Penghuni diberi tahu.`)
                    }}
                  >
                    Batalkan booking
                  </button>
                </Actions>
              )}
            </>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function FacilityForm({ fac, onSave }: { fac: AFacility | null; onSave: (f: AFacility) => void }) {
  const [name, setName] = useState(fac?.name ?? '')
  const [cap, setCap] = useState(String(fac?.max_capacity ?? ''))
  const [open, setOpen] = useState(fac?.open_time ?? '08:00')
  const [closeT, setCloseT] = useState(fac?.close_time ?? '21:00')
  const [slot, setSlot] = useState(String(fac?.slot_duration_minutes ?? 60))
  const [active, setActive] = useState(fac?.is_active ?? true)
  const valid = name.trim().length >= 3 && Number(cap) > 0 && Number(slot) >= 15 && closeT > open

  return (
    <>
      <TextField label="Nama fasilitas" value={name} onChange={setName} placeholder="Contoh: Kolam Renang" maxLength={100} />
      <div className="date-pair">
        <TextField label="Kapasitas maksimal" type="number" value={cap} onChange={setCap} />
        <TextField label="Durasi slot (menit)" type="number" value={slot} onChange={setSlot} />
      </div>
      <div className="date-pair">
        <TextField label="Jam buka" type="time" value={open} onChange={setOpen} />
        <TextField label="Jam tutup" type="time" value={closeT} onChange={setCloseT} hint={closeT <= open ? 'Jam tutup harus setelah jam buka.' : undefined} />
      </div>
      <ToggleRow label="Fasilitas aktif" sub="Matikan saat fasilitas sedang perawatan" on={active} onChange={setActive} />
      <Section title="Simpan">
        <Actions>
          <button
            className="btn btn-primary"
            disabled={!valid}
            onClick={() => onSave({ id: fac?.id ?? `f-${Date.now()}`, name: name.trim(), max_capacity: Number(cap), open_time: open, close_time: closeT, slot_duration_minutes: Number(slot), is_active: active })}
          >
            {fac ? 'Simpan perubahan' : 'Tambah fasilitas'}
          </button>
        </Actions>
      </Section>
    </>
  )
}

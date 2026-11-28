import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, Cell, DataTable, KV, Kpis, PageHead, SearchBox, Section, SelectField, SidePanel, Tabs, Toast, Toolbar, fmtDate, match } from '@/components/AdminKit'
import { TODAY } from '@/data/mock'
import { aSlots, aVehicles, aVisitors, visitorStatusA, type AVehicle, type AVisitor } from '@/data/admin'

type View = 'visitors' | 'vehicles' | 'slots'
const vStatus: Record<AVehicle['status'], { label: string; tone: 'success' | 'neutral' | 'warning' }> = {
  active: { label: 'Aktif', tone: 'success' },
  inactive: { label: 'Nonaktif', tone: 'neutral' },
  pending: { label: 'Menunggu', tone: 'warning' },
}

export default function AdminVisitorsParking() {
  const [view, setView] = useState<View>('visitors')
  const [visitors] = useState<AVisitor[]>(aVisitors)
  const [vehicles, setVehicles] = useState<AVehicle[]>(aVehicles)
  const [q, setQ] = useState('')
  const [vFilter, setVFilter] = useState<'today' | 'all'>('today')
  const [selId, setSelId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  const slotOwner = (slotId: string) => vehicles.find((v) => v.slot_id === slotId && v.status === 'active')
  const visitorRows = useMemo(
    () => visitors.filter((v) => (vFilter === 'all' || v.valid_date === TODAY) && match(q, v.visitor_name, v.unit, v.host, v.pass_code, v.vehicle_number)),
    [visitors, vFilter, q],
  )
  const vehicleRows = useMemo(
    () => vehicles.filter((v) => match(q, v.plate_number, v.unit, v.owner, v.brand_model)).sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending')),
    [vehicles, q],
  )
  const selVisitor = view === 'visitors' ? visitors.find((v) => v.id === selId) ?? null : null
  const selVehicle = view === 'vehicles' ? vehicles.find((v) => v.id === selId) ?? null : null
  const selSlot = view === 'slots' ? aSlots.find((s) => s.id === selId) ?? null : null
  const occupied = aSlots.filter((s) => slotOwner(s.id)).length
  const pending = vehicles.filter((v) => v.status === 'pending').length
  const zones = [...new Set(aSlots.map((s) => s.zone))]

  return (
    <div className="adm">
      <PageHead title="Tamu & Parkir" desc="Izin tamu, kendaraan penghuni, dan slot parkir" />
      <Kpis
        items={[
          { label: 'Tamu di dalam', value: visitors.filter((v) => v.status === 'checked_in').length },
          { label: 'Tamu dijadwalkan hari ini', value: visitors.filter((v) => v.valid_date === TODAY && v.status === 'active').length },
          { label: 'Slot terisi', value: `${occupied}/${aSlots.length}`, sub: `${Math.round((occupied / aSlots.length) * 100)}% terpakai` },
          { label: 'Kendaraan menunggu', value: pending, tone: pending ? 'warning' : undefined, sub: 'Perlu disetujui' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <Tabs
        value={view}
        onChange={(v) => {
          setView(v)
          setSelId(null)
        }}
        items={[
          { value: 'visitors', label: 'Izin tamu', count: visitors.length },
          { value: 'vehicles', label: 'Kendaraan', count: vehicles.length },
          { value: 'slots', label: 'Slot parkir', count: aSlots.length },
        ]}
      />

      <AdminLayout panelOpen={!!selVisitor || !!selVehicle || !!selSlot}>
        <div className="adm-main">
          {view !== 'slots' && (
            <Toolbar>
              <SearchBox value={q} onChange={setQ} placeholder={view === 'visitors' ? 'Cari tamu, unit, PIN, atau plat' : 'Cari plat, unit, atau pemilik'} />
              {view === 'visitors' && (
                <Tabs
                  value={vFilter}
                  onChange={setVFilter}
                  items={[
                    { value: 'today', label: 'Hari ini' },
                    { value: 'all', label: 'Semua' },
                  ]}
                />
              )}
            </Toolbar>
          )}

          {view === 'visitors' && (
            <DataTable
              rows={visitorRows}
              selectedId={selId}
              onRow={(v) => setSelId(selId === v.id ? null : v.id)}
              emptyText="Tidak ada tamu"
              cols={[
                { label: 'Tamu', render: (v) => <Cell main={v.visitor_name} sub={v.visitor_phone} /> },
                { label: 'Tujuan', render: (v) => <Cell main={v.unit} sub={v.host} /> },
                { label: 'Tanggal', render: (v) => fmtDate(v.valid_date) },
                { label: 'Masuk / keluar', render: (v) => (v.check_in_time ? `${v.check_in_time}${v.check_out_time ? ` – ${v.check_out_time}` : ''}` : <span className="text-muted">-</span>) },
                { label: 'PIN', render: (v) => <span className="masked">{v.pass_code}</span> },
                { label: 'Status', render: (v) => <Badge tone={visitorStatusA[v.status].tone} pill>{visitorStatusA[v.status].label}</Badge> },
              ]}
              mobile={(v) => ({
                title: v.visitor_name,
                sub: `Ke ${v.unit} · ${fmtDate(v.valid_date)}`,
                end: <Badge tone={visitorStatusA[v.status].tone}>{visitorStatusA[v.status].label}</Badge>,
              })}
            />
          )}

          {view === 'vehicles' && (
            <DataTable
              rows={vehicleRows}
              selectedId={selId}
              onRow={(v) => setSelId(selId === v.id ? null : v.id)}
              cols={[
                { label: 'Plat', render: (v) => <Cell main={v.plate_number} sub={v.vehicle_type === 'car' ? 'Mobil' : 'Motor'} /> },
                { label: 'Kendaraan', render: (v) => v.brand_model },
                { label: 'Pemilik', render: (v) => <Cell main={v.owner} sub={v.unit} /> },
                { label: 'Slot', render: (v) => aSlots.find((s) => s.id === v.slot_id)?.slot_code ?? <span className="text-muted">-</span> },
                { label: 'Status', render: (v) => <Badge tone={vStatus[v.status].tone} pill>{vStatus[v.status].label}</Badge> },
              ]}
              mobile={(v) => ({
                title: `${v.plate_number} · ${v.brand_model}`,
                sub: `${v.unit} · ${aSlots.find((s) => s.id === v.slot_id)?.slot_code ?? 'Tanpa slot'}`,
                end: <Badge tone={vStatus[v.status].tone}>{vStatus[v.status].label}</Badge>,
              })}
            />
          )}

          {view === 'slots' &&
            zones.map((z) => (
              <section key={z} className="card">
                <div className="zone-label">
                  {z} · {aSlots.filter((s) => s.zone === z && slotOwner(s.id)).length}/{aSlots.filter((s) => s.zone === z).length} terisi
                </div>
                <div className="slot-map">
                  {aSlots
                    .filter((s) => s.zone === z)
                    .map((s) => {
                      const o = slotOwner(s.id)
                      return (
                        <button key={s.id} className={`pslot ${o ? 'taken' : ''} ${selId === s.id ? 'sel' : ''}`} onClick={() => setSelId(selId === s.id ? null : s.id)}>
                          <b>{s.slot_code}</b>
                          <span>{o ? o.unit : 'Kosong'}</span>
                        </button>
                      )
                    })}
                </div>
              </section>
            ))}
        </div>

        <SidePanel
          open={!!selVisitor || !!selVehicle || !!selSlot}
          onClose={close}
          title={selVisitor?.visitor_name ?? selVehicle?.plate_number ?? selSlot?.slot_code ?? ''}
          sub={selVisitor ? `Tamu ${selVisitor.unit}` : selVehicle ? selVehicle.brand_model : selSlot ? `${selSlot.zone} · ${selSlot.vehicle_type === 'car' ? 'Mobil' : 'Motor'}` : undefined}
        >
          {selVisitor && (
            <KV
              items={[
                ['Tuan rumah', `${selVisitor.host} · ${selVisitor.unit}`],
                ['Telepon', selVisitor.visitor_phone],
                ['Plat', selVisitor.vehicle_number || '-'],
                ['PIN', <span className="masked" key="p">{selVisitor.pass_code}</span>],
                ['Berlaku', fmtDate(selVisitor.valid_date)],
                ['Masuk', selVisitor.check_in_time ?? '-'],
                ['Keluar', selVisitor.check_out_time ?? '-'],
              ]}
            />
          )}
          {selVehicle && <VehicleDetail key={selVehicle.id} v={selVehicle} vehicles={vehicles} onSave={(v, msg) => { setVehicles((l) => l.map((x) => (x.id === v.id ? v : x))); setToast(msg) }} />}
          {selSlot &&
            (() => {
              const o = slotOwner(selSlot.id)
              return o ? (
                <KV items={[['Kendaraan', `${o.plate_number} · ${o.brand_model}`], ['Pemilik', `${o.owner} · ${o.unit}`]]} />
              ) : (
                <div className="text-sm text-muted">Slot kosong. Pilih kendaraan yang menunggu di tab Kendaraan untuk memakai slot ini.</div>
              )
            })()}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function VehicleDetail({ v, vehicles, onSave }: { v: AVehicle; vehicles: AVehicle[]; onSave: (v: AVehicle, msg: string) => void }) {
  const free = aSlots.filter((s) => s.vehicle_type === v.vehicle_type && !vehicles.some((x) => x.slot_id === s.id && x.id !== v.id && x.status === 'active'))
  const [slot, setSlot] = useState(v.slot_id ?? free[0]?.id ?? '')
  return (
    <>
      <div style={{ textAlign: 'center' }}>
        <span className="plate">{v.plate_number}</span>
      </div>
      <KV
        items={[
          ['Pemilik', `${v.owner} · ${v.unit}`],
          ['Jenis', v.vehicle_type === 'car' ? 'Mobil' : 'Motor'],
          ['Terdaftar', fmtDate(v.created_at)],
        ]}
      />
      {v.status === 'pending' && <div className="proof" style={{ height: 110 }}>Foto STNK dari penghuni</div>}
      <Section title="Slot parkir">
        {free.length === 0 ? (
          <div className="text-sm due-danger">Tidak ada slot {v.vehicle_type === 'car' ? 'mobil' : 'motor'} yang kosong.</div>
        ) : (
          <SelectField label="Slot" value={slot} onChange={setSlot} options={free.map((s) => ({ value: s.id, label: `${s.slot_code} · ${s.zone}` }))} />
        )}
        <Actions>
          {v.status === 'pending' ? (
            <>
              <button className="btn btn-primary" disabled={!slot} onClick={() => onSave({ ...v, status: 'active', slot_id: slot }, `${v.plate_number} disetujui di slot ${aSlots.find((s) => s.id === slot)?.slot_code}.`)}>
                Setujui
              </button>
              <button className="btn btn-danger" onClick={() => onSave({ ...v, status: 'inactive', slot_id: null }, `Pendaftaran ${v.plate_number} ditolak.`)}>
                Tolak
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-soft" disabled={!slot || slot === v.slot_id} onClick={() => onSave({ ...v, slot_id: slot }, `${v.plate_number} dipindah ke ${aSlots.find((s) => s.id === slot)?.slot_code}.`)}>
                Pindah slot
              </button>
              <button
                className="btn btn-ghost"
                onClick={() =>
                  onSave(
                    { ...v, status: v.status === 'active' ? 'inactive' : 'active', slot_id: v.status === 'active' ? null : slot },
                    v.status === 'active' ? `${v.plate_number} dinonaktifkan dan slotnya dikosongkan.` : `${v.plate_number} diaktifkan.`,
                  )
                }
              >
                {v.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </>
          )}
        </Actions>
      </Section>
    </>
  )
}

import { useCallback, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge } from '@/components/ui'
import {
  Actions,
  AdminLayout,
  Cell,
  DataTable,
  KV,
  Kpis,
  PageHead,
  SearchBox,
  Section,
  Segmented,
  SelectField,
  SidePanel,
  Tabs,
  TextField,
  Toast,
  Toolbar,
  fmtDate,
  match,
} from '@/components/AdminKit'
import { aCards, aInvoices, aUnits, aUsers, unitStatus, type AUnit } from '@/data/admin'
import { rupiah } from '@/components/ui'

type Filter = 'all' | AUnit['status']

export default function AdminUnits() {
  const [list, setList] = useState<AUnit[]>(aUnits)
  const [q, setQ] = useState('')
  const [tower, setTower] = useState('all')
  const [filter, setFilter] = useState<Filter>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const rows = useMemo(
    () =>
      list
        .filter((u) => (filter === 'all' || u.status === filter) && (tower === 'all' || u.tower_block === tower) && match(q, u.unit_number, u.resident))
        .sort((a, b) => a.unit_number.localeCompare(b.unit_number)),
    [list, filter, tower, q],
  )
  const sel = list.find((u) => u.id === selId) ?? null
  const count = (s: Filter) => (s === 'all' ? list.length : list.filter((u) => u.status === s).length)
  const occ = Math.round((count('occupied') / list.length) * 100)

  const open = (u: AUnit) => {
    setCreating(false)
    setSelId(selId === u.id ? null : u.id)
  }
  const save = (u: AUnit) => {
    setList((l) => (l.some((x) => x.id === u.id) ? l.map((x) => (x.id === u.id ? u : x)) : [u, ...l]))
    setToast(creating ? `Unit ${u.unit_number} ditambahkan.` : `Unit ${u.unit_number} diperbarui.`)
    setCreating(false)
    setSelId(u.id)
  }

  return (
    <div className="adm">
      <PageHead
        title="Unit"
        desc="Data unit, tower, lantai, dan status hunian"
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setSelId(null)
              setCreating(true)
            }}
          >
            <Icon name="plus" size={18} /> Tambah unit
          </button>
        }
      />
      <Kpis
        items={[
          { label: 'Total unit', value: list.length, sub: 'Tower A & B' },
          { label: 'Dihuni', value: count('occupied'), sub: `${occ}% tingkat hunian`, tone: 'success' },
          { label: 'Kosong', value: count('vacant') },
          { label: 'Renovasi', value: count('under_renovation'), tone: 'warning' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!sel || creating}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari nomor unit atau penghuni" />
            <Tabs
              value={tower}
              onChange={setTower}
              items={[
                { value: 'all', label: 'Semua tower' },
                { value: 'Tower A', label: 'Tower A' },
                { value: 'Tower B', label: 'Tower B' },
              ]}
            />
          </Toolbar>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={(['all', 'occupied', 'vacant', 'under_renovation'] as Filter[]).map((s) => ({ value: s, label: s === 'all' ? 'Semua' : unitStatus[s].label, count: count(s) }))}
          />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={open}
            cols={[
              { label: 'Unit', render: (u) => <Cell main={u.unit_number} sub={`${u.area_m2} m²`} /> },
              { label: 'Tower', render: (u) => u.tower_block },
              { label: 'Lantai', render: (u) => u.floor, num: true },
              { label: 'Penghuni', render: (u) => (u.resident ? <Cell main={u.resident} sub={u.resident_type === 'owner' ? 'Pemilik' : 'Penyewa'} /> : <span className="text-muted">-</span>) },
              { label: 'Status', render: (u) => <Badge tone={unitStatus[u.status].tone} pill>{unitStatus[u.status].label}</Badge> },
            ]}
            mobile={(u) => ({
              title: `Unit ${u.unit_number}`,
              sub: `${u.tower_block} · Lt. ${u.floor} · ${u.resident ?? 'Kosong'}`,
              end: <Badge tone={unitStatus[u.status].tone}>{unitStatus[u.status].label}</Badge>,
            })}
          />
        </div>

        <SidePanel
          open={!!sel || creating}
          onClose={close}
          title={creating ? 'Tambah unit' : `Unit ${sel?.unit_number ?? ''}`}
          sub={creating ? 'Isi data unit baru' : sel ? `${sel.tower_block} · lantai ${sel.floor}` : undefined}
        >
          <UnitForm key={creating ? 'new' : selId ?? ''} unit={creating ? null : sel} taken={list.map((u) => u.unit_number)} onSave={save} />
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function UnitForm({ unit, taken, onSave }: { unit: AUnit | null; taken: string[]; onSave: (u: AUnit) => void }) {
  const [num, setNum] = useState(unit?.unit_number ?? '')
  const [tower, setTower] = useState(unit?.tower_block ?? 'Tower A')
  const [floor, setFloor] = useState(String(unit?.floor ?? ''))
  const [area, setArea] = useState(String(unit?.area_m2 ?? ''))
  const [status, setStatus] = useState<AUnit['status']>(unit?.status ?? 'vacant')

  const dup = !unit && taken.includes(num.trim().toUpperCase())
  const valid = /^[A-Z]-\d{3,4}$/.test(num.trim().toUpperCase()) && !dup && Number(floor) > 0 && Number(area) > 0
  const residents = unit ? aUsers.filter((u) => u.unit === unit.unit_number) : []
  const cards = unit ? aCards.filter((c) => c.unit === unit.unit_number) : []
  const unpaid = unit ? aInvoices.filter((i) => i.unit === unit.unit_number && i.payment_status === 'unpaid') : []

  return (
    <>
      {unit && (
        <KV
          items={[
            ['Penghuni', unit.resident ?? '-'],
            ['Jenis', unit.resident_type === 'owner' ? 'Pemilik' : unit.resident_type === 'tenant' ? 'Penyewa' : '-'],
            ['Jumlah orang', unit.occupants || '-'],
            ['Kartu akses', `${cards.filter((c) => c.status === 'active').length} aktif`],
            ['Tagihan belum lunas', unpaid.length ? rupiah(unpaid.reduce((s, i) => s + i.total_amount, 0)) : 'Tidak ada'],
            ['Terdaftar', fmtDate(unit.created_at)],
          ]}
        />
      )}
      {residents.length > 0 && (
        <Section title="Akun penghuni">
          {residents.map((r) => (
            <div key={r.id} className="who">
              <span className="avatar sm">{r.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
              <div style={{ minWidth: 0 }}>
                <div className="row-title">{r.full_name}</div>
                <div className="row-sub">{r.email}</div>
              </div>
            </div>
          ))}
        </Section>
      )}
      <Section title={unit ? 'Ubah data' : 'Data unit'}>
        <TextField label="Nomor unit" value={num} onChange={setNum} placeholder="A-1205" maxLength={20} uppercase hint={dup ? 'Nomor unit sudah dipakai.' : undefined} />
        <SelectField
          label="Tower / blok"
          value={tower}
          onChange={setTower}
          options={[
            { value: 'Tower A', label: 'Tower A' },
            { value: 'Tower B', label: 'Tower B' },
          ]}
        />
        <div className="date-pair">
          <TextField label="Lantai" type="number" value={floor} onChange={setFloor} placeholder="12" />
          <TextField label="Luas (m²)" type="number" value={area} onChange={setArea} placeholder="85" />
        </div>
        <Segmented
          label="Status"
          value={status}
          onChange={setStatus}
          options={(Object.keys(unitStatus) as AUnit['status'][]).map((s) => ({ value: s, label: unitStatus[s].label }))}
        />
      </Section>
      <Actions>
        <button
          className="btn btn-primary"
          disabled={!valid}
          onClick={() =>
            onSave({
              id: unit?.id ?? `u-new-${Date.now()}`,
              unit_number: num.trim().toUpperCase(),
              tower_block: tower,
              floor: Number(floor),
              area_m2: Number(area),
              status,
              resident: unit?.resident ?? null,
              resident_type: unit?.resident_type ?? null,
              occupants: unit?.occupants ?? 0,
              created_at: unit?.created_at ?? '2026-11-28',
            })
          }
        >
          {unit ? 'Simpan perubahan' : 'Tambah unit'}
        </button>
      </Actions>
    </>
  )
}

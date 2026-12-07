import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, rupiah } from '@/components/ui'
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
  match,
} from '@/components/AdminKit'
import { aCards, aInvoices, aUnits, aUsers, towers, unitStatus, type AUnit } from '@/data/admin'
import { useApiUnits } from '@/lib/hooks'
import { createUnitApi, updateUnitApi, type ApiUnit } from '@/lib/api'

type Filter = 'all' | AUnit['status']

export default function AdminUnits() {
  const { data: apiUnits, reload } = useApiUnits()

  // Konversi ApiUnit → AUnit (format mock), fallback ke mock jika backend mati
  const apiList: AUnit[] | null = apiUnits && apiUnits.length > 0
    ? apiUnits.map((u: ApiUnit): AUnit => ({
        id: String(u.id),
        unit_number: u.unit_number,
        tower_block: u.tower_block,
        floor: u.floor,
        status: u.status as AUnit['status'],
        resident: null,
        resident_type: null,
      }))
    : null

  const [localList, setLocalList] = useState<AUnit[]>(aUnits)
  const list = apiList ?? localList

  useEffect(() => {
    if (apiUnits && apiUnits.length > 0) {
      setLocalList(apiUnits.map((u: ApiUnit): AUnit => ({
        id: String(u.id),
        unit_number: u.unit_number,
        tower_block: u.tower_block,
        floor: u.floor,
        status: u.status as AUnit['status'],
        resident: null,
        resident_type: null,
      })))
    }
  }, [apiUnits])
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
        .filter((u) => (filter === 'all' || u.status === filter) && (tower === 'all' || u.tower_block === tower) && match(q, u.unit_number, u.resident, u.tower_block))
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
  const save = async (u: AUnit) => {
    try {
      const isNew = !list.some((x) => x.id === u.id)
      if (isNew) {
        await createUnitApi({ unit_number: u.unit_number, tower_block: u.tower_block, floor: u.floor, status: u.status })
      } else {
        await updateUnitApi(Number(u.id), { unit_number: u.unit_number, tower_block: u.tower_block, floor: u.floor, status: u.status })
      }
      reload()
      setToast(creating ? `Unit ${u.unit_number} ditambahkan.` : `Unit ${u.unit_number} diperbarui.`)
    } catch {
      // fallback ke local state jika backend mati
      setLocalList((l) => (l.some((x) => x.id === u.id) ? l.map((x) => (x.id === u.id ? u : x)) : [u, ...l]))
      setToast(creating ? `Unit ${u.unit_number} ditambahkan.` : `Unit ${u.unit_number} diperbarui.`)
    }
    setCreating(false)
    setSelId(u.id)
  }

  return (
    <div className="adm">
      <PageHead
        title="Unit"
        desc="Data induk unit, blok tower B1–B3, lantai, dan status hunian"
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
          { label: 'Total unit (sampel)', value: list.length, sub: 'Tower B1, B2 & B3' },
          { label: 'Dihuni', value: count('occupied'), sub: `${occ}% tingkat hunian`, tone: 'success' },
          { label: 'Kosong', value: count('vacant') },
          { label: 'Blok tower', value: towers.length, sub: towers.join(' · ') },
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
                ...towers.map((t) => ({ value: t, label: `Tower ${t}` })),
              ]}
            />
          </Toolbar>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={(['all', 'occupied', 'vacant'] as Filter[]).map((s) => ({ value: s, label: s === 'all' ? 'Semua' : unitStatus[s].label, count: count(s) }))}
          />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={open}
            cols={[
              { label: 'Unit', render: (u) => <Cell main={u.unit_number} /> },
              { label: 'Tower', render: (u) => `Tower ${u.tower_block}` },
              { label: 'Lantai', render: (u) => u.floor, num: true },
              { label: 'Penghuni', render: (u) => (u.resident ? <Cell main={u.resident} sub={u.resident_type === 'owner' ? 'Pemilik' : 'Penyewa'} /> : <span className="text-muted">-</span>) },
              { label: 'Status', render: (u) => <Badge tone={unitStatus[u.status].tone} pill>{unitStatus[u.status].label}</Badge> },
            ]}
            mobile={(u) => ({
              title: `Unit ${u.unit_number}`,
              sub: `Tower ${u.tower_block} · Lt. ${u.floor} · ${u.resident ?? 'Kosong'}`,
              end: <Badge tone={unitStatus[u.status].tone}>{unitStatus[u.status].label}</Badge>,
            })}
          />
        </div>

        <SidePanel
          open={!!sel || creating}
          onClose={close}
          title={creating ? 'Tambah unit' : `Unit ${sel?.unit_number ?? ''}`}
          sub={creating ? 'Isi data induk unit baru' : sel ? `Tower ${sel.tower_block} · lantai ${sel.floor}` : undefined}
        >
          <UnitForm key={creating ? 'new' : selId ?? ''} unit={creating ? null : sel} taken={list.map((u) => u.unit_number)} onSave={(u) => void save(u)} />
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function UnitForm({ unit, taken, onSave }: { unit: AUnit | null; taken: string[]; onSave: (u: AUnit) => void }) {
  const [num, setNum] = useState(unit?.unit_number ?? '')
  const [tower, setTower] = useState(unit?.tower_block ?? 'B1')
  const [floor, setFloor] = useState(String(unit?.floor ?? ''))
  const [status, setStatus] = useState<AUnit['status']>(unit?.status ?? 'vacant')

  const normalized = num.trim().toUpperCase()
  const dup = !unit && taken.includes(normalized)
  const valid = /^[A-Z0-9-]{2,20}$/.test(normalized) && !dup && Number(floor) > 0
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
            ['Kartu akses RFID', `${cards.length} terdaftar`],
            ['Tagihan belum lunas', unpaid.length ? rupiah(unpaid.reduce((s, i) => s + i.total_amount, 0)) : 'Tidak ada'],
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
                <div className="row-sub">{r.phone_number}</div>
              </div>
            </div>
          ))}
        </Section>
      )}
      <Section title={unit ? 'Ubah data' : 'Data unit'}>
        <TextField label="Nomor unit" value={num} onChange={setNum} placeholder="B3-1205" maxLength={20} uppercase hint={dup ? 'Nomor unit sudah dipakai.' : undefined} />
        <div className="date-pair">
          <SelectField
            label="Tower / blok"
            value={tower}
            onChange={setTower}
            options={towers.map((t) => ({ value: t, label: `Tower ${t}` }))}
          />
          <TextField label="Lantai" type="number" value={floor} onChange={setFloor} placeholder="12" />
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
              unit_number: normalized,
              tower_block: tower,
              floor: Number(floor),
              status,
              resident: status === 'vacant' ? null : unit?.resident ?? null,
              resident_type: status === 'vacant' ? null : unit?.resident_type ?? null,
            })
          }
        >
          {unit ? 'Simpan perubahan' : 'Tambah unit'}
        </button>
      </Actions>
    </>
  )
}

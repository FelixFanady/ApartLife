import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, SummaryStrip, Tabs, TextField } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { towers } from '@/lib/constants'
import { createUnitApi, updateUnitApi, type ApiUnit } from '@/lib/api'
import { useApiUnits } from '@/lib/hooks'

type TowerFilter = 'all' | 'B1' | 'B2' | 'B3'

export default function Units() {
  const { data: apiUnits, status: loadStatus, reload } = useApiUnits()
  const { busy, toast, runWithLock } = useFeedback()
  const units = apiUnits ?? []

  const [tower, setTower] = useState<TowerFilter>('all')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)

  const [newNum, setNewNum] = useState('')
  const [newTower, setNewTower] = useState<'B1' | 'B2' | 'B3'>('B1')
  const [newFloor, setNewFloor] = useState('1')

  const close = useCallback(() => {
    setSelId(null)
    setAdding(false)
  }, [])

  const rows = useMemo(
    () =>
      units.filter(
        (u) =>
          (tower === 'all' || u.tower_block === tower) &&
          (q.trim() === '' || u.unit_number.toLowerCase().includes(q.trim().toLowerCase()) || u.tower_block.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [units, tower, q],
  )

  const sel = units.find((u) => u.id === selId) ?? null
  const occupied = units.filter((u) => u.status === 'occupied').length

  if (loadStatus === 'loading' && !apiUnits) return <SkeletonAdminTable cols={4} />

  const toggleStatus = async (u: ApiUnit) => {
    const next = u.status === 'occupied' ? 'vacant' : 'occupied'
    await runWithLock(async () => {
      try {
        await updateUnitApi(u.id, { status: next })
        reload()
        toast(`Status unit ${u.unit_number} diubah menjadi ${next === 'occupied' ? 'Dihuni' : 'Kosong'}.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal mengubah status unit.', 'error')
      }
    }, 'Memperbarui status unit...')
  }

  const createUnit = async () => {
    const floorNum = Number(newFloor)
    if (!newNum.trim() || !Number.isFinite(floorNum) || floorNum <= 0) return
    await runWithLock(async () => {
      try {
        await createUnitApi({
          unit_number: newNum.trim().toUpperCase(),
          tower_block: newTower,
          floor: floorNum,
          status: 'vacant',
        })
        reload()
        setNewNum('')
        setNewFloor('1')
        setAdding(false)
        toast(`Unit ${newNum.trim().toUpperCase()} berhasil ditambahkan.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menambahkan unit.', 'error')
      }
    }, 'Menyimpan unit baru...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Unit Hunian"
        desc="Kelola unit apartemen per tower dan lantai."
        action={
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setSelId(null)
              setAdding(true)
            }}
          >
            + Tambah unit
          </button>
        }
      />

      <SummaryStrip
        items={[
          { label: 'Total unit', value: units.length },
          { label: 'Dihuni', value: occupied },
          { label: 'Kosong', value: units.length - occupied },
        ]}
      />

      <AdminLayout panelOpen={!!sel || adding}>
        <div className="adm-main">
          <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Tabs
              value={tower}
              onChange={setTower}
              items={[
                { value: 'all', label: 'Semua tower', count: units.length },
                ...towers.map((t) => ({ value: t, label: `Tower ${t}`, count: units.filter((u) => u.tower_block === t).length })),
              ]}
            />
            <SearchBox value={q} onChange={setQ} placeholder="Cari nomor unit..." />
          </div>

          {rows.length === 0 ? (
            <EmptyState icon="building" title="Belum ada unit" text="Tambahkan unit baru untuk mulai mengelola." />
          ) : (
            <DataTable
              rows={rows}
              selectedId={selId}
              onRow={(u) => {
                setAdding(false)
                setSelId(selId === u.id ? null : u.id)
              }}
              cols={[
                { label: 'Unit', render: (u) => <b>{u.unit_number}</b> },
                { label: 'Tower', render: (u) => `Tower ${u.tower_block}` },
                { label: 'Lantai', render: (u) => `Lt. ${u.floor}` },
                {
                  label: 'Status',
                  render: (u) => <Badge tone={u.status === 'occupied' ? 'success' : 'neutral'}>{u.status === 'occupied' ? 'Dihuni' : 'Kosong'}</Badge>,
                },
              ]}
              mobile={(u) => ({
                title: <b>{u.unit_number}</b>,
                sub: `Tower ${u.tower_block} · Lt. ${u.floor}`,
                end: <Badge tone={u.status === 'occupied' ? 'success' : 'neutral'}>{u.status === 'occupied' ? 'Dihuni' : 'Kosong'}</Badge>,
              })}
            />
          )}
        </div>

        <SidePanel open={!!sel || adding} onClose={close} title={adding ? 'Tambah unit baru' : `Unit ${sel?.unit_number ?? ''}`}>
          {adding ? (
            <div className="stack">
              <TextField label="Nomor unit" value={newNum} onChange={setNewNum} placeholder="Contoh: B1-0901" />
              <div className="field">
                <span className="field-label">Tower</span>
                <Select
                  value={newTower}
                  onChange={(v) => setNewTower(v as 'B1' | 'B2' | 'B3')}
                  options={towers.map((t) => ({ value: t, label: `Tower ${t}` }))}
                />
              </div>
              <TextField label="Lantai" type="number" value={newFloor} onChange={setNewFloor} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !newNum.trim()} onClick={() => void createUnit()}>
                  {busy ? 'Menyimpan...' : 'Simpan unit'}
                </button>
              </Actions>
            </div>
          ) : sel ? (
            <div className="stack">
              <Section title="Informasi unit">
                <KV
                  items={[
                    ['ID', `#${sel.id}`],
                    ['Nomor Unit', sel.unit_number],
                    ['Tower', `Tower ${sel.tower_block}`],
                    ['Lantai', `Lantai ${sel.floor}`],
                    ['Status', <Badge key="s" tone={sel.status === 'occupied' ? 'success' : 'neutral'}>{sel.status === 'occupied' ? 'Dihuni' : 'Kosong'}</Badge>],
                  ]}
                />
              </Section>
              <Actions>
                <button className="btn btn-soft btn-block" disabled={busy} onClick={() => void toggleStatus(sel)}>
                  {busy ? 'Memperbarui...' : sel.status === 'occupied' ? 'Tandai Kosong' : 'Tandai Dihuni'}
                </button>
              </Actions>
            </div>
          ) : null}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

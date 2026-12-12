import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, PageHead, SearchBox, SidePanel, SummaryStrip, Tabs, TextField } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { Pagination, usePagination } from '@/components/Pagination'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { towers } from '@/lib/constants'
import { createUnitApi, deleteUnitApi, updateUnitApi, type ApiUnit } from '@/lib/api'
import { useApiInvoices, useApiProfiles, useApiUnits } from '@/lib/hooks'

type TowerFilter = 'all' | 'B1' | 'B2' | 'B3'

export default function Units() {
  const { data: apiUnits, status: loadStatus, reload } = useApiUnits()
  const { data: apiInvoices } = useApiInvoices()
  const { data: apiResidents } = useApiProfiles({ role: 'resident' })
  const { busy, toast, runWithLock, confirmDelete } = useFeedback()
  const units = apiUnits ?? []

  const [tower, setTower] = useState<TowerFilter>('all')
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'closed' | 'create' | 'edit'>('closed')
  const [editId, setEditId] = useState<number | null>(null)

  const [unitNumber, setUnitNumber] = useState('')
  const [towerBlock, setTowerBlock] = useState<'B1' | 'B2' | 'B3'>('B1')
  const [floor, setFloor] = useState('1')
  const [unitStatus, setUnitStatus] = useState<'occupied' | 'vacant'>('vacant')

  const close = useCallback(() => {
    setMode('closed')
    setEditId(null)
  }, [])

  const openCreate = () => {
    setEditId(null)
    setUnitNumber('')
    setTowerBlock('B1')
    setFloor('1')
    setUnitStatus('vacant')
    setMode('create')
  }

  const openEdit = (u: ApiUnit) => {
    setEditId(u.id)
    setUnitNumber(u.unit_number)
    setTowerBlock(u.tower_block as 'B1' | 'B2' | 'B3')
    setFloor(String(u.floor))
    setUnitStatus(u.status as 'occupied' | 'vacant')
    setMode('edit')
  }

  const rows = useMemo(
    () =>
      units.filter(
        (u) =>
          (tower === 'all' || u.tower_block === tower) &&
          (q.trim() === '' || u.unit_number.toLowerCase().includes(q.trim().toLowerCase()) || u.tower_block.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [units, tower, q],
  )

  const occupiedUnitIds = useMemo(() => {
    const ids = new Set<number>()
    for (const r of apiResidents ?? []) {
      if (r.unit_id != null) ids.add(r.unit_id)
    }
    return ids
  }, [apiResidents])

  const activeInvoiceUnitIds = useMemo(() => {
    const ids = new Set<number>()
    for (const inv of apiInvoices ?? []) {
      if (inv.payment_status === 'unpaid' || inv.payment_status === 'pending_verification') {
        ids.add(inv.unit_id)
      }
    }
    return ids
  }, [apiInvoices])

  const getDeleteBlockReason = useCallback(
    (u: ApiUnit): string | null => {
      if (u.status === 'occupied') return 'Unit masih berstatus dihuni dan tidak dapat dihapus.'
      if (occupiedUnitIds.has(u.id)) return 'Unit masih memiliki penghuni terdaftar dan tidak dapat dihapus.'
      if (activeInvoiceUnitIds.has(u.id)) return 'Unit masih memiliki tagihan aktif dan tidak dapat dihapus.'
      return null
    },
    [occupiedUnitIds, activeInvoiceUnitIds],
  )

  const occupied = units.filter((u) => u.status === 'occupied').length
  const pager = usePagination(rows, [tower, q])

  if (loadStatus === 'loading' && !apiUnits) return <SkeletonAdminTable cols={5} />

  const saveUnit = async () => {
    const floorNum = Number(floor)
    if (!unitNumber.trim() || !Number.isFinite(floorNum) || floorNum <= 0) return
    await runWithLock(async () => {
      try {
        if (mode === 'create') {
          await createUnitApi({
            unit_number: unitNumber.trim().toUpperCase(),
            tower_block: towerBlock,
            floor: floorNum,
            status: unitStatus,
          })
          toast(`Unit ${unitNumber.trim().toUpperCase()} berhasil ditambahkan.`, 'success')
        } else if (mode === 'edit' && editId !== null) {
          await updateUnitApi(editId, {
            unit_number: unitNumber.trim().toUpperCase(),
            tower_block: towerBlock,
            floor: floorNum,
            status: unitStatus,
          })
          toast(`Unit ${unitNumber.trim().toUpperCase()} berhasil diperbarui.`, 'success')
        }
        reload()
        close()
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyimpan data unit.', 'error')
      }
    }, 'Menyimpan data unit...')
  }

  const removeUnit = async (u: ApiUnit) => {
    const blockReason = getDeleteBlockReason(u)
    if (blockReason) {
      toast(blockReason, 'error')
      return
    }
    const ok = await confirmDelete({
      title: `Hapus unit ${u.unit_number}?`,
      item: `Unit ${u.unit_number} · Tower ${u.tower_block} · Lt. ${u.floor}`,
      message: 'Data tagihan, kartu RFID, dan catatan utilitas milik unit ini juga akan ikut terhapus.',
    })
    if (!ok) return
    await runWithLock(async () => {
      try {
        await deleteUnitApi(u.id)
        reload()
        if (editId === u.id) close()
        toast(`Unit ${u.unit_number} berhasil dihapus.`, 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menghapus unit.', 'error')
      }
    }, 'Menghapus unit...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Unit Hunian"
        desc="Kelola unit apartemen per tower dan lantai (Tambah, Edit, Hapus)."
        action={
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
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

      <AdminLayout panelOpen={mode !== 'closed'}>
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
              rows={pager.pagedItems}
              selectedId={editId}
              onRow={openEdit}
              cols={[
                { label: 'Unit', render: (u) => <b>{u.unit_number}</b> },
                { label: 'Tower', render: (u) => `Tower ${u.tower_block}` },
                { label: 'Lantai', render: (u) => `Lt. ${u.floor}` },
                {
                  label: 'Status',
                  render: (u) => <Badge tone={u.status === 'occupied' ? 'success' : 'neutral'}>{u.status === 'occupied' ? 'Dihuni' : 'Kosong'}</Badge>,
                },
                {
                  label: 'Aksi',
                  render: (u) => {
                    const blockReason = getDeleteBlockReason(u)
                    return (
                      <div className="row-flex" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => openEdit(u)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{
                            color: 'var(--danger)',
                            opacity: blockReason ? 0.45 : 1,
                            cursor: blockReason ? 'not-allowed' : undefined,
                          }}
                          disabled={busy || Boolean(blockReason)}
                          title={blockReason ?? undefined}
                          onClick={() => void removeUnit(u)}
                        >
                          Hapus
                        </button>
                      </div>
                    )
                  },
                },
              ]}
              mobile={(u) => ({
                title: <b>{u.unit_number}</b>,
                sub: `Tower ${u.tower_block} · Lt. ${u.floor}`,
                end: <Badge tone={u.status === 'occupied' ? 'success' : 'neutral'}>{u.status === 'occupied' ? 'Dihuni' : 'Kosong'}</Badge>,
              })}
            />
          )}
          <Pagination
            page={pager.page}
            pageSize={pager.pageSize}
            total={pager.total}
            onPageChange={pager.setPage}
            onPageSizeChange={pager.setPageSize}
          />
        </div>

        <SidePanel open={mode !== 'closed'} onClose={close} title={mode === 'create' ? 'Tambah unit baru' : `Edit unit ${unitNumber}`}>
          {mode !== 'closed' && (
            <div className="stack">
              <TextField label="Nomor unit" value={unitNumber} onChange={setUnitNumber} placeholder="Contoh: B1-0901" />
              <div className="field">
                <span className="field-label">Tower</span>
                <Select
                  value={towerBlock}
                  onChange={(v) => setTowerBlock(v as 'B1' | 'B2' | 'B3')}
                  options={towers.map((t) => ({ value: t, label: `Tower ${t}` }))}
                />
              </div>
              <TextField label="Lantai" type="number" value={floor} onChange={setFloor} />
              <div className="field">
                <span className="field-label">Status</span>
                <Select
                  value={unitStatus}
                  onChange={(v) => setUnitStatus(v as 'occupied' | 'vacant')}
                  options={[
                    { value: 'vacant', label: 'Kosong' },
                    { value: 'occupied', label: 'Dihuni' },
                  ]}
                />
              </div>
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !unitNumber.trim()} onClick={() => void saveUnit()}>
                  {busy ? 'Menyimpan...' : mode === 'create' ? 'Simpan unit' : 'Simpan perubahan'}
                </button>
                {mode === 'edit' && editId !== null && (() => {
                  const target = units.find((u) => u.id === editId)
                  const blockReason = target ? getDeleteBlockReason(target) : null
                  return (
                    <>
                      <button
                        className="btn btn-ghost btn-block"
                        style={{
                          color: 'var(--danger)',
                          opacity: blockReason ? 0.45 : 1,
                          cursor: blockReason ? 'not-allowed' : undefined,
                        }}
                        disabled={busy || Boolean(blockReason)}
                        title={blockReason ?? undefined}
                        onClick={() => {
                          if (target) void removeUnit(target)
                        }}
                      >
                        Hapus unit
                      </button>
                      {blockReason && (
                        <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
                          {blockReason}
                        </span>
                      )}
                    </>
                  )
                })()}
              </Actions>
            </div>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

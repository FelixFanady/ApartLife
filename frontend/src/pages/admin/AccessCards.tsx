import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, PageHead, SearchBox, SidePanel, SummaryStrip, Tabs, TextField } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { Pagination, usePagination } from '@/components/Pagination'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { towers } from '@/lib/constants'
import { createAccessCardApi, deleteAccessCardApi, updateAccessCardApi, type ApiAccessCard } from '@/lib/api'
import { useApiAccessCards, useApiUnits } from '@/lib/hooks'

type TowerFilter = 'all' | 'B1' | 'B2' | 'B3'

export default function AdminAccessCards() {
  const { data: apiCards, status: loadStatus, reload } = useApiAccessCards()
  const { data: apiUnits } = useApiUnits()
  const { busy, toast, runWithLock, confirmDelete } = useFeedback()

  const cards = apiCards ?? []
  const units = apiUnits ?? []
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units])

  const [tower, setTower] = useState<TowerFilter>('all')
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'closed' | 'create' | 'edit'>('closed')
  const [editId, setEditId] = useState<string | null>(null)

  const [unitId, setUnitId] = useState('')
  const [rfid, setRfid] = useState('')
  const [holder, setHolder] = useState('')
  const [floor, setFloor] = useState('1')

  const close = useCallback(() => {
    setMode('closed')
    setEditId(null)
  }, [])

  const openCreate = () => {
    setEditId(null)
    setUnitId('')
    setRfid('')
    setHolder('')
    setFloor('1')
    setMode('create')
  }

  const openEdit = (c: ApiAccessCard) => {
    setEditId(c.id)
    setUnitId(String(c.unit_id))
    setRfid(c.rfid_uid)
    setHolder(c.holder_name)
    setFloor(String(c.authorized_floor))
    setMode('edit')
  }

  const rows = useMemo(
    () =>
      cards.filter((c) => {
        const u = unitMap.get(c.unit_id)
        const towerOk = tower === 'all' || u?.tower_block === tower
        const qOk =
          q.trim() === '' ||
          c.holder_name.toLowerCase().includes(q.trim().toLowerCase()) ||
          c.rfid_uid.toLowerCase().includes(q.trim().toLowerCase()) ||
          (u?.unit_number ?? '').toLowerCase().includes(q.trim().toLowerCase())
        return towerOk && qOk
      }),
    [cards, unitMap, tower, q],
  )
  const pager = usePagination(rows, [tower, q])

  if (loadStatus === 'loading' && !apiCards) return <SkeletonAdminTable cols={5} />

  const saveCard = async () => {
    if (!unitId || !rfid.trim() || !holder.trim()) return
    await runWithLock(async () => {
      try {
        if (mode === 'create') {
          await createAccessCardApi({
            unit_id: Number(unitId),
            rfid_uid: rfid.trim().toUpperCase(),
            holder_name: holder.trim(),
            authorized_floor: Number(floor) || 1,
          })
          toast('Kartu akses RFID berhasil didaftarkan.', 'success')
        } else if (mode === 'edit' && editId) {
          await updateAccessCardApi(editId, {
            unit_id: Number(unitId),
            rfid_uid: rfid.trim().toUpperCase(),
            holder_name: holder.trim(),
            authorized_floor: Number(floor) || 1,
          })
          toast('Kartu akses RFID berhasil diperbarui.', 'success')
        }
        reload()
        close()
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyimpan kartu RFID.', 'error')
      }
    }, 'Menyimpan kartu RFID...')
  }

  const removeCard = async (c: ApiAccessCard) => {
    const ok = await confirmDelete({
      title: `Hapus kartu akses RFID?`,
      item: `${c.holder_name} · UID ${c.rfid_uid}`,
      message: 'Kartu akses ini akan dinonaktifkan dan dihapus permanen.',
    })
    if (!ok) return
    await runWithLock(async () => {
      try {
        await deleteAccessCardApi(c.id)
        reload()
        if (editId === c.id) close()
        toast('Kartu akses RFID berhasil dihapus.', 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menghapus kartu RFID.', 'error')
      }
    }, 'Menghapus kartu RFID...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Kartu Akses RFID"
        desc="Kelola kartu akses penghuni per unit dan lantai (Tambah, Edit, Hapus)."
        action={
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
            + Tambah kartu
          </button>
        }
      />

      <SummaryStrip
        items={[
          { label: 'Total kartu', value: cards.length },
          { label: 'Unit terdaftar', value: new Set(cards.map((c) => c.unit_id)).size },
        ]}
      />

      <AdminLayout panelOpen={mode !== 'closed'}>
        <div className="adm-main">
          <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Tabs
              value={tower}
              onChange={setTower}
              items={[
                { value: 'all', label: 'Semua', count: cards.length },
                ...towers.map((t) => ({
                  value: t,
                  label: `Tower ${t}`,
                  count: cards.filter((c) => unitMap.get(c.unit_id)?.tower_block === t).length,
                })),
              ]}
            />
            <SearchBox value={q} onChange={setQ} placeholder="Cari pemegang, UID, atau unit..." />
          </div>

          {rows.length === 0 ? (
            <EmptyState icon="card" title="Belum ada kartu RFID" text="Tambahkan kartu akses baru." />
          ) : (
            <DataTable
              rows={pager.pagedItems}
              selectedId={editId}
              onRow={openEdit}
              cols={[
                { label: 'Pemegang', render: (c) => <b>{c.holder_name}</b> },
                { label: 'Unit', render: (c) => unitMap.get(c.unit_id)?.unit_number ?? `#${c.unit_id}` },
                { label: 'UID RFID', render: (c) => <span className="mono">{c.rfid_uid}</span> },
                { label: 'Lantai', render: (c) => <Badge tone="success">Lt. {c.authorized_floor}</Badge> },
                {
                  label: 'Aksi',
                  render: (c) => (
                    <div className="row-flex" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => openEdit(c)}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void removeCard(c)}>
                        Hapus
                      </button>
                    </div>
                  ),
                },
              ]}
              mobile={(c) => ({
                title: <b>{c.holder_name}</b>,
                sub: `${unitMap.get(c.unit_id)?.unit_number ?? `#${c.unit_id}`} · ${c.rfid_uid}`,
                end: <Badge tone="success">Lt. {c.authorized_floor}</Badge>,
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

        <SidePanel open={mode !== 'closed'} onClose={close} title={mode === 'create' ? 'Tambah kartu RFID' : `Edit kartu ${rfid}`}>
          {mode !== 'closed' && (
            <div className="stack">
              <div className="field">
                <span className="field-label">Unit</span>
                <Select
                  value={unitId}
                  onChange={(val) => {
                    setUnitId(val)
                    const u = unitMap.get(Number(val))
                    if (u) setFloor(String(u.floor))
                  }}
                  placeholder="Pilih unit..."
                  options={units.map((u) => ({ value: String(u.id), label: `${u.unit_number} (Tower ${u.tower_block})` }))}
                />
              </div>
              <TextField label="UID RFID" value={rfid} onChange={setRfid} placeholder="Contoh: 27E011B7" />
              <TextField label="Nama pemegang" value={holder} onChange={setHolder} placeholder="Nama penghuni" />
              <TextField label="Lantai akses" type="number" value={floor} onChange={setFloor} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !unitId || !rfid.trim() || !holder.trim()} onClick={() => void saveCard()}>
                  {busy ? 'Menyimpan...' : mode === 'create' ? 'Simpan kartu' : 'Simpan perubahan'}
                </button>
                {mode === 'edit' && editId && (
                  <button
                    className="btn btn-ghost btn-block"
                    style={{ color: 'var(--danger)' }}
                    disabled={busy}
                    onClick={() => {
                      const target = cards.find((c) => c.id === editId)
                      if (target) void removeCard(target)
                    }}
                  >
                    Hapus kartu
                  </button>
                )}
              </Actions>
            </div>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

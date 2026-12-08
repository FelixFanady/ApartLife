import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, SummaryStrip, Tabs, TextField } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { towers } from '@/lib/constants'
import { createAccessCardApi, deleteAccessCardApi } from '@/lib/api'
import { useApiAccessCards, useApiUnits } from '@/lib/hooks'

type TowerFilter = 'all' | 'B1' | 'B2' | 'B3'

export default function AdminAccessCards() {
  const { data: apiCards, status: loadStatus, reload } = useApiAccessCards()
  const { data: apiUnits } = useApiUnits()
  const { busy, toast, runWithLock } = useFeedback()

  const cards = apiCards ?? []
  const units = apiUnits ?? []
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units])

  const [tower, setTower] = useState<TowerFilter>('all')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const [unitId, setUnitId] = useState('')
  const [rfid, setRfid] = useState('')
  const [holder, setHolder] = useState('')
  const [floor, setFloor] = useState('1')

  const close = useCallback(() => {
    setSelId(null)
    setAdding(false)
  }, [])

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

  const sel = cards.find((c) => c.id === selId) ?? null

  if (loadStatus === 'loading' && !apiCards) return <SkeletonAdminTable cols={4} />

  const createCard = async () => {
    if (!unitId || !rfid.trim() || !holder.trim()) return
    await runWithLock(async () => {
      try {
        await createAccessCardApi({
          unit_id: Number(unitId),
          rfid_uid: rfid.trim().toUpperCase(),
          holder_name: holder.trim(),
          authorized_floor: Number(floor) || 1,
        })
        reload()
        setRfid('')
        setHolder('')
        setAdding(false)
        toast('Kartu akses RFID berhasil didaftarkan.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal mendaftarkan kartu RFID.', 'error')
      }
    }, 'Mendaftarkan kartu...')
  }

  const removeCard = async (id: string) => {
    await runWithLock(async () => {
      try {
        await deleteAccessCardApi(id)
        reload()
        setSelId(null)
        toast('Kartu akses RFID dihapus.', 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menghapus kartu RFID.', 'error')
      }
    }, 'Menghapus kartu...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Kartu Akses RFID"
        desc="Kelola kartu akses penghuni per unit dan lantai."
        action={
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setSelId(null)
              setAdding(true)
            }}
          >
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

      <AdminLayout panelOpen={!!sel || adding}>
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
              rows={rows}
              selectedId={selId}
              onRow={(c) => {
                setAdding(false)
                setSelId(selId === c.id ? null : c.id)
              }}
              cols={[
                { label: 'Pemegang', render: (c) => <b>{c.holder_name}</b> },
                { label: 'Unit', render: (c) => unitMap.get(c.unit_id)?.unit_number ?? `#${c.unit_id}` },
                { label: 'UID RFID', render: (c) => <span className="mono">{c.rfid_uid}</span> },
                { label: 'Lantai', render: (c) => <Badge tone="success">Lt. {c.authorized_floor}</Badge> },
              ]}
              mobile={(c) => ({
                title: <b>{c.holder_name}</b>,
                sub: `${unitMap.get(c.unit_id)?.unit_number ?? `#${c.unit_id}`} · ${c.rfid_uid}`,
                end: <Badge tone="success">Lt. {c.authorized_floor}</Badge>,
              })}
            />
          )}
        </div>

        <SidePanel open={!!sel || adding} onClose={close} title={adding ? 'Tambah kartu RFID' : sel?.holder_name ?? ''}>
          {adding ? (
            <div className="stack">
              <label className="field">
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
              </label>
              <TextField label="UID RFID" value={rfid} onChange={setRfid} placeholder="Contoh: 27E011B7" />
              <TextField label="Nama pemegang" value={holder} onChange={setHolder} placeholder="Nama penghuni" />
              <TextField label="Lantai akses" type="number" value={floor} onChange={setFloor} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !unitId || !rfid.trim() || !holder.trim()} onClick={() => void createCard()}>
                  {busy ? 'Menyimpan...' : 'Simpan kartu'}
                </button>
              </Actions>
            </div>
          ) : sel ? (
            <div className="stack">
              <Section title="Detail kartu">
                <KV
                  items={[
                    ['ID', sel.id],
                    ['Pemegang', sel.holder_name],
                    ['Unit', unitMap.get(sel.unit_id)?.unit_number ?? `#${sel.unit_id}`],
                    ['UID RFID', <span key="u" className="mono">{sel.rfid_uid}</span>],
                    ['Lantai', `Lantai ${sel.authorized_floor}`],
                  ]}
                />
              </Section>
              <Actions>
                <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void removeCard(sel.id)}>
                  {busy ? 'Menghapus...' : 'Hapus kartu'}
                </button>
              </Actions>
            </div>
          ) : null}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

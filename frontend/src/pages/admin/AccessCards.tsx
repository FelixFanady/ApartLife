import { useCallback, useEffect, useMemo, useState } from 'react'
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
  SelectField,
  SidePanel,
  Tabs,
  TextField,
  Toast,
  Toolbar,
  match,
} from '@/components/AdminKit'
import { aCards, aUnits, towers, type ACard } from '@/data/admin'
import { useApiAccessCards } from '@/lib/hooks'
import { createAccessCardApi, updateAccessCardApi, deleteAccessCardApi, type ApiAccessCard } from '@/lib/api'

const mask = (uid: string) => (uid.length >= 8 ? `${uid.slice(0, 4)} •••• ${uid.slice(-2)}` : uid)

export default function AdminAccessCards() {
  const { data: apiCards, reload } = useApiAccessCards()

  const apiList: ACard[] | null = apiCards && apiCards.length > 0
    ? apiCards.map((c: ApiAccessCard): ACard => ({
        id: c.id,
        unit: String(c.unit_id),
        tower_block: aUnits.find((u) => u.unit_number === String(c.unit_id))?.tower_block ?? 'B1',
        rfid_uid: c.rfid_uid,
        holder_name: c.holder_name,
        authorized_floor: c.authorized_floor,
      }))
    : null

  const [localCards, setLocalCards] = useState<ACard[]>(aCards)
  const cards = apiList ?? localCards

  useEffect(() => {
    if (apiCards && apiCards.length > 0) {
      setLocalCards(apiCards.map((c: ApiAccessCard): ACard => ({
        id: c.id,
        unit: String(c.unit_id),
        tower_block: 'B1',
        rfid_uid: c.rfid_uid,
        holder_name: c.holder_name,
        authorized_floor: c.authorized_floor,
      })))
    }
  }, [apiCards])
  const [q, setQ] = useState('')
  const [tower, setTower] = useState('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const cardRows = useMemo(
    () =>
      cards
        .filter((c) => (tower === 'all' || c.tower_block === tower) && match(q, c.unit, c.holder_name, c.rfid_uid, c.tower_block))
        .sort((a, b) => a.unit.localeCompare(b.unit)),
    [cards, tower, q],
  )

  const selCard = cards.find((c) => c.id === selId) ?? null
  const uniqueUnits = new Set(cards.map((c) => c.unit)).size

  const saveCard = async (c: ACard, msg: string) => {
    try {
      const isNew = !cards.some((x) => x.id === c.id)
      const unitNum = Number(c.unit) || aUnits.find((u) => u.unit_number === c.unit)?.id ? Number(c.unit) : 1
      if (isNew) {
        await createAccessCardApi({ unit_id: unitNum, rfid_uid: c.rfid_uid, holder_name: c.holder_name, authorized_floor: c.authorized_floor })
      } else {
        await updateAccessCardApi(c.id, { rfid_uid: c.rfid_uid, holder_name: c.holder_name, authorized_floor: c.authorized_floor })
      }
      reload()
    } catch {
      setLocalCards((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [c, ...l]))
    }
    setToast(msg)
    setCreating(false)
    setSelId(c.id)
  }

  const removeCard = async (id: string) => {
    const target = cards.find((x) => x.id === id)
    try {
      await deleteAccessCardApi(id)
      reload()
    } catch {
      setLocalCards((l) => l.filter((x) => x.id !== id))
    }
    setSelId(null)
    if (target) setToast(`Kartu RFID ${target.rfid_uid} (${target.holder_name}) dihapus.`)
  }

  return (
    <div className="adm">
      <PageHead
        title="Kartu Akses"
        desc="Inventaris kartu akses RFID unit dan batas otorisasi lantai"
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setSelId(null)
              setCreating(true)
            }}
          >
            <Icon name="plus" size={18} /> Terbitkan kartu
          </button>
        }
      />
      <Kpis
        items={[
          { label: 'Total kartu RFID', value: cards.length, tone: 'success' },
          { label: 'Unit terdaftar', value: uniqueUnits },
          { label: 'Tower B1 & B2', value: cards.filter((c) => c.tower_block === 'B1' || c.tower_block === 'B2').length },
          { label: 'Tower B3', value: cards.filter((c) => c.tower_block === 'B3').length },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!selCard || creating}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari unit, pemegang kartu, atau UID RFID" />
            <Tabs
              value={tower}
              onChange={setTower}
              items={[
                { value: 'all', label: 'Semua tower' },
                ...towers.map((t) => ({ value: t, label: `Tower ${t}` })),
              ]}
            />
          </Toolbar>

          <DataTable
            rows={cardRows}
            selectedId={selId}
            onRow={(c) => {
              setCreating(false)
              setSelId(selId === c.id ? null : c.id)
            }}
            cols={[
              { label: 'UID RFID', render: (c) => <span className="masked">{mask(c.rfid_uid)}</span> },
              { label: 'Pemegang kartu', render: (c) => <Cell main={c.holder_name} /> },
              { label: 'Unit', render: (c) => <Cell main={c.unit} sub={`Tower ${c.tower_block}`} /> },
              { label: 'Otorisasi lantai', render: (c) => `Lantai ${c.authorized_floor}`, num: true },
              { label: 'Status', render: () => <Badge tone="success" pill>Aktif</Badge> },
            ]}
            mobile={(c) => ({
              title: c.holder_name,
              sub: `${c.unit} · Lt. ${c.authorized_floor} · ${mask(c.rfid_uid)}`,
              end: <Badge tone="success">Aktif</Badge>,
            })}
          />
        </div>

        <SidePanel
          open={!!selCard || creating}
          onClose={close}
          title={creating ? 'Terbitkan kartu RFID' : selCard?.holder_name ?? ''}
          sub={creating ? 'Tempelkan kartu ke pembaca RFID untuk membaca UID' : selCard ? `${selCard.unit} · Tower ${selCard.tower_block}` : undefined}
        >
          {(creating || selCard) && (
            <CardForm
              key={creating ? 'new' : selId ?? ''}
              card={creating ? null : selCard}
              takenUids={cards.map((c) => c.rfid_uid)}
              onSave={(c, msg) => void saveCard(c, msg)}
              onDelete={(id) => void removeCard(id)}
            />
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function CardForm({
  card,
  takenUids,
  onSave,
  onDelete,
}: {
  card: ACard | null
  takenUids: string[]
  onSave: (c: ACard, msg: string) => void
  onDelete: (id: string) => void
}) {
  const [unit, setUnit] = useState(card?.unit ?? aUnits[0].unit_number)
  const [uid, setUid] = useState(card?.rfid_uid ?? '')
  const [holder, setHolder] = useState(card?.holder_name ?? '')
  const [floor, setFloor] = useState(String(card?.authorized_floor ?? aUnits[0].floor))

  const cleanUid = uid.trim().toUpperCase()
  const dupUid = cleanUid !== card?.rfid_uid && takenUids.includes(cleanUid)
  const valid = /^[0-9A-F]{6,20}$/.test(cleanUid) && !dupUid && holder.trim().length >= 3 && Number(floor) > 0
  const selectedUnit = aUnits.find((u) => u.unit_number === unit)

  const base = (): ACard => ({
    id: card?.id ?? `card-${Date.now()}`,
    unit,
    tower_block: selectedUnit?.tower_block ?? card?.tower_block ?? 'B1',
    rfid_uid: cleanUid,
    holder_name: holder.trim(),
    authorized_floor: Number(floor),
  })

  return (
    <>
      {card && (
        <KV
          items={[
            ['UID RFID', <span className="masked" key="uid">{card.rfid_uid}</span>],
            ['Unit', `${card.unit} (Tower ${card.tower_block})`],
            ['Otorisasi lantai', `Lantai ${card.authorized_floor}`],
          ]}
        />
      )}
      <Section title={card ? 'Ubah kartu akses' : 'Data kartu akses'}>
        <SelectField
          label="Unit"
          value={unit}
          onChange={(v) => {
            setUnit(v)
            const u = aUnits.find((x) => x.unit_number === v)
            if (u) setFloor(String(u.floor))
          }}
          options={[...aUnits].sort((a, b) => a.unit_number.localeCompare(b.unit_number)).map((u) => ({ value: u.unit_number, label: `${u.unit_number} · Tower ${u.tower_block}` }))}
        />
        <TextField
          label="UID RFID"
          icon="card"
          value={uid}
          onChange={setUid}
          placeholder="27E011B7"
          uppercase
          maxLength={20}
          hint={dupUid ? 'UID RFID sudah terdaftar pada kartu lain.' : '6–20 karakter heksadesimal (0–9, A–F).'}
        />
        <TextField label="Nama pemegang" icon="user" value={holder} onChange={setHolder} maxLength={100} />
        <TextField label="Otorisasi lantai" type="number" value={floor} onChange={setFloor} />
      </Section>
      <Actions>
        <button className="btn btn-primary" disabled={!valid} onClick={() => onSave(base(), card ? 'Kartu RFID diperbarui.' : `Kartu untuk ${holder.trim()} diterbitkan.`)}>
          {card ? 'Simpan perubahan' : 'Terbitkan kartu'}
        </button>
        {card && (
          <button className="btn btn-danger" onClick={() => onDelete(card.id)}>
            Hapus kartu
          </button>
        )}
      </Actions>
    </>
  )
}

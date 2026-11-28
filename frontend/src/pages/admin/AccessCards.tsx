import { useCallback, useMemo, useState } from 'react'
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
  SelectField,
  SidePanel,
  Tabs,
  TextArea,
  TextField,
  Toast,
  ToggleRow,
  Toolbar,
  fmtDate,
  match,
} from '@/components/AdminKit'
import { aCardReqs, aCards, aUnits, cardReqFee, cardReqStatus, cardReqType, cardStatus, type ACard, type ACardReq } from '@/data/admin'

type View = 'cards' | 'requests'
const mask = (uid: string) => `${uid.slice(0, 4)} •••• ${uid.slice(-4)}`

export default function AdminAccessCards() {
  const [view, setView] = useState<View>('cards')
  const [cards, setCards] = useState<ACard[]>(aCards)
  const [reqs, setReqs] = useState<ACardReq[]>(aCardReqs)
  const [q, setQ] = useState('')
  const [cardFilter, setCardFilter] = useState<'all' | ACard['status']>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const cardRows = useMemo(
    () => cards.filter((c) => (cardFilter === 'all' || c.status === cardFilter) && match(q, c.unit, c.holder_name, c.rfid_uid, c.card_label)),
    [cards, cardFilter, q],
  )
  const reqRows = useMemo(() => reqs.filter((r) => match(q, r.unit, r.requested_by, r.holder_name)), [reqs, q])
  const selCard = view === 'cards' ? cards.find((c) => c.id === selId) ?? null : null
  const selReq = view === 'requests' ? reqs.find((r) => r.id === selId) ?? null : null
  const pending = reqs.filter((r) => r.status === 'pending').length

  const switchView = (v: View) => {
    setView(v)
    close()
  }
  const saveCard = (c: ACard, msg: string) => {
    setCards((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [c, ...l]))
    setToast(msg)
    setCreating(false)
    setSelId(c.id)
  }
  const updateReq = (r: ACardReq, msg: string) => {
    setReqs((l) => l.map((x) => (x.id === r.id ? r : x)))
    setToast(msg)
  }

  return (
    <div className="adm">
      <PageHead
        title="Kartu Akses"
        desc="Kartu RFID untuk lift, gerbang, dan fasilitas"
        action={
          view === 'cards' && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setSelId(null)
                setCreating(true)
              }}
            >
              <Icon name="plus" size={18} /> Daftarkan kartu
            </button>
          )
        }
      />
      <Kpis
        items={[
          { label: 'Kartu aktif', value: cards.filter((c) => c.status === 'active').length },
          { label: 'Diblokir', value: cards.filter((c) => c.status === 'blocked').length, tone: 'danger' },
          { label: 'Dilaporkan hilang', value: cards.filter((c) => c.status === 'lost').length, tone: 'warning' },
          { label: 'Pengajuan menunggu', value: pending, tone: pending ? 'warning' : undefined },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <Tabs
        value={view}
        onChange={switchView}
        items={[
          { value: 'cards', label: 'Daftar kartu', count: cards.length },
          { value: 'requests', label: 'Pengajuan kartu', count: pending },
        ]}
      />

      <AdminLayout panelOpen={!!selCard || !!selReq || creating}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder={view === 'cards' ? 'Cari unit, pemegang, atau UID' : 'Cari unit atau pemohon'} />
            {view === 'cards' && (
              <Tabs
                value={cardFilter}
                onChange={setCardFilter}
                items={(['all', 'active', 'blocked', 'lost', 'deactivated'] as const).map((s) => ({ value: s, label: s === 'all' ? 'Semua' : cardStatus[s].label }))}
              />
            )}
          </Toolbar>

          {view === 'cards' ? (
            <DataTable
              rows={cardRows}
              selectedId={selId}
              onRow={(c) => {
                setCreating(false)
                setSelId(selId === c.id ? null : c.id)
              }}
              cols={[
                { label: 'UID RFID', render: (c) => <span className="masked">{mask(c.rfid_uid)}</span> },
                { label: 'Pemegang', render: (c) => <Cell main={c.holder_name} sub={c.card_label} /> },
                { label: 'Unit', render: (c) => c.unit },
                { label: 'Lantai', render: (c) => c.authorized_floor, num: true },
                { label: 'Fasilitas', render: (c) => (c.has_facility_access ? 'Ya' : 'Tidak') },
                { label: 'Status', render: (c) => <Badge tone={cardStatus[c.status].tone} pill>{cardStatus[c.status].label}</Badge> },
              ]}
              mobile={(c) => ({
                title: `${c.holder_name} · ${c.card_label}`,
                sub: `${c.unit} · ${mask(c.rfid_uid)}`,
                end: <Badge tone={cardStatus[c.status].tone}>{cardStatus[c.status].label}</Badge>,
              })}
            />
          ) : (
            <DataTable
              rows={reqRows}
              selectedId={selId}
              onRow={(r) => setSelId(selId === r.id ? null : r.id)}
              cols={[
                { label: 'Tanggal', render: (r) => fmtDate(r.created_at) },
                { label: 'Pemohon', render: (r) => <Cell main={r.requested_by} sub={r.unit} /> },
                { label: 'Jenis', render: (r) => cardReqType[r.request_type] },
                { label: 'Untuk', render: (r) => r.holder_name },
                { label: 'Biaya', render: (r) => rupiah(r.fee_amount), num: true },
                { label: 'Status', render: (r) => <Badge tone={cardReqStatus[r.status].tone} pill>{cardReqStatus[r.status].label}</Badge> },
              ]}
              mobile={(r) => ({
                title: `${cardReqType[r.request_type]} · ${r.unit}`,
                sub: `${r.requested_by} · ${fmtDate(r.created_at)}`,
                end: <Badge tone={cardReqStatus[r.status].tone}>{cardReqStatus[r.status].label}</Badge>,
              })}
            />
          )}
        </div>

        <SidePanel
          open={!!selCard || !!selReq || creating}
          onClose={close}
          title={creating ? 'Daftarkan kartu' : selCard ? selCard.holder_name : selReq ? cardReqType[selReq.request_type] : ''}
          sub={creating ? 'Tempelkan kartu ke pembaca RFID untuk membaca UID' : selCard ? `${selCard.card_label} · ${selCard.unit}` : selReq ? `${selReq.unit} · ${fmtDate(selReq.created_at)}` : undefined}
        >
          {(creating || selCard) && <CardForm key={creating ? 'new' : selId ?? ''} card={creating ? null : selCard} onSave={saveCard} />}
          {selReq && <RequestDetail key={selReq.id} req={selReq} cards={cards} onUpdate={updateReq} />}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function CardForm({ card, onSave }: { card: ACard | null; onSave: (c: ACard, msg: string) => void }) {
  const [unit, setUnit] = useState(card?.unit ?? aUnits[0].unit_number)
  const [uid, setUid] = useState(card?.rfid_uid ?? '')
  const [label, setLabel] = useState(card?.card_label ?? 'Kartu Utama')
  const [holder, setHolder] = useState(card?.holder_name ?? '')
  const [floor, setFloor] = useState(String(card?.authorized_floor ?? aUnits[0].floor))
  const [facility, setFacility] = useState(card?.has_facility_access ?? true)
  const [reason, setReason] = useState('')

  const valid = /^[0-9A-F]{8,20}$/.test(uid.trim().toUpperCase()) && holder.trim().length >= 3 && Number(floor) > 0
  const base = (): ACard => ({
    id: card?.id ?? `card-${Date.now()}`,
    unit,
    rfid_uid: uid.trim().toUpperCase(),
    card_label: label.trim() || 'Kartu',
    holder_name: holder.trim(),
    authorized_floor: Number(floor),
    has_facility_access: facility,
    status: card?.status ?? 'active',
    issued_at: card?.issued_at ?? '2026-11-28',
    blocked_at: card?.blocked_at,
    block_reason: card?.block_reason,
  })

  return (
    <>
      {card && (
        <KV
          items={[
            ['UID', <span className="masked" key="uid">{card.rfid_uid}</span>],
            ['Status', <Badge key="st" tone={cardStatus[card.status].tone}>{cardStatus[card.status].label}</Badge>],
            ['Diterbitkan', fmtDate(card.issued_at)],
            ...(card.blocked_at ? ([['Diblokir', fmtDate(card.blocked_at)]] as [string, string][]) : []),
          ]}
        />
      )}
      {card?.block_reason && <div className="quote">Alasan blokir: {card.block_reason}</div>}
      <Section title={card ? 'Ubah kartu' : 'Data kartu'}>
        <SelectField
          label="Unit"
          value={unit}
          onChange={(v) => {
            setUnit(v)
            const u = aUnits.find((x) => x.unit_number === v)
            if (u) setFloor(String(u.floor))
          }}
          options={[...aUnits].sort((a, b) => a.unit_number.localeCompare(b.unit_number)).map((u) => ({ value: u.unit_number, label: u.unit_number }))}
        />
        <TextField label="UID RFID" icon="card" value={uid} onChange={setUid} placeholder="04A1B2C3D4" uppercase maxLength={20} hint="8–20 karakter heksadesimal (0–9, A–F)." />
        <div className="date-pair">
          <TextField label="Label kartu" value={label} onChange={setLabel} maxLength={50} />
          <TextField label="Lantai akses" type="number" value={floor} onChange={setFloor} />
        </div>
        <TextField label="Nama pemegang" icon="user" value={holder} onChange={setHolder} maxLength={100} />
        <ToggleRow label="Akses fasilitas" sub="Gym, kolam, lapangan, BBQ" on={facility} onChange={setFacility} />
      </Section>
      <Actions>
        <button className="btn btn-primary" disabled={!valid} onClick={() => onSave(base(), card ? 'Kartu diperbarui.' : `Kartu untuk ${holder.trim()} didaftarkan.`)}>
          {card ? 'Simpan perubahan' : 'Daftarkan kartu'}
        </button>
      </Actions>

      {card && card.status === 'active' && (
        <Section title="Blokir kartu">
          <TextArea label="Alasan" value={reason} onChange={setReason} placeholder="Contoh: kartu dilaporkan hilang" maxLength={200} />
          <Actions>
            <button className="btn btn-danger" disabled={reason.trim().length < 5} onClick={() => onSave({ ...base(), status: 'blocked', blocked_at: '2026-11-28', block_reason: reason.trim() }, 'Kartu diblokir. Lift dan gerbang menolak kartu ini.')}>
              Blokir kartu
            </button>
            <button className="btn btn-ghost" onClick={() => onSave({ ...base(), status: 'lost' }, 'Kartu ditandai hilang.')}>
              Tandai hilang
            </button>
          </Actions>
        </Section>
      )}
      {card && card.status !== 'active' && (
        <Actions>
          <button className="btn btn-soft" onClick={() => onSave({ ...base(), status: 'active', blocked_at: undefined, block_reason: undefined }, 'Kartu diaktifkan kembali.')}>
            Aktifkan kembali
          </button>
          {card.status !== 'deactivated' && (
            <button className="btn btn-ghost" onClick={() => onSave({ ...base(), status: 'deactivated' }, 'Kartu dinonaktifkan permanen.')}>
              Nonaktifkan
            </button>
          )}
        </Actions>
      )}
    </>
  )
}

function RequestDetail({ req, cards, onUpdate }: { req: ACardReq; cards: ACard[]; onUpdate: (r: ACardReq, msg: string) => void }) {
  const [note, setNote] = useState('')
  const old = req.lost_card_id ? cards.find((c) => c.id === req.lost_card_id) : undefined
  return (
    <>
      <KV
        items={[
          ['Pemohon', req.requested_by],
          ['Unit', req.unit],
          ['Untuk', req.holder_name],
          ['Biaya', rupiah(req.fee_amount)],
          ['Status', <Badge key="st" tone={cardReqStatus[req.status].tone}>{cardReqStatus[req.status].label}</Badge>],
        ]}
      />
      {req.reason && <div className="quote">{req.reason}</div>}
      {old && (
        <Section title="Kartu lama">
          <div className="row-flex">
            <span className="masked">{mask(old.rfid_uid)}</span>
            <Badge tone={cardStatus[old.status].tone}>{cardStatus[old.status].label}</Badge>
          </div>
          <div className="text-xs text-muted">Kartu lama otomatis diblokir saat pengajuan disetujui.</div>
        </Section>
      )}
      {req.status === 'pending' && (
        <Section title="Keputusan">
          <div className="text-sm text-muted">Menyetujui akan membuat invoice {rupiah(cardReqFee[req.request_type])} di tagihan unit {req.unit}.</div>
          <TextArea label="Catatan (wajib kalau ditolak)" value={note} onChange={setNote} maxLength={200} />
          <Actions>
            <button className="btn btn-primary" onClick={() => onUpdate({ ...req, status: 'approved' }, `Pengajuan disetujui. Invoice ${rupiah(req.fee_amount)} dibuat untuk ${req.unit}.`)}>
              Setujui
            </button>
            <button className="btn btn-danger" disabled={note.trim().length < 5} onClick={() => onUpdate({ ...req, status: 'rejected' }, 'Pengajuan ditolak. Penghuni diberi tahu.')}>
              Tolak
            </button>
          </Actions>
        </Section>
      )}
      {req.status === 'approved' && (
        <Actions>
          <button className="btn btn-primary" onClick={() => onUpdate({ ...req, status: 'ready_for_pickup' }, 'Kartu siap diambil. Penghuni diberi tahu.')}>
            Kartu siap diambil
          </button>
        </Actions>
      )}
      {req.status === 'ready_for_pickup' && (
        <Actions>
          <button className="btn btn-primary" onClick={() => onUpdate({ ...req, status: 'completed' }, 'Kartu sudah diserahkan.')}>
            Tandai sudah diserahkan
          </button>
        </Actions>
      )}
    </>
  )
}

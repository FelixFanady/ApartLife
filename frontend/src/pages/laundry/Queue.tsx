import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { Badge, rupiah } from '@/components/ui'
import { useAuth } from '@/auth/AuthContext'
import { AdminLayout, KV, PageHead, SearchBox, Section, SidePanel, Stepper, Tabs, Toast, ToggleRow, Actions, EmptyState, match } from '@/components/AdminKit'
import { OrderCard, stepIcon, whenText } from '@/components/LaundryKit'
import { laundryPrices, laundryService, laundryStatus } from '@/data/mock'
import {
  LSTEPS,
  advanceOrder,
  byPriority,
  isPerItem,
  needsWeight,
  nextAction,
  qtyOf,
  unitPrice,
  updateOrder,
  useLaundryOrders,
  type LOrder,
  type LStatus,
} from '@/data/laundry'

type Filter = 'active' | LStatus

const filters: { value: Filter; label: string }[] = [
  { value: 'active', label: 'Semua aktif' },
  { value: 'order_placed', label: 'Baru' },
  { value: 'received', label: 'Diterima' },
  { value: 'washing', label: 'Dicuci' },
  { value: 'ironing', label: 'Disetrika' },
  { value: 'ready_for_pickup', label: 'Siap diambil' },
  { value: 'completed', label: 'Selesai' },
]

const stepLabels = Object.fromEntries(LSTEPS.map((s) => [s, laundryStatus[s].label]))

export const doneMessage = (o: LOrder, to: LStatus) =>
  to === 'ready_for_pickup'
    ? `${o.unit} siap diambil. Notifikasi dikirim ke ${o.resident}.`
    : to === 'completed'
      ? `Pesanan ${o.unit} sudah diserahkan ke penghuni.`
      : `${o.unit} sekarang berstatus ${laundryStatus[to].label}.`

export default function LaundryQueue() {
  const orders = useLaundryOrders()
  const { session } = useAuth()
  const me = session?.name ?? 'Staf laundry'
  const [params, setParams] = useSearchParams()
  const initial = params.get('status') as Filter | null
  const [filter, setFilter] = useState<Filter>(initial && filters.some((f) => f.value === initial) ? initial : 'active')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(params.get('open'))
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  // Parameter ?open= dari Dashboard cukup dipakai sekali
  useEffect(() => {
    if (params.has('open') || params.has('status')) setParams({}, { replace: true })
  }, [params, setParams])

  const count = (f: Filter) => orders.filter((o) => (f === 'active' ? o.status !== 'completed' : o.status === f)).length
  const rows = useMemo(() => {
    const list = orders.filter((o) => (filter === 'active' ? o.status !== 'completed' : o.status === filter) && match(q, o.unit, o.resident, o.code))
    return filter === 'completed' ? [...list].reverse() : [...list].sort(byPriority)
  }, [orders, filter, q])
  const sel = orders.find((o) => o.id === selId) ?? null

  const advance = (o: LOrder) => {
    const to = advanceOrder(o, me)
    if (to) setToast(doneMessage(o, to))
  }

  return (
    <div className="adm">
      <PageHead title="Antrian pesanan" desc="Pesanan express tampil paling atas, lalu yang paling lama masuk." />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <SearchBox value={q} onChange={setQ} placeholder="Cari unit, nama penghuni, atau kode order" />
          <div className="lq-filters">
            <Tabs value={filter} onChange={setFilter} items={filters.map((f) => ({ ...f, count: count(f.value) }))} />
          </div>
          {rows.length === 0 ? (
            <EmptyState icon="shirt" title="Tidak ada pesanan" text={q ? 'Coba kata kunci lain.' : 'Belum ada pesanan dengan status ini.'} />
          ) : (
            <div className="lq-grid">
              {rows.map((o) => (
                <OrderCard key={o.id} order={o} selected={o.id === selId} onOpen={(x) => setSelId(selId === x.id ? null : x.id)} onAdvance={advance} />
              ))}
            </div>
          )}
        </div>

        <SidePanel open={!!sel} onClose={close} title={sel ? `${sel.unit} · ${laundryService[sel.service_type]}` : ''} sub={sel ? `${sel.code} · masuk ${whenText(sel)}` : undefined}>
          {sel && <OrderDetail key={sel.id} order={sel} me={me} onAdvance={advance} onToast={setToast} />}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function OrderDetail({ order: o, me, onAdvance, onToast }: { order: LOrder; me: string; onAdvance: (o: LOrder) => void; onToast: (t: string) => void }) {
  const perItem = isPerItem(o.service_type)
  const price = unitPrice(o)
  const [qty, setQty] = useState(String(qtyOf(o) ?? '').replace('.', ','))
  const [manual, setManual] = useState(false)
  const qtyNum = Number(qty.replace(',', '.'))
  const qtyValid = qty !== '' && qtyNum > 0 && qtyNum <= (perItem ? 50 : 30) && (!perItem || Number.isInteger(qtyNum))
  const auto = qtyValid ? Math.round(qtyNum * price) : 0
  const [cost, setCost] = useState(String(o.total_cost || ''))
  const total = manual ? Number(cost.replace(/\D/g, '')) || 0 : auto
  const editable = ['received', 'washing', 'ironing'].includes(o.status)
  const changed = qtyValid && (qtyNum !== qtyOf(o) || total !== o.total_cost)
  const cur = LSTEPS.indexOf(o.status)

  const save = () => {
    updateOrder(o.id, perItem ? { item_count: qtyNum, total_cost: total, staff: o.staff ?? me } : { weight_kg: qtyNum, total_cost: total, staff: o.staff ?? me })
    onToast(`Berat dan biaya ${o.unit} disimpan: ${perItem ? `${qtyNum} item` : `${qty} kg`}, ${rupiah(total)}.`)
  }

  return (
    <>
      <Stepper steps={LSTEPS} current={cur} labels={stepLabels} icons={stepIcon} light />

      <KV
        items={[
          ['Penghuni', o.resident],
          ['Unit', o.unit],
          [
            'Telepon',
            <a key="t" className="link" href={`tel:${o.phone.replace(/-/g, '')}`}>
              {o.phone}
            </a>,
          ],
          ['Layanan', `${laundryService[o.service_type]}${o.express ? ' · Express' : ''}`],
          ['Harga', `${rupiah(price)} / ${laundryPrices[o.service_type].unit}${o.express ? ' (express +50%)' : ''}`],
          ['Staf', o.staff ?? 'Belum ada'],
        ]}
      />
      {o.notes && <div className="quote">Catatan penghuni: {o.notes}</div>}

      <Section title={perItem ? 'Jumlah item & biaya' : 'Berat & biaya'}>
        {o.status === 'order_placed' ? (
          <p className="text-sm text-muted">Terima pesanan dulu, lalu timbang cucian di ruang laundry.</p>
        ) : editable ? (
          <>
            <label className="field">
              <span className="field-label">{perItem ? 'Jumlah item' : 'Berat cucian'}</span>
              <span className="input lq-qty">
                <button type="button" aria-label="Kurangi" onClick={() => setQty(String(Math.max(0, (qtyNum || 0) - (perItem ? 1 : 0.5))).replace('.', ','))}>
                  <Icon name="minus" size={16} />
                </button>
                <input inputMode="decimal" value={qty} placeholder={perItem ? '0' : '0,0'} onChange={(e) => setQty(e.target.value.replace(/[^\d,.]/g, ''))} aria-label={perItem ? 'Jumlah item' : 'Berat dalam kg'} />
                <span className="text-sm text-muted">{perItem ? 'item' : 'kg'}</span>
                <button type="button" aria-label="Tambah" onClick={() => setQty(String((qtyNum || 0) + (perItem ? 1 : 0.5)).replace('.', ','))}>
                  <Icon name="plus" size={16} />
                </button>
              </span>
              {qty !== '' && !qtyValid && <span className="text-xs" style={{ color: 'var(--danger)' }}>{perItem ? 'Isi 1-50 item, bilangan bulat.' : 'Isi berat 0,1-30 kg.'}</span>}
            </label>

            <div className="lq-calc">
              <div>
                <span>
                  {qtyValid ? qty : '0'} {perItem ? 'item' : 'kg'} × {rupiah(price)}
                </span>
                <b>{rupiah(auto)}</b>
              </div>
              {manual && (
                <div>
                  <span>Disesuaikan manual</span>
                  <b>{rupiah(total)}</b>
                </div>
              )}
            </div>

            <ToggleRow label="Ubah biaya manual" sub="Misalnya ada noda khusus atau potongan harga" on={manual} onChange={setManual} />
            {manual && (
              <label className="field">
                <span className="field-label">Total biaya</span>
                <span className="input">
                  <span className="text-sm text-muted">Rp</span>
                  <input inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))} aria-label="Total biaya dalam rupiah" />
                </span>
              </label>
            )}
            <button className="btn btn-soft" disabled={!changed} onClick={save}>
              Simpan berat & biaya
            </button>
          </>
        ) : (
          <KV
            items={[
              [perItem ? 'Jumlah item' : 'Berat', perItem ? `${o.item_count} item` : `${String(o.weight_kg).replace('.', ',')} kg`],
              ['Total biaya', rupiah(o.total_cost)],
            ]}
          />
        )}
      </Section>

      {o.status !== 'completed' && (
        <Section title="Status">
          {needsWeight(o) && <p className="text-sm text-muted">Simpan berat cucian dulu sebelum mulai mencuci.</p>}
          {o.status === 'ready_for_pickup' && <p className="text-sm text-muted">Serahkan setelah penghuni datang dan menyebut kode unit {o.unit}.</p>}
          <Actions>
            {o.status === 'ready_for_pickup' && (
              <button className="btn btn-ghost" onClick={() => onToast(`Pengingat dikirim ke ${o.resident}.`)}>
                Kirim pengingat
              </button>
            )}
            <button className="btn btn-primary" disabled={needsWeight(o)} onClick={() => onAdvance(o)}>
              {nextAction[o.status]}
            </button>
          </Actions>
        </Section>
      )}

      <Section title="Riwayat status">
        <ol className="lq-history">
          {[...o.history].reverse().map((h, i) => (
            <li key={`${h.status}-${i}`}>
              <span className="lq-time mono">{h.at}</span>
              <div>
                <div className="row-title">{laundryStatus[h.status].label}</div>
                {h.by && <div className="text-xs text-muted">{h.by}</div>}
              </div>
              {i === 0 && <Badge tone={laundryStatus[h.status].tone}>Sekarang</Badge>}
            </li>
          ))}
        </ol>
      </Section>
    </>
  )
}

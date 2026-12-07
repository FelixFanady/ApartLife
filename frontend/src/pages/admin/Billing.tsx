import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, BarChart, rupiah } from '@/components/ui'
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
  Toolbar,
  daysFromToday,
  fmtDate,
  match,
} from '@/components/AdminKit'
import { TODAY, invoiceTypeLabel, paymentStatus } from '@/data/mock'
import { aInvoices, aUnits, collectionByMonth, type AInvoice } from '@/data/admin'
import { useApiInvoicesAdmin } from '@/lib/hooks'
import { verifyInvoiceApi, cancelInvoiceApi } from '@/lib/api'

type Filter = 'all' | 'unpaid' | 'overdue' | 'pending_verification' | 'paid'
const isOverdue = (i: AInvoice) => i.payment_status === 'unpaid' && i.due_date < TODAY
const invTypes: AInvoice['invoice_type'][] = ['ipl', 'water', 'electricity_token']

export default function AdminBilling() {
  const { data: apiInvoices, reload } = useApiInvoicesAdmin()

  const apiList: AInvoice[] | null = apiInvoices && apiInvoices.length > 0
    ? apiInvoices.map((i) => ({
        id: i.id,
        invoice_number: i.invoice_number,
        unit: String(i.unit_id),
        resident: '-',
        invoice_type: i.invoice_type as AInvoice['invoice_type'],
        total_amount: parseFloat(i.total_amount),
        due_date: i.due_date,
        payment_status: i.payment_status as AInvoice['payment_status'],
        paid_at: i.paid_at ?? undefined,
        proof_name: i.payment_proof_url ?? undefined,
      }))
    : null

  const [localList, setLocalList] = useState<AInvoice[]>(aInvoices)
  const list = apiList ?? localList

  useEffect(() => {
    if (apiInvoices && apiInvoices.length > 0) {
      setLocalList(apiInvoices.map((i) => ({
        id: i.id,
        invoice_number: i.invoice_number,
        unit: String(i.unit_id),
        resident: '-',
        invoice_type: i.invoice_type as AInvoice['invoice_type'],
        total_amount: parseFloat(i.total_amount),
        due_date: i.due_date,
        payment_status: i.payment_status as AInvoice['payment_status'],
        paid_at: i.paid_at ?? undefined,
        proof_name: i.payment_proof_url ?? undefined,
      })))
    }
  }, [apiInvoices])
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [type, setType] = useState('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const inFilter = (i: AInvoice, f: Filter) => (f === 'all' ? true : f === 'overdue' ? isOverdue(i) : i.payment_status === f)
  const rows = useMemo(
    () =>
      list
        .filter((i) => inFilter(i, filter) && (type === 'all' || i.invoice_type === type) && match(q, i.invoice_number, i.unit, i.resident))
        .sort((a, b) => (a.payment_status === 'pending_verification' ? -1 : 0) - (b.payment_status === 'pending_verification' ? -1 : 0) || a.due_date.localeCompare(b.due_date)),
    [list, filter, type, q],
  )
  const sel = list.find((i) => i.id === selId) ?? null
  const count = (f: Filter) => list.filter((i) => inFilter(i, f)).length
  const sum = (f: Filter) => list.filter((i) => inFilter(i, f)).reduce((s, i) => s + i.total_amount, 0)

  const update = async (inv: AInvoice, msg: string) => {
    try {
      if (inv.payment_status === 'paid' && list.find((x) => x.id === inv.id)?.payment_status === 'pending_verification') {
        await verifyInvoiceApi(inv.id, 'approve')
      } else if (inv.payment_status === 'unpaid' && list.find((x) => x.id === inv.id)?.payment_status === 'pending_verification') {
        await verifyInvoiceApi(inv.id, 'reject')
      } else if (inv.payment_status === 'cancelled') {
        await cancelInvoiceApi(inv.id)
      }
      reload()
    } catch {
      setLocalList((l) => (l.some((x) => x.id === inv.id) ? l.map((x) => (x.id === inv.id ? inv : x)) : [inv, ...l]))
    }
    setToast(msg)
    setCreating(false)
    setSelId(inv.id)
  }

  return (
    <div className="adm">
      <PageHead
        title="Tagihan"
        desc="Invoice IPL, air, dan token listrik beserta verifikasi bukti bayar"
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setSelId(null)
              setCreating(true)
            }}
          >
            <Icon name="plus" size={18} /> Buat invoice
          </button>
        }
      />
      <Kpis
        items={[
          { label: 'Belum dibayar', value: rupiah(sum('unpaid')), sub: `${count('unpaid')} invoice` },
          { label: 'Lewat jatuh tempo', value: count('overdue'), sub: rupiah(sum('overdue')), tone: 'danger' },
          { label: 'Menunggu verifikasi', value: count('pending_verification'), sub: 'Bukti bayar sudah diunggah', tone: 'warning' },
          { label: 'Lunas bulan ini', value: rupiah(sum('paid')), sub: `${count('paid')} invoice`, tone: 'success' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!sel || creating}>
        <div className="adm-main">
          {!sel && !creating && (
            <section className="card">
              <div className="card-head">
                <div>
                  <div className="h-card">Invoice lunas per bulan</div>
                  <div className="text-xs text-muted">6 bulan terakhir · garis oranye = rata-rata</div>
                </div>
              </div>
              <BarChart data={collectionByMonth} unit="inv" />
            </section>
          )}
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari nomor invoice, unit, atau nama" />
            <Tabs
              value={type}
              onChange={setType}
              items={[{ value: 'all', label: 'Semua jenis' }, ...invTypes.map((t) => ({ value: t, label: invoiceTypeLabel[t] }))]}
            />
          </Toolbar>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={(
              [
                ['all', 'Semua'],
                ['pending_verification', 'Perlu verifikasi'],
                ['unpaid', 'Belum dibayar'],
                ['overdue', 'Lewat tempo'],
                ['paid', 'Lunas'],
              ] as [Filter, string][]
            ).map(([value, label]) => ({ value, label, count: count(value) }))}
          />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={(i) => {
              setCreating(false)
              setSelId(selId === i.id ? null : i.id)
            }}
            cols={[
              { label: 'Invoice', render: (i) => <Cell main={i.invoice_number} sub={invoiceTypeLabel[i.invoice_type]} /> },
              { label: 'Unit', render: (i) => <Cell main={i.unit} sub={i.resident} /> },
              { label: 'Jatuh tempo', render: (i) => <span className={isOverdue(i) ? 'due-danger' : ''}>{fmtDate(i.due_date)}</span> },
              { label: 'Nominal', render: (i) => <b>{rupiah(i.total_amount)}</b>, num: true },
              { label: 'Status', render: (i) => <StatusBadge inv={i} /> },
            ]}
            mobile={(i) => ({
              title: `${invoiceTypeLabel[i.invoice_type]} · ${i.unit}`,
              sub: `${i.invoice_number} · ${fmtDate(i.due_date)}`,
              end: (
                <>
                  <b>{rupiah(i.total_amount)}</b>
                  <StatusBadge inv={i} />
                </>
              ),
            })}
          />
        </div>

        <SidePanel open={!!sel || creating} onClose={close} title={creating ? 'Buat invoice' : sel?.invoice_number ?? ''} sub={creating ? 'Invoice muncul di aplikasi penghuni' : sel ? `${invoiceTypeLabel[sel.invoice_type]} · ${sel.unit}` : undefined}>
          {creating && <NewInvoice count={list.length} onSave={(i, msg) => void update(i, msg)} />}
          {sel && <InvoiceDetail key={sel.id} inv={sel} onUpdate={(i, msg) => void update(i, msg)} />}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function StatusBadge({ inv }: { inv: AInvoice }) {
  if (isOverdue(inv)) return <Badge tone="danger" pill>Lewat tempo</Badge>
  const s = paymentStatus[inv.payment_status]
  return (
    <Badge tone={s.tone} pill>
      {s.label}
    </Badge>
  )
}

function InvoiceDetail({ inv, onUpdate }: { inv: AInvoice; onUpdate: (i: AInvoice, msg: string) => void }) {
  const [reason, setReason] = useState('')
  const late = daysFromToday(inv.due_date)
  return (
    <>
      <div className="bill-amount">
        <div className="text-xs text-muted">Total tagihan</div>
        <div className="num-xl">{rupiah(inv.total_amount)}</div>
        <StatusBadge inv={inv} />
      </div>
      <KV
        items={[
          ['Penghuni', inv.resident],
          ['Unit', inv.unit],
          ['Jenis', invoiceTypeLabel[inv.invoice_type]],
          ['Jatuh tempo', `${fmtDate(inv.due_date)}${isOverdue(inv) ? ` (terlambat ${-late} hari)` : ''}`],
          ...(inv.paid_at ? ([['Dibayar', fmtDate(inv.paid_at)]] as [string, string][]) : []),
        ]}
      />

      {inv.payment_status === 'pending_verification' && (
        <Section title="Bukti pembayaran">
          <div className="proof">
            <Icon name="receipt" size={28} />
            {inv.proof_name}
            <span className="text-xs">Diunggah {inv.proof_uploaded_at ? fmtDate(inv.proof_uploaded_at) : '-'}</span>
          </div>
          <div className="text-sm text-muted">Cocokkan nominal {rupiah(inv.total_amount)} dengan mutasi rekening sebelum menyetujui.</div>
          <TextArea label="Alasan penolakan" value={reason} onChange={setReason} placeholder="Contoh: nominal transfer kurang Rp10.000" maxLength={200} />
          <Actions>
            <button className="btn btn-primary" onClick={() => onUpdate({ ...inv, payment_status: 'paid', paid_at: TODAY }, `${inv.invoice_number} lunas. Kuitansi dikirim ke penghuni.`)}>
              <Icon name="check" size={16} /> Setujui
            </button>
            <button className="btn btn-danger" disabled={reason.trim().length < 5} onClick={() => onUpdate({ ...inv, payment_status: 'unpaid', proof_name: undefined }, 'Bukti ditolak. Penghuni diminta mengunggah ulang.')}>
              Tolak bukti
            </button>
          </Actions>
        </Section>
      )}

      {inv.payment_status === 'unpaid' && (
        <Actions>
          <button className="btn btn-soft" onClick={() => onUpdate(inv, `Pengingat pembayaran dikirim ke ${inv.resident}.`)}>
            <Icon name="bell" size={16} /> Kirim pengingat
          </button>
          <button className="btn btn-primary" onClick={() => onUpdate({ ...inv, payment_status: 'paid', paid_at: TODAY }, `${inv.invoice_number} ditandai lunas.`)}>
            Tandai lunas
          </button>
          <button className="btn btn-ghost" onClick={() => onUpdate({ ...inv, payment_status: 'cancelled' }, `${inv.invoice_number} dibatalkan.`)}>
            Batalkan invoice
          </button>
        </Actions>
      )}
    </>
  )
}

function NewInvoice({ count, onSave }: { count: number; onSave: (i: AInvoice, msg: string) => void }) {
  const occupied = aUnits.filter((u) => u.resident).sort((a, b) => a.unit_number.localeCompare(b.unit_number))
  const [unit, setUnit] = useState(occupied[0].unit_number)
  const [type, setType] = useState<AInvoice['invoice_type']>('ipl')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('2026-12-10')
  const resident = occupied.find((u) => u.unit_number === unit)?.resident ?? '-'
  const valid = Number(amount) >= 1000 && due >= TODAY

  return (
    <>
      <SelectField label="Unit" value={unit} onChange={setUnit} options={occupied.map((u) => ({ value: u.unit_number, label: `${u.unit_number} · ${u.resident}` }))} />
      <SelectField
        label="Jenis tagihan"
        value={type}
        onChange={(v) => setType(v as AInvoice['invoice_type'])}
        options={invTypes.map((t) => ({ value: t, label: invoiceTypeLabel[t] }))}
      />
      <TextField label="Nominal (Rp)" icon="receipt" type="number" value={amount} onChange={setAmount} placeholder="1250000" hint={Number(amount) > 0 ? rupiah(Number(amount)) : undefined} />
      <label className="field">
        <span className="field-label">Jatuh tempo</span>
        <span className="input">
          <input type="date" value={due} min={TODAY} onChange={(e) => setDue(e.target.value)} />
        </span>
      </label>
      <div className="sum">
        <div className="between">
          <span className="text-muted">Nomor invoice</span>
          <span className="mono">INV/2026/11/{String(100 + count).padStart(4, '0')}</span>
        </div>
        <div className="between">
          <span className="text-muted">Penerima</span>
          <span>{resident}</span>
        </div>
      </div>
      <Actions>
        <button
          className="btn btn-primary"
          disabled={!valid}
          onClick={() =>
            onSave(
              {
                id: `inv-${Date.now()}`,
                invoice_number: `INV/2026/11/${String(100 + count).padStart(4, '0')}`,
                unit,
                resident,
                invoice_type: type,
                total_amount: Number(amount),
                due_date: due,
                payment_status: 'unpaid',
              },
              `Invoice ${rupiah(Number(amount))} dibuat untuk ${unit}.`,
            )
          }
        >
          Buat invoice
        </button>
      </Actions>
    </>
  )
}

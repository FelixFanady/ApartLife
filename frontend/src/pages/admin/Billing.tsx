import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, rupiah } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { Actions, AdminLayout, CurrencyField, DataTable, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, SummaryStrip, Tabs, TextField, fmtDate } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { Pagination, usePagination } from '@/components/Pagination'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { TODAY, invoiceTypeLabel, paymentStatus } from '@/lib/constants'
import { cancelInvoiceApi, createInvoiceApi, verifyInvoiceApi } from '@/lib/api'
import { isImageProof, isPdfProof } from '@/lib/fileProof'
import { useApiInvoicesAdmin, useApiUnits } from '@/lib/hooks'

type StatusFilter = 'all' | 'pending_verification' | 'unpaid' | 'paid'

export default function AdminBilling() {
  const { data: apiInvoices, status: loadStatus, reload } = useApiInvoicesAdmin()
  const { data: apiUnits } = useApiUnits()
  const { busy, toast, runWithLock } = useFeedback()

  const invoices = apiInvoices ?? []
  const units = apiUnits ?? []
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u.unit_number])), [units])

  const [status, setStatus] = useState<StatusFilter>('all')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [zoomUrl, setZoomUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!zoomUrl) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoomUrl(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [zoomUrl])

  const [unitId, setUnitId] = useState('')
  const [invType, setInvType] = useState('ipl')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(TODAY)

  const close = useCallback(() => {
    setSelId(null)
    setAdding(false)
  }, [])

  const rows = useMemo(
    () =>
      invoices.filter((inv) => {
        const stOk = status === 'all' || inv.payment_status === status
        const uNum = unitMap.get(inv.unit_id) ?? ''
        const qOk =
          q.trim() === '' ||
          inv.invoice_number.toLowerCase().includes(q.trim().toLowerCase()) ||
          uNum.toLowerCase().includes(q.trim().toLowerCase())
        return stOk && qOk
      }),
    [invoices, status, q, unitMap],
  )

  const sel = invoices.find((i) => i.id === selId) ?? null
  const pager = usePagination(rows, [status, q])

  if (loadStatus === 'loading' && !apiInvoices) return <SkeletonAdminTable cols={5} />
  const pendingCount = invoices.filter((i) => i.payment_status === 'pending_verification').length
  const unpaidCount = invoices.filter((i) => i.payment_status === 'unpaid').length
  const paidTotal = invoices
    .filter((i) => i.payment_status === 'paid')
    .reduce((s, i) => s + parseFloat(i.total_amount), 0)

  const verify = async (id: string, action: 'approve' | 'reject') => {
    await runWithLock(async () => {
      try {
        await verifyInvoiceApi(id, action)
        reload()
        toast(action === 'approve' ? 'Pembayaran disetujui (Lunas).' : 'Bukti pembayaran ditolak.', action === 'approve' ? 'success' : 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal memverifikasi invoice.', 'error')
      }
    }, 'Memverifikasi pembayaran...')
  }

  const cancel = async (id: string) => {
    await runWithLock(async () => {
      try {
        await cancelInvoiceApi(id)
        reload()
        toast('Invoice dibatalkan.', 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal membatalkan invoice.', 'error')
      }
    }, 'Membatalkan invoice...')
  }

  const createInvoice = async () => {
    const num = Number(amount)
    if (!unitId || !Number.isFinite(num) || num <= 0) return
    await runWithLock(async () => {
      try {
        await createInvoiceApi({
          unit_id: Number(unitId),
          invoice_type: invType,
          total_amount: num,
          due_date: dueDate,
        })
        reload()
        setAmount('')
        setAdding(false)
        toast('Tagihan baru berhasil diterbitkan.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal membuat tagihan.', 'error')
      }
    }, 'Menerbitkan tagihan...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Tagihan & Verifikasi"
        desc="Verifikasi bukti transfer penghuni dan terbitkan tagihan baru."
        action={
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setSelId(null)
              setAdding(true)
            }}
          >
            + Buat tagihan
          </button>
        }
      />

      <SummaryStrip
        items={[
          { label: 'Menunggu verifikasi', value: pendingCount },
          { label: 'Belum dibayar', value: unpaidCount },
          { label: 'Total terbayar', value: rupiah(paidTotal) },
        ]}
      />

      <AdminLayout panelOpen={!!sel || adding}>
        <div className="adm-main">
          <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Tabs
              value={status}
              onChange={setStatus}
              items={[
                { value: 'all', label: 'Semua', count: invoices.length },
                { value: 'pending_verification', label: 'Verifikasi', count: pendingCount },
                { value: 'unpaid', label: 'Belum bayar', count: unpaidCount },
                { value: 'paid', label: 'Lunas', count: invoices.filter((i) => i.payment_status === 'paid').length },
              ]}
            />
            <SearchBox value={q} onChange={setQ} placeholder="Cari no. invoice atau unit..." />
          </div>

          {rows.length === 0 ? (
            <EmptyState icon="receipt" title="Belum ada tagihan" text="Tagihan yang diterbitkan akan muncul di sini." />
          ) : (
            <DataTable
              rows={pager.pagedItems}
              selectedId={selId}
              onRow={(i) => {
                setAdding(false)
                setSelId(selId === i.id ? null : i.id)
              }}
              cols={[
                { label: 'Invoice', render: (i) => <b>{i.invoice_number}</b> },
                { label: 'Unit', render: (i) => unitMap.get(i.unit_id) ?? `#${i.unit_id}` },
                { label: 'Jenis', render: (i) => invoiceTypeLabel[i.invoice_type] ?? i.invoice_type },
                { label: 'Nominal', num: true, render: (i) => rupiah(parseFloat(i.total_amount)) },
                {
                  label: 'Status',
                  render: (i) => {
                    const st = paymentStatus[i.payment_status] ?? { label: i.payment_status, tone: 'neutral' as const }
                    return <Badge tone={st.tone}>{st.label}</Badge>
                  },
                },
              ]}
              mobile={(i) => {
                const st = paymentStatus[i.payment_status] ?? { label: i.payment_status, tone: 'neutral' as const }
                return {
                  title: <b>{i.invoice_number}</b>,
                  sub: `${unitMap.get(i.unit_id) ?? `#${i.unit_id}`} · ${rupiah(parseFloat(i.total_amount))}`,
                  end: <Badge tone={st.tone}>{st.label}</Badge>,
                }
              }}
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

        <SidePanel open={!!sel || adding} onClose={close} title={adding ? 'Buat tagihan baru' : sel?.invoice_number ?? ''}>
          {adding ? (
            <div className="stack">
              <label className="field">
                <span className="field-label">Unit</span>
                <Select
                  value={unitId}
                  onChange={setUnitId}
                  placeholder="Pilih unit..."
                  options={units.map((u) => ({ value: String(u.id), label: `${u.unit_number} (Tower ${u.tower_block})` }))}
                />
              </label>
              <label className="field">
                <span className="field-label">Jenis tagihan</span>
                <Select
                  value={invType}
                  onChange={setInvType}
                  options={Object.entries(invoiceTypeLabel).map(([k, v]) => ({ value: k, label: v }))}
                />
              </label>
              <CurrencyField label="Nominal (Rp)" value={amount} onChange={setAmount} placeholder="1.250.000" />
              <TextField label="Jatuh tempo" type="date" value={dueDate} onChange={setDueDate} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !unitId || !amount} onClick={() => void createInvoice()}>
                  {busy ? 'Menyimpan...' : 'Terbitkan tagihan'}
                </button>
              </Actions>
            </div>
          ) : sel ? (
            <div className="stack">
              <Section title="Detail tagihan">
                <KV
                  items={[
                    ['Invoice', sel.invoice_number],
                    ['Unit', unitMap.get(sel.unit_id) ?? `#${sel.unit_id}`],
                    ['Jenis', invoiceTypeLabel[sel.invoice_type] ?? sel.invoice_type],
                    ['Total', rupiah(parseFloat(sel.total_amount))],
                    ['Jatuh tempo', fmtDate(sel.due_date)],
                    [
                      'Status',
                      <Badge key="s" tone={(paymentStatus[sel.payment_status] ?? { tone: 'neutral' as const }).tone}>
                        {(paymentStatus[sel.payment_status] ?? { label: sel.payment_status }).label}
                      </Badge>,
                    ],
                    [
                      'Bukti transfer',
                      sel.payment_proof_url ? (
                        isImageProof(sel.payment_proof_url) ? (
                          <Badge key="p" tone="info">Foto terlampir</Badge>
                        ) : isPdfProof(sel.payment_proof_url) ? (
                          <Badge key="p" tone="info">PDF terlampir</Badge>
                        ) : (
                          sel.payment_proof_url
                        )
                      ) : (
                        '-'
                      ),
                    ],
                  ]}
                />
              </Section>
              {sel.payment_proof_url && (
                <Section title="Foto bukti transfer">
                  {isImageProof(sel.payment_proof_url) ? (
                    <button
                      type="button"
                      onClick={() => setZoomUrl(sel.payment_proof_url!)}
                      aria-label="Perbesar foto bukti transfer"
                      style={{
                        display: 'block',
                        width: '100%',
                        borderRadius: 'var(--r-md)',
                        overflow: 'hidden',
                        border: '1px solid var(--line)',
                        background: 'var(--surface-2)',
                        cursor: 'zoom-in',
                      }}
                    >
                      <img
                        src={sel.payment_proof_url}
                        alt={`Bukti transfer ${sel.invoice_number}`}
                        style={{ display: 'block', width: '100%', maxHeight: 280, objectFit: 'contain' }}
                      />
                      <div
                        className="text-xs text-muted"
                        style={{ padding: '7px 10px', borderTop: '1px solid var(--line)', background: 'var(--surface)', textAlign: 'center', fontWeight: 600 }}
                      >
                        Klik foto untuk memperbesar
                      </div>
                    </button>
                  ) : isPdfProof(sel.payment_proof_url) ? (
                    <div className="proof" style={{ height: 'auto', padding: 16 }}>
                      <Icon name="receipt" size={24} />
                      <span>Dokumen PDF terlampir</span>
                      <a href={sel.payment_proof_url} download={`bukti-${sel.invoice_number}.pdf`} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm">
                        Buka / Unduh PDF
                      </a>
                    </div>
                  ) : (
                    <div className="proof" style={{ height: 'auto', padding: 16, textAlign: 'center' }}>
                      <Icon name="receipt" size={22} />
                      <b style={{ color: 'var(--ink)', wordBreak: 'break-word' }}>{sel.payment_proof_url}</b>
                      <span className="text-xs">Hanya nama file yang tersimpan pada kiriman lama ini.</span>
                    </div>
                  )}
                </Section>
              )}
              {sel.payment_status === 'pending_verification' && (
                <Actions>
                  <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void verify(sel.id, 'approve')}>
                    {busy ? 'Memproses...' : 'Setujui pembayaran'}
                  </button>
                  <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void verify(sel.id, 'reject')}>
                    Tolak bukti
                  </button>
                </Actions>
              )}
              {sel.payment_status === 'unpaid' && (
                <Actions>
                  <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void cancel(sel.id)}>
                    Batalkan tagihan
                  </button>
                </Actions>
              )}
            </div>
          ) : null}
        </SidePanel>
      </AdminLayout>

      {zoomUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau bukti pembayaran"
          onClick={() => setZoomUrl(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(10, 32, 26, 0.78)',
            backdropFilter: 'blur(4px)',
            display: 'grid',
            placeItems: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: 'min(92vw, 760px)',
              maxHeight: '90vh',
              background: 'var(--surface)',
              borderRadius: 'var(--r-lg)',
              padding: 12,
              boxShadow: 'var(--shadow-lg)',
              display: 'grid',
              gap: 10,
            }}
          >
            <div className="between">
              <b style={{ fontSize: 14 }}>Bukti Pembayaran</b>
              <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Tutup pratinjau" onClick={() => setZoomUrl(null)}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <img
              src={zoomUrl}
              alt="Bukti pembayaran penuh"
              style={{ display: 'block', maxWidth: '100%', maxHeight: 'calc(90vh - 76px)', objectFit: 'contain', borderRadius: 'var(--r-sm)' }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

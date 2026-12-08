import { useCallback, useMemo, useState } from 'react'
import { Badge, rupiah } from '@/components/ui'
import { Actions, AdminLayout, CurrencyField, DataTable, EmptyState, PageHead, Section, SidePanel, SummaryStrip, Tabs, TextField, fmtDate } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { Pagination, usePagination } from '@/components/Pagination'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { createUtilityRecordApi, updateTariffApi, type ApiTariff } from '@/lib/api'
import { useApiTariffs, useApiTokenPurchasesAdmin, useApiUnits, useApiUtilityRecordsAdmin } from '@/lib/hooks'

type Tab = 'records' | 'tariffs' | 'tokens'

export default function AdminUtilities() {
  const { data: apiTariffs, reload: reloadTariffs } = useApiTariffs()
  const { data: apiRecords, status: loadStatus, reload: reloadRecords } = useApiUtilityRecordsAdmin()
  const { data: apiTokens } = useApiTokenPurchasesAdmin()
  const { data: apiUnits } = useApiUnits()
  const { busy, toast, runWithLock } = useFeedback()

  const tariffs = apiTariffs ?? []
  const records = apiRecords ?? []
  const tokens = apiTokens ?? []
  const units = apiUnits ?? []
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u.unit_number])), [units])

  const [tab, setTab] = useState<Tab>('records')
  const [adding, setAdding] = useState(false)
  const [editTariff, setEditTariff] = useState<ApiTariff | null>(null)

  const [unitId, setUnitId] = useState('')
  const [utilType, setUtilType] = useState<'electricity' | 'water'>('electricity')
  const [initialMeter, setInitialMeter] = useState('')
  const [finalMeter, setFinalMeter] = useState('')

  const [rateInput, setRateInput] = useState('')
  const [feeInput, setFeeInput] = useState('')

  const close = useCallback(() => {
    setAdding(false)
    setEditTariff(null)
  }, [])

  const recordsPager = usePagination(records, [tab])
  const tokensPager = usePagination(tokens, [tab])

  if (loadStatus === 'loading' && !apiRecords) return <SkeletonAdminTable cols={5} />

  const saveRecord = async () => {
    const initVal = Number(initialMeter)
    const finalVal = Number(finalMeter)
    if (!unitId || !Number.isFinite(initVal) || !Number.isFinite(finalVal) || finalVal < initVal) return
    await runWithLock(async () => {
      try {
        await createUtilityRecordApi({
          unit_id: Number(unitId),
          utility_type: utilType,
          initial_meter: initVal,
          final_meter: finalVal,
          reading_date: new Date().toISOString(),
        })
        reloadRecords()
        setInitialMeter('')
        setFinalMeter('')
        setAdding(false)
        toast('Pencatatan meter berhasil disimpan.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyimpan pencatatan meter.', 'error')
      }
    }, 'Menyimpan pencatatan meter...')
  }

  const saveTariff = async () => {
    if (!editTariff) return
    const rate = Number(rateInput)
    const fee = Number(feeInput)
    if (!Number.isFinite(rate) || !Number.isFinite(fee)) return
    await runWithLock(async () => {
      try {
        await updateTariffApi(editTariff.id, { rate_per_unit: rate, admin_fee: fee })
        reloadTariffs()
        setEditTariff(null)
        toast(`Tarif ${editTariff.utility_type} berhasil diperbarui.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal memperbarui tarif.', 'error')
      }
    }, 'Memperbarui tarif...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Utilitas & Tarif"
        desc="Kelola pencatatan meter listrik/air, tarif dasar, dan pembelian token."
        action={
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditTariff(null)
              setAdding(true)
            }}
          >
            + Catat meter
          </button>
        }
      />

      <SummaryStrip
        items={[
          { label: 'Pencatatan meter', value: records.length },
          { label: 'Tarif aktif', value: tariffs.length },
          { label: 'Transaksi token', value: tokens.length },
        ]}
      />

      <AdminLayout panelOpen={adding || !!editTariff}>
        <div className="adm-main">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'records', label: 'Pencatatan Meter', count: records.length },
              { value: 'tariffs', label: 'Tarif Utilitas', count: tariffs.length },
              { value: 'tokens', label: 'Pembelian Token', count: tokens.length },
            ]}
          />

          {tab === 'records' &&
            (records.length === 0 ? (
              <EmptyState icon="bolt" title="Belum ada pencatatan meter" text="Tambahkan pencatatan meter baru." />
            ) : (
              <>
                <DataTable
                  rows={recordsPager.pagedItems}
                  cols={[
                    { label: 'Unit', render: (r) => <b>{unitMap.get(r.unit_id) ?? `#${r.unit_id}`}</b> },
                    { label: 'Jenis', render: (r) => (r.utility_type === 'electricity' ? 'Listrik' : 'Air') },
                    { label: 'Meter', render: (r) => `${r.initial_meter} → ${r.final_meter}` },
                    { label: 'Pemakaian', num: true, render: (r) => <b>{r.usage_total}</b> },
                    { label: 'Tanggal', render: (r) => fmtDate(r.reading_date.slice(0, 10)) },
                  ]}
                  mobile={(r) => ({
                    title: <b>{unitMap.get(r.unit_id) ?? `#${r.unit_id}`}</b>,
                    sub: `${r.utility_type === 'electricity' ? 'Listrik' : 'Air'} · ${r.initial_meter} → ${r.final_meter}`,
                    end: <b>{r.usage_total}</b>,
                  })}
                />
                <Pagination
                  page={recordsPager.page}
                  pageSize={recordsPager.pageSize}
                  total={recordsPager.total}
                  onPageChange={recordsPager.setPage}
                  onPageSizeChange={recordsPager.setPageSize}
                />
              </>
            ))}

          {tab === 'tariffs' &&
            (tariffs.length === 0 ? (
              <EmptyState icon="receipt" title="Belum ada tarif" />
            ) : (
              <DataTable
                rows={tariffs}
                selectedId={editTariff?.id}
                onRow={(t) => {
                  setAdding(false)
                  setEditTariff(t)
                  setRateInput(t.rate_per_unit)
                  setFeeInput(t.admin_fee)
                }}
                cols={[
                  { label: 'Jenis', render: (t) => <b>{t.utility_type}</b> },
                  { label: 'Tarif / unit', num: true, render: (t) => rupiah(parseFloat(t.rate_per_unit)) },
                  { label: 'Biaya admin', num: true, render: (t) => rupiah(parseFloat(t.admin_fee)) },
                ]}
                mobile={(t) => ({
                  title: <b>{t.utility_type}</b>,
                  sub: `Admin ${rupiah(parseFloat(t.admin_fee))}`,
                  end: <b>{rupiah(parseFloat(t.rate_per_unit))}</b>,
                })}
              />
            ))}

          {tab === 'tokens' &&
            (tokens.length === 0 ? (
              <EmptyState icon="bolt" title="Belum ada pembelian token" />
            ) : (
              <>
                <DataTable
                  rows={tokensPager.pagedItems}
                  cols={[
                    { label: 'Invoice', render: (t) => <b>{t.invoice_number}</b> },
                    { label: 'Unit', render: (t) => unitMap.get(t.unit_id) ?? `#${t.unit_id}` },
                    { label: 'Nominal', num: true, render: (t) => rupiah(parseFloat(t.nominal)) },
                    { label: 'Token', render: (t) => <span className="mono">{t.token_code ?? '-'}</span> },
                    { label: 'Status', render: (t) => <Badge tone={t.status === 'success' ? 'success' : t.status === 'failed' ? 'danger' : 'warning'}>{t.status === 'success' ? 'Used (Success)' : t.status}</Badge> },
                  ]}
                  mobile={(t) => ({
                    title: <b>{t.invoice_number}</b>,
                    sub: `${unitMap.get(t.unit_id) ?? `#${t.unit_id}`} · ${rupiah(parseFloat(t.nominal))}`,
                    end: <Badge tone={t.status === 'success' ? 'success' : t.status === 'failed' ? 'danger' : 'warning'}>{t.status === 'success' ? 'Used (Success)' : t.status}</Badge>,
                  })}
                />
                <Pagination
                  page={tokensPager.page}
                  pageSize={tokensPager.pageSize}
                  total={tokensPager.total}
                  onPageChange={tokensPager.setPage}
                  onPageSizeChange={tokensPager.setPageSize}
                />
              </>
            ))}
        </div>

        <SidePanel open={adding || !!editTariff} onClose={close} title={adding ? 'Catat meter baru' : `Edit tarif ${editTariff?.utility_type ?? ''}`}>
          {adding ? (
            <div className="stack">
              <div className="field">
                <span className="field-label">Unit</span>
                <Select
                  value={unitId}
                  onChange={setUnitId}
                  placeholder="Pilih unit..."
                  options={units.map((u) => ({ value: String(u.id), label: `${u.unit_number} (Tower ${u.tower_block})` }))}
                />
              </div>
              <div className="field">
                <span className="field-label">Jenis utilitas</span>
                <Select
                  value={utilType}
                  onChange={(v) => setUtilType(v as 'electricity' | 'water')}
                  options={[
                    { value: 'electricity', label: 'Listrik (kWh)' },
                    { value: 'water', label: 'Air (m³)' },
                  ]}
                />
              </div>
              <TextField label="Meter awal" type="number" value={initialMeter} onChange={setInitialMeter} />
              <TextField label="Meter akhir" type="number" value={finalMeter} onChange={setFinalMeter} />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !unitId || !initialMeter || !finalMeter} onClick={() => void saveRecord()}>
                  {busy ? 'Menyimpan...' : 'Simpan pencatatan'}
                </button>
              </Actions>
            </div>
          ) : editTariff ? (
            <Section title="Ubah tarif">
              <CurrencyField label="Tarif per unit (Rp)" value={rateInput} onChange={setRateInput} allowDecimal />
              <CurrencyField label="Biaya admin (Rp)" value={feeInput} onChange={setFeeInput} allowDecimal />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void saveTariff()}>
                  {busy ? 'Menyimpan...' : 'Simpan tarif'}
                </button>
              </Actions>
            </Section>
          ) : null}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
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
  Segmented,
  SelectField,
  SidePanel,
  Tabs,
  TextField,
  Toast,
  Toolbar,
  fmtDate,
  match,
} from '@/components/AdminKit'
import { aReadings, aTariffs, aTokens, aUnits, tariffMeta, tokenStatus, type AReading, type ATariff, type AToken } from '@/data/admin'
import { useApiTariffs, useApiUtilityRecordsAdmin, useApiTokenPurchasesAdmin } from '@/lib/hooks'
import { updateTariffApi, createUtilityRecordApi } from '@/lib/api'

type View = 'tariffs' | 'readings' | 'tokens'
const num = (n: number, d = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d })
const unitOf = (t: AReading['utility_type']) => (t === 'water' ? 'm³' : 'kWh')

export default function AdminUtilities() {
  const { data: apiTariffs, reload: reloadTariffs } = useApiTariffs()
  const { data: apiReadings, reload: reloadReadings } = useApiUtilityRecordsAdmin()
  const { data: apiTokens } = useApiTokenPurchasesAdmin()

  const [localTariffs, setLocalTariffs] = useState<ATariff[]>(aTariffs)
  const [localReadings, setLocalReadings] = useState<AReading[]>(aReadings)
  const [localTokens, setLocalTokens] = useState<AToken[]>(aTokens)
  const [view, setView] = useState<View>('readings')
  const [q, setQ] = useState('')

  const tariffs = (apiTariffs && apiTariffs.length > 0)
    ? apiTariffs.map((t): ATariff => ({ id: t.id, utility_type: t.utility_type as ATariff['utility_type'], rate_per_unit: parseFloat(t.rate_per_unit), admin_fee: parseFloat(t.admin_fee) }))
    : localTariffs

  const readings = (apiReadings && apiReadings.length > 0)
    ? apiReadings.map((r): AReading => ({ id: r.id, unit: String(r.unit_id), utility_type: r.utility_type as AReading['utility_type'], initial_meter: parseFloat(r.initial_meter), final_meter: parseFloat(r.final_meter), usage_total: parseFloat(r.usage_total), reading_date: r.reading_date, invoice_number: r.invoice_id ?? null }))
    : localReadings

  const tokens = (apiTokens && apiTokens.length > 0)
    ? apiTokens.map((t): AToken => ({ id: t.id, unit: String(t.unit_id), resident: '-', invoice_number: t.invoice_number, nominal: parseFloat(t.nominal), token_code: t.token_code ?? null, status: t.status as AToken['status'] }))
    : localTokens

  useEffect(() => {
    if (apiTariffs && apiTariffs.length > 0) setLocalTariffs(apiTariffs.map((t): ATariff => ({ id: t.id, utility_type: t.utility_type as ATariff['utility_type'], rate_per_unit: parseFloat(t.rate_per_unit), admin_fee: parseFloat(t.admin_fee) })))
  }, [apiTariffs])
  useEffect(() => {
    if (apiReadings && apiReadings.length > 0) setLocalReadings(apiReadings.map((r): AReading => ({ id: r.id, unit: String(r.unit_id), utility_type: r.utility_type as AReading['utility_type'], initial_meter: parseFloat(r.initial_meter), final_meter: parseFloat(r.final_meter), usage_total: parseFloat(r.usage_total), reading_date: r.reading_date, invoice_number: r.invoice_id ?? null })))
  }, [apiReadings])
  useEffect(() => {
    if (apiTokens && apiTokens.length > 0) setLocalTokens(apiTokens.map((t): AToken => ({ id: t.id, unit: String(t.unit_id), resident: '-', invoice_number: t.invoice_number, nominal: parseFloat(t.nominal), token_code: t.token_code ?? null, status: t.status as AToken['status'] })))
  }, [apiTokens])
  const [type, setType] = useState<'all' | AReading['utility_type']>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const readingRows = useMemo(() => readings.filter((r) => (type === 'all' || r.utility_type === type) && match(q, r.unit, r.invoice_number)), [readings, type, q])
  const tokenRows = useMemo(() => tokens.filter((t) => match(q, t.unit, t.resident, t.token_code, t.invoice_number)), [tokens, q])
  const selTariff = view === 'tariffs' ? tariffs.find((t) => t.id === selId) ?? null : null
  const selReading = view === 'readings' ? readings.find((r) => r.id === selId) ?? null : null
  const selToken = view === 'tokens' ? tokens.find((t) => t.id === selId) ?? null : null
  const water = tariffs.find((t) => t.utility_type === 'water')!
  const unbilled = readings.filter((r) => r.utility_type === 'water' && !r.invoice_number).length
  const panelOpen = !!selTariff || !!selReading || !!selToken || creating

  const switchView = (v: View) => {
    setView(v)
    close()
  }

  return (
    <div className="adm">
      <PageHead
        title="Tarif & Meter"
        desc="Master tarif dasar utilitas, pencatatan meter air & listrik, dan token listrik prabayar"
        action={
          view === 'readings' && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setSelId(null)
                setCreating(true)
              }}
            >
              <Icon name="plus" size={18} /> Input meter
            </button>
          )
        }
      />
      <Kpis
        items={[
          { label: 'Meter tercatat Nov', value: readings.length, sub: `${aUnits.filter((u) => u.status === 'occupied').length} unit dihuni` },
          { label: 'Belum ditagihkan', value: unbilled, tone: unbilled ? 'warning' : undefined, sub: 'Catatan air tanpa invoice' },
          { label: 'Pemakaian air', value: `${num(readings.filter((r) => r.utility_type === 'water').reduce((s, r) => s + r.usage_total, 0))} m³` },
          { label: 'Token terjual', value: rupiah(tokens.filter((t) => t.status === 'success').reduce((s, t) => s + t.nominal, 0)), tone: 'success' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <Tabs
        value={view}
        onChange={switchView}
        items={[
          { value: 'readings', label: 'Catatan meter', count: readings.length },
          { value: 'tariffs', label: 'Tarif', count: tariffs.length },
          { value: 'tokens', label: 'Token listrik', count: tokens.length },
        ]}
      />

      <AdminLayout panelOpen={panelOpen}>
        <div className="adm-main">
          {view === 'tariffs' && (
            <div className="adm-cards">
              {tariffs.map((t) => (
                <button key={t.id} className={`adm-card ${selId === t.id ? 'sel' : ''}`} onClick={() => setSelId(selId === t.id ? null : t.id)}>
                  <div className="between">
                    <div className="h-card">{tariffMeta[t.utility_type].label}</div>
                    <Icon name={t.utility_type === 'water' ? 'droplet' : t.utility_type === 'ipl' ? 'building' : 'bolt'} size={18} />
                  </div>
                  <div>
                    <div className="adm-card-value">{rupiah(t.rate_per_unit)}</div>
                    <div className="text-xs text-muted">per {tariffMeta[t.utility_type].per}</div>
                  </div>
                  <div className="text-xs text-muted">Biaya admin {rupiah(t.admin_fee)}</div>
                </button>
              ))}
            </div>
          )}

          {view === 'readings' && (
            <>
              <Toolbar>
                <SearchBox value={q} onChange={setQ} placeholder="Cari unit atau nomor invoice" />
                <Tabs
                  value={type}
                  onChange={setType}
                  items={[
                    { value: 'all', label: 'Semua' },
                    { value: 'water', label: 'Air' },
                    { value: 'electricity', label: 'Listrik' },
                  ]}
                />
              </Toolbar>
              <DataTable
                rows={readingRows}
                selectedId={selId}
                onRow={(r) => {
                  setCreating(false)
                  setSelId(selId === r.id ? null : r.id)
                }}
                cols={[
                  { label: 'Unit', render: (r) => <Cell main={r.unit} sub={r.utility_type === 'water' ? 'Air' : 'Listrik'} /> },
                  { label: 'Tanggal baca', render: (r) => fmtDate(r.reading_date) },
                  { label: 'Meter awal', render: (r) => num(r.initial_meter), num: true },
                  { label: 'Meter akhir', render: (r) => num(r.final_meter), num: true },
                  { label: 'Pemakaian', render: (r) => <b>{`${num(r.usage_total)} ${unitOf(r.utility_type)}`}</b>, num: true },
                  {
                    label: 'Invoice',
                    render: (r) =>
                      r.utility_type === 'electricity' ? (
                        <span className="text-muted">Prabayar</span>
                      ) : r.invoice_number ? (
                        <Badge tone="success">{r.invoice_number}</Badge>
                      ) : (
                        <Badge tone="warning">Belum dibuat</Badge>
                      ),
                  },
                ]}
                mobile={(r) => ({
                  title: `${r.unit} · ${r.utility_type === 'water' ? 'Air' : 'Listrik'}`,
                  sub: `${num(r.initial_meter)} → ${num(r.final_meter)}`,
                  end: <b>{`${num(r.usage_total)} ${unitOf(r.utility_type)}`}</b>,
                })}
              />
            </>
          )}

          {view === 'tokens' && (
            <>
              <Toolbar>
                <SearchBox value={q} onChange={setQ} placeholder="Cari unit, nama, invoice, atau kode token" />
              </Toolbar>
              <DataTable
                rows={tokenRows}
                selectedId={selId}
                onRow={(t) => setSelId(selId === t.id ? null : t.id)}
                cols={[
                  { label: 'Invoice', render: (t) => <span className="mono">{t.invoice_number}</span> },
                  { label: 'Unit', render: (t) => <Cell main={t.unit} sub={t.resident} /> },
                  { label: 'Nominal', render: (t) => rupiah(t.nominal), num: true },
                  { label: 'Kode token', render: (t) => (t.token_code ? <span className="masked">{t.token_code}</span> : <span className="text-muted">-</span>) },
                  { label: 'Status', render: (t) => <Badge tone={tokenStatus[t.status].tone} pill>{tokenStatus[t.status].label}</Badge> },
                ]}
                mobile={(t) => ({
                  title: `${t.unit} · ${rupiah(t.nominal)}`,
                  sub: t.token_code ?? t.invoice_number,
                  end: <Badge tone={tokenStatus[t.status].tone}>{tokenStatus[t.status].label}</Badge>,
                })}
              />
            </>
          )}
        </div>

        <SidePanel
          open={panelOpen}
          onClose={close}
          title={creating ? 'Input meter' : selTariff ? `Tarif ${tariffMeta[selTariff.utility_type].label}` : selReading ? `Meter ${selReading.unit}` : selToken ? `Token ${selToken.unit}` : ''}
          sub={creating ? 'Catatan pembacaan meter bulan ini' : selTariff ? tariffMeta[selTariff.utility_type].note : selReading ? (selReading.utility_type === 'water' ? 'Air' : 'Listrik') : selToken?.resident}
        >
          {selTariff && (
            <TariffForm
              key={selTariff.id}
              tariff={selTariff}
              onSave={async (t) => {
                try {
                  await updateTariffApi(t.id, { rate_per_unit: t.rate_per_unit, admin_fee: t.admin_fee })
                  reloadTariffs()
                } catch {
                  setLocalTariffs((l) => l.map((x) => (x.id === t.id ? t : x)))
                }
                setToast(`Tarif ${tariffMeta[t.utility_type].label} diperbarui. Berlaku untuk tagihan berikutnya.`)
              }}
            />
          )}
          {creating && (
            <ReadingForm
              readings={readings}
              onSave={async (r) => {
                try {
                  await createUtilityRecordApi({ unit_id: Number(r.unit) || 1, utility_type: r.utility_type, initial_meter: r.initial_meter, final_meter: r.final_meter, reading_date: r.reading_date })
                  reloadReadings()
                } catch {
                  setLocalReadings((l) => [r, ...l])
                }
                setCreating(false)
                setSelId(r.id)
                setToast(`Meter ${r.unit} dicatat: ${num(r.usage_total)} ${unitOf(r.utility_type)}.`)
              }}
            />
          )}
          {selReading && (
            <>
              <KV
                items={[
                  ['Meter awal', num(selReading.initial_meter, 2)],
                  ['Meter akhir', num(selReading.final_meter, 2)],
                  ['Pemakaian', `${num(selReading.usage_total)} ${unitOf(selReading.utility_type)}`],
                  ['Tanggal baca', fmtDate(selReading.reading_date)],
                  ['Invoice', selReading.invoice_number ?? (selReading.utility_type === 'electricity' ? 'Prabayar' : 'Belum dibuat')],
                ]}
              />
              {selReading.utility_type === 'water' && (
                <Section title="Tagihan air">
                  <div className="sum">
                    <div className="between">
                      <span className="text-muted">
                        {num(selReading.usage_total)} m³ × {rupiah(water.rate_per_unit)}
                      </span>
                      <span>{rupiah(selReading.usage_total * water.rate_per_unit)}</span>
                    </div>
                    <div className="between">
                      <span className="text-muted">Biaya admin</span>
                      <span>{rupiah(water.admin_fee)}</span>
                    </div>
                    <div className="divider" />
                    <div className="between">
                      <b>Total</b>
                      <b>{rupiah(selReading.usage_total * water.rate_per_unit + water.admin_fee)}</b>
                    </div>
                  </div>
                  {!selReading.invoice_number && (
                    <Actions>
                      <button
                        className="btn btn-primary"
                        onClick={() => {
                          const invNum = `INV/2026/11/${String(80 + readings.length).padStart(4, '0')}`
                          setLocalReadings((l) => l.map((x) => (x.id === selReading.id ? { ...x, invoice_number: invNum } : x)))
                          setToast(`Invoice air ${invNum} untuk ${selReading.unit} dibuat.`)
                        }}
                      >
                        Buat invoice air
                      </button>
                    </Actions>
                  )}
                </Section>
              )}
            </>
          )}
          {selToken && (
            <>
              <KV
                items={[
                  ['Invoice', selToken.invoice_number],
                  ['Nominal', rupiah(selToken.nominal)],
                  ['Status', <Badge key="s" tone={tokenStatus[selToken.status].tone}>{tokenStatus[selToken.status].label}</Badge>],
                ]}
              />
              {selToken.token_code && (
                <div className="pay-box">
                  <div className="text-xs text-muted">Kode token PLN</div>
                  <span className="va">{selToken.token_code}</span>
                </div>
              )}
              {selToken.status === 'failed' && (
                <Actions>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      setLocalTokens((l) => l.map((x) => (x.id === selToken.id ? { ...x, status: 'pending' } : x)))
                      setToast('Transaksi token dikirim ulang ke PLN.')
                    }}
                  >
                    Proses ulang
                  </button>
                </Actions>
              )}
            </>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function TariffForm({ tariff, onSave }: { tariff: ATariff; onSave: (t: ATariff) => void }) {
  const [rate, setRate] = useState(String(tariff.rate_per_unit))
  const [fee, setFee] = useState(String(tariff.admin_fee))
  const valid = Number(rate) > 0 && Number(fee) >= 0
  return (
    <>
      <TextField label={`Tarif per ${tariffMeta[tariff.utility_type].per} (Rp)`} type="number" value={rate} onChange={setRate} />
      <TextField label="Biaya admin (Rp)" type="number" value={fee} onChange={setFee} />
      <div className="text-xs text-muted">Perubahan tidak mengubah invoice yang sudah dibuat.</div>
      <Actions>
        <button className="btn btn-primary" disabled={!valid} onClick={() => onSave({ ...tariff, rate_per_unit: Number(rate), admin_fee: Number(fee) })}>
          Simpan tarif
        </button>
      </Actions>
    </>
  )
}

function ReadingForm({ readings, onSave }: { readings: AReading[]; onSave: (r: AReading) => void }) {
  const units = aUnits.filter((u) => u.status === 'occupied').sort((a, b) => a.unit_number.localeCompare(b.unit_number))
  const [unit, setUnit] = useState(units[0].unit_number)
  const [type, setType] = useState<AReading['utility_type']>('water')
  const last = readings.find((r) => r.unit === unit && r.utility_type === type)
  const [initial, setInitial] = useState('')
  const [final, setFinal] = useState('')
  const init = initial === '' ? last?.final_meter ?? 0 : Number(initial)
  const usage = Number(final) - init
  const valid = final !== '' && usage > 0

  return (
    <>
      <SelectField label="Unit" value={unit} onChange={(v) => { setUnit(v); setInitial('') }} options={units.map((u) => ({ value: u.unit_number, label: u.unit_number }))} />
      <Segmented
        label="Jenis"
        value={type}
        onChange={(v) => { setType(v); setInitial('') }}
        options={[
          { value: 'water', label: 'Air' },
          { value: 'electricity', label: 'Listrik' },
        ]}
      />
      <div className="date-pair">
        <TextField label="Meter awal" type="number" value={initial === '' ? String(init) : initial} onChange={setInitial} hint={last ? 'Dari pembacaan terakhir' : undefined} />
        <TextField label="Meter akhir" type="number" value={final} onChange={setFinal} />
      </div>
      <div className="sum">
        <div className="between">
          <span className="text-muted">Pemakaian</span>
          <b className={final !== '' && usage <= 0 ? 'due-danger' : ''}>{final === '' ? '-' : `${num(usage, 2)} ${unitOf(type)}`}</b>
        </div>
        {final !== '' && usage <= 0 && <div className="text-xs due-danger">Meter akhir harus lebih besar dari meter awal.</div>}
      </div>
      <Actions>
        <button
          className="btn btn-primary"
          disabled={!valid}
          onClick={() =>
            onSave({ id: `rd-${Date.now()}`, unit, utility_type: type, initial_meter: init, final_meter: Number(final), usage_total: usage, reading_date: '2026-11-28', invoice_number: null })
          }
        >
          Simpan catatan
        </button>
      </Actions>
    </>
  )
}

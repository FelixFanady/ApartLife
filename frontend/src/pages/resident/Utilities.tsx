import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, BarChart, SectionHead, rupiah } from '@/components/ui'
import { EmptyState } from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { Pagination, usePagination } from '@/components/Pagination'
import { SkeletonUtilities } from '@/components/Skeleton'
import { TOKEN_NOMINALS, paymentStatus } from '@/lib/constants'
import { useAuth } from '@/auth/AuthContext'
import { apiBuyToken, useApiInvoices, useApiMe, useApiTariffs, useApiTokenPurchases, useApiUtilityRecords } from '@/lib/hooks'
import '@/styles/utilities.css'

type UtilityType = 'electricity' | 'water'

type UtilityRow = {
  id: string
  unit_id: number
  invoice_id: string | null
  utility_type: UtilityType
  label: string
  initial_meter: number
  final_meter: number
  usage_total: number
  reading_date: string
}

const meta: Record<UtilityType, { label: string; icon: IconName; unit: string }> = {
  electricity: { label: 'Listrik', icon: 'bolt', unit: 'kWh' },
  water: { label: 'Air', icon: 'droplet', unit: 'm³' },
}

const num = (n: number, d = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d })
const monthName = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Utilities() {
  const { session } = useAuth()
  const { busy, toast, runWithLock } = useFeedback()
  const { data: me } = useApiMe()
  const uid = session?.unitId ?? me?.unit?.id ?? undefined

  const { data: apiTariffsRaw, status: tStatus } = useApiTariffs()
  const { data: apiRecordsElec, status: eStatus } = useApiUtilityRecords(uid ? { unit_id: uid, utility_type: 'electricity' } : undefined)
  const { data: apiRecordsWater } = useApiUtilityRecords(uid ? { unit_id: uid, utility_type: 'water' } : undefined)
  const { data: apiTokensRaw, reload: reloadTokens } = useApiTokenPurchases(uid ? { unit_id: uid } : undefined)
  const { data: apiInvoices, reload: reloadInvoices } = useApiInvoices(uid ? { unit_id: uid } : undefined)

  const tariffs = useMemo(() => {
    const elec = apiTariffsRaw?.find((t) => t.utility_type === 'electricity_token')
    const water = apiTariffsRaw?.find((t) => t.utility_type === 'water')
    return {
      electricity: {
        rate_per_unit: elec ? parseFloat(elec.rate_per_unit) : 1444.7,
        admin_fee: elec ? parseFloat(elec.admin_fee) : 2500,
      },
      water: {
        rate_per_unit: water ? parseFloat(water.rate_per_unit) : 4500,
        admin_fee: water ? parseFloat(water.admin_fee) : 2500,
      },
    }
  }, [apiTariffsRaw])

  const recordsMap = useMemo<Record<UtilityType, UtilityRow[]>>(
    () => ({
      electricity: [...(apiRecordsElec ?? [])].reverse().map((r) => ({
        id: r.id,
        unit_id: r.unit_id,
        invoice_id: r.invoice_id ?? null,
        utility_type: 'electricity',
        label: new Date(r.reading_date).toLocaleDateString('id-ID', { month: 'short' }),
        initial_meter: parseFloat(r.initial_meter),
        final_meter: parseFloat(r.final_meter),
        usage_total: parseFloat(r.usage_total),
        reading_date: r.reading_date,
      })),
      water: [...(apiRecordsWater ?? [])].reverse().map((r) => ({
        id: r.id,
        unit_id: r.unit_id,
        invoice_id: r.invoice_id ?? null,
        utility_type: 'water',
        label: new Date(r.reading_date).toLocaleDateString('id-ID', { month: 'short' }),
        initial_meter: parseFloat(r.initial_meter),
        final_meter: parseFloat(r.final_meter),
        usage_total: parseFloat(r.usage_total),
        reading_date: r.reading_date,
      })),
    }),
    [apiRecordsElec, apiRecordsWater],
  )

  const tokens = useMemo(
    () =>
      (apiTokensRaw ?? []).map((t) => ({
        id: t.id,
        unit_id: t.unit_id,
        invoice_id: t.invoice_id,
        invoice_number: t.invoice_number,
        nominal: parseFloat(t.nominal),
        token_code: t.token_code ?? null,
        status: t.status,
      })),
    [apiTokensRaw],
  )

  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab') as UtilityType | null
  const [type, setType] = useState<UtilityType>(tabParam === 'water' ? 'water' : 'electricity')
  const records = recordsMap[type]
  const [selIdx, setSelIdx] = useState(0)
  const [nominal, setNominal] = useState<number>(100_000)
  const [notice, setNotice] = useState<{ amount: number; invoiceNumber: string } | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    setSelIdx(Math.max(0, records.length - 1))
  }, [records.length, type])

  useEffect(() => {
    if (tabParam === 'water' || tabParam === 'electricity') {
      setType(tabParam)
      setParams({}, { replace: true })
    }
  }, [tabParam, setParams])

  const kwhOf = (val: number) => Math.floor((val / tariffs.electricity.rate_per_unit) * 10) / 10
  const costOf = (r: UtilityRow) =>
    r.utility_type === 'water'
      ? Math.round(r.usage_total * tariffs.water.rate_per_unit + tariffs.water.admin_fee)
      : Math.round(r.usage_total * tariffs.electricity.rate_per_unit)

  const m = meta[type]
  const sel = records[selIdx] ?? records[records.length - 1]
  const prev = selIdx > 0 ? records[selIdx - 1] : undefined
  const delta = sel && prev && prev.usage_total > 0 ? ((sel.usage_total - prev.usage_total) / prev.usage_total) * 100 : null
  const avg = records.length > 0 ? records.reduce((s, r) => s + r.usage_total, 0) / records.length : 0
  const peak = records.length > 0 ? Math.max(...records.map((r) => r.usage_total)) : 0
  const isWater = type === 'water'
  const total = nominal + tariffs.electricity.admin_fee

  const buy = async () => {
    await runWithLock(async () => {
      try {
        const res = await apiBuyToken(nominal)
        reloadTokens()
        reloadInvoices()
        const invNum = res.invoice.invoice_number
        setNotice({ amount: parseFloat(res.invoice.total_amount), invoiceNumber: invNum })
        toast(`Invoice token ${invNum} berhasil dibuat.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal membeli token listrik.', 'error')
      }
    }, 'Membuat pesanan token...')
  }

  const copy = (id: string, code: string | null) => {
    if (!code) return
    navigator.clipboard?.writeText(code.replace(/\s/g, '')).then(() => {
      setCopiedId(id)
      toast('Kode token disalin.', 'info')
      setTimeout(() => setCopiedId(null), 1500)
    })
  }

  const heroStats: { icon: IconName; value: string; label: string }[] = [
    { icon: 'chart', value: `${num(avg)} ${m.unit}`, label: 'Rata-rata pemakaian' },
    { icon: 'arrowUpRight', value: `${num(peak)} ${m.unit}`, label: 'Tertinggi' },
    { icon: 'receipt', value: sel ? rupiah(costOf(sel)) : rupiah(0), label: isWater ? 'Tagihan bulan ini' : 'Perkiraan biaya' },
  ]

  const latestWaterInv = (apiInvoices ?? [])
    .filter((i) => i.invoice_type === 'water')
    .sort((a, b) => b.invoice_number.localeCompare(a.invoice_number))[0]

  const digits = String(Math.floor(sel?.final_meter ?? 0)).padStart(6, '0').split('')
  const firstSignificant = digits.findIndex((d) => d !== '0')

  const reversedRecords = useMemo(() => [...records].reverse(), [records])
  const recordsPager = usePagination(reversedRecords, [type])
  const tokensPager = usePagination(tokens, [type])

  if ((tStatus === 'loading' && !apiTariffsRaw) || (eStatus === 'loading' && !apiRecordsElec)) {
    return <SkeletonUtilities />
  }

  return (
    <div className={`util ${isWater ? 'is-water' : ''} ${isWater && latestWaterInv ? 'has-water-bill' : ''}`}>
      <div className="util-top">
        <div>
          <h1 className="h-page">Utilitas</h1>
          <div className="text-sm text-muted">
            {me?.unit ? `Unit ${me.unit.unit_number} · Tower ${me.unit.tower_block}` : 'Pemakaian listrik & air unit'}
          </div>
        </div>
        <div className="util-tabs" role="tablist" aria-label="Jenis utilitas">
          {(['electricity', 'water'] as UtilityType[]).map((t) => (
            <button key={t} role="tab" aria-selected={type === t} onClick={() => setType(t)}>
              <Icon name={meta[t].icon} size={18} />
              {meta[t].label}
            </button>
          ))}
        </div>
      </div>

      <section className="card-hero util-hero">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="text-sm text-muted">{sel ? `Pemakaian ${monthName(sel.reading_date)}` : 'Belum ada pencatatan meter'}</div>
            <div className="util-big">
              {num(sel?.usage_total ?? 0)}
              <span>{m.unit}</span>
            </div>
            {delta !== null && prev && (
              <span className={`delta ${delta <= 0 ? 'down' : 'up'}`}>
                <Icon name={delta <= 0 ? 'arrowDownRight' : 'arrowUpRight'} size={14} strokeWidth={2.4} />
                {delta <= 0 ? 'Turun' : 'Naik'} {num(Math.abs(delta))}% dari {prev.label}
              </span>
            )}
          </div>
          <span className="util-hero-icon">
            <Icon name={m.icon} size={24} />
          </span>
        </div>
        <div className="util-hero-stats">
          {heroStats.map((s) => (
            <div key={s.label} className="hero-stat">
              <span className="hero-stat-icon">
                <Icon name={s.icon} size={17} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="hero-stat-val">{s.value}</div>
                <div className="text-xs text-muted">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card util-meter">
        <div className="card-head">
          <div>
            <div className="h-card">Pembacaan meter</div>
            <div className="text-xs text-muted">{sel ? `Dicatat ${fmtDate(sel.reading_date)}` : 'Menunggu pencatatan admin'}</div>
          </div>
          <Badge tone={sel ? 'success' : 'neutral'} pill>
            {sel ? 'Tercatat' : 'Kosong'}
          </Badge>
        </div>
        <div className="odometer" aria-label={`Angka meter ${num(sel?.final_meter ?? 0)} ${m.unit}`}>
          {digits.map((d, i) => (
            <span key={i} className={`digit ${firstSignificant !== -1 && i < firstSignificant ? 'dim' : ''}`}>
              {d}
            </span>
          ))}
          <span className="odo-unit">{m.unit}</span>
        </div>
        <div className="meter-pair">
          <div>
            <span>Meter awal</span>
            <b>{num(sel?.initial_meter ?? 0, 2)}</b>
          </div>
          <Icon name="chevronRight" size={18} />
          <div>
            <span>Meter akhir</span>
            <b>{num(sel?.final_meter ?? 0, 2)}</b>
          </div>
        </div>
        <div className="meter-foot">
          <span className="text-muted">
            Tarif {rupiah(isWater ? tariffs.water.rate_per_unit : tariffs.electricity.rate_per_unit)} / {m.unit}
          </span>
          <b>
            {num(sel?.usage_total ?? 0)} {m.unit} terpakai
          </b>
        </div>
      </section>

      <div className="util-main">
        <section className="card util-chart">
          <div className="card-head">
            <div>
              <div className="h-card">Riwayat pemakaian</div>
              <div className="text-xs text-muted">Klik batang untuk melihat bulan lain</div>
            </div>
          </div>
          {records.length === 0 ? (
            <EmptyState icon="chart" title="Belum ada data pemakaian" />
          ) : (
            <>
              <BarChart data={records.map((r) => ({ label: r.label, value: r.usage_total }))} highlight={selIdx} unit={m.unit} onSelect={setSelIdx} />
              {sel && (
                <div className="chart-foot">
                  <span className="text-muted">{monthName(sel.reading_date)}</span>
                  <span>
                    <b>
                      {num(sel.usage_total)} {m.unit}
                    </b>
                    <span className="text-muted"> · {rupiah(costOf(sel))}</span>
                  </span>
                </div>
              )}
            </>
          )}
        </section>

        <section className="card util-records">
          <div className="card-head">
            <div className="h-card">Riwayat pembacaan meter</div>
            <span className="text-sm text-muted">{records.length} bulan</span>
          </div>
          {records.length === 0 ? (
            <EmptyState icon="receipt" title="Belum ada riwayat meter" />
          ) : (
            <>
              <div className="table-wrap desktop-table">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Bulan</th>
                      <th className="num">Meter awal</th>
                      <th className="num">Meter akhir</th>
                      <th className="num">Pemakaian</th>
                      <th className="num">{isWater ? 'Tagihan' : 'Perkiraan'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recordsPager.pagedItems.map((r) => {
                      const i = records.indexOf(r)
                      return (
                        <tr key={r.id} className={`clickable ${i === selIdx ? 'sel' : ''}`} onClick={() => setSelIdx(i)}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{monthName(r.reading_date)}</div>
                            <div className="text-xs text-muted">Dibaca {fmtDate(r.reading_date)}</div>
                          </td>
                          <td className="num">{num(r.initial_meter, 2)}</td>
                          <td className="num">{num(r.final_meter, 2)}</td>
                          <td className="num" style={{ fontWeight: 700 }}>
                            {num(r.usage_total)} {m.unit}
                          </td>
                          <td className="num">{rupiah(costOf(r))}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="list mobile-list">
                {recordsPager.pagedItems.map((r) => {
                  const i = records.indexOf(r)
                  return (
                    <button key={r.id} className={`record-row ${i === selIdx ? 'sel' : ''}`} onClick={() => setSelIdx(i)}>
                      <div style={{ minWidth: 0 }}>
                        <div className="row-title">{monthName(r.reading_date)}</div>
                        <div className="row-sub">
                          {num(r.initial_meter)} → {num(r.final_meter)}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <b>
                          {num(r.usage_total)} {m.unit}
                        </b>
                        <div className="row-sub">{rupiah(costOf(r))}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
              <Pagination
                page={recordsPager.page}
                pageSize={recordsPager.pageSize}
                total={recordsPager.total}
                onPageChange={recordsPager.setPage}
                onPageSizeChange={recordsPager.setPageSize}
              />
            </>
          )}
        </section>
      </div>

      <div className="util-aside">
        {!isWater ? (
          <section className="card util-side">
            <div className="stack" style={{ gap: 14 }}>
              <div className="card-head">
                <div>
                  <div className="h-card">Beli token listrik</div>
                  <div className="text-xs text-muted">Kode token muncul setelah pembayaran lunas</div>
                </div>
                <span className="stat-icon util-bolt">
                  <Icon name="bolt" size={18} />
                </span>
              </div>
              <div className="field">
                <span className="field-label">Pilih nominal token</span>
                <div className="nominal-grid" role="group" aria-label="Pilih nominal">
                  {TOKEN_NOMINALS.map((n) => (
                    <button key={n} className="nominal" aria-pressed={nominal === n} onClick={() => setNominal(n)}>
                      {`Rp${n / 1000}rb`}
                      <span>≈ {num(kwhOf(n), 1)} kWh</span>
                    </button>
                  ))}
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 'var(--r-sm)',
                  background: 'var(--green-50)',
                  border: '1px solid var(--green-100)',
                  fontSize: 12.5,
                  color: 'var(--green-900)',
                }}
              >
                <Icon name="bolt" size={16} style={{ flex: 'none', marginTop: 2 }} />
                <div>
                  Estimasi <b>≈ {num(kwhOf(nominal), 1)} kWh</b> (tarif {rupiah(tariffs.electricity.rate_per_unit)}/kWh). Bayar tagihan lalu tunggu verifikasi admin.
                </div>
              </div>
            </div>

            <div className="stack" style={{ gap: 12 }}>
              <div className="sum">
                <div className="between">
                  <span className="text-muted">Nominal token</span>
                  <span>{rupiah(nominal)}</span>
                </div>
                <div className="between">
                  <span className="text-muted">Biaya admin</span>
                  <span>{rupiah(tariffs.electricity.admin_fee)}</span>
                </div>
                <div className="divider" />
                <div className="between">
                  <b>Total bayar</b>
                  <b>{rupiah(total)}</b>
                </div>
              </div>
              <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={busy} onClick={() => void buy()}>
                {busy ? 'Memproses...' : 'Beli token'}
              </button>
              {notice !== null && (
                <div className="notice" style={{ alignItems: 'flex-start' }}>
                  <Icon name="check" size={18} style={{ flex: 'none', marginTop: 2 }} />
                  <span>
                    Invoice {notice.invoiceNumber} ({rupiah(notice.amount)}) dibuat.{' '}
                    <Link to="/app/tagihan" style={{ textDecoration: 'underline' }}>
                      Bayar di Tagihan
                    </Link>
                  </span>
                </div>
              )}
            </div>
          </section>
        ) : (
          latestWaterInv && (
            <section className="card util-side">
              <div className="card-head">
                <div>
                  <div className="h-card">Tagihan air terakhir</div>
                  <div className="text-xs text-muted">{latestWaterInv.invoice_number}</div>
                </div>
                <span className="stat-icon util-drop">
                  <Icon name="droplet" size={18} />
                </span>
              </div>
              <div>
                <div className="num-xl">{rupiah(parseFloat(latestWaterInv.total_amount))}</div>
                <Badge tone={(paymentStatus[latestWaterInv.payment_status] ?? { tone: 'neutral' as const }).tone}>
                  {(paymentStatus[latestWaterInv.payment_status] ?? { label: latestWaterInv.payment_status }).label}
                </Badge>
              </div>
              <Link to="/app/tagihan" className="btn btn-primary btn-block" style={{ height: 48 }}>
                Lihat di Tagihan
              </Link>
            </section>
          )
        )}
      </div>

      {!isWater && (
        <section className="util-history">
          <SectionHead title="Riwayat token" action={<span className="text-sm text-muted">{tokens.length} transaksi</span>} />
          {tokens.length === 0 ? (
            <EmptyState icon="bolt" title="Belum ada pembelian token" />
          ) : (
            <div className="list">
              {tokensPager.pagedItems.map((t) => (
                <div key={t.id} className="row token-row">
                  <span className="row-icon util-bolt">
                    <Icon name="bolt" size={20} />
                  </span>
                    <div className="row-main">
                      <div className="row-title">
                        {rupiah(t.nominal)} <span className="text-xs text-muted">≈ {num(kwhOf(t.nominal), 1)} kWh</span>
                      </div>
                      <div className={`row-sub ${t.token_code ? 'token-code' : ''}`}>
                        {t.token_code ? `${t.token_code} · Sudah ditambahkan ke meter` : 'Menunggu pembayaran'}
                      </div>
                    </div>
                    <div className="row-end">
                      {t.status === 'success' ? (
                        <div className="row-flex" style={{ gap: 6 }}>
                          <Badge tone="success">Sudah Digunakan</Badge>
                          {t.token_code && (
                            <button className="btn btn-soft btn-sm" onClick={() => copy(t.id, t.token_code)} aria-label="Salin kode token">
                              <Icon name={copiedId === t.id ? 'check' : 'copy'} size={15} />
                              {copiedId === t.id ? 'Tersalin' : 'Salin'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <Badge tone={t.status === 'failed' ? 'danger' : 'warning'}>{t.status === 'failed' ? 'Gagal' : 'Pending'}</Badge>
                      )}
                      <span className="text-xs text-muted">{t.invoice_number}</span>
                    </div>
                </div>
              ))}
            </div>
          )}
          <Pagination
            page={tokensPager.page}
            pageSize={tokensPager.pageSize}
            total={tokensPager.total}
            onPageChange={tokensPager.setPage}
            onPageSizeChange={tokensPager.setPageSize}
          />
        </section>
      )}
    </div>
  )
}

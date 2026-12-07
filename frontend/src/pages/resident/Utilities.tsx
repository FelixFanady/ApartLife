import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { Badge, BarChart, SectionHead, rupiah } from '@/components/ui'
import {
  createTokenPurchase,
  paymentStatus,
  tariffs as mockTariffs,
  unit,
  useInvoices,
  useTokenPurchases,
  utilityRecords,
  type TokenPurchase,
  type UtilityRecord,
  type UtilityType,
} from '@/data/mock'
import { useAuth } from '@/auth/AuthContext'
import { useApiTariffs, useApiUtilityRecords, useApiTokenPurchases, apiBuyToken } from '@/lib/hooks'
import '@/styles/utilities.css'

const NOMINALS = [20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000]

const meta: Record<UtilityType, { label: string; icon: IconName; unit: string }> = {
  electricity: { label: 'Listrik', icon: 'bolt', unit: 'kWh' },
  water: { label: 'Air', icon: 'droplet', unit: 'm³' },
}

const num = (n: number, d = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d })
const monthName = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const kwhOf = (nominal: number) => Math.floor((nominal / mockTariffs.electricity.rate_per_unit) * 10) / 10

/** Listrik: perkiraan dari tarif per kWh. Air: pemakaian * tarif dasar + biaya admin (sesuai utility_tariffs). */
function costOf(r: UtilityRecord, activeTariffs = mockTariffs) {
  if (r.utility_type === 'water') {
    const t = activeTariffs.water
    return Math.round(r.usage_total * t.rate_per_unit + t.admin_fee)
  }
  return Math.round(r.usage_total * activeTariffs.electricity.rate_per_unit)
}

export default function Utilities() {
  const { session } = useAuth()
  const uid = session?.unitId

  const { data: apiTariffsRaw } = useApiTariffs()
  const { data: apiRecordsElec } = useApiUtilityRecords(uid ? { unit_id: uid, utility_type: 'electricity' } : undefined)
  const { data: apiRecordsWater } = useApiUtilityRecords(uid ? { unit_id: uid, utility_type: 'water' } : undefined)
  const { data: apiTokensRaw, reload: reloadTokens } = useApiTokenPurchases(uid ? { unit_id: uid } : undefined)

  // Tarif dari API atau mock
  const tariffs = apiTariffsRaw && apiTariffsRaw.length > 0
    ? {
        electricity: { rate_per_unit: parseFloat(apiTariffsRaw.find((t) => t.utility_type === 'electricity_token')?.rate_per_unit ?? String(mockTariffs.electricity.rate_per_unit)), admin_fee: parseFloat(apiTariffsRaw.find((t) => t.utility_type === 'electricity_token')?.admin_fee ?? String(mockTariffs.electricity.admin_fee)) },
        water: { rate_per_unit: parseFloat(apiTariffsRaw.find((t) => t.utility_type === 'water')?.rate_per_unit ?? String(mockTariffs.water.rate_per_unit)), admin_fee: parseFloat(apiTariffsRaw.find((t) => t.utility_type === 'water')?.admin_fee ?? String(mockTariffs.water.admin_fee)) },
      }
    : mockTariffs

  // Utility records dari API atau mock
  const apiRecordsMap: Record<UtilityType, UtilityRecord[]> = {
    electricity: apiRecordsElec && apiRecordsElec.length > 0
      ? apiRecordsElec.map((r) => ({ id: r.id, unit_id: String(r.unit_id), invoice_id: r.invoice_id ?? null, utility_type: 'electricity' as UtilityType, label: new Date(r.reading_date).toLocaleDateString('id-ID', { month: 'short' }), initial_meter: parseFloat(r.initial_meter), final_meter: parseFloat(r.final_meter), usage_total: parseFloat(r.usage_total), reading_date: r.reading_date }))
      : utilityRecords.electricity,
    water: apiRecordsWater && apiRecordsWater.length > 0
      ? apiRecordsWater.map((r) => ({ id: r.id, unit_id: String(r.unit_id), invoice_id: r.invoice_id ?? null, utility_type: 'water' as UtilityType, label: new Date(r.reading_date).toLocaleDateString('id-ID', { month: 'short' }), initial_meter: parseFloat(r.initial_meter), final_meter: parseFloat(r.final_meter), usage_total: parseFloat(r.usage_total), reading_date: r.reading_date }))
      : utilityRecords.water,
  }

  // Token purchases dari API atau mock
  const apiTokenList: TokenPurchase[] | null = apiTokensRaw && apiTokensRaw.length > 0
    ? apiTokensRaw.map((t) => ({ id: t.id, unit_id: unit.id, invoice_id: t.invoice_id, invoice_number: t.invoice_number, nominal: parseFloat(t.nominal), token_code: t.token_code ?? null, status: t.status as TokenPurchase['status'] }))
    : null

  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab') as UtilityType | null
  const [type, setType] = useState<UtilityType>(tabParam === 'water' ? 'water' : 'electricity')
  const records = apiRecordsMap[type]
  const [selIdx, setSelIdx] = useState(records.length - 1)
  const mockTokens = useTokenPurchases()
  const tokens: TokenPurchase[] = apiTokenList ?? mockTokens
  const invoices = useInvoices()
  const [nominal, setNominal] = useState(100_000)
  const [notice, setNotice] = useState<{ amount: number; invoiceNumber: string } | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    if (tabParam === 'water' || tabParam === 'electricity') {
      setType(tabParam)
      setSelIdx(apiRecordsMap[tabParam].length - 1)
      setParams({}, { replace: true })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabParam, setParams])

  const m = meta[type]
  const sel = records[selIdx] ?? records[records.length - 1]
  const prev = records[selIdx - 1]
  const delta = prev ? ((sel.usage_total - prev.usage_total) / prev.usage_total) * 100 : null
  const avg = records.reduce((s, r) => s + r.usage_total, 0) / records.length
  const peak = Math.max(...records.map((r) => r.usage_total))
  const isWater = type === 'water'
  const total = nominal + tariffs.electricity.admin_fee

  const switchType = (t: UtilityType) => {
    setType(t)
    setSelIdx(utilityRecords[t].length - 1)
  }

  const buy = async () => {
    try {
      const res = await apiBuyToken(nominal)
      reloadTokens()
      setNotice({ amount: parseFloat(res.invoice.total_amount), invoiceNumber: res.invoice.invoice_number })
    } catch {
      const inv = createTokenPurchase(nominal)
      setNotice({ amount: inv.total_amount, invoiceNumber: inv.invoice_number })
    }
  }

  const copy = (t: TokenPurchase) => {
    if (!t.token_code) return
    navigator.clipboard?.writeText(t.token_code.replace(/\s/g, '')).then(() => {
      setCopiedId(t.id)
      setTimeout(() => setCopiedId(null), 1500)
    })
  }

  const heroStats: { icon: IconName; value: string; label: string }[] = [
    { icon: 'chart', value: `${num(avg)} ${m.unit}`, label: 'Rata-rata 6 bulan' },
    { icon: 'arrowUpRight', value: `${num(peak)} ${m.unit}`, label: 'Tertinggi' },
    { icon: 'receipt', value: rupiah(costOf(sel)), label: isWater ? 'Tagihan bulan ini' : 'Perkiraan biaya' },
  ]

  const latestWaterInv = [...invoices].filter((i) => i.invoice_type === 'water').sort((a, b) => b.invoice_number.localeCompare(a.invoice_number))[0]
  const digits = String(Math.floor(sel.final_meter)).padStart(6, '0').split('')
  const firstSignificant = digits.findIndex((d) => d !== '0')

  return (
    <div className={`util ${isWater ? 'is-water' : ''}`}>
      <div className="util-top">
        <div>
          <h1 className="h-page">Utilitas</h1>
          <div className="text-sm text-muted">
            Unit {unit.unit_number} · Tower {unit.tower_block}
          </div>
        </div>
        <div className="util-tabs" role="tablist" aria-label="Jenis utilitas">
          {(['electricity', 'water'] as UtilityType[]).map((t) => (
            <button key={t} role="tab" aria-selected={type === t} onClick={() => switchType(t)}>
              <Icon name={meta[t].icon} size={18} />
              {meta[t].label}
            </button>
          ))}
        </div>
      </div>

      {/* Ringkasan bulan terpilih */}
      <section className="card-hero util-hero">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="text-sm text-muted">Pemakaian {monthName(sel.reading_date)}</div>
            <div className="util-big">
              {num(sel.usage_total)}
              <span>{m.unit}</span>
            </div>
            {delta !== null && (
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

      {/* Pembacaan meter */}
      <section className="card util-meter">
        <div className="card-head">
          <div>
            <div className="h-card">Pembacaan meter</div>
            <div className="text-xs text-muted">Dicatat {fmtDate(sel.reading_date)}</div>
          </div>
          <Badge tone="success" pill>
            Tercatat
          </Badge>
        </div>
        <div className="odometer" aria-label={`Angka meter ${num(sel.final_meter)} ${m.unit}`}>
          {digits.map((d, i) => (
            <span key={i} className={`digit ${i < firstSignificant ? 'dim' : ''}`}>
              {d}
            </span>
          ))}
          <span className="odo-unit">{m.unit}</span>
        </div>
        <div className="meter-pair">
          <div>
            <span>Meter awal</span>
            <b>{num(sel.initial_meter, 2)}</b>
          </div>
          <Icon name="chevronRight" size={18} />
          <div>
            <span>Meter akhir</span>
            <b>{num(sel.final_meter, 2)}</b>
          </div>
        </div>
        <div className="meter-foot">
          <span className="text-muted">
            Tarif {rupiah(isWater ? tariffs.water.rate_per_unit : tariffs.electricity.rate_per_unit)} / {m.unit}
          </span>
          <b>
            {num(sel.usage_total)} {m.unit} terpakai
          </b>
        </div>
      </section>

      {/* Kolom kiri (desktop): grafik + riwayat meter */}
      <div className="util-main">
        {/* Grafik */}
        <section className="card util-chart">
          <div className="card-head">
            <div>
              <div className="h-card">Pemakaian 6 bulan</div>
              <div className="text-xs text-muted">Pencet batang untuk melihat bulan lain · garis oranye = rata-rata</div>
            </div>
          </div>
          <BarChart data={records.map((r) => ({ label: r.label, value: r.usage_total }))} highlight={selIdx} unit={m.unit} onSelect={setSelIdx} />
          <div className="chart-foot">
            <span className="text-muted">{monthName(sel.reading_date)}</span>
            <span>
              <b>
                {num(sel.usage_total)} {m.unit}
              </b>
              <span className="text-muted"> · {rupiah(costOf(sel))}</span>
            </span>
          </div>
        </section>

        {/* Riwayat pembacaan meter */}
        <section className="card util-records">
          <div className="card-head">
            <div className="h-card">Riwayat pembacaan meter</div>
            <span className="text-sm text-muted">{records.length} bulan</span>
          </div>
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
                {[...records].reverse().map((r) => {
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
            {[...records].reverse().map((r) => {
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
        </section>
      </div>

      {/* Kolom kanan (desktop): beli token / tagihan air + riwayat token */}
      <div className="util-aside">
        {!isWater ? (
          <section className="card util-side">
            <div className="card-head">
              <div>
                <div className="h-card">Beli token listrik</div>
                <div className="text-xs text-muted">Kode token muncul setelah pembayaran lunas</div>
              </div>
              <span className="stat-icon util-bolt">
                <Icon name="bolt" size={18} />
              </span>
            </div>
            <div className="nominal-grid" role="group" aria-label="Pilih nominal">
              {NOMINALS.map((n) => (
                <button key={n} className="nominal" aria-pressed={nominal === n} onClick={() => setNominal(n)}>
                  {n >= 1_000_000 ? 'Rp1 jt' : `Rp${n / 1000}rb`}
                  <span>≈ {num(kwhOf(n), 1)} kWh</span>
                </button>
              ))}
            </div>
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
            <button className="btn btn-primary btn-block" style={{ height: 48 }} onClick={buy}>
              Beli token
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
                <div className="num-xl">{rupiah(latestWaterInv.total_amount)}</div>
                <Badge tone={paymentStatus[latestWaterInv.payment_status].tone}>{paymentStatus[latestWaterInv.payment_status].label}</Badge>
              </div>
              <div className="sum">
                {latestWaterInv.items.map((it) => (
                  <div className="between" key={it.label}>
                    <span className="text-muted">{it.label}</span>
                    <span>{rupiah(it.amount)}</span>
                  </div>
                ))}
              </div>
              <Link to="/app/tagihan" className="btn btn-primary btn-block" style={{ height: 48 }}>
                Lihat di Tagihan
              </Link>
            </section>
          )
        )}

        {/* Riwayat token */}
        {!isWater && (
          <section className="util-history">
            <SectionHead title="Riwayat token" action={<span className="text-sm text-muted">{tokens.length} transaksi</span>} />
            <div className="list">
              {tokens.map((t) => (
                <div key={t.id} className="row token-row">
                  <span className="row-icon util-bolt">
                    <Icon name="bolt" size={20} />
                  </span>
                  <div className="row-main">
                    <div className="row-title">
                      {rupiah(t.nominal)} <span className="text-xs text-muted">≈ {num(kwhOf(t.nominal), 1)} kWh</span>
                    </div>
                    <div className={`row-sub ${t.token_code ? 'token-code' : ''}`}>{t.token_code ?? 'Menunggu pembayaran'}</div>
                  </div>
                  <div className="row-end">
                    {t.token_code ? (
                      <button className="btn btn-soft btn-sm" onClick={() => copy(t)} aria-label="Salin kode token">
                        <Icon name={copiedId === t.id ? 'check' : 'copy'} size={15} />
                        {copiedId === t.id ? 'Tersalin' : 'Salin'}
                      </button>
                    ) : (
                      <Badge tone={t.status === 'failed' ? 'danger' : 'warning'}>{t.status === 'failed' ? 'Gagal' : 'Pending'}</Badge>
                    )}
                    <span className="text-xs text-muted">{t.invoice_number}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

import { useCallback, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { FormPanel, MobileAction, PageHead, TextField, TileChoice, Toast, Upload } from '@/components/PageKit'
import { unit } from '@/data/mock'
import { vehicles as seed, type Vehicle } from '@/data/resident'

const typeMeta = {
  car: { label: 'Mobil', icon: 'car', tone: 'green' },
  motorcycle: { label: 'Motor', icon: 'bike', tone: 'blue' },
} as const

const rules = [
  'Satu slot mobil dan satu slot motor untuk setiap unit.',
  'Kendaraan tamu parkir di area P2 dengan izin tamu.',
  'Kecepatan maksimal 10 km/jam di area parkir.',
  'Kendaraan yang tidak terdaftar dikenakan tarif parkir umum.',
]

export default function Vehicles() {
  const [list, setList] = useState<Vehicle[]>(seed)
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const [plate, setPlate] = useState('')
  const [type, setType] = useState<'car' | 'motorcycle'>('car')
  const [model, setModel] = useState('')
  const [stnk, setStnk] = useState<File | null>(null)

  const closeSheet = useCallback(() => setSheet(false), [])
  const cars = list.filter((v) => v.vehicle_type === 'car').length
  const bikes = list.length - cars
  const carSlot = list.find((v) => v.vehicle_type === 'car' && v.slot)?.slot
  const plateOk = /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{0,3}$/.test(plate.trim())
  const duplicate = list.some((v) => v.plate_number.replace(/\s/g, '') === plate.replace(/\s/g, ''))
  const canSubmit = plateOk && !duplicate && model.trim().length >= 3 && !!stnk

  const submit = () => {
    if (!canSubmit) return
    const v: Vehicle = {
      id: `vh${list.length + 1}`,
      plate_number: plate.trim().replace(/\s+/g, ' '),
      vehicle_type: type,
      brand_model: model.trim(),
      status: 'inactive',
      pending: true,
      created_at: 'Hari ini',
      stnk_until: '--.--',
    }
    setList((l) => [...l, v])
    setPlate('')
    setModel('')
    setStnk(null)
    setSheet(false)
    setToast(`${v.plate_number} didaftarkan. Admin akan memverifikasi STNK dan memberikan slot parkir.`)
  }

  return (
    <div className="svc">
      <PageHead title="Kendaraan" desc={`Kendaraan terdaftar untuk unit ${unit.unit_number}`} />

      <section className="card-hero svc-hero">
        <div className="stack" style={{ gap: 14 }}>
          <div className="text-sm text-muted">Kendaraan terdaftar</div>
          <div className="svc-hero-big">
            {list.length}
            <span>kendaraan</span>
          </div>
          <div className="svc-facts">
            <span className="svc-fact">
              <Icon name="car" size={14} /> {cars} mobil
            </span>
            <span className="svc-fact">
              <Icon name="bike" size={14} /> {bikes} motor
            </span>
            <span className="svc-fact">
              <Icon name="card" size={14} /> Gerbang otomatis baca plat
            </span>
          </div>
        </div>
        {carSlot && (
          <div className="pickup-code">
            <span>Slot mobil kamu</span>
            <b>{carSlot.slot_code}</b>
            <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>{carSlot.zone}</span>
          </div>
        )}
      </section>

      <div className="svc-grid">
        <div className="svc-col">
          <MobileAction label="Daftarkan kendaraan" onClick={() => setSheet(true)} />
          <Toast text={toast} onClose={() => setToast(null)} />
          <section className="stack">
            <SectionHead title="Kendaraan saya" action={<span className="text-sm text-muted">{list.length} kendaraan</span>} />
            <div className="veh-grid">
              {list.map((v) => {
                const t = typeMeta[v.vehicle_type]
                return (
                  <article key={v.id} className="card veh-card">
                    <div className="veh-top">
                      <span className="plate">
                        {v.plate_number}
                        <small>{v.stnk_until}</small>
                      </span>
                      {v.pending ? (
                        <Badge tone="warning" pill>
                          Menunggu verifikasi
                        </Badge>
                      ) : (
                        <Badge tone={v.status === 'active' ? 'success' : 'neutral'} pill>
                          {v.status === 'active' ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      )}
                    </div>
                    <div className="row-flex" style={{ gap: 12 }}>
                      <span className={`tile-icon soft-${t.tone}`} style={{ width: 42, height: 42 }}>
                        <Icon name={t.icon} size={20} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="row-title">{v.brand_model}</div>
                        <div className="row-sub">
                          {t.label} · terdaftar {v.created_at}
                        </div>
                      </div>
                    </div>
                    <div className="slot-box">
                      <Icon name="pin" size={18} style={{ color: 'var(--muted)', flex: 'none' }} />
                      {v.slot ? (
                        <div>
                          <div className="text-xs text-muted">Slot parkir · {v.slot.zone}</div>
                          <b>{v.slot.slot_code}</b>
                        </div>
                      ) : (
                        <div className="text-sm text-muted">Slot diberikan setelah admin menyetujui pendaftaran.</div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="card svc-late">
            <div className="h-card" style={{ marginBottom: 12 }}>
              Aturan parkir
            </div>
            <ol className="rules">
              {rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          </section>
        </div>

        <FormPanel open={sheet} onClose={closeSheet} title="Daftarkan kendaraan" sub="Disetujui admin dalam 1×24 jam" icon="car">
          <TileChoice
            label="Jenis kendaraan"
            value={type}
            onChange={setType}
            options={[
              { value: 'car', ...typeMeta.car },
              { value: 'motorcycle', ...typeMeta.motorcycle },
            ]}
          />
          <TextField
            label="Nomor polisi"
            icon="card"
            value={plate}
            onChange={setPlate}
            placeholder="B 1234 ABC"
            maxLength={12}
            uppercase
            hint={duplicate ? 'Plat ini sudah terdaftar.' : plate && !plateOk ? 'Format plat belum sesuai, contoh B 1234 ABC.' : undefined}
          />
          {plate && plateOk && (
            <div style={{ textAlign: 'center' }}>
              <span className="plate">
                {plate.trim().replace(/\s+/g, ' ')}
                <small>PRATINJAU</small>
              </span>
            </div>
          )}
          <TextField label="Merek, model, warna" icon="car" value={model} onChange={setModel} placeholder="Contoh: Toyota Avanza Silver" maxLength={100} />
          <Upload label="Foto STNK" file={stnk} onFile={setStnk} />
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!canSubmit} onClick={submit}>
            Kirim pendaftaran
          </button>
          {!canSubmit && <div className="text-xs text-muted">Isi nomor polisi, merek/model, dan unggah foto STNK.</div>}
        </FormPanel>
      </div>
    </div>
  )
}

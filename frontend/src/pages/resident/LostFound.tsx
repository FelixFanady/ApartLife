import { useCallback, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, SectionHead } from '@/components/ui'
import { EmptyState, FormPanel, MobileAction, PageHead, Segmented, TextField, TileChoice, Toast, Upload } from '@/components/PageKit'
import { lfCategory, lostItems, type LostItem } from '@/data/resident'

type TypeFilter = 'all' | 'found' | 'lost' | 'mine'

export default function LostFound() {
  const [list, setList] = useState<LostItem[]>(lostItems)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [catFilter, setCatFilter] = useState('all')
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const [type, setType] = useState<'lost' | 'found'>('lost')
  const [name, setName] = useState('')
  const [cat, setCat] = useState('electronics')
  const [loc, setLoc] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)

  const closeSheet = useCallback(() => setSheet(false), [])
  const shown = list.filter(
    (i) =>
      (typeFilter === 'all' || (typeFilter === 'mine' ? i.mine : i.type === typeFilter)) && (catFilter === 'all' || i.category === catFilter),
  )
  const canSubmit = name.trim().length >= 3 && loc.trim().length >= 3

  const submit = () => {
    if (!canSubmit) return
    const item: LostItem = {
      id: `lf${list.length + 1}`,
      type,
      item_name: name.trim(),
      category: cat,
      location_found: loc.trim(),
      status: 'open',
      date: 'Hari ini',
      mine: true,
    }
    setList((l) => [item, ...l])
    setName('')
    setLoc('')
    setPhoto(null)
    setSheet(false)
    setToast(
      type === 'lost'
        ? `Laporan kehilangan "${item.item_name}" dibuat. Kami kabari kalau ada barang yang cocok.`
        : `Terima kasih! Serahkan "${item.item_name}" ke front desk lobby Tower A.`,
    )
  }

  const claim = (id: string) => {
    setList((l) => l.map((i) => (i.id === id ? { ...i, claim_pending: true } : i)))
    setToast('Klaim diajukan. Bawa kartu identitas ke front desk untuk verifikasi dan serah terima.')
  }
  const markFound = (id: string) => setList((l) => l.map((i) => (i.id === id ? { ...i, status: 'closed' } : i)))

  return (
    <div className="svc">
      <PageHead title="Lost & Found" desc="Barang hilang dan temuan di lingkungan apartemen" />

      <div className="svc-grid">
        <div className="svc-col">
          <MobileAction label="Laporkan barang" onClick={() => setSheet(true)} />
          <Toast text={toast} onClose={() => setToast(null)} />
          <section className="stack">
            <SectionHead title="Katalog barang" action={<span className="text-sm text-muted">{shown.length} barang</span>} />
            <div className="chips scroll" role="group" aria-label="Jenis laporan">
              {(
                [
                  ['all', 'Semua'],
                  ['found', 'Ditemukan'],
                  ['lost', 'Hilang'],
                  ['mine', 'Laporan saya'],
                ] as [TypeFilter, string][]
              ).map(([k, l]) => (
                <button key={k} className="chip" aria-pressed={typeFilter === k} onClick={() => setTypeFilter(k)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="chips scroll" role="group" aria-label="Kategori">
              <button className="chip" aria-pressed={catFilter === 'all'} onClick={() => setCatFilter('all')}>
                Semua kategori
              </button>
              {Object.entries(lfCategory).map(([k, c]) => (
                <button key={k} className="chip" aria-pressed={catFilter === k} onClick={() => setCatFilter(k)}>
                  <Icon name={c.icon} size={14} style={{ marginRight: 6 }} />
                  {c.label}
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <EmptyState icon="search" title="Tidak ada barang" text="Coba ubah filter jenis atau kategori." />
            ) : (
              <div className="lf-grid">
                {shown.map((i) => {
                  const c = lfCategory[i.category]
                  const done = i.status !== 'open'
                  return (
                    <article key={i.id} className="lf-card" style={done ? { opacity: 0.6 } : undefined}>
                      <div className={`lf-photo soft-${c.tone}`}>
                        <Badge tone={i.type === 'found' ? 'success' : 'danger'} pill>
                          {i.type === 'found' ? 'Ditemukan' : 'Hilang'}
                        </Badge>
                        <Icon name={c.icon} size={34} />
                      </div>
                      <div className="lf-body">
                        <div>
                          <div className="row-title">{i.item_name}</div>
                          <div className="text-xs text-muted">{c.label}</div>
                        </div>
                        <div className="info-line" style={{ display: 'grid', gap: 4 }}>
                          <span>
                            <Icon name="pin" size={13} /> {i.location_found}
                          </span>
                          <span>
                            <Icon name="clock" size={13} /> {i.date}
                          </span>
                        </div>
                        {i.status === 'claimed' && <Badge tone="neutral">Sudah diklaim</Badge>}
                        {i.status === 'closed' && <Badge tone="success">Selesai</Badge>}
                        {i.status === 'open' && i.type === 'found' && !i.mine &&
                          (i.claim_pending ? (
                            <Badge tone="warning">Klaim diajukan</Badge>
                          ) : (
                            <button className="btn btn-soft btn-sm btn-block" onClick={() => claim(i.id)}>
                              Ini milik saya
                            </button>
                          ))}
                        {i.status === 'open' && i.mine && i.type === 'lost' && (
                          <button className="btn btn-ghost btn-sm btn-block" onClick={() => markFound(i.id)}>
                            Sudah ketemu
                          </button>
                        )}
                        {i.status === 'open' && i.mine && i.type === 'found' && <Badge tone="info">Laporan saya</Badge>}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <FormPanel open={sheet} onClose={closeSheet} title="Laporkan barang" sub="Laporan tampil di katalog untuk semua penghuni" icon="search">
          <Segmented
            label="Jenis laporan"
            value={type}
            onChange={setType}
            options={[
              { value: 'lost', label: 'Saya kehilangan' },
              { value: 'found', label: 'Saya menemukan' },
            ]}
          />
          <label className="field">
            <span className="field-label">Nama barang</span>
            <span className="input">
              <Icon name="box" size={18} />
              <input id="lf-name" value={name} maxLength={150} placeholder="Contoh: Dompet kulit hitam" onChange={(e) => setName(e.target.value)} />
            </span>
          </label>
          <TileChoice label="Kategori" value={cat} onChange={setCat} options={Object.entries(lfCategory).map(([value, m]) => ({ value, ...m }))} />
          <TextField
            label={type === 'lost' ? 'Lokasi terakhir terlihat' : 'Lokasi ditemukan'}
            icon="pin"
            value={loc}
            onChange={setLoc}
            placeholder="Contoh: Lift Tower A, lantai 12"
            maxLength={150}
          />
          <Upload label="Foto barang (opsional)" file={photo} onFile={setPhoto} />
          <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!canSubmit} onClick={submit}>
            Kirim laporan
          </button>
        </FormPanel>
      </div>
    </div>
  )
}

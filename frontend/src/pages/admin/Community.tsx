// Halaman admin: Pindahan & Renovasi, Lost & Found, Darurat, Pengumuman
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
import { alertType, annCategory, lfCategory, permitStatus, permitType } from '@/data/resident'
import { aAlerts, aAnns, aLost, aPermits, alertStatusA, securityStaff, type AAlert, type AAnn, type ALost, type APermit } from '@/data/admin'

/* ================= Pindahan & Renovasi ================= */

export function AdminPermits() {
  const [list, setList] = useState<APermit[]>(aPermits)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | APermit['status']>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  const rows = useMemo(() => list.filter((p) => (filter === 'all' || p.status === filter) && match(q, p.unit, p.resident, p.contractor_name)), [list, filter, q])
  const sel = list.find((p) => p.id === selId) ?? null
  const count = (s: 'all' | APermit['status']) => (s === 'all' ? list.length : list.filter((p) => p.status === s).length)
  const update = (p: APermit, msg: string) => {
    setList((l) => l.map((x) => (x.id === p.id ? p : x)))
    setToast(msg)
    setReason('')
  }

  return (
    <div className="adm">
      <PageHead title="Pindahan & Renovasi" desc="Pengajuan izin aktivitas dan deposit jaminan" />
      <Kpis
        items={[
          { label: 'Menunggu persetujuan', value: count('submitted'), tone: count('submitted') ? 'warning' : undefined },
          { label: 'Berjalan', value: count('in_progress') + count('approved') },
          { label: 'Deposit ditahan', value: rupiah(list.filter((p) => p.deposit_paid && !['deposit_refunded', 'rejected'].includes(p.status)).reduce((s, p) => s + p.deposit_amount, 0)) },
          { label: 'Selesai', value: count('completed') + count('deposit_refunded'), tone: 'success' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari unit, penghuni, atau kontraktor" />
          </Toolbar>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={(['all', 'submitted', 'approved', 'in_progress', 'completed', 'rejected'] as const).map((s) => ({ value: s, label: s === 'all' ? 'Semua' : permitStatus[s].label, count: count(s) }))}
          />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={(p) => {
              setReason('')
              setSelId(selId === p.id ? null : p.id)
            }}
            cols={[
              { label: 'Jenis', render: (p) => <Cell main={permitType[p.permit_type].label} sub={`Diajukan ${fmtDate(p.created_at)}`} /> },
              { label: 'Unit', render: (p) => <Cell main={p.unit} sub={p.resident} /> },
              { label: 'Periode', render: (p) => `${fmtDate(p.start_date)}${p.end_date !== p.start_date ? ` – ${fmtDate(p.end_date)}` : ''}` },
              { label: 'Pekerja', render: (p) => p.worker_count, num: true },
              { label: 'Deposit', render: (p) => <Cell main={rupiah(p.deposit_amount)} sub={p.deposit_paid ? 'Lunas' : 'Belum dibayar'} />, num: true },
              { label: 'Status', render: (p) => <Badge tone={permitStatus[p.status].tone} pill>{permitStatus[p.status].label}</Badge> },
            ]}
            mobile={(p) => ({
              title: `${permitType[p.permit_type].label} · ${p.unit}`,
              sub: `${fmtDate(p.start_date)} · ${p.contractor_name}`,
              end: <Badge tone={permitStatus[p.status].tone}>{permitStatus[p.status].label}</Badge>,
            })}
          />
        </div>
        <SidePanel open={!!sel} onClose={close} title={sel ? permitType[sel.permit_type].label : ''} sub={sel ? `${sel.unit} · ${sel.resident}` : undefined}>
          {sel && (
            <>
              <KV
                items={[
                  ['Periode', `${fmtDate(sel.start_date)} – ${fmtDate(sel.end_date)}`],
                  ['Kontraktor', sel.contractor_name],
                  ['Pekerja', `${sel.worker_count} orang`],
                  ['Deposit', `${rupiah(sel.deposit_amount)} · ${sel.deposit_paid ? 'lunas' : 'belum dibayar'}`],
                  ['Status', <Badge key="s" tone={permitStatus[sel.status].tone}>{permitStatus[sel.status].label}</Badge>],
                ]}
              />
              {sel.notes && <div className="quote">{sel.notes}</div>}
              {sel.reject_reason && <div className="quote">Alasan ditolak: {sel.reject_reason}</div>}
              {sel.status === 'submitted' && (
                <Section title="Keputusan">
                  <div className="text-sm text-muted">Menyetujui akan membuat invoice deposit {rupiah(sel.deposit_amount)} untuk {sel.unit}.</div>
                  <TextArea label="Alasan (wajib kalau ditolak)" value={reason} onChange={setReason} maxLength={200} />
                  <Actions>
                    <button className="btn btn-primary" onClick={() => update({ ...sel, status: 'approved' }, `Izin ${sel.unit} disetujui. Invoice deposit dibuat.`)}>
                      Setujui
                    </button>
                    <button className="btn btn-danger" disabled={reason.trim().length < 5} onClick={() => update({ ...sel, status: 'rejected', reject_reason: reason.trim() }, `Izin ${sel.unit} ditolak.`)}>
                      Tolak
                    </button>
                  </Actions>
                </Section>
              )}
              {sel.status === 'approved' && (
                <Actions>
                  <button className="btn btn-primary" disabled={!sel.deposit_paid} onClick={() => update({ ...sel, status: 'in_progress' }, 'Aktivitas dimulai. Security diberi tahu.')}>
                    Mulai aktivitas
                  </button>
                  {!sel.deposit_paid && <div className="text-xs text-muted">Menunggu deposit dibayar.</div>}
                </Actions>
              )}
              {sel.status === 'in_progress' && (
                <Actions>
                  <button className="btn btn-primary" onClick={() => update({ ...sel, status: 'completed' }, 'Aktivitas selesai. Jadwalkan pengecekan area.')}>
                    Tandai selesai
                  </button>
                </Actions>
              )}
              {sel.status === 'completed' && (
                <Section title="Pengembalian deposit">
                  <div className="text-sm text-muted">Kembalikan deposit setelah area dicek tidak ada kerusakan.</div>
                  <Actions>
                    <button className="btn btn-primary" onClick={() => update({ ...sel, status: 'deposit_refunded' }, `Deposit ${rupiah(sel.deposit_amount)} dikembalikan ke ${sel.resident}.`)}>
                      Kembalikan deposit
                    </button>
                  </Actions>
                </Section>
              )}
            </>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

/* ================= Lost & Found ================= */

export function AdminLostFound() {
  const [list, setList] = useState<ALost[]>(aLost)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'found' | 'lost' | 'claim'>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  const inF = (i: ALost, f: typeof filter) => (f === 'all' ? true : f === 'claim' ? !!i.claim_pending && i.status === 'open' : i.type === f)
  const rows = useMemo(() => list.filter((i) => inF(i, filter) && match(q, i.item_name, i.location_found, i.reporter)), [list, filter, q])
  const sel = list.find((i) => i.id === selId) ?? null
  const update = (i: ALost, msg: string) => {
    setList((l) => l.map((x) => (x.id === i.id ? i : x)))
    setToast(msg)
  }
  const stBadge = (i: ALost) =>
    i.status === 'open' ? (i.claim_pending ? <Badge tone="warning" pill>Ada klaim</Badge> : <Badge tone="info" pill>Terbuka</Badge>) : i.status === 'claimed' ? <Badge tone="success" pill>Diklaim</Badge> : <Badge tone="neutral" pill>Ditutup</Badge>

  return (
    <div className="adm">
      <PageHead title="Lost & Found" desc="Moderasi laporan barang dan verifikasi klaim" />
      <Kpis
        items={[
          { label: 'Barang temuan disimpan', value: list.filter((i) => i.type === 'found' && i.status === 'open').length },
          { label: 'Klaim perlu diverifikasi', value: list.filter((i) => inF(i, 'claim')).length, tone: 'warning' },
          { label: 'Laporan kehilangan', value: list.filter((i) => i.type === 'lost' && i.status === 'open').length },
          { label: 'Sudah kembali', value: list.filter((i) => i.status !== 'open').length, tone: 'success' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari barang, lokasi, atau pelapor" />
          </Toolbar>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'Semua', count: list.length },
              { value: 'claim', label: 'Ada klaim', count: list.filter((i) => inF(i, 'claim')).length },
              { value: 'found', label: 'Ditemukan', count: list.filter((i) => i.type === 'found').length },
              { value: 'lost', label: 'Hilang', count: list.filter((i) => i.type === 'lost').length },
            ]}
          />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={(i) => setSelId(selId === i.id ? null : i.id)}
            cols={[
              { label: 'Barang', render: (i) => <Cell main={i.item_name} sub={lfCategory[i.category].label} /> },
              { label: 'Jenis', render: (i) => <Badge tone={i.type === 'found' ? 'success' : 'danger'}>{i.type === 'found' ? 'Ditemukan' : 'Hilang'}</Badge> },
              { label: 'Lokasi', render: (i) => i.location_found },
              { label: 'Pelapor', render: (i) => <Cell main={i.reporter} sub={i.date} /> },
              { label: 'Status', render: stBadge },
            ]}
            mobile={(i) => ({ title: i.item_name, sub: `${i.location_found} · ${i.date}`, end: stBadge(i) })}
          />
        </div>
        <SidePanel open={!!sel} onClose={close} title={sel?.item_name ?? ''} sub={sel ? `${sel.type === 'found' ? 'Ditemukan' : 'Hilang'} · ${lfCategory[sel.category].label}` : undefined}>
          {sel && (
            <>
              <div className="proof" style={{ height: 120 }}>
                <Icon name={lfCategory[sel.category].icon} size={28} />
                Foto barang
              </div>
              <KV
                items={[
                  ['Lokasi', sel.location_found],
                  ['Tanggal', sel.date],
                  ['Pelapor', sel.reporter],
                  ...(sel.claimant ? ([['Pengklaim', sel.claimant]] as [string, string][]) : []),
                ]}
              />
              {sel.status === 'open' && sel.claim_pending && (
                <Section title="Verifikasi klaim">
                  <div className="text-sm text-muted">Cocokkan ciri barang dan kartu identitas {sel.claimant ?? 'pengklaim'} di front desk.</div>
                  <Actions>
                    <button className="btn btn-primary" onClick={() => update({ ...sel, status: 'claimed', claim_pending: false }, `${sel.item_name} diserahkan ke ${sel.claimant ?? 'pemilik'}.`)}>
                      Serahkan barang
                    </button>
                    <button className="btn btn-danger" onClick={() => update({ ...sel, claim_pending: false, claimant: undefined }, 'Klaim ditolak. Barang tetap di katalog.')}>
                      Tolak klaim
                    </button>
                  </Actions>
                </Section>
              )}
              {sel.status === 'open' && !sel.claim_pending && (
                <Actions>
                  <button className="btn btn-ghost" onClick={() => update({ ...sel, status: 'closed' }, 'Laporan ditutup dan disembunyikan dari katalog.')}>
                    Tutup laporan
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

/* ================= Darurat ================= */

export function AdminEmergency() {
  const [list, setList] = useState<AAlert[]>(aAlerts)
  const [selId, setSelId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [handler, setHandler] = useState(securityStaff[1])
  const close = useCallback(() => setSelId(null), [])
  const live = list.filter((a) => a.status === 'triggered' || a.status === 'responding')
  const history = list.filter((a) => !live.includes(a))
  const sel = list.find((a) => a.id === selId) ?? null

  useEffect(() => setHandler(securityStaff[1]), [selId])

  const update = (a: AAlert, msg: string) => {
    setList((l) => l.map((x) => (x.id === a.id ? a : x)))
    setToast(msg)
  }

  return (
    <div className="adm">
      <PageHead title="Darurat" desc="Peringatan dari tombol darurat penghuni" />
      <Kpis
        items={[
          { label: 'Aktif sekarang', value: live.length, tone: live.length ? 'danger' : undefined },
          { label: 'Belum ditangani', value: list.filter((a) => a.status === 'triggered').length, tone: 'danger' },
          { label: 'Rata-rata respons', value: '4 menit', sub: '3 bulan terakhir' },
          { label: 'Alarm palsu', value: list.filter((a) => a.status === 'false_alarm').length },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <AdminLayout panelOpen={!!sel}>
        <div className="adm-main">
          {live.map((a) => (
            <section key={a.id} className="alert-live">
              <div className="alert-live-head">
                <span className="pulse" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-title" style={{ color: 'var(--danger)' }}>
                    {alertType[a.alert_type].label} · Unit {a.unit}
                  </div>
                  <div className="row-sub">
                    {a.triggered_by} · {a.created_at.slice(11)} · {a.handled_by ? `ditangani ${a.handled_by}` : 'belum ada petugas'}
                  </div>
                </div>
                <Badge tone={alertStatusA[a.status].tone} pill>{alertStatusA[a.status].label}</Badge>
              </div>
              <Actions>
                {a.status === 'triggered' && (
                  <button className="btn btn-primary" onClick={() => update({ ...a, status: 'responding', handled_by: securityStaff[0] }, `${securityStaff[0]} ditugaskan ke unit ${a.unit}.`)}>
                    Kirim {securityStaff[0]}
                  </button>
                )}
                <button className="btn btn-ghost" onClick={() => setSelId(a.id)}>
                  Detail
                </button>
              </Actions>
            </section>
          ))}
          {live.length === 0 && <div className="card text-sm text-muted">Tidak ada peringatan aktif.</div>}

          <DataTable
            rows={history}
            selectedId={selId}
            onRow={(a) => setSelId(selId === a.id ? null : a.id)}
            cols={[
              { label: 'Waktu', render: (a) => a.created_at },
              { label: 'Jenis', render: (a) => alertType[a.alert_type].label },
              { label: 'Unit', render: (a) => <Cell main={a.unit} sub={a.triggered_by} /> },
              { label: 'Petugas', render: (a) => a.handled_by ?? '-' },
              { label: 'Status', render: (a) => <Badge tone={alertStatusA[a.status].tone}>{alertStatusA[a.status].label}</Badge> },
            ]}
            mobile={(a) => ({ title: `${alertType[a.alert_type].label} · ${a.unit}`, sub: a.created_at, end: <Badge tone={alertStatusA[a.status].tone}>{alertStatusA[a.status].label}</Badge> })}
          />
        </div>
        <SidePanel open={!!sel} onClose={close} title={sel ? `${alertType[sel.alert_type].label} · ${sel.unit}` : ''} sub={sel?.created_at}>
          {sel && (
            <>
              <KV
                items={[
                  ['Pelapor', sel.triggered_by],
                  ['Unit', sel.unit],
                  ['Petugas', sel.handled_by ?? 'Belum ada'],
                  ['Status', <Badge key="s" tone={alertStatusA[sel.status].tone}>{alertStatusA[sel.status].label}</Badge>],
                  ...(sel.resolved_at ? ([['Selesai', sel.resolved_at]] as [string, string][]) : []),
                ]}
              />
              {(sel.status === 'triggered' || sel.status === 'responding') && (
                <Section title="Tindakan">
                  <SelectField label="Petugas" value={handler} onChange={setHandler} options={securityStaff.map((s) => ({ value: s, label: s }))} />
                  <Actions>
                    <button className="btn btn-soft" onClick={() => update({ ...sel, status: 'responding', handled_by: handler }, `${handler} menangani kejadian di ${sel.unit}.`)}>
                      Tugaskan
                    </button>
                    <button className="btn btn-primary" onClick={() => update({ ...sel, status: 'resolved', handled_by: sel.handled_by ?? handler, resolved_at: '2026-11-28 16:05' }, 'Kejadian ditandai selesai.')}>
                      Selesai
                    </button>
                    <button className="btn btn-ghost" onClick={() => update({ ...sel, status: 'false_alarm', resolved_at: '2026-11-28 16:05' }, 'Ditandai alarm palsu.')}>
                      Alarm palsu
                    </button>
                  </Actions>
                </Section>
              )}
            </>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

/* ================= Pengumuman ================= */

export function AdminAnnouncements() {
  const [list, setList] = useState<AAnn[]>(aAnns)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const rows = useMemo(
    () => list.filter((a) => (filter === 'all' || (filter === 'published' ? a.is_published : !a.is_published)) && match(q, a.title, a.author)).sort((a, b) => b.date.localeCompare(a.date)),
    [list, filter, q],
  )
  const sel = list.find((a) => a.id === selId) ?? null
  const save = (a: AAnn) => {
    setList((l) => (l.some((x) => x.id === a.id) ? l.map((x) => (x.id === a.id ? a : x)) : [a, ...l]))
    setToast(a.is_published ? `"${a.title}" dipublikasikan ke penghuni.` : `"${a.title}" disimpan sebagai draf.`)
    setCreating(false)
    setSelId(a.id)
  }

  return (
    <div className="adm">
      <PageHead
        title="Pengumuman"
        desc="Informasi resmi untuk penghuni"
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setSelId(null)
              setCreating(true)
            }}
          >
            <Icon name="plus" size={18} /> Buat pengumuman
          </button>
        }
      />
      <Kpis
        items={[
          { label: 'Dipublikasikan', value: list.filter((a) => a.is_published).length },
          { label: 'Draf', value: list.filter((a) => !a.is_published).length },
          { label: 'Disematkan', value: list.filter((a) => a.pinned).length },
          { label: 'Darurat aktif', value: list.filter((a) => a.category === 'emergency' && a.is_published).length, tone: 'danger' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <AdminLayout panelOpen={!!sel || creating}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari judul atau penulis" />
            <Tabs
              value={filter}
              onChange={setFilter}
              items={[
                { value: 'all', label: 'Semua' },
                { value: 'published', label: 'Publik' },
                { value: 'draft', label: 'Draf' },
              ]}
            />
          </Toolbar>
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={(a) => {
              setCreating(false)
              setSelId(selId === a.id ? null : a.id)
            }}
            cols={[
              { label: 'Judul', render: (a) => <Cell main={`${a.pinned ? '📌 ' : ''}${a.title}`} sub={a.author} /> },
              { label: 'Kategori', render: (a) => <span className={`pin-cat cat-${a.category}`}>{annCategory[a.category].label}</span> },
              { label: 'Tanggal', render: (a) => fmtDate(a.date) },
              { label: 'Status', render: (a) => <Badge tone={a.is_published ? 'success' : 'neutral'}>{a.is_published ? 'Publik' : 'Draf'}</Badge> },
            ]}
            mobile={(a) => ({ title: a.title, sub: `${annCategory[a.category].label} · ${fmtDate(a.date)}`, end: <Badge tone={a.is_published ? 'success' : 'neutral'}>{a.is_published ? 'Publik' : 'Draf'}</Badge> })}
          />
        </div>
        <SidePanel open={!!sel || creating} onClose={close} title={creating ? 'Buat pengumuman' : 'Ubah pengumuman'} sub={sel ? `${sel.author} · ${fmtDate(sel.date)}` : 'Tampil di halaman Pengumuman penghuni'}>
          <AnnForm key={creating ? 'new' : selId ?? ''} ann={creating ? null : sel} onSave={save} />
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function AnnForm({ ann, onSave }: { ann: AAnn | null; onSave: (a: AAnn) => void }) {
  const [title, setTitle] = useState(ann?.title ?? '')
  const [content, setContent] = useState(ann?.content ?? '')
  const [cat, setCat] = useState(ann?.category ?? 'general')
  const [pinned, setPinned] = useState(ann?.pinned ?? false)
  const [published, setPublished] = useState(ann?.is_published ?? true)
  const valid = title.trim().length >= 5 && content.trim().length >= 10

  const build = (pub: boolean): AAnn => ({
    id: ann?.id ?? `an-${Date.now()}`,
    title: title.trim(),
    content: content.trim(),
    category: cat,
    pinned,
    is_published: pub,
    date: ann?.date ?? '2026-11-28',
    author: ann?.author ?? 'Sari Wulandari',
  })

  return (
    <>
      <TextField label="Judul" value={title} onChange={setTitle} maxLength={200} placeholder="Contoh: Pemeliharaan lift Tower A" />
      <SelectField label="Kategori" value={cat} onChange={setCat} options={Object.entries(annCategory).map(([value, c]) => ({ value, label: c.label }))} />
      <TextArea label="Isi pengumuman" value={content} onChange={setContent} maxLength={1000} placeholder="Tulis informasi lengkap: apa, kapan, di mana, dan apa yang perlu dilakukan penghuni." />
      <ToggleRow label="Sematkan di atas" sub="Hanya satu pengumuman yang tampil besar" on={pinned} onChange={setPinned} />
      <ToggleRow label="Publikasikan" sub="Matikan untuk menyimpan sebagai draf" on={published} onChange={setPublished} />
      <Actions>
        <button className="btn btn-primary" disabled={!valid} onClick={() => onSave(build(published))}>
          {published ? 'Publikasikan' : 'Simpan draf'}
        </button>
      </Actions>
    </>
  )
}

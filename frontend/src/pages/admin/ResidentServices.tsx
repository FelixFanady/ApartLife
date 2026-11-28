import { useCallback, useMemo, useState } from 'react'
import { Badge, rupiah } from '@/components/ui'
import { AdminLayout, Cell, DataTable, KV, Kpis, PageHead, SearchBox, Section, SidePanel, Tabs, Toast, Toolbar, Actions, match } from '@/components/AdminKit'
import { laundryService, laundryStatus, laundrySteps } from '@/data/mock'
import { aLaundry, aPackages, type ALaundry, type APackage } from '@/data/admin'

type View = 'packages' | 'laundry'

export default function AdminResidentServices() {
  const [view, setView] = useState<View>('packages')
  const [pkgs, setPkgs] = useState<APackage[]>(aPackages)
  const [orders] = useState<ALaundry[]>(aLaundry)
  const [q, setQ] = useState('')
  const [pkgFilter, setPkgFilter] = useState<'all' | APackage['status']>('waiting_pickup')
  const [lFilter, setLFilter] = useState('active')
  const [selId, setSelId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => setSelId(null), [])

  const pkgRows = useMemo(() => pkgs.filter((p) => (pkgFilter === 'all' || p.status === pkgFilter) && match(q, p.unit, p.recipient_name, p.receipt_number, p.courier_name)), [pkgs, pkgFilter, q])
  const lRows = useMemo(
    () => orders.filter((o) => (lFilter === 'all' || (lFilter === 'active' ? o.status !== 'completed' : o.status === lFilter)) && match(q, o.unit, o.resident)),
    [orders, lFilter, q],
  )
  const selPkg = view === 'packages' ? pkgs.find((p) => p.id === selId) ?? null : null
  const selOrder = view === 'laundry' ? orders.find((o) => o.id === selId) ?? null : null
  const waiting = pkgs.filter((p) => p.status === 'waiting_pickup')
  const omzet = orders.reduce((s, o) => s + o.total_cost, 0)

  return (
    <div className="adm">
      <PageHead title="Paket & Laundry" desc="Paket yang diterima front desk dan pesanan laundry internal" />
      <Kpis
        items={[
          { label: 'Paket menunggu', value: waiting.length, tone: waiting.length ? 'warning' : undefined, sub: `${waiting.filter((p) => p.received_at < '2026-11-27').length} lebih dari 1 hari` },
          { label: 'Paket diambil', value: pkgs.length - waiting.length },
          { label: 'Laundry aktif', value: orders.filter((o) => o.status !== 'completed').length, sub: `${orders.filter((o) => o.status === 'ready_for_pickup').length} siap diambil` },
          { label: 'Omzet laundry Nov', value: rupiah(omzet), tone: 'success' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />
      <Tabs
        value={view}
        onChange={(v) => {
          setView(v)
          setSelId(null)
        }}
        items={[
          { value: 'packages', label: 'Paket', count: waiting.length },
          { value: 'laundry', label: 'Laundry', count: orders.filter((o) => o.status !== 'completed').length },
        ]}
      />

      <AdminLayout panelOpen={!!selPkg || !!selOrder}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder={view === 'packages' ? 'Cari unit, penerima, kurir, atau resi' : 'Cari unit atau penghuni'} />
            {view === 'packages' ? (
              <Tabs
                value={pkgFilter}
                onChange={setPkgFilter}
                items={[
                  { value: 'waiting_pickup', label: 'Menunggu' },
                  { value: 'collected', label: 'Diambil' },
                  { value: 'all', label: 'Semua' },
                ]}
              />
            ) : (
              <Tabs
                value={lFilter}
                onChange={setLFilter}
                items={[
                  { value: 'active', label: 'Aktif' },
                  { value: 'ready_for_pickup', label: 'Siap diambil' },
                  { value: 'completed', label: 'Selesai' },
                  { value: 'all', label: 'Semua' },
                ]}
              />
            )}
          </Toolbar>

          {view === 'packages' ? (
            <DataTable
              rows={pkgRows}
              selectedId={selId}
              onRow={(p) => setSelId(selId === p.id ? null : p.id)}
              cols={[
                { label: 'Diterima', render: (p) => p.received_at.slice(5).replace('-', '/') },
                { label: 'Unit', render: (p) => <Cell main={p.unit} sub={p.recipient_name} /> },
                { label: 'Kurir', render: (p) => <Cell main={p.courier_name} sub={<span className="mono">{p.receipt_number}</span>} /> },
                { label: 'Petugas', render: (p) => p.received_by },
                { label: 'Status', render: (p) => <Badge tone={p.status === 'waiting_pickup' ? 'warning' : 'success'} pill>{p.status === 'waiting_pickup' ? 'Menunggu' : 'Diambil'}</Badge> },
              ]}
              mobile={(p) => ({
                title: `${p.unit} · ${p.courier_name}`,
                sub: `${p.recipient_name} · ${p.receipt_number}`,
                end: <Badge tone={p.status === 'waiting_pickup' ? 'warning' : 'success'}>{p.status === 'waiting_pickup' ? 'Menunggu' : 'Diambil'}</Badge>,
              })}
            />
          ) : (
            <DataTable
              rows={lRows}
              selectedId={selId}
              onRow={(o) => setSelId(selId === o.id ? null : o.id)}
              cols={[
                { label: 'Tanggal', render: (o) => o.created_at.slice(5).replace('-', '/') },
                { label: 'Unit', render: (o) => <Cell main={o.unit} sub={o.resident} /> },
                { label: 'Layanan', render: (o) => <Cell main={laundryService[o.service_type]} sub={o.weight_kg ? `${o.weight_kg} kg` : o.item_count ? `${o.item_count} item` : 'Belum ditimbang'} /> },
                { label: 'Staf', render: (o) => o.staff ?? <span className="text-muted">-</span> },
                { label: 'Biaya', render: (o) => (o.total_cost ? rupiah(o.total_cost) : '-'), num: true },
                { label: 'Status', render: (o) => <Badge tone={laundryStatus[o.status].tone} pill>{laundryStatus[o.status].label}</Badge> },
              ]}
              mobile={(o) => ({
                title: `${o.unit} · ${laundryService[o.service_type]}`,
                sub: `${o.resident} · ${o.total_cost ? rupiah(o.total_cost) : 'Belum ditimbang'}`,
                end: <Badge tone={laundryStatus[o.status].tone}>{laundryStatus[o.status].label}</Badge>,
              })}
            />
          )}
        </div>

        <SidePanel
          open={!!selPkg || !!selOrder}
          onClose={close}
          title={selPkg ? `Paket ${selPkg.courier_name}` : selOrder ? laundryService[selOrder.service_type] : ''}
          sub={selPkg ? `${selPkg.unit} · ${selPkg.recipient_name}` : selOrder ? `${selOrder.unit} · ${selOrder.resident}` : undefined}
        >
          {selPkg && (
            <>
              <div className="proof">Foto paket dari petugas</div>
              <KV
                items={[
                  ['Nomor resi', <span className="mono" key="r">{selPkg.receipt_number}</span>],
                  ['Diterima', selPkg.received_at],
                  ['Petugas penerima', selPkg.received_by],
                  ['Diambil', selPkg.collected_at ?? 'Belum'],
                ]}
              />
              {selPkg.status === 'waiting_pickup' && (
                <Actions>
                  <button className="btn btn-soft" onClick={() => setToast(`Pengingat dikirim ke ${selPkg.recipient_name}.`)}>
                    Kirim pengingat
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      setPkgs((l) => l.map((p) => (p.id === selPkg.id ? { ...p, status: 'collected', collected_at: '2026-11-28 16:00' } : p)))
                      setToast(`Paket ${selPkg.unit} ditandai sudah diambil.`)
                    }}
                  >
                    Tandai diambil
                  </button>
                </Actions>
              )}
            </>
          )}
          {selOrder && (
            <>
              <KV
                items={[
                  ['Berat / item', selOrder.weight_kg ? `${selOrder.weight_kg} kg` : selOrder.item_count ? `${selOrder.item_count} item` : 'Belum ditimbang'],
                  ['Biaya', selOrder.total_cost ? rupiah(selOrder.total_cost) : '-'],
                  ['Staf', selOrder.staff ?? '-'],
                  ['Status', <Badge key="s" tone={laundryStatus[selOrder.status].tone}>{laundryStatus[selOrder.status].label}</Badge>],
                ]}
              />
              {selOrder.notes && <div className="quote">Catatan: {selOrder.notes}</div>}
              <Section title="Progres">
                <ol className="timeline">
                  {laundrySteps.map((s, i) => {
                    const cur = laundrySteps.indexOf(selOrder.status)
                    return (
                      <li key={s} className={i < cur ? 'done' : i === cur ? 'current' : ''}>
                        <span className="tl-dot" />
                        <div className="tl-title">{laundryStatus[s].label}</div>
                      </li>
                    )
                  })}
                </ol>
              </Section>
              <div className="text-xs text-muted">Penimbangan dan update status dilakukan staf laundry dari aplikasinya.</div>
            </>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

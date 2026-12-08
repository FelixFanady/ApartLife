import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, KV, PageHead, SearchBox, Section, SidePanel, SummaryStrip, Tabs, TextField } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { createProfileApi } from '@/lib/api'
import { useApiProfiles, useApiUnits } from '@/lib/hooks'

type RoleFilter = 'all' | 'admin' | 'resident' | 'technician'

const roleTone: Record<string, 'info' | 'success' | 'warning'> = {
  admin: 'info',
  resident: 'success',
  technician: 'warning',
}

export default function AdminUsers() {
  const { data: apiProfiles, status: loadStatus, reload } = useApiProfiles()
  const { data: apiUnits } = useApiUnits()
  const { busy, toast, runWithLock } = useFeedback()

  const users = apiProfiles ?? []
  const units = apiUnits ?? []

  const [role, setRole] = useState<RoleFilter>('all')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newRole, setNewRole] = useState<'admin' | 'resident' | 'technician'>('resident')
  const [unitId, setUnitId] = useState('')
  const [resType, setResType] = useState<'Deposit Only' | 'Deposit + Monthly Rent'>('Deposit + Monthly Rent')

  const close = useCallback(() => {
    setSelId(null)
    setAdding(false)
  }, [])

  const rows = useMemo(
    () =>
      users.filter(
        (u) =>
          (role === 'all' || u.role === role) &&
          (q.trim() === '' || u.full_name.toLowerCase().includes(q.trim().toLowerCase()) || (u.phone_number ?? '').includes(q.trim())),
      ),
    [users, role, q],
  )

  const sel = users.find((u) => u.id === selId) ?? null
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u.unit_number])), [units])

  if (loadStatus === 'loading' && !apiProfiles) return <SkeletonAdminTable cols={4} />

  const createUser = async () => {
    if (!fullName.trim() || !phone.trim()) return
    const trimmedEmail = email.trim()
    if ((trimmedEmail || password) && password.length < 8) {
      toast('Password minimal 8 karakter jika akun login diisi.', 'error')
      return
    }
    await runWithLock(async () => {
      try {
        await createProfileApi({
          full_name: fullName.trim(),
          phone_number: phone.trim(),
          role: newRole,
          unit_id: newRole === 'resident' && unitId ? Number(unitId) : null,
          resident_type: newRole === 'resident' ? resType : null,
          email: trimmedEmail || undefined,
          password: password || undefined,
        })
        reload()
        setFullName('')
        setPhone('')
        setEmail('')
        setPassword('')
        setAdding(false)
        toast(`Pengguna ${fullName.trim()} berhasil ditambahkan.`, 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menambahkan pengguna.', 'error')
      }
    }, 'Menyimpan pengguna...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Pengguna"
        desc="Kelola akun admin, penghuni, dan teknisi."
        action={
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setSelId(null)
              setAdding(true)
            }}
          >
            + Tambah pengguna
          </button>
        }
      />

      <SummaryStrip
        items={[
          { label: 'Total akun', value: users.length },
          { label: 'Penghuni', value: users.filter((u) => u.role === 'resident').length },
          { label: 'Admin & Teknisi', value: users.filter((u) => u.role !== 'resident').length },
        ]}
      />

      <AdminLayout panelOpen={!!sel || adding}>
        <div className="adm-main">
          <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Tabs
              value={role}
              onChange={setRole}
              items={[
                { value: 'all', label: 'Semua', count: users.length },
                { value: 'resident', label: 'Penghuni', count: users.filter((u) => u.role === 'resident').length },
                { value: 'technician', label: 'Teknisi', count: users.filter((u) => u.role === 'technician').length },
                { value: 'admin', label: 'Admin', count: users.filter((u) => u.role === 'admin').length },
              ]}
            />
            <SearchBox value={q} onChange={setQ} placeholder="Cari nama atau telepon..." />
          </div>

          {rows.length === 0 ? (
            <EmptyState icon="users" title="Tidak ada pengguna" text="Belum ada data pengguna yang sesuai." />
          ) : (
            <DataTable
              rows={rows}
              selectedId={selId}
              onRow={(u) => {
                setAdding(false)
                setSelId(selId === u.id ? null : u.id)
              }}
              cols={[
                { label: 'Nama', render: (u) => <b>{u.full_name}</b> },
                { label: 'Role', render: (u) => <Badge tone={roleTone[u.role] ?? 'neutral'}>{u.role}</Badge> },
                { label: 'Unit', render: (u) => (u.unit_id ? unitMap.get(u.unit_id) ?? `#${u.unit_id}` : '-') },
                { label: 'Telepon', render: (u) => u.phone_number },
              ]}
              mobile={(u) => ({
                title: <b>{u.full_name}</b>,
                sub: `${u.phone_number}${u.unit_id ? ` · ${unitMap.get(u.unit_id) ?? `#${u.unit_id}`}` : ''}`,
                end: <Badge tone={roleTone[u.role] ?? 'neutral'}>{u.role}</Badge>,
              })}
            />
          )}
        </div>

        <SidePanel open={!!sel || adding} onClose={close} title={adding ? 'Tambah pengguna' : sel?.full_name ?? ''}>
          {adding ? (
            <div className="stack">
              <TextField label="Nama lengkap" value={fullName} onChange={setFullName} placeholder="Nama lengkap" />
              <TextField label="No. telepon" value={phone} onChange={setPhone} placeholder="0812..." />
              <div className="field">
                <span className="field-label">Role</span>
                <Select
                  value={newRole}
                  onChange={(v) => setNewRole(v as 'admin' | 'resident' | 'technician')}
                  options={[
                    { value: 'resident', label: 'Penghuni' },
                    { value: 'technician', label: 'Teknisi' },
                    { value: 'admin', label: 'Admin' },
                  ]}
                />
              </div>
              {newRole === 'resident' && (
                <>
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
                    <span className="field-label">Tipe penghuni</span>
                    <Select
                      value={resType}
                      onChange={(v) => setResType(v as 'Deposit Only' | 'Deposit + Monthly Rent')}
                      options={[
                        { value: 'Deposit + Monthly Rent', label: 'Deposit + Monthly Rent' },
                        { value: 'Deposit Only', label: 'Deposit Only' },
                      ]}
                    />
                  </div>
                </>
              )}
              <TextField label="Email login (opsional)" type="email" value={email} onChange={setEmail} placeholder="user@hunianhub.id" />
              <TextField label="Password login (opsional)" type="password" value={password} onChange={setPassword} placeholder="Min. 8 karakter" />
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !fullName.trim() || !phone.trim()} onClick={() => void createUser()}>
                  {busy ? 'Menyimpan...' : 'Simpan pengguna'}
                </button>
              </Actions>
            </div>
          ) : sel ? (
            <Section title="Profil pengguna">
              <KV
                items={[
                  ['ID', sel.id],
                  ['Nama', sel.full_name],
                  ['Login / Email', sel.email ?? '-'],
                  ['Role', <Badge key="r" tone={roleTone[sel.role] ?? 'neutral'}>{sel.role}</Badge>],
                  ['Telepon', sel.phone_number],
                  ['Unit', sel.unit_id ? unitMap.get(sel.unit_id) ?? `#${sel.unit_id}` : '-'],
                  ['Tipe', sel.resident_type ?? '-'],
                ]}
              />
            </Section>
          ) : null}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

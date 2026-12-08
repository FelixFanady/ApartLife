import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui'
import { Actions, AdminLayout, DataTable, EmptyState, PageHead, SearchBox, SidePanel, SummaryStrip, Tabs, TextField } from '@/components/AdminKit'
import { Select } from '@/components/Select'
import { Pagination, usePagination } from '@/components/Pagination'
import { useFeedback } from '@/components/Feedback'
import { SkeletonAdminTable } from '@/components/Skeleton'
import { createProfileApi, deleteProfileApi, updateProfileApi, type ApiProfile } from '@/lib/api'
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
  const { busy, toast, runWithLock, confirmDelete } = useFeedback()

  const users = apiProfiles ?? []
  const units = apiUnits ?? []

  const [role, setRole] = useState<RoleFilter>('all')
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'closed' | 'create' | 'edit'>('closed')
  const [editId, setEditId] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newRole, setNewRole] = useState<'admin' | 'resident' | 'technician'>('resident')
  const [unitId, setUnitId] = useState('')
  const [resType, setResType] = useState<'Deposit Only' | 'Deposit + Monthly Rent'>('Deposit + Monthly Rent')

  const close = useCallback(() => {
    setMode('closed')
    setEditId(null)
  }, [])

  const openCreate = () => {
    setEditId(null)
    setFullName('')
    setPhone('')
    setEmail('')
    setPassword('')
    setNewRole('resident')
    setUnitId('')
    setResType('Deposit + Monthly Rent')
    setMode('create')
  }

  const openEdit = (u: ApiProfile) => {
    setEditId(u.id)
    setFullName(u.full_name)
    setPhone(u.phone_number ?? '')
    setEmail(u.email ?? '')
    setPassword('')
    setNewRole(u.role as 'admin' | 'resident' | 'technician')
    setUnitId(u.unit_id ? String(u.unit_id) : '')
    setResType((u.resident_type as 'Deposit Only' | 'Deposit + Monthly Rent') ?? 'Deposit + Monthly Rent')
    setMode('edit')
  }

  const rows = useMemo(
    () =>
      users.filter(
        (u) =>
          (role === 'all' || u.role === role) &&
          (q.trim() === '' || u.full_name.toLowerCase().includes(q.trim().toLowerCase()) || (u.phone_number ?? '').includes(q.trim())),
      ),
    [users, role, q],
  )

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u.unit_number])), [units])
  const pager = usePagination(rows, [role, q])

  if (loadStatus === 'loading' && !apiProfiles) return <SkeletonAdminTable cols={5} />

  const saveUser = async () => {
    if (!fullName.trim() || !phone.trim()) return
    await runWithLock(async () => {
      try {
        if (mode === 'create') {
          await createProfileApi({
            full_name: fullName.trim(),
            phone_number: phone.trim(),
            role: newRole,
            unit_id: newRole === 'resident' && unitId ? Number(unitId) : null,
            resident_type: newRole === 'resident' ? resType : null,
            email: email.trim(),
            password,
          })
          toast(`Pengguna ${fullName.trim()} berhasil ditambahkan.`, 'success')
        } else if (mode === 'edit' && editId) {
          await updateProfileApi(editId, {
            full_name: fullName.trim(),
            phone_number: phone.trim(),
            role: newRole,
            unit_id: newRole === 'resident' && unitId ? Number(unitId) : null,
            resident_type: newRole === 'resident' ? resType : null,
          })
          toast(`Pengguna ${fullName.trim()} berhasil diperbarui.`, 'success')
        }
        reload()
        close()
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menyimpan data pengguna.', 'error')
      }
    }, 'Menyimpan data pengguna...')
  }

  const removeUser = async (u: ApiProfile) => {
    const ok = await confirmDelete({
      title: `Hapus pengguna ${u.full_name}?`,
      item: `${u.full_name} (${u.role})`,
      message: 'Akun dan profil pengguna ini akan dihapus permanen dari sistem.',
    })
    if (!ok) return
    await runWithLock(async () => {
      try {
        await deleteProfileApi(u.id)
        reload()
        if (editId === u.id) close()
        toast(`Pengguna ${u.full_name} berhasil dihapus.`, 'info')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal menghapus pengguna.', 'error')
      }
    }, 'Menghapus pengguna...')
  }

  return (
    <div className="adm">
      <PageHead
        title="Pengguna"
        desc="Kelola akun admin, penghuni, dan teknisi (Tambah, Edit, Hapus)."
        action={
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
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

      <AdminLayout panelOpen={mode !== 'closed'}>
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
              rows={pager.pagedItems}
              selectedId={editId}
              onRow={openEdit}
              cols={[
                { label: 'Nama', render: (u) => <b>{u.full_name}</b> },
                { label: 'Role', render: (u) => <Badge tone={roleTone[u.role] ?? 'neutral'}>{u.role}</Badge> },
                { label: 'Unit', render: (u) => (u.unit_id ? unitMap.get(u.unit_id) ?? `#${u.unit_id}` : '-') },
                { label: 'Telepon', render: (u) => u.phone_number ?? '-' },
                {
                  label: 'Aksi',
                  render: (u) => (
                    <div className="row-flex" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => openEdit(u)}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => void removeUser(u)}>
                        Hapus
                      </button>
                    </div>
                  ),
                },
              ]}
              mobile={(u) => ({
                title: <b>{u.full_name}</b>,
                sub: `${u.phone_number ?? '-'}${u.unit_id ? ` · ${unitMap.get(u.unit_id) ?? `#${u.unit_id}`}` : ''}`,
                end: <Badge tone={roleTone[u.role] ?? 'neutral'}>{u.role}</Badge>,
              })}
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

        <SidePanel open={mode !== 'closed'} onClose={close} title={mode === 'create' ? 'Tambah pengguna' : `Edit ${fullName}`}>
          {mode !== 'closed' && (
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
              {mode === 'create' && (
                <>
                  <TextField label="Email login (opsional)" type="email" value={email} onChange={setEmail} placeholder="user@hunianhub.id" />
                  <TextField label="Password login (opsional)" type="password" value={password} onChange={setPassword} placeholder="Min. 8 karakter" />
                </>
              )}
              <Actions>
                <button className="btn btn-primary btn-block" disabled={busy || !fullName.trim() || !phone.trim()} onClick={() => void saveUser()}>
                  {busy ? 'Menyimpan...' : mode === 'create' ? 'Simpan pengguna' : 'Simpan perubahan'}
                </button>
                {mode === 'edit' && editId && (
                  <button
                    className="btn btn-ghost btn-block"
                    style={{ color: 'var(--danger)' }}
                    disabled={busy}
                    onClick={() => {
                      const target = users.find((u) => u.id === editId)
                      if (target) void removeUser(target)
                    }}
                  >
                    Hapus pengguna
                  </button>
                )}
              </Actions>
            </div>
          )}
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

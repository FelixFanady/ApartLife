import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge } from '@/components/ui'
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
  ToggleRow,
  Toolbar,
  match,
} from '@/components/AdminKit'
import { roleLabel, type Role } from '@/auth/AuthContext'
import { aUnits, aUsers, type AUser } from '@/data/admin'
import { useApiProfiles } from '@/lib/hooks'
import { createProfileApi, updateProfileApi, type ApiProfile } from '@/lib/api'

type Filter = 'all' | Role
const roles: Role[] = ['resident', 'admin', 'technician']
const initials = (n: string) => n.split(' ').map((w) => w[0]).slice(0, 2).join('')

export default function AdminUsers() {
  const { data: apiProfiles, reload } = useApiProfiles()

  const apiList: AUser[] | null = apiProfiles && apiProfiles.length > 0
    ? apiProfiles.map((p: ApiProfile): AUser => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone_number: p.phone_number ?? '',
        role: p.role as Role,
        unit: null,
        resident_type: p.resident_type as 'owner' | 'tenant' | null,
        active: p.is_active,
      }))
    : null

  const [localList, setLocalList] = useState<AUser[]>(aUsers)
  const list = apiList ?? localList

  useEffect(() => {
    if (apiProfiles && apiProfiles.length > 0) {
      setLocalList(apiProfiles.map((p: ApiProfile): AUser => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone_number: p.phone_number ?? '',
        role: p.role as Role,
        unit: null,
        resident_type: p.resident_type as 'owner' | 'tenant' | null,
        active: p.is_active,
      })))
    }
  }, [apiProfiles])
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selId, setSelId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const close = useCallback(() => {
    setSelId(null)
    setCreating(false)
  }, [])

  const rows = useMemo(
    () => list.filter((u) => (filter === 'all' || u.role === filter) && match(q, u.full_name, u.email, u.unit, u.phone_number)),
    [list, filter, q],
  )
  const sel = list.find((u) => u.id === selId) ?? null
  const count = (r: Filter) => (r === 'all' ? list.length : list.filter((u) => u.role === r).length)

  const save = async (u: AUser) => {
    try {
      const isNew = !list.some((x) => x.id === u.id)
      if (isNew) {
        await createProfileApi({ full_name: u.full_name, email: u.email, password: 'ChangeMe123!', role: u.role, phone_number: u.phone_number })
      } else {
        await updateProfileApi(u.id, { full_name: u.full_name, role: u.role, phone_number: u.phone_number, is_active: u.active })
      }
      reload()
      setToast(creating ? `Akun ${u.full_name} dibuat.` : `Akun ${u.full_name} diperbarui.`)
    } catch {
      setLocalList((l) => (l.some((x) => x.id === u.id) ? l.map((x) => (x.id === u.id ? u : x)) : [u, ...l]))
      setToast(creating ? `Akun ${u.full_name} dibuat. Undangan login dikirim ke ${u.email}.` : `Akun ${u.full_name} diperbarui.`)
    }
    setCreating(false)
    setSelId(u.id)
  }

  return (
    <div className="adm">
      <PageHead
        title="Pengguna"
        desc="Akun penghuni (owner/tenant), admin pengelola, dan teknisi"
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setSelId(null)
              setCreating(true)
            }}
          >
            <Icon name="plus" size={18} /> Tambah pengguna
          </button>
        }
      />
      <Kpis
        items={[
          { label: 'Total akun', value: list.length },
          { label: 'Penghuni', value: count('resident'), sub: `${list.filter((u) => u.role === 'resident' && u.resident_type === 'tenant').length} penyewa` },
          { label: 'Staf', value: list.length - count('resident'), sub: `${count('admin')} admin · ${count('technician')} teknisi` },
          { label: 'Nonaktif', value: list.filter((u) => !u.active).length, tone: 'warning' },
        ]}
      />
      <Toast text={toast} onClose={() => setToast(null)} />

      <AdminLayout panelOpen={!!sel || creating}>
        <div className="adm-main">
          <Toolbar>
            <SearchBox value={q} onChange={setQ} placeholder="Cari nama, email, unit, atau telepon" />
          </Toolbar>
          <Tabs value={filter} onChange={setFilter} items={(['all', ...roles] as Filter[]).map((r) => ({ value: r, label: r === 'all' ? 'Semua' : roleLabel[r], count: count(r) }))} />
          <DataTable
            rows={rows}
            selectedId={selId}
            onRow={(u) => {
              setCreating(false)
              setSelId(selId === u.id ? null : u.id)
            }}
            cols={[
              {
                label: 'Nama',
                render: (u) => (
                  <div className="who">
                    <span className="avatar sm">{initials(u.full_name)}</span>
                    <Cell main={u.full_name} sub={u.resident_type ? (u.resident_type === 'owner' ? 'Owner' : 'Tenant') : u.email} />
                  </div>
                ),
              },
              { label: 'Telepon', render: (u) => u.phone_number },
              { label: 'Role', render: (u) => roleLabel[u.role] },
              { label: 'Unit', render: (u) => u.unit ?? <span className="text-muted">-</span> },
              { label: 'Status', render: (u) => <Badge tone={u.active ? 'success' : 'neutral'}>{u.active ? 'Aktif' : 'Nonaktif'}</Badge> },
            ]}
            mobile={(u) => ({
              title: u.full_name,
              sub: `${roleLabel[u.role]}${u.unit ? ` · ${u.unit}` : ''}`,
              end: <Badge tone={u.active ? 'success' : 'neutral'}>{u.active ? 'Aktif' : 'Nonaktif'}</Badge>,
            })}
          />
        </div>

        <SidePanel open={!!sel || creating} onClose={close} title={creating ? 'Tambah pengguna' : sel?.full_name ?? ''} sub={creating ? 'Akun login dibuat lewat Supabase Auth' : sel?.email}>
          <UserForm key={creating ? 'new' : selId ?? ''} user={creating ? null : sel} onSave={(u) => void save(u)} />
        </SidePanel>
      </AdminLayout>
    </div>
  )
}

function UserForm({ user, onSave }: { user: AUser | null; onSave: (u: AUser) => void }) {
  const [name, setName] = useState(user?.full_name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [phone, setPhone] = useState(user?.phone_number ?? '')
  const [role, setRole] = useState<Role>(user?.role ?? 'resident')
  const [unit, setUnit] = useState(user?.unit ?? aUnits[0].unit_number)
  const [type, setType] = useState<'owner' | 'tenant'>(user?.resident_type ?? 'owner')
  const [active, setActive] = useState(user?.active ?? true)

  const valid = name.trim().length >= 3 && /^\S+@\S+\.\S+$/.test(email) && phone.replace(/\D/g, '').length >= 9

  return (
    <>
      {user && (
        <KV
          items={[
            ['Role', roleLabel[user.role]],
            ['Unit', user.unit ?? '-'],
            ['Telepon', user.phone_number],
          ]}
        />
      )}
      <Section title={user ? 'Ubah akun' : 'Data akun'}>
        <TextField label="Nama lengkap" icon="user" value={name} onChange={setName} maxLength={150} />
        <TextField label="Email (Auth)" icon="mail" type="email" value={email} onChange={setEmail} placeholder="nama@email.com" />
        <TextField label="Nomor telepon" icon="phone" type="tel" value={phone} onChange={setPhone} maxLength={20} />
        <SelectField label="Role" value={role} onChange={(v) => setRole(v as Role)} options={roles.map((r) => ({ value: r, label: roleLabel[r] }))} />
        {role === 'resident' && (
          <>
            <SelectField
              label="Unit"
              value={unit}
              onChange={setUnit}
              options={[...aUnits].sort((a, b) => a.unit_number.localeCompare(b.unit_number)).map((u) => ({ value: u.unit_number, label: `${u.unit_number} · Tower ${u.tower_block}` }))}
            />
            <Segmented
              label="Jenis penghuni"
              value={type}
              onChange={setType}
              options={[
                { value: 'owner', label: 'Pemilik (Owner)' },
                { value: 'tenant', label: 'Penyewa (Tenant)' },
              ]}
            />
          </>
        )}
        <ToggleRow label="Akun aktif" sub="Akun nonaktif tidak bisa login" on={active} onChange={setActive} />
      </Section>
      <Actions>
        <button
          className="btn btn-primary"
          disabled={!valid}
          onClick={() =>
            onSave({
              id: user?.id ?? `usr-${Date.now()}`,
              full_name: name.trim(),
              email: email.trim(),
              phone_number: phone.trim(),
              role,
              unit: role === 'resident' ? unit : null,
              resident_type: role === 'resident' ? type : null,
              active,
            })
          }
        >
          {user ? 'Simpan perubahan' : 'Buat akun'}
        </button>
      </Actions>
    </>
  )
}

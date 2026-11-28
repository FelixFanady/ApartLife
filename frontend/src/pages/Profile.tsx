import { Icon, type IconName } from '@/components/Icon'
import { roleLabel, useAuth } from '@/auth/AuthContext'
import { unit } from '@/data/mock'

const menu: { icon: IconName; label: string }[] = [
  { icon: 'user', label: 'Edit profil' },
  { icon: 'card', label: 'Kartu akses saya' },
  { icon: 'bell', label: 'Notifikasi' },
  { icon: 'lock', label: 'Ganti password' },
  { icon: 'settings', label: 'Pengaturan' },
]

export default function Profile() {
  const { session, logout } = useAuth()
  if (!session) return null
  const initials = session.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

  return (
    <div className="profile">
      <h1 className="h-page profile-head">Profil</h1>

      <div className="profile-side stack">
      <section className="card row-flex" style={{ gap: 16 }}>
        <span className="avatar" style={{ width: 64, height: 64, fontSize: 22 }}>
          {initials}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="h-card" style={{ fontSize: 18 }}>
            {session.name}
          </div>
          <div className="text-sm text-muted">{session.email}</div>
          <div className="row-flex" style={{ gap: 6, marginTop: 6 }}>
            <span className="badge badge-pill info">{roleLabel[session.role]}</span>
            {session.role === 'resident' && <span className="badge badge-pill success">Unit {unit.unit_number} · Owner</span>}
          </div>
        </div>
      </section>
      {session.role === 'resident' && (
        <section className="card">
          <dl className="kv">
            <div>
              <dt>Unit</dt>
              <dd>{unit.unit_number}</dd>
            </div>
            <div>
              <dt>Tower</dt>
              <dd>{unit.tower_block}</dd>
            </div>
            <div>
              <dt>Lantai</dt>
              <dd>{unit.floor}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>Pemilik (owner)</dd>
            </div>
          </dl>
        </section>
      )}
      <button className="btn btn-ghost btn-block d-only" style={{ color: 'var(--danger)' }} onClick={logout}>
        <Icon name="logout" size={18} /> Keluar
      </button>
      </div>

      <section className="card profile-menu" style={{ padding: 6 }}>
        {menu.map((m, i) => (
          <div key={m.label}>
            {i > 0 && <div className="divider" style={{ margin: '0 14px' }} />}
            <button className="row" style={{ width: '100%', boxShadow: 'none', textAlign: 'left' }}>
              <span className="row-icon" style={{ width: 40, height: 40 }}>
                <Icon name={m.icon} size={18} />
              </span>
              <span className="row-main row-title">{m.label}</span>
              <Icon name="chevronRight" size={18} style={{ color: 'var(--muted)' }} />
            </button>
          </div>
        ))}
      </section>

      <button className="btn btn-ghost btn-block m-only" style={{ color: 'var(--danger)' }} onClick={logout}>
        <Icon name="logout" size={18} /> Keluar
      </button>
    </div>
  )
}

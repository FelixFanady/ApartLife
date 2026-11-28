import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { roleLabel, useAuth } from '@/auth/AuthContext'
import { navByRole, type NavItem } from './nav'

/** Menu dengan submenu: di desktop turun ke bawah saat di-hover, di HP dibuka dengan dipencet. */
function SideGroup({ item }: { item: NavItem }) {
  const { pathname } = useLocation()
  const inside = pathname.startsWith(item.to)
  const [open, setOpen] = useState(inside)

  useEffect(() => {
    if (inside) setOpen(true)
  }, [inside])

  return (
    <div className={`side-group ${open ? 'open' : ''}`}>
      <button
        type="button"
        className={`side-link side-parent ${inside ? 'inside' : ''}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name={item.icon} size={19} />
        {item.label}
        <Icon name="chevronDown" size={16} className="side-chev" />
      </button>
      <div className="side-sub">
        <div>
          {item.children!.map((c) => (
            <NavLink key={c.to} to={c.to} className="side-link side-sublink">
              <Icon name={c.icon} size={16} />
              {c.label}
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  const { session, logout } = useAuth()
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => setDrawer(false), [pathname])

  if (!session) return null
  const items = navByRole[session.role]
  const initials = session.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

  return (
    <div className="shell">
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}

      <aside className={`sidebar ${drawer ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="building" size={20} />
          </span>
          <div>
            <div className="brand-name">HunianHub</div>
            <div className="brand-sub">Property & Resident Portal</div>
          </div>
        </div>

        {items.map((it) => (
          <div key={it.to}>
            {it.section && <div className="side-section">{it.section}</div>}
            {it.children ? (
              <SideGroup item={it} />
            ) : (
              <NavLink to={it.to} end={it.to === '/app'} className="side-link">
                <Icon name={it.icon} size={19} />
                {it.label}
              </NavLink>
            )}
          </div>
        ))}

        <div className="side-foot">
          <div className="role-card">
            <div className="text-xs text-muted">Masuk sebagai</div>
            <div style={{ fontWeight: 700 }}>
              {session.name} · {roleLabel[session.role]}
            </div>
            <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }} onClick={logout}>
              <Icon name="logout" size={16} /> Keluar
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-greet">
            <button className="icon-btn menu-btn" aria-label="Buka menu" onClick={() => setDrawer(true)}>
              <Icon name="menu" />
            </button>
          </div>
          <div className="topbar-actions">
            <button className="icon-btn" aria-label="Notifikasi">
              <Icon name="bell" />
              <span className="dot" />
            </button>
            <Link to="/app/profil" className="avatar avatar-link desktop-only" aria-label="Buka profil" title="Profil">
              {initials}
            </Link>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Navigasi cepat">
        {items
          .filter((it) => it.mobile)
          .map((it) => (
            <NavLink key={it.to} to={it.to} end={it.to === '/app'} aria-label={it.label}>
              <Icon name={it.icon} size={20} />
              <span className="nav-label">{it.label}</span>
            </NavLink>
          ))}
      </nav>
    </div>
  )
}

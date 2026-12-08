import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { roleLabel, useAuth } from '@/auth/AuthContext'
import { applyPwaUpdate, dismissInstallBanner, triggerInstall, usePwa } from '@/pwa'
import { navByRole, type NavItem } from './nav'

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
  const [iosGuide, setIosGuide] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const { pathname } = useLocation()
  const pwa = usePwa()

  useEffect(() => {
    setDrawer(false)
    setNotifOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!iosGuide) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIosGuide(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [iosGuide])

  if (!session) return null
  const items = navByRole[session.role]
  const initials = session.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

  const showInstallBtn = !pwa.isStandalone && (pwa.canInstall || pwa.isIos)
  const showBanner = showInstallBtn && !pwa.dismissed

  const handleInstallClick = async () => {
    if (pwa.canInstall) {
      await triggerInstall()
      return
    }
    if (pwa.isIos) {
      setIosGuide(true)
    }
  }

  return (
    <div className="shell">
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}

      <aside className={`sidebar ${drawer ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="building" size={20} />
          </span>
          <div>
            <div className="brand-name">ApartLife</div>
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
            <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }} onClick={() => void logout()}>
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
            <div className="m-brand m-only">
              <span className="m-brand-mark">
                <Icon name="building" size={17} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="m-brand-title">ApartLife</div>
                <div className="m-brand-sub">{roleLabel[session.role]}</div>
              </div>
            </div>
          </div>
          <div className="topbar-actions" style={{ position: 'relative' }}>
            {!pwa.isOnline && (
              <span className="offline-pill" role="status">
                Offline
              </span>
            )}
            {showInstallBtn && (
              <button type="button" className="pwa-pill m-only" onClick={handleInstallClick}>
                <Icon name="download" size={14} />
                Pasang
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="Notifikasi"
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((v) => !v)}
            >
              <Icon name="bell" />
            </button>
            {notifOpen && (
              <div
                role="dialog"
                aria-label="Pusat informasi"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 10px)',
                  right: 0,
                  width: 280,
                  padding: 14,
                  borderRadius: 'var(--r-md)',
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  boxShadow: 'var(--shadow-lg)',
                  zIndex: 40,
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div className="between">
                  <b style={{ fontSize: 14 }}>Pintasan & Info</b>
                  <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} aria-label="Tutup" onClick={() => setNotifOpen(false)}>
                    <Icon name="close" size={14} />
                  </button>
                </div>
                <div className="text-xs text-muted">
                  Status koneksi: <b>{pwa.isOnline ? 'Online' : 'Offline'}</b>
                </div>
                <div className="stack" style={{ gap: 6 }}>
                  {session.role === 'resident' && (
                    <>
                      <Link to="/app/tagihan" className="btn btn-soft btn-sm" onClick={() => setNotifOpen(false)}>
                        Cek tagihan & pembayaran
                      </Link>
                      <Link to="/app/maintenance" className="btn btn-ghost btn-sm" onClick={() => setNotifOpen(false)}>
                        Status tiket maintenance
                      </Link>
                    </>
                  )}
                  {session.role === 'admin' && (
                    <>
                      <Link to="/app/tagihan" className="btn btn-soft btn-sm" onClick={() => setNotifOpen(false)}>
                        Verifikasi bukti pembayaran
                      </Link>
                      <Link to="/app/maintenance" className="btn btn-ghost btn-sm" onClick={() => setNotifOpen(false)}>
                        Tugaskan tiket maintenance
                      </Link>
                    </>
                  )}
                  {session.role === 'technician' && (
                    <Link to="/app/tiket" className="btn btn-soft btn-sm" onClick={() => setNotifOpen(false)}>
                      Buka daftar tiket saya
                    </Link>
                  )}
                </div>
              </div>
            )}
            <Link to="/app/profil" className="avatar avatar-link desktop-only" aria-label="Buka profil" title="Profil">
              {initials}
            </Link>
          </div>
        </header>

        <main className="content">
          {pwa.updateReady && (
            <div className="pwa-banner" role="status">
              <span className="pwa-banner-icon">
                <Icon name="sparkle" size={18} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Pembaruan aplikasi siap</div>
                <div className="text-xs text-muted">Muat ulang untuk memakai versi terbaru.</div>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={applyPwaUpdate}>
                Perbarui
              </button>
            </div>
          )}

          {showBanner && (
            <div className="pwa-banner m-only">
              <span className="pwa-banner-icon">
                <Icon name="smartphone" size={18} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Pasang ApartLife di {pwa.isIos ? 'iPhone' : 'HP'}</div>
                <div className="text-xs text-muted">
                  {pwa.isIos ? 'Buka langsung dari layar utama seperti aplikasi native.' : 'Akses lebih cepat & mendukung tampilan layar penuh.'}
                </div>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleInstallClick}>
                {pwa.isIos ? 'Cara pasang' : 'Pasang'}
              </button>
              <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Tutup ajakan pasang" onClick={dismissInstallBanner}>
                <Icon name="close" size={14} />
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      {iosGuide && (
        <>
          <div className="scrim" onClick={() => setIosGuide(false)} />
          <section className="adm-panel open" role="dialog" aria-modal="true" aria-label="Pasang di iPhone atau iPad">
            <div className="sheet-handle" />
            <div className="adm-panel-head">
              <div>
                <div className="h-card">Pasang ApartLife di iOS</div>
                <div className="text-xs text-muted">Gunakan Safari untuk menambahkan ke Layar Utama</div>
              </div>
              <button type="button" className="icon-btn" aria-label="Tutup panduan" onClick={() => setIosGuide(false)}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="stack">
              <ol className="pwa-steps">
                <li>
                  Ketuk tombol Bagikan
                  <span className="pwa-inline-badge" aria-hidden="true">
                    <Icon name="share" size={13} />
                  </span>
                  di bilah bawah/atas Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <b>Tambah ke Layar Utama</b> (Add to Home Screen).
                </li>
                <li>
                  Ketuk <b>Tambah</b> di pojok kanan atas untuk menyimpan ikon aplikasi.
                </li>
              </ol>
              <button type="button" className="btn btn-primary btn-block" onClick={() => setIosGuide(false)}>
                Mengerti
              </button>
            </div>
          </section>
        </>
      )}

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

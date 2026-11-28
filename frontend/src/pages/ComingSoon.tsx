import { useLocation } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { useAuth } from '@/auth/AuthContext'
import { navByRole } from '@/layout/nav'

export default function ComingSoon() {
  const { pathname } = useLocation()
  const { session } = useAuth()
  const item = session
    ? navByRole[session.role].find((n) => n.to === pathname) ??
      navByRole[session.role].find((n) => n.to !== '/app' && pathname.startsWith(n.to))
    : undefined

  return (
    <div className="stack">
      <h1 className="h-page">{item?.label ?? 'Halaman'}</h1>
      <div className="card empty">
        <span className="row-icon" style={{ width: 56, height: 56 }}>
          <Icon name={item?.icon ?? 'grid'} size={24} />
        </span>
        <div className="h-card">Halaman ini sedang dirancang</div>
        <p className="text-sm text-muted" style={{ maxWidth: 360 }}>
          Desain akan mengikuti komponen yang sama: kartu, daftar, badge status, dan grafik.
        </p>
      </div>
    </div>
  )
}

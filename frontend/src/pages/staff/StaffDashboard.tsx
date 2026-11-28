import { Icon, type IconName } from '@/components/Icon'
import { Badge, ListRow, SectionHead, StatTile, type Tone } from '@/components/ui'
import type { Role } from '@/auth/AuthContext'

type Config = {
  title: string
  hero: { value: string; label: string; action: string; icon: IconName }
  stats: { icon: IconName; value: string; label: string }[]
  listTitle: string
  list: { icon: IconName; title: string; sub: string; badge: string; tone: Tone }[]
}

const configs: Partial<Record<Role, Config>> = {
  security: {
    title: 'Front Desk',
    hero: { value: '12 tamu', label: 'Dijadwalkan datang hari ini', action: 'Verifikasi PIN / QR', icon: 'qr' },
    stats: [
      { icon: 'users', value: '5', label: 'Tamu di dalam' },
      { icon: 'box', value: '18', label: 'Paket belum diambil' },
      { icon: 'alert', value: '1', label: 'Alert aktif' },
      { icon: 'car', value: '3', label: 'Izin renovasi hari ini' },
    ],
    listTitle: 'Check-in terbaru',
    list: [
      { icon: 'user', title: 'Rudi Hartono', sub: 'Ke A-1205 · B 1234 KJL', badge: 'Di dalam', tone: 'success' },
      { icon: 'user', title: 'Kurir GoSend', sub: 'Ke B-0807', badge: 'Selesai', tone: 'neutral' },
      { icon: 'user', title: 'Siti Aminah', sub: 'Ke A-0503', badge: 'Di dalam', tone: 'success' },
    ],
  },
}

export default function StaffDashboard({ role }: { role: Role }) {
  const c = configs[role]
  if (!c) return null
  return (
    <div className="dash-grid">
      <div className="stack">
        <h1 className="h-page">{c.title}</h1>
        <section className="card-hero stack" style={{ gap: 16 }}>
          <div className="between">
            <div>
              <div className="num-xl">{c.hero.value}</div>
              <div className="text-sm text-muted">{c.hero.label}</div>
            </div>
            <span className="row-icon" style={{ background: 'rgba(255,255,255,.1)', borderColor: 'rgba(255,255,255,.15)', color: '#fff' }}>
              <Icon name={c.hero.icon} />
            </span>
          </div>
          <button className="btn btn-block" style={{ background: '#fff', color: 'var(--green-900)' }}>
            {c.hero.action}
          </button>
        </section>
        <div className="grid-2">
          {c.stats.map((s) => (
            <StatTile key={s.label} {...s} link />
          ))}
        </div>
      </div>
      <section>
        <SectionHead title={c.listTitle} action={<span className="link">Lihat semua</span>} />
        <div className="list">
          {c.list.map((l) => (
            <ListRow key={l.title} icon={l.icon} title={l.title} sub={l.sub} end={<Badge tone={l.tone}>{l.badge}</Badge>} />
          ))}
        </div>
      </section>
    </div>
  )
}

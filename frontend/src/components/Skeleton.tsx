import type { CSSProperties } from 'react'

export function Skel({
  w = '100%',
  h = 16,
  r = 10,
  style,
}: {
  w?: string | number
  h?: string | number
  r?: number
  style?: CSSProperties
}) {
  return <div className="skel" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />
}

export function SkeletonAdminTable({ cols = 4, rows = 6 }: { cols?: number; rows?: number }) {
  return (
    <div className="adm" aria-busy="true" aria-label="Memuat data...">
      <div className="between">
        <div className="stack" style={{ gap: 8 }}>
          <Skel w={180} h={28} />
          <Skel w={280} h={14} />
        </div>
        <Skel w={130} h={36} r={10} />
      </div>
      <div className="kpis" style={{ '--kpi-cols': 3 } as CSSProperties}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="kpi">
            <Skel w={90} h={12} />
            <Skel w={64} h={26} style={{ marginTop: 8 }} />
          </div>
        ))}
      </div>
      <div className="between" style={{ gap: 10 }}>
        <div className="row-flex" style={{ gap: 8 }}>
          {[0, 1, 2, 3].map((i) => (
            <Skel key={i} w={84} h={34} r={999} />
          ))}
        </div>
        <Skel w={220} h={38} r={12} />
      </div>
      <div className="card" style={{ padding: 16 }}>
        <div className="stack" style={{ gap: 14 }}>
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className="between" style={{ gap: 16 }}>
              {Array.from({ length: cols }, (_, c) => (
                <Skel key={c} w={c === 0 ? '28%' : '18%'} h={16} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function SkeletonDashboard({ variant = 'admin' }: { variant?: 'admin' | 'resident' | 'tech' }) {
  return (
    <div className={variant === 'resident' ? 'home' : 'stack'} aria-busy="true" aria-label="Memuat dashboard...">
      {variant !== 'admin' && (
        <div className="card" style={{ padding: 24, gridColumn: '1 / -1' }}>
          <div className="stack" style={{ gap: 14 }}>
            <Skel w={90} h={22} r={999} />
            <Skel w={220} h={34} />
            <Skel w={180} h={14} />
            <div className="grid-3" style={{ marginTop: 8 }}>
              {[0, 1, 2].map((i) => (
                <Skel key={i} h={64} r={14} />
              ))}
            </div>
          </div>
        </div>
      )}

      {variant === 'admin' && (
        <>
          <div className="between">
            <Skel w={160} h={28} />
            <Skel w={100} h={14} />
          </div>
          <div className="grid-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="card" style={{ padding: 18 }}>
                <Skel w={36} h={36} r={10} />
                <Skel w={70} h={28} style={{ marginTop: 12 }} />
                <Skel w={110} h={13} style={{ marginTop: 6 }} />
              </div>
            ))}
          </div>
        </>
      )}

      <div className="grid-main" style={variant === 'resident' ? { gridColumn: '1 / -1' } : undefined}>
        <div className="card" style={{ padding: 20 }}>
          <Skel w={180} h={18} />
          <Skel h={180} r={14} style={{ marginTop: 16 }} />
        </div>
        <div className="card" style={{ padding: 20 }}>
          <Skel w={160} h={18} />
          <div className="stack" style={{ gap: 12, marginTop: 16 }}>
            {[0, 1, 2].map((i) => (
              <Skel key={i} h={52} r={12} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function SkeletonBills() {
  return (
    <div className="bills" aria-busy="true" aria-label="Memuat tagihan...">
      <div className="bills-head full">
        <div className="stack" style={{ gap: 8 }}>
          <Skel w={130} h={28} />
          <Skel w={180} h={14} />
        </div>
      </div>
      <div className="card full" style={{ padding: 24 }}>
        <Skel w={140} h={14} />
        <Skel w={210} h={36} style={{ marginTop: 10 }} />
        <div className="grid-3" style={{ marginTop: 18 }}>
          {[0, 1, 2].map((i) => (
            <Skel key={i} h={64} r={14} />
          ))}
        </div>
      </div>
      <div className="stack" style={{ gridColumn: '1 / -1' }}>
        <div className="row-flex" style={{ gap: 8 }}>
          {[0, 1, 2, 3].map((i) => (
            <Skel key={i} w={92} h={34} r={999} />
          ))}
        </div>
        {[0, 1, 2, 3].map((i) => (
          <Skel key={i} h={72} r={14} />
        ))}
      </div>
    </div>
  )
}

export function SkeletonUtilities() {
  return (
    <div className="util" aria-busy="true" aria-label="Memuat utilitas...">
      <div className="util-top">
        <div className="stack" style={{ gap: 8 }}>
          <Skel w={130} h={28} />
          <Skel w={190} h={14} />
        </div>
        <Skel w={200} h={42} r={12} />
      </div>
      <div className="card util-hero" style={{ padding: 24 }}>
        <Skel w={160} h={14} />
        <Skel w={140} h={40} style={{ marginTop: 10 }} />
        <div className="grid-3" style={{ marginTop: 18 }}>
          {[0, 1, 2].map((i) => (
            <Skel key={i} h={58} r={12} />
          ))}
        </div>
      </div>
      <div className="card util-meter" style={{ padding: 22 }}>
        <Skel w={150} h={18} />
        <Skel h={64} r={12} style={{ marginTop: 14 }} />
        <Skel h={52} r={12} style={{ marginTop: 12 }} />
      </div>
      <div className="util-main">
        <div className="card" style={{ padding: 20 }}>
          <Skel w={170} h={18} />
          <Skel h={180} r={12} style={{ marginTop: 14 }} />
        </div>
      </div>
    </div>
  )
}

export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div className="svc" aria-busy="true" aria-label="Memuat data...">
      <div className="stack" style={{ gap: 8 }}>
        <Skel w={170} h={28} />
        <Skel w={260} h={14} />
      </div>
      <div className="card" style={{ padding: 24 }}>
        <Skel w={140} h={14} />
        <Skel w={220} h={34} style={{ marginTop: 10 }} />
      </div>
      <div className="veh-grid">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="card" style={{ padding: 18 }}>
            <Skel w={40} h={40} r={12} />
            <Skel w="70%" h={18} style={{ marginTop: 12 }} />
            <Skel w="50%" h={13} style={{ marginTop: 6 }} />
            <Skel h={44} r={10} style={{ marginTop: 14 }} />
          </div>
        ))}
      </div>
    </div>
  )
}

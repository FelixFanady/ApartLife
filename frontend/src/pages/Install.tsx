import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { useFeedback } from '@/components/Feedback'
import { useAuth } from '@/auth/AuthContext'
import { triggerInstall, usePwa } from '@/pwa'
import '@/styles/install.css'

type Platform = 'android' | 'ios' | 'desktop'

type StepItem = {
  title: string
  desc: ReactNode
}

const platformGuides: Record<Platform, { label: string; browser: string; steps: StepItem[] }> = {
  android: {
    label: 'Android',
    browser: 'Google Chrome',
    steps: [
      {
        title: 'Buka di Chrome',
        desc: 'Pastikan halaman ini dibuka menggunakan browser Google Chrome di perangkat Android Anda.',
      },
      {
        title: 'Pilih Menu Pasang',
        desc: (
          <>
            Ketuk tombol <b>Install Aplikasi</b> di atas atau buka menu <b>⋮</b> di pojok kanan atas Chrome.
          </>
        ),
      },
      {
        title: 'Tambahkan ke Layar Utama',
        desc: (
          <>
            Pilih <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>, lalu konfirmasi dengan mengetuk <b>Instal</b>.
          </>
        ),
      },
    ],
  },
  ios: {
    label: 'iPhone / iPad',
    browser: 'Safari',
    steps: [
      {
        title: 'Gunakan Safari',
        desc: 'Buka halaman ini melalui browser Safari bawaan iPhone atau iPad.',
      },
      {
        title: 'Ketuk Bagikan',
        desc: (
          <>
            Ketuk ikon Bagikan
            <span className="pwa-inline-badge" aria-hidden="true">
              <Icon name="share" size={13} />
            </span>
            pada bilah navigasi Safari di bagian bawah atau atas layar.
          </>
        ),
      },
      {
        title: 'Tambah ke Layar Utama',
        desc: (
          <>
            Gulir ke bawah, pilih <b>Tambah ke Layar Utama</b> (Add to Home Screen), lalu ketuk <b>Tambah</b>.
          </>
        ),
      },
    ],
  },
  desktop: {
    label: 'Desktop',
    browser: 'Chrome / Edge',
    steps: [
      {
        title: 'Buka di Chrome atau Edge',
        desc: 'Akses portal ApartLife melalui Google Chrome atau Microsoft Edge di Windows / Mac.',
      },
      {
        title: 'Klik Ikon Instal di Address Bar',
        desc: (
          <>
            Klik ikon komputer dengan panah unduh di sisi kanan bilah alamat, atau gunakan tombol <b>Install Aplikasi</b>.
          </>
        ),
      },
      {
        title: 'Jalankan sebagai Aplikasi',
        desc: 'ApartLife akan muncul di Start Menu / Dock dan terbuka di jendela tersendiri tanpa bilah tab browser.',
      },
    ],
  },
}

const features: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'smartphone',
    title: 'Tampilan Layar Penuh',
    desc: 'Buka langsung dari ikon di Home Screen layaknya aplikasi native tanpa gangguan bilah browser.',
  },
  {
    icon: 'receipt',
    title: 'Tagihan & Token Instan',
    desc: 'Pantau tagihan IPL, riwayat pembayaran, dan beli token utilitas hanya dalam beberapa ketukan.',
  },
  {
    icon: 'card',
    title: 'Kartu Akses & Izin Tamu',
    desc: 'Kelola kartu RFID, buat QR/PIN kunjungan tamu, dan cek status paket di lobi tower.',
  },
  {
    icon: 'sparkle',
    title: 'Ringan & Otomatis Terbarui',
    desc: 'Hemat penyimpanan (~2 MB) dan selalu mendapatkan pembaruan fitur tanpa unduh ulang manual.',
  },
]

const phoneTiles: { icon: IconName; label: string }[] = [
  { icon: 'receipt', label: 'Tagihan' },
  { icon: 'bolt', label: 'Utilitas' },
  { icon: 'calendar', label: 'Fasilitas' },
  { icon: 'wrench', label: 'Maintenance' },
]

export default function Install() {
  const pwa = usePwa()
  const { session } = useAuth()
  const { toast } = useFeedback()

  const defaultPlatform: Platform = pwa.isIos ? 'ios' : pwa.isAndroid ? 'android' : 'desktop'
  const [platform, setPlatform] = useState<Platform>(defaultPlatform)
  const [installing, setInstalling] = useState(false)

  const portalPath = session ? '/app' : '/login'
  const portalLabel = session ? 'Buka Portal' : 'Masuk ke Portal'

  const handleInstall = async () => {
    if (pwa.canInstall) {
      setInstalling(true)
      try {
        const outcome = await triggerInstall()
        if (outcome === 'accepted') {
          toast('ApartLife berhasil dipasang di perangkat Anda.', 'success')
        } else if (outcome === 'dismissed') {
          toast('Pemasangan dibatalkan. Anda bisa memasangnya kapan saja.', 'info')
        }
      } finally {
        setInstalling(false)
      }
      return
    }

    const guideEl = document.getElementById('panduan-pasang')
    guideEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    toast(
      pwa.isIos
        ? 'Ikuti 3 langkah Safari di bawah untuk memasang ApartLife.'
        : 'Ikuti panduan instalasi sesuai perangkat Anda di bawah.',
      'info',
    )
  }

  const copyInstallLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast('Tautan halaman instalasi berhasil disalin.', 'success')
    } catch {
      toast('Tidak dapat menyalin tautan secara otomatis.', 'error')
    }
  }

  const activeGuide = platformGuides[platform]

  return (
    <div className="install-page">
      <header className="install-header">
        <div className="install-header-inner">
          <Link to={portalPath} className="install-brand">
            <span className="install-brand-mark">
              <Icon name="building" size={20} />
            </span>
            <div>
              <div className="brand-name">ApartLife</div>
              <div className="brand-sub">Property & Resident Portal</div>
            </div>
          </Link>

          <Link to={portalPath} className="btn btn-soft btn-sm">
            {portalLabel}
            <Icon name="chevronRight" size={16} />
          </Link>
        </div>
      </header>

      <main className="install-main">
        {/* Hero */}
        <section className="install-hero" aria-labelledby="install-hero-title">
          <div className="install-hero-glow" aria-hidden="true" />

          <div className="install-hero-copy">
            <span className={`install-pill ${pwa.isStandalone ? 'installed' : ''}`}>
              <Icon name={pwa.isStandalone ? 'check' : 'smartphone'} size={14} />
              {pwa.isStandalone ? 'Aplikasi Sudah Terpasang' : 'Aplikasi Resmi ApartLife'}
            </span>

            <h1 id="install-hero-title" className="install-title">
              Pasang ApartLife langsung di perangkat Anda.
            </h1>

            <p className="install-subtitle">
              Akses tagihan IPL, token utilitas, booking fasilitas, kartu akses RFID, dan laporan maintenance lebih cepat dengan tampilan layar penuh.
            </p>

            <div className="install-cta-row">
              {pwa.isStandalone ? (
                <Link to={portalPath} className="btn install-btn-light">
                  <Icon name="check" size={18} />
                  {session ? 'Buka Aplikasi Sekarang' : 'Masuk ke Akun Anda'}
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn install-btn-light"
                    onClick={handleInstall}
                    disabled={installing}
                  >
                    <Icon name="download" size={18} />
                    {installing
                      ? 'Menyiapkan...'
                      : pwa.canInstall
                        ? 'Install Aplikasi Sekarang'
                        : pwa.isIos
                          ? 'Lihat Cara Pasang di iPhone'
                          : 'Pasang Aplikasi'}
                  </button>
                  <Link to={portalPath} className="btn install-btn-outline">
                    Buka Versi Web
                  </Link>
                </>
              )}
            </div>

            <div className="install-facts">
              <span>
                <Icon name="shield" size={14} />
                Resmi & Aman
              </span>
              <span>
                <Icon name="smartphone" size={14} />
                Android, iOS & Desktop
              </span>
              <span>
                <Icon name="sparkle" size={14} />
                Ringan · ~2 MB
              </span>
            </div>
          </div>

          <div className="install-preview" aria-hidden="true">
            <div className="phone-frame">
              <div className="phone-screen">
                <div className="phone-notch" />
                <div className="phone-app-bar">
                  <div className="phone-app-id">
                    <span className="phone-app-icon">
                      <Icon name="building" size={16} />
                    </span>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.1 }}>ApartLife</div>
                      <div style={{ fontSize: 10, color: 'var(--muted)' }}>Tower B1 · Unit 12A</div>
                    </div>
                  </div>
                  <span className="phone-unit-badge" style={{ background: 'var(--green-100)', color: 'var(--green-900)' }}>
                    Aktif
                  </span>
                </div>

                <div className="phone-unit-card">
                  <div className="phone-unit-top">
                    <span>Tagihan Bulan Ini</span>
                    <span className="phone-unit-badge">Lunas</span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em' }}>Rp 1.450.000</div>
                  <div style={{ fontSize: 10.5, opacity: 0.78 }}>IPL & utilitas terintegrasi</div>
                </div>

                <div className="phone-tiles">
                  {phoneTiles.map((t) => (
                    <div key={t.label} className="phone-tile">
                      <span className="phone-tile-ic">
                        <Icon name={t.icon} size={15} />
                      </span>
                      <span>{t.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Guide */}
        <section id="panduan-pasang" className="install-section" aria-labelledby="guide-title">
          <div className="install-section-head">
            <div>
              <h2 id="guide-title" className="h-section">
                Panduan Pemasangan
              </h2>
              <p className="text-sm text-muted">
                Pilih perangkat Anda untuk melihat langkah pemasangan dalam hitungan detik.
              </p>
            </div>
          </div>

          <div className="guide-card">
            <div className="platform-tabs" role="tablist" aria-label="Pilih perangkat">
              {(['android', 'ios', 'desktop'] as Platform[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={platform === key}
                  className="platform-tab"
                  onClick={() => setPlatform(key)}
                >
                  {platformGuides[key].label}
                </button>
              ))}
            </div>

            <div className="step-list" role="tabpanel" aria-label={`Panduan ${activeGuide.label}`}>
              {activeGuide.steps.map((step, idx) => (
                <div key={step.title} className="step-item">
                  <span className="step-num">{idx + 1}</span>
                  <div className="step-body">
                    <div className="step-title">{step.title}</div>
                    <div className="step-desc">{step.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="guide-note">
              <div style={{ display: 'grid', gap: 2 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--green-950)' }}>
                  {pwa.isStandalone
                    ? 'Anda sedang membuka ApartLife dalam mode aplikasi.'
                    : pwa.canInstall
                      ? `Browser ${activeGuide.browser} mendukung pemasangan instan.`
                      : `Rekomendasi browser: ${activeGuide.browser}`}
                </div>
                <div className="text-xs" style={{ color: 'var(--green-800)' }}>
                  {pwa.isStandalone
                    ? 'Semua fitur portal siap digunakan langsung dari perangkat Anda.'
                    : pwa.canInstall
                      ? 'Klik tombol di samping untuk memunculkan dialog pemasangan otomatis.'
                      : 'Tidak perlu Play Store atau App Store — cukup tambahkan langsung dari browser.'}
                </div>
              </div>

              {!pwa.isStandalone && pwa.canInstall && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleInstall}
                  disabled={installing}
                >
                  <Icon name="download" size={15} />
                  {installing ? 'Menyiapkan...' : 'Install 1 Klik'}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="install-section" aria-labelledby="features-title">
          <div>
            <h2 id="features-title" className="h-section">
              Kenapa memasang aplikasi ApartLife?
            </h2>
            <p className="text-sm text-muted">
              Dirancang untuk kebutuhan harian penghuni, teknisi, dan pengelola properti.
            </p>
          </div>

          <div className="feature-grid">
            {features.map((f) => (
              <article key={f.title} className="feature-card">
                <span className="feature-icon">
                  <Icon name={f.icon} size={20} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Share Install Link */}
        <section className="share-card" aria-label="Bagikan halaman instalasi">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <span className="feature-icon" style={{ flex: 'none' }}>
              <Icon name="qr" size={20} />
            </span>
            <div style={{ display: 'grid', gap: 2 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>Bagikan ke penghuni atau tim</div>
              <div className="text-xs text-muted">
                Salin tautan halaman ini untuk dikirim melalui WhatsApp atau grup tower.
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-ghost btn-sm" onClick={copyInstallLink}>
            <Icon name="copy" size={15} />
            Salin Tautan /install
          </button>
        </section>
      </main>

      <footer className="install-footer">
        <span>ApartLife · Property & Resident Portal</span>
        <Link to={portalPath} className="link" style={{ fontWeight: 700, color: 'var(--green-900)' }}>
          {session ? 'Kembali ke Dashboard' : 'Kembali ke Halaman Login'}
        </Link>
      </footer>
    </div>
  )
}

import type { IconName } from '@/components/Icon'
import type { Role } from '@/auth/AuthContext'

export type NavItem = {
  to: string
  label: string
  icon: IconName
  /** tampil di bottom nav mobile (maks 4) */
  mobile?: boolean
  section?: string
  /** Submenu yang turun ke bawah saat di-hover / dipencet */
  children?: { to: string; label: string; icon: IconName }[]
}

export const navByRole: Record<Role, NavItem[]> = {
  resident: [
    { to: '/app', label: 'Beranda', icon: 'grid', mobile: true },
    { to: '/app/tagihan', label: 'Tagihan', icon: 'receipt', mobile: true, section: 'Keuangan & Utilitas' },
    { to: '/app/utilitas', label: 'Utilitas', icon: 'bolt' },
    { to: '/app/fasilitas', label: 'Fasilitas', icon: 'calendar', mobile: true, section: 'Fasilitas & Pemeliharaan' },
    { to: '/app/maintenance', label: 'Maintenance', icon: 'wrench' },
    { to: '/app/kartu', label: 'Kartu Akses', icon: 'card', section: 'Unit & Akses' },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
  admin: [
    { to: '/app', label: 'Dashboard', icon: 'grid', mobile: true },
    { to: '/app/unit', label: 'Unit', icon: 'building', mobile: true, section: 'Pengguna, Unit & Akses' },
    { to: '/app/pengguna', label: 'Pengguna', icon: 'users' },
    { to: '/app/kartu', label: 'Kartu Akses', icon: 'card' },
    { to: '/app/tagihan', label: 'Tagihan', icon: 'receipt', mobile: true, section: 'Keuangan & Utilitas' },
    { to: '/app/utilitas', label: 'Tarif & Meter', icon: 'bolt' },
    { to: '/app/fasilitas', label: 'Fasilitas', icon: 'calendar', section: 'Fasilitas & Pemeliharaan' },
    { to: '/app/maintenance', label: 'Maintenance', icon: 'wrench' },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
  technician: [
    { to: '/app', label: 'Dashboard', icon: 'grid', mobile: true },
    { to: '/app/tiket', label: 'Tiket Saya', icon: 'wrench', mobile: true },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
}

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
    { to: '/app/tagihan', label: 'Tagihan', icon: 'receipt', mobile: true },
    { to: '/app/utilitas', label: 'Utilitas', icon: 'bolt' },
    {
      to: '/app/layanan',
      label: 'Layanan',
      icon: 'box',
      mobile: true,
      children: [
        { to: '/app/layanan/paket', label: 'Paket', icon: 'box' },
        { to: '/app/layanan/laundry', label: 'Laundry', icon: 'shirt' },
        { to: '/app/layanan/fasilitas', label: 'Fasilitas', icon: 'calendar' },
      ],
    },
    { to: '/app/maintenance', label: 'Maintenance', icon: 'wrench', section: 'Lainnya' },
    { to: '/app/tamu', label: 'Izin Tamu', icon: 'qr' },
    { to: '/app/kendaraan', label: 'Kendaraan', icon: 'car' },
    { to: '/app/izin', label: 'Pindahan & Renovasi', icon: 'building' },
    { to: '/app/lost-found', label: 'Lost & Found', icon: 'search' },
    { to: '/app/pengumuman', label: 'Pengumuman', icon: 'megaphone' },
    { to: '/app/darurat', label: 'Darurat', icon: 'alert' },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
  admin: [
    { to: '/app', label: 'Dashboard', icon: 'grid', mobile: true },
    { to: '/app/unit', label: 'Unit', icon: 'building', mobile: true, section: 'Properti' },
    { to: '/app/pengguna', label: 'Pengguna', icon: 'users' },
    { to: '/app/kartu', label: 'Kartu Akses', icon: 'card' },
    { to: '/app/tagihan', label: 'Tagihan', icon: 'receipt', mobile: true, section: 'Keuangan' },
    { to: '/app/utilitas', label: 'Tarif & Meter', icon: 'bolt' },
    { to: '/app/layanan', label: 'Paket & Laundry', icon: 'box', section: 'Operasional' },
    { to: '/app/fasilitas', label: 'Fasilitas', icon: 'calendar' },
    { to: '/app/maintenance', label: 'Maintenance', icon: 'wrench' },
    { to: '/app/tamu', label: 'Tamu & Parkir', icon: 'car' },
    { to: '/app/izin', label: 'Pindahan & Renovasi', icon: 'truck', section: 'Komunitas' },
    { to: '/app/lost-found', label: 'Lost & Found', icon: 'search' },
    { to: '/app/darurat', label: 'Darurat', icon: 'alert' },
    { to: '/app/pengumuman', label: 'Pengumuman', icon: 'megaphone' },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
  security: [
    { to: '/app', label: 'Dashboard', icon: 'grid', mobile: true },
    { to: '/app/paket', label: 'Paket', icon: 'box', mobile: true },
    { to: '/app/tamu', label: 'Tamu', icon: 'qr', mobile: true },
    { to: '/app/darurat', label: 'Darurat', icon: 'alert' },
    { to: '/app/kendaraan', label: 'Cek Kendaraan', icon: 'car' },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
  technician: [
    { to: '/app', label: 'Dashboard', icon: 'grid', mobile: true },
    { to: '/app/tiket', label: 'Tiket Saya', icon: 'wrench', mobile: true },
    { to: '/app/pengumuman', label: 'Pengumuman', icon: 'megaphone', mobile: true },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
  laundry_staff: [
    { to: '/app', label: 'Dashboard', icon: 'grid', mobile: true },
    { to: '/app/antrian', label: 'Antrian', icon: 'shirt', mobile: true },
    { to: '/app/pengumuman', label: 'Pengumuman', icon: 'megaphone', mobile: true },
    { to: '/app/profil', label: 'Profil', icon: 'user', mobile: true, section: 'Akun' },
  ],
}

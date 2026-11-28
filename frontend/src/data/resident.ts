// Data contoh halaman resident. Nama field mengikuti skema database di dokumen AoL.
import type { IconName } from '@/components/Icon'
import type { Tone } from '@/components/ui'

type Meta = { label: string; icon: IconName; tone: string }

/* ---------- maintenance_tickets ---------- */

export type Ticket = {
  id: string
  category: string
  title: string
  description: string
  priority: string
  status: string
  created_at: string
  location: string
  technician?: string
  schedule?: string
  resolution_notes?: string
  photo?: string
}

export const ticketCategory: Record<string, Meta> = {
  plumbing: { label: 'Air / pipa', icon: 'droplet', tone: 'blue' },
  electrical: { label: 'Listrik', icon: 'bolt', tone: 'orange' },
  air_conditioner: { label: 'AC', icon: 'snow', tone: 'green' },
  civil_structure: { label: 'Bangunan', icon: 'building', tone: 'purple' },
}

export const priorityInfo: Record<string, { label: string; tone: Tone }> = {
  low: { label: 'Rendah', tone: 'neutral' },
  medium: { label: 'Sedang', tone: 'info' },
  high: { label: 'Tinggi', tone: 'warning' },
  urgent: { label: 'Darurat', tone: 'danger' },
}

export const myTickets: Ticket[] = [
  {
    id: 'mt1', category: 'air_conditioner', title: 'AC kamar utama bocor', priority: 'high', status: 'in_progress',
    description: 'Air menetes dari unit indoor sejak kemarin malam, lantai jadi basah.',
    created_at: '27 Nov 2026', location: 'Unit A-1205', technician: 'Andi Pratama', schedule: 'Hari ini, 14:00–16:00',
  },
  {
    id: 'mt2', category: 'plumbing', title: 'Keran dapur longgar', priority: 'low', status: 'resolved',
    description: 'Keran bergoyang dan sedikit merembes saat dibuka penuh.',
    created_at: '18 Nov 2026', location: 'Unit A-1205', technician: 'Dedi Setiawan',
    resolution_notes: 'Seal keran diganti dan dudukan dikencangkan. Sudah dicek tidak merembes.',
  },
  {
    id: 'mt3', category: 'electrical', title: 'Stop kontak ruang tamu mati', priority: 'medium', status: 'closed',
    description: 'Dua stop kontak di dinding ruang tamu tidak mengalirkan listrik.',
    created_at: '2 Nov 2026', location: 'Unit A-1205', technician: 'Dedi Setiawan',
    resolution_notes: 'MCB jalur 3 rusak dan sudah diganti.',
  },
]

/* ---------- visitor_passes ---------- */

export type VisitorPass = {
  id: string
  visitor_name: string
  visitor_phone: string
  vehicle_number: string
  pass_code: string
  valid_date: string
  check_in_time?: string
  check_out_time?: string
  status: string
}

export const visitorStatus: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Aktif', tone: 'info' },
  checked_in: { label: 'Sudah masuk', tone: 'success' },
  completed: { label: 'Selesai', tone: 'neutral' },
  expired: { label: 'Kedaluwarsa', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

export const visitorPasses: VisitorPass[] = [
  { id: 'v1', visitor_name: 'Rudi Hartono', visitor_phone: '0812 3345 7781', vehicle_number: 'B 1234 KJL', pass_code: '482913', valid_date: '2026-11-28', check_in_time: '10:12', status: 'checked_in' },
  { id: 'v2', visitor_name: 'Siti Aminah', visitor_phone: '0857 1120 3398', vehicle_number: '', pass_code: '730154', valid_date: '2026-11-28', status: 'active' },
  { id: 'v3', visitor_name: 'Kurir IKEA', visitor_phone: '0821 9001 2234', vehicle_number: 'B 9087 TRK', pass_code: '615208', valid_date: '2026-11-30', status: 'active' },
  { id: 'v4', visitor_name: 'Dewi Lestari', visitor_phone: '0813 4456 0021', vehicle_number: '', pass_code: '204577', valid_date: '2026-11-22', check_in_time: '13:05', check_out_time: '17:40', status: 'completed' },
  { id: 'v5', visitor_name: 'Andre Wijaya', visitor_phone: '0878 6623 1190', vehicle_number: 'B 5511 AW', pass_code: '991046', valid_date: '2026-11-15', status: 'expired' },
]

/* ---------- vehicles + parking_slots ---------- */

export type Vehicle = {
  id: string
  plate_number: string
  vehicle_type: 'car' | 'motorcycle'
  brand_model: string
  status: 'active' | 'inactive'
  pending?: boolean
  slot?: { slot_code: string; zone: string }
  created_at: string
  stnk_until: string
}

export const vehicles: Vehicle[] = [
  { id: 'vh1', plate_number: 'B 1789 KJA', vehicle_type: 'car', brand_model: 'Honda HR-V Putih', status: 'active', slot: { slot_code: 'B1-C15', zone: 'Basement 1' }, created_at: '12 Mar 2025', stnk_until: '03.28' },
  { id: 'vh2', plate_number: 'B 4521 PQT', vehicle_type: 'motorcycle', brand_model: 'Yamaha NMAX Hitam', status: 'active', slot: { slot_code: 'GF-M08', zone: 'Ground Floor' }, created_at: '12 Mar 2025', stnk_until: '07.27' },
]

/* ---------- moving_renovation_permits ---------- */

export type Permit = {
  id: string
  permit_type: string
  start_date: string
  end_date: string
  contractor_name: string
  worker_count: number
  deposit_amount: number
  deposit_paid: boolean
  status: string
  notes: string
  created_at: string
}

export const permitType: Record<string, Meta & { deposit: number; desc: string }> = {
  moving_in: { label: 'Pindahan masuk', icon: 'truck', tone: 'blue', deposit: 500_000, desc: 'Barang masuk ke unit' },
  moving_out: { label: 'Pindahan keluar', icon: 'box', tone: 'orange', deposit: 500_000, desc: 'Barang keluar dari unit' },
  renovation: { label: 'Renovasi', icon: 'wrench', tone: 'green', deposit: 1_000_000, desc: 'Perbaikan atau ubah interior' },
}

export const permitSteps = ['submitted', 'approved', 'in_progress', 'completed', 'deposit_refunded']

export const permitStatus: Record<string, { label: string; tone: Tone }> = {
  submitted: { label: 'Diajukan', tone: 'warning' },
  approved: { label: 'Disetujui', tone: 'info' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  in_progress: { label: 'Berjalan', tone: 'info' },
  completed: { label: 'Selesai', tone: 'success' },
  deposit_refunded: { label: 'Deposit kembali', tone: 'neutral' },
}

export const permits: Permit[] = [
  {
    id: 'pm1', permit_type: 'renovation', start_date: '2026-11-24', end_date: '2026-12-12', contractor_name: 'CV Rumah Rapi', worker_count: 4,
    deposit_amount: 1_000_000, deposit_paid: true, status: 'in_progress', notes: 'Renovasi kitchen set dan cat ulang kamar tidur.', created_at: '15 Nov 2026',
  },
  {
    id: 'pm2', permit_type: 'moving_in', start_date: '2025-03-02', end_date: '2025-03-02', contractor_name: 'Jasa Angkut Prima', worker_count: 3,
    deposit_amount: 500_000, deposit_paid: true, status: 'deposit_refunded', notes: 'Pindahan awal menempati unit.', created_at: '20 Feb 2025',
  },
]

/* ---------- lost_and_found ---------- */

export type LostItem = {
  id: string
  type: 'lost' | 'found'
  item_name: string
  category: string
  location_found: string
  status: 'open' | 'claimed' | 'closed'
  date: string
  mine?: boolean
  claim_pending?: boolean
}

export const lfCategory: Record<string, Meta> = {
  electronics: { label: 'Elektronik', icon: 'headphones', tone: 'blue' },
  wallet_card: { label: 'Dompet & kartu', icon: 'wallet', tone: 'orange' },
  keys: { label: 'Kunci', icon: 'key', tone: 'green' },
  accessories: { label: 'Aksesoris', icon: 'glasses', tone: 'purple' },
  others: { label: 'Lainnya', icon: 'box', tone: 'green' },
}

export const lostItems: LostItem[] = [
  { id: 'lf1', type: 'found', item_name: 'Kunci mobil Toyota', category: 'keys', location_found: 'Lobby Tower A', status: 'open', date: '27 Nov 2026' },
  { id: 'lf2', type: 'found', item_name: 'Dompet kulit cokelat', category: 'wallet_card', location_found: 'BBQ Area, rooftop', status: 'open', date: '26 Nov 2026' },
  { id: 'lf3', type: 'found', item_name: 'AirPods Pro', category: 'electronics', location_found: 'Gym lantai 3', status: 'claimed', date: '24 Nov 2026' },
  { id: 'lf4', type: 'lost', item_name: 'Kacamata hitam', category: 'accessories', location_found: 'Kolam renang', status: 'open', date: '23 Nov 2026', mine: true },
  { id: 'lf5', type: 'found', item_name: 'Payung lipat biru', category: 'others', location_found: 'Lift B2', status: 'open', date: '21 Nov 2026' },
  { id: 'lf6', type: 'lost', item_name: 'Kartu akses kantor', category: 'wallet_card', location_found: 'Parkir Basement 1', status: 'closed', date: '10 Nov 2026', mine: true },
]

/* ---------- announcements ---------- */

export type Announcement = { id: string; title: string; category: string; date: string; author: string; content: string; pinned?: boolean }

export const annCategory: Record<string, { label: string; tone: Tone; icon: IconName }> = {
  maintenance: { label: 'Pemeliharaan', tone: 'warning', icon: 'wrench' },
  event: { label: 'Acara', tone: 'success', icon: 'calendar' },
  emergency: { label: 'Darurat', tone: 'danger', icon: 'alert' },
  general: { label: 'Umum', tone: 'info', icon: 'megaphone' },
}

export const announcementsFull: Announcement[] = [
  {
    id: 'an1', category: 'emergency', date: '2026-12-03', author: 'Building Management', pinned: true,
    title: 'Uji coba alarm kebakaran seluruh tower',
    content: 'Alarm kebakaran akan berbunyi singkat pukul 10.00–10.15 di Tower A dan Tower B.\n\nTidak perlu evakuasi. Lift tetap beroperasi normal. Jika alarm berbunyi di luar jam tersebut, ikuti prosedur evakuasi seperti biasa.',
  },
  {
    id: 'an2', category: 'maintenance', date: '2026-11-30', author: 'Tim Teknik',
    title: 'Pemeliharaan lift 2 dan 3 Tower A',
    content: 'Lift 2 dan 3 Tower A dimatikan pukul 09.00–13.00 untuk servis rutin. Lift 1 dan lift barang tetap bisa dipakai.\n\nMohon maaf atas ketidaknyamanannya.',
  },
  {
    id: 'an3', category: 'event', date: '2026-12-01', author: 'Paguyuban Penghuni',
    title: 'Senam pagi bersama',
    content: 'Kumpul di taman tengah pukul 06.30. Terbuka untuk semua penghuni dan keluarga. Bawa matras dan air minum sendiri.',
  },
  {
    id: 'an4', category: 'maintenance', date: '2026-12-06', author: 'Tim Teknik',
    title: 'Air mati sementara Tower B lantai 10–20',
    content: 'Ada penggantian pipa utama. Air akan mati pukul 22.00–02.00. Silakan menampung air secukupnya sebelum jam tersebut.',
  },
  {
    id: 'an5', category: 'general', date: '2026-11-25', author: 'Building Management',
    title: 'Jadwal baru pengangkutan sampah',
    content: 'Mulai 1 Desember, sampah diangkut setiap hari pukul 07.00 dan 19.00. Pisahkan sampah organik dan anorganik di tempat yang tersedia di setiap lantai.',
  },
  {
    id: 'an6', category: 'event', date: '2026-12-13', author: 'Paguyuban Penghuni',
    title: 'Bazar UMKM penghuni',
    content: 'Bazar akan diadakan di lobby Tower B pukul 10.00–16.00. Penghuni yang ingin membuka stan bisa mendaftar ke front desk paling lambat 8 Desember.',
  },
]

/* ---------- emergency_alerts ---------- */

export const alertType: Record<string, Meta & { desc: string }> = {
  medical: { label: 'Medis', icon: 'heart', tone: 'red', desc: 'Pingsan, cedera, sesak napas' },
  fire: { label: 'Kebakaran', icon: 'flame', tone: 'red', desc: 'Api, asap, bau gas' },
  security_threat: { label: 'Keamanan', icon: 'shield', tone: 'red', desc: 'Penyusup, ancaman, kekerasan' },
}

export const alertHistory = [
  { id: 'ea1', alert_type: 'medical', created_at: '12 Okt 2026, 21:14', status: 'resolved', handled_by: 'Joko Prasetyo', response: '4 menit' },
  { id: 'ea2', alert_type: 'security_threat', created_at: '3 Agu 2026, 23:40', status: 'false_alarm', handled_by: 'Rahmat H.', response: '3 menit' },
]

export const emergencyContacts: { label: string; sub: string; number: string; icon: IconName; tone: string }[] = [
  { label: 'Security 24 jam', sub: 'Pos lobby Tower A', number: '021-5550-1100', icon: 'shield', tone: 'green' },
  { label: 'Ambulans', sub: 'Gawat darurat medis', number: '119', icon: 'heart', tone: 'orange' },
  { label: 'Pemadam kebakaran', sub: 'Damkar', number: '113', icon: 'flame', tone: 'orange' },
  { label: 'Polisi', sub: 'Darurat keamanan', number: '110', icon: 'alert', tone: 'blue' },
]

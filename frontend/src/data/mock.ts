// Data contoh sementara sampai API backend (Go) siap.
// Nama field mengikuti skema database di dokumen AoL.
import type { Tone } from '@/components/ui'

export const unit = {
  unit_number: 'A-1205',
  tower_block: 'Tower A',
  floor: 12,
  status: 'occupied',
}

/** Tanggal "hari ini" untuk demo, supaya hitungan jatuh tempo konsisten dengan data contoh. */
export const TODAY = '2026-11-28'

export type Invoice = {
  id: string
  invoice_number: string
  invoice_type: string
  total_amount: number
  due_date: string
  payment_status: string
  paid_at?: string
  proof_name?: string
  items: { label: string; amount: number }[]
}

const iplItems = [
  { label: 'Iuran pengelolaan 85 m² × Rp13.500', amount: 1_147_500 },
  { label: 'Sinking fund 85 m² × Rp1.000', amount: 85_000 },
  { label: 'Biaya admin', amount: 17_500 },
]

export const invoices: Invoice[] = [
  { id: '1', invoice_number: 'INV/2026/11/0012', invoice_type: 'ipl', total_amount: 1_250_000, due_date: '2026-12-05', payment_status: 'unpaid', items: iplItems },
  {
    id: '2', invoice_number: 'INV/2026/11/0013', invoice_type: 'water', total_amount: 186_500, due_date: '2026-12-05', payment_status: 'pending_verification', proof_name: 'transfer_air_nov.jpg',
    items: [
      { label: 'Pemakaian 15 m³ × Rp11.500', amount: 172_500 },
      { label: 'Abonemen', amount: 9_000 },
      { label: 'Biaya admin', amount: 5_000 },
    ],
  },
  {
    id: '3', invoice_number: 'INV/2026/11/0009', invoice_type: 'laundry', total_amount: 72_000, due_date: '2026-11-30', payment_status: 'unpaid',
    items: [{ label: 'Dry clean 3 item × Rp24.000', amount: 72_000 }],
  },
  { id: '4', invoice_number: 'INV/2026/10/0041', invoice_type: 'ipl', total_amount: 1_250_000, due_date: '2026-11-05', payment_status: 'paid', paid_at: '2026-11-03', items: iplItems },
  {
    id: '5', invoice_number: 'INV/2026/10/0042', invoice_type: 'electricity_token', total_amount: 202_500, due_date: '2026-10-21', payment_status: 'paid', paid_at: '2026-10-21',
    items: [
      { label: 'Token listrik prabayar', amount: 200_000 },
      { label: 'Biaya admin', amount: 2_500 },
    ],
  },
  {
    id: '6', invoice_number: 'INV/2026/10/0043', invoice_type: 'water', total_amount: 209_500, due_date: '2026-11-05', payment_status: 'paid', paid_at: '2026-11-04',
    items: [
      { label: 'Pemakaian 17 m³ × Rp11.500', amount: 195_500 },
      { label: 'Abonemen', amount: 9_000 },
      { label: 'Biaya admin', amount: 5_000 },
    ],
  },
  {
    id: '7', invoice_number: 'INV/2026/09/0027', invoice_type: 'card_replacement', total_amount: 150_000, due_date: '2026-09-20', payment_status: 'paid', paid_at: '2026-09-18',
    items: [{ label: 'Penggantian kartu akses (hilang)', amount: 150_000 }],
  },
]

export const invoiceTypeLabel: Record<string, string> = {
  ipl: 'IPL',
  water: 'Air',
  electricity_token: 'Token Listrik',
  laundry: 'Laundry',
  card_replacement: 'Ganti Kartu',
  permit_deposit: 'Deposit Izin',
}

export const paymentStatus: Record<string, { label: string; tone: Tone }> = {
  unpaid: { label: 'Belum dibayar', tone: 'danger' },
  pending_verification: { label: 'Menunggu verifikasi', tone: 'warning' },
  paid: { label: 'Lunas', tone: 'success' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

export const electricityUsage = [
  { label: 'Jun', value: 212 },
  { label: 'Jul', value: 238 },
  { label: 'Agu', value: 196 },
  { label: 'Sep', value: 254 },
  { label: 'Okt', value: 301 },
  { label: 'Nov', value: 265 },
]

export const waterUsage = [
  { label: 'Jun', value: 14 },
  { label: 'Jul', value: 16 },
  { label: 'Agu', value: 13 },
  { label: 'Sep', value: 18 },
  { label: 'Okt', value: 17 },
  { label: 'Nov', value: 15 },
]

export type TokenPurchase = { id: string; nominal: number; token_code: string | null; status: string; created_at: string }

export const tokenPurchases: TokenPurchase[] = [
  { id: 't2', nominal: 100_000, token_code: null, status: 'pending', created_at: '27 Nov 2026' },
  { id: 't1', nominal: 200_000, token_code: '4821 0937 6612 0045 7731', status: 'success', created_at: '21 Okt 2026' },
  { id: 't0', nominal: 200_000, token_code: '1290 5521 8834 1107 6642', status: 'success', created_at: '18 Sep 2026' },
]

// Sesuai tabel utility_tariffs
export const tariffs = {
  electricity: { rate_per_unit: 1_444.7, admin_fee: 2_500 },
  water: { rate_per_unit: 11_500, admin_fee: 5_000, abonemen: 9_000 },
}

export type UtilityType = 'electricity' | 'water'

// Sesuai tabel utility_records
export type UtilityRecord = {
  id: string
  utility_type: UtilityType
  label: string
  initial_meter: number
  final_meter: number
  usage_total: number
  reading_date: string
}

function buildRecords(type: UtilityType, start: number, usage: { label: string; value: number }[]): UtilityRecord[] {
  let meter = start
  return usage.map((u, i) => {
    const initial = meter
    meter += u.value
    return {
      id: `${type}-${i}`,
      utility_type: type,
      label: u.label,
      initial_meter: initial,
      final_meter: meter,
      usage_total: u.value,
      reading_date: `2026-${String(6 + i).padStart(2, '0')}-25`,
    }
  })
}

export const utilityRecords: Record<UtilityType, UtilityRecord[]> = {
  electricity: buildRecords('electricity', 12_480, electricityUsage),
  water: buildRecords('water', 1_204, waterUsage),
}

export const packages = [
  { id: 'p1', courier_name: 'SiCepat', receipt_number: 'SCP0012884512', recipient_name: 'Budi Santoso', received_at: 'Hari ini, 10:24', status: 'waiting_pickup' },
  { id: 'p2', courier_name: 'JNE', receipt_number: 'JNE77120034', recipient_name: 'Budi Santoso', received_at: 'Kemarin, 16:05', status: 'waiting_pickup' },
  { id: 'p3', courier_name: 'ShopeeXpress', receipt_number: 'SPX9981230', recipient_name: 'Rina Santoso', received_at: '24 Nov 2026', status: 'collected', collected_at: '24 Nov 2026, 19:12' },
  { id: 'p4', courier_name: 'J&T', receipt_number: 'JP4471203398', recipient_name: 'Budi Santoso', received_at: '20 Nov 2026', status: 'collected', collected_at: '20 Nov 2026, 18:40' },
]

export const laundryOrders = [
  { id: 'l1', service_type: 'kiloan_cuci_setrika', weight_kg: 4.5, total_cost: 54_000, status: 'ironing', created_at: '27 Nov 2026' },
  { id: 'l2', service_type: 'satuan_dry_clean', weight_kg: null, total_cost: 72_000, status: 'ready_for_pickup', created_at: '25 Nov 2026' },
]

export const laundryService: Record<string, string> = {
  kiloan_cuci_setrika: 'Kiloan Cuci + Setrika',
  kiloan_cuci_kering: 'Kiloan Cuci Kering',
  satuan_dry_clean: 'Satuan Dry Clean',
}

export const laundrySteps = ['order_placed', 'received', 'washing', 'ironing', 'ready_for_pickup', 'completed']

export const laundryStatus: Record<string, { label: string; tone: Tone }> = {
  order_placed: { label: 'Dipesan', tone: 'neutral' },
  received: { label: 'Diterima', tone: 'info' },
  washing: { label: 'Dicuci', tone: 'info' },
  ironing: { label: 'Disetrika', tone: 'info' },
  ready_for_pickup: { label: 'Siap diambil', tone: 'success' },
  completed: { label: 'Selesai', tone: 'neutral' },
}

// Harga per satuan layanan laundry (belum ada di skema; dipakai untuk tampilan estimasi)
export const laundryPrices: Record<string, { price: number; unit: string; eta: string }> = {
  kiloan_cuci_setrika: { price: 12_000, unit: 'kg', eta: '2 hari' },
  kiloan_cuci_kering: { price: 9_000, unit: 'kg', eta: '1 hari' },
  satuan_dry_clean: { price: 24_000, unit: 'item', eta: '3 hari' },
}

// Sesuai tabel facilities (+ field tampilan: icon, tone, note)
export const facilities = [
  {
    id: 'f1', name: 'Lapangan Tenis', max_capacity: 4, open_time: '06:00', close_time: '22:00', slot_duration_minutes: 60, is_active: true,
    icon: 'ball', tone: 'green', note: 'Lantai 3, area outdoor',
    amenities: ['Lampu malam', 'Pinjam raket', 'Ruang ganti', 'Air minum'],
    rules: ['Maksimal 2 slot per unit per hari', 'Wajib memakai sepatu olahraga', 'Batalkan paling lambat 2 jam sebelumnya'],
  },
  {
    id: 'f2', name: 'BBQ Area', max_capacity: 20, open_time: '10:00', close_time: '22:00', slot_duration_minutes: 120, is_active: true,
    icon: 'flame', tone: 'orange', note: 'Rooftop Tower B',
    amenities: ['Grill gas', 'Meja + 20 kursi', 'Wastafel', 'Stop kontak'],
    rules: ['Bersihkan area setelah dipakai', 'Musik pelan setelah pukul 21.00', 'Arang tidak diizinkan, pakai grill gas'],
  },
  {
    id: 'f3', name: 'Function Room', max_capacity: 80, open_time: '08:00', close_time: '20:00', slot_duration_minutes: 180, is_active: true,
    icon: 'users', tone: 'blue', note: 'Lantai 2, Tower A',
    amenities: ['Proyektor', 'Sound system', 'AC', 'Pantry kecil'],
    rules: ['Daftarkan tamu lewat Izin Tamu', 'Dekorasi tanpa paku atau lakban di dinding', 'Kembalikan susunan kursi seperti semula'],
  },
  {
    id: 'f4', name: 'Kolam Renang', max_capacity: 30, open_time: '06:00', close_time: '20:00', slot_duration_minutes: 60, is_active: false,
    icon: 'droplet', tone: 'purple', note: 'Lantai 5, Tower A',
    amenities: ['Shower', 'Loker', 'Lifeguard', 'Kolam anak'],
    rules: ['Wajib memakai pakaian renang', 'Anak di bawah 12 tahun didampingi orang tua', 'Dilarang membawa makanan ke area kolam'],
  },
] as const

export const bookings = [
  { id: 'b1', facility: 'Lapangan Tenis', booking_date: 'Sab, 29 Nov', start_time: '07:00', end_time: '08:00', status: 'confirmed' },
]

export const tickets = [
  { id: 'm1', title: 'AC kamar utama bocor', category: 'air_conditioner', priority: 'high', status: 'in_progress', unit: 'A-1205', technician: 'Andi P.' },
  { id: 'm2', title: 'Lampu koridor lt. 12 mati', category: 'electrical', priority: 'medium', status: 'assigned', unit: 'Area publik', technician: 'Dedi S.' },
  { id: 'm3', title: 'Keran wastafel menetes', category: 'plumbing', priority: 'low', status: 'open', unit: 'B-0807', technician: '-' },
  { id: 'm4', title: 'Retak dinding balkon', category: 'civil_structure', priority: 'urgent', status: 'open', unit: 'A-0503', technician: '-' },
]

export const ticketStatus: Record<string, { label: string; tone: Tone }> = {
  open: { label: 'Baru', tone: 'danger' },
  assigned: { label: 'Ditugaskan', tone: 'warning' },
  in_progress: { label: 'Dikerjakan', tone: 'info' },
  resolved: { label: 'Selesai', tone: 'success' },
  closed: { label: 'Ditutup', tone: 'neutral' },
}

export const announcements = [
  { id: 'a1', title: 'Pemeliharaan lift Tower A', category: 'maintenance', date: '30 Nov 2026', summary: 'Lift 2 dan 3 dimatikan pukul 09.00–13.00 untuk servis rutin.' },
  { id: 'a2', title: 'Senam pagi bersama', category: 'event', date: '1 Des 2026', summary: 'Kumpul di taman tengah pukul 06.30. Terbuka untuk semua penghuni.' },
  { id: 'a3', title: 'Uji coba alarm kebakaran', category: 'emergency', date: '3 Des 2026', summary: 'Alarm akan berbunyi singkat pukul 10.00. Tidak perlu evakuasi.' },
]

export const announcementTone: Record<string, Tone> = {
  maintenance: 'warning',
  event: 'success',
  emergency: 'danger',
  general: 'info',
}

export const adminStats = {
  totalUnits: 480,
  occupied: 436,
  residents: 1_212,
  outstanding: 87,
  pendingPayments: 14,
  openTickets: 23,
  activeAlerts: 1,
}

export const collectionTrend = [
  { label: 'Jun', value: 412 },
  { label: 'Jul', value: 398 },
  { label: 'Agu', value: 421 },
  { label: 'Sep', value: 405 },
  { label: 'Okt', value: 430 },
  { label: 'Nov', value: 393 },
]

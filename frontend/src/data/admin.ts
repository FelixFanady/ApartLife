// Data contoh halaman admin. Nama field mengikuti skema 10 tabel 3NF di dokumen LAPORAN ASSURANCE OF LEARNING.docx.
import type { Tone } from '@/components/ui'
import type { Role } from '@/auth/AuthContext'

type St = { label: string; tone: Tone }

const names = [
  'Budi Santoso', 'Rina Kusuma', 'Hendra Wijaya', 'Lia Anggraini', 'Fajar Nugroho', 'Dewi Lestari', 'Agus Salim', 'Maya Putri',
  'Rudi Hartono', 'Sinta Maharani', 'Yoga Pratama', 'Nadia Rahma', 'Bayu Saputra', 'Citra Ayu', 'Eko Prasetyo', 'Fitri Handayani',
  'Gilang Ramadhan', 'Hana Pertiwi', 'Irfan Hakim', 'Joko Susilo',
]
const pad = (n: number, l = 2) => String(n).padStart(l, '0')
const emailOf = (name: string) => name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@hunianhub.id'
const phoneOf = (i: number) => `08${12 + (i % 7)} ${pad((i * 37) % 10000, 4)} ${pad((i * 53 + 1200) % 10000, 4)}`

// Sesuai dokumen AoL Bab 4.3: 5 admin dan 4 teknisi
export const admins = ['Sari Wulandari', 'Hendra Kusuma', 'Nadia Putri', 'Bagas Saputra', 'Ratna Dewi']
export const technicians = ['Andi Pratama', 'Dedi Setiawan', 'Wahyu Hidayat', 'Rizky Ramadhan']
export const towers = ['B1', 'B2', 'B3'] as const

/* ---------- units (Modul A) ---------- */

export type AUnit = {
  id: string
  unit_number: string
  tower_block: string
  floor: number
  status: 'occupied' | 'vacant'
  resident: string | null
  resident_type: 'owner' | 'tenant' | null
}

export const unitStatus: Record<AUnit['status'], St> = {
  occupied: { label: 'Dihuni', tone: 'success' },
  vacant: { label: 'Kosong', tone: 'neutral' },
}

export const aUnits: AUnit[] = [
  { id: 'u-main', unit_number: 'B3-1205', tower_block: 'B3', floor: 12, status: 'occupied', resident: 'Budi Santoso', resident_type: 'owner' },
  ...Array.from({ length: 26 }, (_, i): AUnit => {
    const tower = towers[i % 3]
    const floor = 3 + Math.floor(i / 2)
    const status: AUnit['status'] = i % 7 === 3 ? 'vacant' : 'occupied'
    const resident = status === 'vacant' ? null : names[(i + 1) % names.length]
    return {
      id: `u${i}`,
      unit_number: `${tower}-${pad(floor)}${pad(((i * 5) % 8) + 1)}`,
      tower_block: tower,
      floor,
      status,
      resident,
      resident_type: resident ? (i % 3 === 0 ? 'tenant' : 'owner') : null,
    }
  }),
]

/* ---------- profiles (Modul A) ---------- */

export type AUser = {
  id: string
  full_name: string
  email: string
  phone_number: string
  role: Role
  unit: string | null
  resident_type: 'owner' | 'tenant' | null
  active: boolean
}

const staff: [string, Role][] = [
  ...admins.map((n): [string, Role] => [n, 'admin']),
  ...technicians.map((n): [string, Role] => [n, 'technician']),
]

export const aUsers: AUser[] = [
  ...staff.map(([n, role], i): AUser => ({
    id: `s${i}`,
    full_name: n,
    email: emailOf(n),
    phone_number: phoneOf(i + 40),
    role,
    unit: null,
    resident_type: null,
    active: true,
  })),
  ...aUnits
    .filter((u) => u.resident)
    .map((u, i): AUser => ({
      id: `r${i}`,
      full_name: u.resident!,
      email: emailOf(u.resident!),
      phone_number: phoneOf(i),
      role: 'resident',
      unit: u.unit_number,
      resident_type: u.resident_type,
      active: i % 9 !== 7,
    })),
]

/* ---------- access_cards (Modul A) ---------- */

export type ACard = {
  id: string
  unit: string
  tower_block: string
  rfid_uid: string
  holder_name: string
  authorized_floor: number
}

const hex = (i: number) => ((i * 2654435761) >>> 0).toString(16).toUpperCase().padStart(8, '0')

export const aCards: ACard[] = aUnits
  .filter((u) => u.resident)
  .flatMap((u, i): ACard[] => {
    const main: ACard = {
      id: `c${i}a`,
      unit: u.unit_number,
      tower_block: u.tower_block,
      rfid_uid: i === 0 ? '27E011B7' : `${hex(i + 1)}`,
      holder_name: u.resident!,
      authorized_floor: u.floor,
    }
    if (i % 3 !== 0) return [main]
    const second: ACard = {
      id: `c${i}b`,
      unit: u.unit_number,
      tower_block: u.tower_block,
      rfid_uid: i === 0 ? '8A4C90D1' : `${hex(i + 101)}`,
      holder_name: i === 0 ? 'Rina Santoso' : `Keluarga ${u.resident!.split(' ')[0]}`,
      authorized_floor: u.floor,
    }
    return [main, second]
  })

/* ---------- invoices (Modul B) ---------- */

export type AInvoice = {
  id: string
  invoice_number: string
  unit: string
  resident: string
  invoice_type: 'ipl' | 'water' | 'electricity_token'
  total_amount: number
  due_date: string
  payment_status: 'unpaid' | 'pending_verification' | 'paid' | 'cancelled'
  paid_at?: string
  proof_name?: string
  proof_uploaded_at?: string
}

const invTypes: AInvoice['invoice_type'][] = ['ipl', 'water', 'ipl', 'electricity_token', 'ipl', 'water']
const invAmount: Record<AInvoice['invoice_type'], number> = {
  ipl: 1_250_000,
  water: 182_500,
  electricity_token: 202_500,
}

export const aInvoices: AInvoice[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 16)
  .flatMap((u, i): AInvoice[] => {
    const t1 = invTypes[i % invTypes.length]
    const t2 = invTypes[(i + 2) % invTypes.length]
    const base = (n: number) => `INV/2026/11/${pad(12 + i * 2 + n, 4)}`
    const status = (k: number): AInvoice['payment_status'] => (k % 5 === 1 ? 'pending_verification' : k % 3 === 0 ? 'paid' : 'unpaid')
    const s1 = status(i)
    const s2 = status(i + 2)
    const due = (k: number) => (k % 4 === 0 ? '2026-11-20' : '2026-12-05')
    const mk = (n: number, t: AInvoice['invoice_type'], s: AInvoice['payment_status'], d: string): AInvoice => ({
      id: `ai${i}-${n}`,
      invoice_number: base(n),
      unit: u.unit_number,
      resident: u.resident!,
      invoice_type: t,
      total_amount: invAmount[t] + (t === 'water' ? (i % 4) * 12_000 : 0),
      due_date: d,
      payment_status: s,
      ...(s === 'paid' ? { paid_at: '2026-11-0' + ((i % 7) + 1) } : {}),
      ...(s === 'pending_verification' ? { proof_name: `bukti_${u.unit_number.toLowerCase()}.jpg`, proof_uploaded_at: '2026-11-27' } : {}),
    })
    return [mk(0, t1, s1, due(i)), mk(1, t2, s2, due(i + 1))]
  })

export const collectionByMonth = [
  { label: 'Jun', value: 412 },
  { label: 'Jul', value: 398 },
  { label: 'Agu', value: 421 },
  { label: 'Sep', value: 405 },
  { label: 'Okt', value: 430 },
  { label: 'Nov', value: 393 },
]

/* ---------- utility_tariffs, utility_records, token_purchases (Modul B) ---------- */

export type ATariff = { id: string; utility_type: 'ipl' | 'water' | 'electricity_token'; rate_per_unit: number; admin_fee: number }
export const tariffMeta: Record<ATariff['utility_type'], { label: string; per: string; note: string }> = {
  ipl: { label: 'IPL', per: 'unit / bulan', note: 'Iuran pengelolaan lingkungan per unit per bulan' },
  water: { label: 'Air', per: 'm³', note: 'Tarif pemakaian air per meter kubik' },
  electricity_token: { label: 'Token listrik', per: 'kWh', note: 'Dipakai untuk menghitung kWh dari nominal token' },
}
export const aTariffs: ATariff[] = [
  { id: 't-ipl', utility_type: 'ipl', rate_per_unit: 1_232_500, admin_fee: 17_500 },
  { id: 't-water', utility_type: 'water', rate_per_unit: 12_000, admin_fee: 2_500 },
  { id: 't-elec', utility_type: 'electricity_token', rate_per_unit: 1_444.7, admin_fee: 2_500 },
]

export type AReading = {
  id: string
  unit: string
  utility_type: 'water' | 'electricity'
  initial_meter: number
  final_meter: number
  usage_total: number
  reading_date: string
  invoice_number: string | null
}

export const aReadings: AReading[] = aUnits
  .filter((u) => u.status === 'occupied')
  .slice(0, 14)
  .flatMap((u, i): AReading[] => {
    const w0 = 1100 + i * 37
    const wu = 11 + (i % 9)
    const e0 = 12_000 + i * 410
    const eu = 180 + ((i * 23) % 140)
    return [
      {
        id: `rd${i}w`,
        unit: u.unit_number,
        utility_type: 'water',
        initial_meter: w0,
        final_meter: w0 + wu,
        usage_total: wu,
        reading_date: '2026-11-25',
        invoice_number: i % 4 === 3 ? null : `INV/2026/11/${pad(13 + i * 2, 4)}`,
      },
      {
        id: `rd${i}e`,
        unit: u.unit_number,
        utility_type: 'electricity',
        initial_meter: e0,
        final_meter: e0 + eu,
        usage_total: eu,
        reading_date: '2026-11-25',
        invoice_number: null,
      },
    ]
  })

export type AToken = {
  id: string
  unit: string
  resident: string
  invoice_number: string
  nominal: number
  token_code: string | null
  status: 'pending' | 'success' | 'failed'
}
export const tokenStatus: Record<AToken['status'], St> = {
  pending: { label: 'Pending', tone: 'warning' },
  success: { label: 'Berhasil', tone: 'success' },
  failed: { label: 'Gagal', tone: 'danger' },
}
export const aTokens: AToken[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 10)
  .map((u, i): AToken => {
    const status: AToken['status'] = i % 5 === 1 ? 'pending' : i === 7 ? 'failed' : 'success'
    return {
      id: `tk${i}`,
      unit: u.unit_number,
      resident: u.resident!,
      invoice_number: `INV/2026/11/${pad(50 + i, 4)}`,
      nominal: [100_000, 200_000, 50_000, 500_000][i % 4],
      token_code:
        status === 'success'
          ? `${pad((i * 7919) % 10000, 4)} ${pad((i * 104729) % 10000, 4)} ${pad((i * 1299709) % 10000, 4)} ${pad((i * 15485863) % 10000, 4)} ${pad((i * 32452843) % 10000, 4)}`
          : null,
      status,
    }
  })

/* ---------- facilities + facility_bookings (Modul C) ---------- */

export type AFacility = {
  id: string
  name: string
  max_capacity: number
  open_time: string
  close_time: string
  slot_duration_minutes: number
  is_active: boolean
}

export const aFacilities: AFacility[] = [
  { id: 'f1', name: 'Kolam Renang', max_capacity: 30, open_time: '06:00', close_time: '20:00', slot_duration_minutes: 60, is_active: true },
  { id: 'f2', name: 'Gimnasium', max_capacity: 20, open_time: '06:00', close_time: '22:00', slot_duration_minutes: 60, is_active: true },
  { id: 'f3', name: 'Ruang Serbaguna', max_capacity: 80, open_time: '08:00', close_time: '22:00', slot_duration_minutes: 180, is_active: true },
  { id: 'f4', name: 'Ruang Aerobik', max_capacity: 15, open_time: '07:00', close_time: '21:00', slot_duration_minutes: 60, is_active: false },
]

export type ABooking = {
  id: string
  facility_id: string
  resident: string
  unit: string
  date: string
  start: string
  end: string
  status: 'confirmed' | 'cancelled' | 'completed'
  created_at: string
}
export const bookingStatus: Record<ABooking['status'], St> = {
  confirmed: { label: 'Terkonfirmasi', tone: 'success' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
  completed: { label: 'Selesai', tone: 'info' },
}
export const aBookings: ABooking[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 12)
  .map((u, i): ABooking => {
    const f = aFacilities[i % 3]
    const day = 26 + i
    const date = day <= 30 ? `2026-11-${pad(day)}` : `2026-12-${pad(day - 30)}`
    const startH = Number(f.open_time.slice(0, 2)) + (i % 3) * (f.slot_duration_minutes / 60)
    const endH = startH + f.slot_duration_minutes / 60
    return {
      id: `bk${i}`,
      facility_id: f.id,
      resident: u.resident!,
      unit: u.unit_number,
      date,
      start: `${pad(startH)}:00`,
      end: `${pad(endH)}:00`,
      status: date < '2026-11-28' ? 'completed' : i === 5 ? 'cancelled' : 'confirmed',
      created_at: '2026-11-25',
    }
  })

/* ---------- maintenance_tickets (Modul C) ---------- */

export type ATicket = {
  id: string
  title: string
  category: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'open' | 'assigned' | 'in_progress' | 'resolved' | 'closed'
  location: string
  reporter: string
  technician: string | null
  created_at: string
  resolved_at?: string
  description: string
  resolution_notes?: string
}
export const aTickets: ATicket[] = [
  { id: 'tk1', title: 'Retak dinding balkon', category: 'civil_structure', priority: 'urgent', status: 'open', location: 'B1-0503', reporter: 'Lia Anggraini', technician: null, created_at: '2026-11-28', description: 'Retakan memanjang sekitar 1 meter di dinding balkon, makin lebar sejak hujan.' },
  { id: 'tk2', title: 'AC kamar utama bocor', category: 'air_conditioner', priority: 'high', status: 'in_progress', location: 'B3-1205', reporter: 'Budi Santoso', technician: 'Andi Pratama', created_at: '2026-11-27', description: 'Air menetes dari unit indoor sejak kemarin malam.' },
  { id: 'tk3', title: 'Lampu koridor lt. 12 mati', category: 'electrical', priority: 'medium', status: 'assigned', location: 'Area publik · Tower B3 lt. 12', reporter: 'Sari Wulandari', technician: 'Dedi Setiawan', created_at: '2026-11-27', description: 'Tiga lampu di koridor sisi timur tidak menyala.' },
  { id: 'tk4', title: 'Keran wastafel menetes', category: 'plumbing', priority: 'low', status: 'open', location: 'B2-0807', reporter: 'Hendra Wijaya', technician: null, created_at: '2026-11-26', description: 'Keran wastafel kamar mandi terus menetes walau sudah ditutup rapat.' },
  { id: 'tk5', title: 'Pintu lift barang macet', category: 'electrical', priority: 'high', status: 'open', location: 'Area publik · Tower B2', reporter: 'Hendra Kusuma', technician: null, created_at: '2026-11-26', description: 'Pintu lift barang kadang tidak menutup penuh.' },
  { id: 'tk6', title: 'Saluran air kamar mandi mampet', category: 'plumbing', priority: 'medium', status: 'resolved', location: 'B2-0603', reporter: 'Fajar Nugroho', technician: 'Wahyu Hidayat', created_at: '2026-11-22', resolved_at: '2026-11-23', description: 'Air menggenang lama setelah mandi.', resolution_notes: 'Pipa dibersihkan dari rambut dan kerak. Aliran normal.' },
  { id: 'tk7', title: 'Stop kontak ruang tamu mati', category: 'electrical', priority: 'medium', status: 'closed', location: 'B3-1205', reporter: 'Budi Santoso', technician: 'Dedi Setiawan', created_at: '2026-11-02', resolved_at: '2026-11-03', description: 'Dua stop kontak tidak mengalirkan listrik.', resolution_notes: 'MCB jalur 3 rusak dan sudah diganti.' },
]

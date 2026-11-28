// Data contoh halaman admin. Nama field mengikuti skema database di dokumen AoL.
import type { Tone } from '@/components/ui'
import type { Role } from '@/auth/AuthContext'
import { announcementsFull, lostItems, type Announcement } from './resident'

type St = { label: string; tone: Tone }

const names = [
  'Budi Santoso', 'Rina Kusuma', 'Hendra Wijaya', 'Lia Anggraini', 'Fajar Nugroho', 'Dewi Lestari', 'Agus Salim', 'Maya Putri',
  'Rudi Hartono', 'Sinta Maharani', 'Yoga Pratama', 'Nadia Rahma', 'Bayu Saputra', 'Citra Ayu', 'Eko Prasetyo', 'Fitri Handayani',
  'Gilang Ramadhan', 'Hana Pertiwi', 'Irfan Hakim', 'Joko Susilo',
]
const pad = (n: number, l = 2) => String(n).padStart(l, '0')
const emailOf = (name: string) => name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@hunianhub.id'
const phoneOf = (i: number) => `08${12 + (i % 7)} ${pad((i * 37) % 10000, 4)} ${pad((i * 53 + 1200) % 10000, 4)}`

export const technicians = ['Andi Pratama', 'Dedi Setiawan', 'Wahyu Hidayat']
export const securityStaff = ['Joko Prasetyo', 'Rahmat Hidayat']
export const laundryStaff = ['Maya Lestari', 'Tono Wibowo']

/* ---------- units ---------- */

export type AUnit = {
  id: string
  unit_number: string
  tower_block: string
  floor: number
  status: 'occupied' | 'vacant' | 'under_renovation'
  resident: string | null
  resident_type: 'owner' | 'tenant' | null
  occupants: number
  area_m2: number
  created_at: string
}

export const unitStatus: Record<AUnit['status'], St> = {
  occupied: { label: 'Dihuni', tone: 'success' },
  vacant: { label: 'Kosong', tone: 'neutral' },
  under_renovation: { label: 'Renovasi', tone: 'warning' },
}

export const aUnits: AUnit[] = [
  { id: 'u-main', unit_number: 'A-1205', tower_block: 'Tower A', floor: 12, status: 'occupied', resident: 'Budi Santoso', resident_type: 'owner', occupants: 3, area_m2: 85, created_at: '2025-03-01' },
  ...Array.from({ length: 23 }, (_, i): AUnit => {
    const tower = i % 2 === 0 ? 'A' : 'B'
    const floor = 3 + Math.floor(i / 2)
    const status: AUnit['status'] = i % 8 === 3 ? 'vacant' : i % 11 === 6 ? 'under_renovation' : 'occupied'
    const resident = status === 'vacant' ? null : names[(i + 1) % names.length]
    return {
      id: `u${i}`,
      unit_number: `${tower}-${pad(floor)}${pad(((i * 7) % 8) + 1)}`,
      tower_block: `Tower ${tower}`,
      floor,
      status,
      resident,
      resident_type: resident ? (i % 3 === 0 ? 'tenant' : 'owner') : null,
      occupants: resident ? 1 + (i % 4) : 0,
      area_m2: [45, 65, 85, 120][i % 4],
      created_at: '2025-03-01',
    }
  }),
]

/* ---------- profiles ---------- */

export type AUser = {
  id: string
  full_name: string
  email: string
  phone_number: string
  role: Role
  unit: string | null
  resident_type: 'owner' | 'tenant' | null
  active: boolean
  created_at: string
}

const staff: [string, Role][] = [
  ['Sari Wulandari', 'admin'],
  ['Joko Prasetyo', 'security'],
  ['Rahmat Hidayat', 'security'],
  ['Andi Pratama', 'technician'],
  ['Dedi Setiawan', 'technician'],
  ['Wahyu Hidayat', 'technician'],
  ['Maya Lestari', 'laundry_staff'],
  ['Tono Wibowo', 'laundry_staff'],
]

export const aUsers: AUser[] = [
  ...staff.map(([n, role], i): AUser => ({
    id: `s${i}`, full_name: n, email: emailOf(n), phone_number: phoneOf(i + 40), role, unit: null, resident_type: null, active: true, created_at: '2025-01-10',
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
      created_at: '2025-03-01',
    })),
]

/* ---------- access_cards + card_requests ---------- */

export type ACard = {
  id: string
  unit: string
  rfid_uid: string
  card_label: string
  holder_name: string
  authorized_floor: number
  has_facility_access: boolean
  status: 'active' | 'blocked' | 'lost' | 'deactivated'
  issued_at: string
  blocked_at?: string
  block_reason?: string
}

export const cardStatus: Record<ACard['status'], St> = {
  active: { label: 'Aktif', tone: 'success' },
  blocked: { label: 'Diblokir', tone: 'danger' },
  lost: { label: 'Hilang', tone: 'warning' },
  deactivated: { label: 'Nonaktif', tone: 'neutral' },
}

const hex = (i: number) => ((i * 2654435761) >>> 0).toString(16).toUpperCase().padStart(8, '0')

export const aCards: ACard[] = aUnits
  .filter((u) => u.resident)
  .flatMap((u, i): ACard[] => {
    const main: ACard = {
      id: `c${i}a`, unit: u.unit_number, rfid_uid: `04${hex(i + 1)}A1`, card_label: 'Kartu Utama', holder_name: u.resident!,
      authorized_floor: u.floor, has_facility_access: true, status: 'active', issued_at: '2025-03-01',
    }
    if (i % 3 !== 0) return [main]
    const second: ACard = {
      id: `c${i}b`, unit: u.unit_number, rfid_uid: `04${hex(i + 101)}B2`, card_label: i % 2 ? 'Kartu ART' : 'Kartu Keluarga', holder_name: i % 2 ? 'Siti (ART)' : `Keluarga ${u.resident!.split(' ')[0]}`,
      authorized_floor: u.floor, has_facility_access: i % 2 === 0, status: i === 3 ? 'lost' : i === 6 ? 'blocked' : 'active', issued_at: '2025-06-12',
      ...(i === 6 ? { blocked_at: '2026-10-02', block_reason: 'Kartu dipinjamkan ke orang luar' } : {}),
    }
    return [main, second]
  })

export type ACardReq = {
  id: string
  unit: string
  requested_by: string
  request_type: 'new_additional' | 'lost_replacement' | 'damaged_replacement'
  lost_card_id?: string
  holder_name: string
  reason: string
  fee_amount: number
  status: 'pending' | 'approved' | 'ready_for_pickup' | 'completed' | 'rejected'
  created_at: string
}

export const cardReqType: Record<ACardReq['request_type'], string> = {
  new_additional: 'Kartu tambahan',
  lost_replacement: 'Ganti kartu hilang',
  damaged_replacement: 'Ganti kartu rusak',
}

export const cardReqStatus: Record<ACardReq['status'], St> = {
  pending: { label: 'Menunggu', tone: 'warning' },
  approved: { label: 'Disetujui', tone: 'info' },
  ready_for_pickup: { label: 'Siap diambil', tone: 'success' },
  completed: { label: 'Selesai', tone: 'neutral' },
  rejected: { label: 'Ditolak', tone: 'danger' },
}

export const cardReqFee: Record<ACardReq['request_type'], number> = {
  new_additional: 100_000,
  lost_replacement: 150_000,
  damaged_replacement: 75_000,
}

export const aCardReqs: ACardReq[] = [
  { id: 'cr1', unit: aCards[6]?.unit ?? 'A-0401', requested_by: names[4], request_type: 'lost_replacement', lost_card_id: 'c3b', holder_name: 'Siti (ART)', reason: 'Kartu hilang di area parkir.', fee_amount: 150_000, status: 'pending', created_at: '2026-11-27' },
  { id: 'cr2', unit: 'A-1205', requested_by: 'Budi Santoso', request_type: 'new_additional', holder_name: 'Rina Santoso', reason: 'Untuk istri.', fee_amount: 100_000, status: 'pending', created_at: '2026-11-26' },
  { id: 'cr3', unit: aUnits[5].unit_number, requested_by: names[6], request_type: 'damaged_replacement', holder_name: names[6], reason: 'Kartu retak, tidak terbaca di lift.', fee_amount: 75_000, status: 'approved', created_at: '2026-11-22' },
  { id: 'cr4', unit: aUnits[9].unit_number, requested_by: names[10], request_type: 'new_additional', holder_name: 'Keluarga Nadia', reason: 'Orang tua tinggal sementara.', fee_amount: 100_000, status: 'ready_for_pickup', created_at: '2026-11-18' },
  { id: 'cr5', unit: aUnits[12].unit_number, requested_by: names[13], request_type: 'new_additional', holder_name: 'Teman kos', reason: 'Untuk teman yang menginap.', fee_amount: 100_000, status: 'rejected', created_at: '2026-11-10' },
]

/* ---------- invoices ---------- */

export type AInvoice = {
  id: string
  invoice_number: string
  unit: string
  resident: string
  invoice_type: string
  total_amount: number
  due_date: string
  payment_status: 'unpaid' | 'pending_verification' | 'paid' | 'cancelled'
  paid_at?: string
  proof_name?: string
  proof_uploaded_at?: string
}

const invTypes = ['ipl', 'water', 'ipl', 'laundry', 'electricity_token', 'ipl', 'water', 'card_replacement', 'ipl', 'permit_deposit']
const invAmount: Record<string, number> = { ipl: 1_250_000, water: 186_500, laundry: 72_000, electricity_token: 202_500, card_replacement: 150_000, permit_deposit: 1_000_000 }

export const aInvoices: AInvoice[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 16)
  .flatMap((u, i): AInvoice[] => {
    const t1 = invTypes[i % invTypes.length]
    const t2 = invTypes[(i + 3) % invTypes.length]
    const base = (n: number) => `INV/2026/11/${pad(12 + i * 2 + n, 4)}`
    const status = (k: number): AInvoice['payment_status'] => (k % 5 === 1 ? 'pending_verification' : k % 3 === 0 ? 'paid' : 'unpaid')
    const s1 = status(i)
    const s2 = status(i + 2)
    const due = (k: number) => (k % 4 === 0 ? '2026-11-20' : '2026-12-05')
    const mk = (n: number, t: string, s: AInvoice['payment_status'], d: string): AInvoice => ({
      id: `ai${i}-${n}`,
      invoice_number: base(n),
      unit: u.unit_number,
      resident: u.resident!,
      invoice_type: t,
      total_amount: invAmount[t] + (t === 'water' ? (i % 4) * 11_500 : 0),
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

/* ---------- utility_tariffs, utility_records, token_purchases ---------- */

export type ATariff = { id: string; utility_type: 'ipl' | 'water' | 'electricity_token'; rate_per_unit: number; admin_fee: number; updated_at: string }
export const tariffMeta: Record<ATariff['utility_type'], { label: string; per: string; note: string }> = {
  ipl: { label: 'IPL', per: 'm²', note: 'Iuran pengelolaan per luas unit per bulan' },
  water: { label: 'Air', per: 'm³', note: 'Ditambah abonemen Rp9.000 per bulan' },
  electricity_token: { label: 'Token listrik', per: 'kWh', note: 'Dipakai untuk menghitung kWh dari nominal token' },
}
export const aTariffs: ATariff[] = [
  { id: 't-ipl', utility_type: 'ipl', rate_per_unit: 14_500, admin_fee: 17_500, updated_at: '2026-01-01' },
  { id: 't-water', utility_type: 'water', rate_per_unit: 11_500, admin_fee: 5_000, updated_at: '2026-07-01' },
  { id: 't-elec', utility_type: 'electricity_token', rate_per_unit: 1_444.7, admin_fee: 2_500, updated_at: '2026-07-01' },
]

export type AReading = {
  id: string
  unit: string
  utility_type: 'water' | 'electricity'
  initial_meter: number
  final_meter: number
  usage_total: number
  reading_date: string
  inputted_by: string
  billed: boolean
}

export const aReadings: AReading[] = aUnits
  .filter((u) => u.status !== 'vacant')
  .slice(0, 14)
  .flatMap((u, i): AReading[] => {
    const w0 = 1100 + i * 37
    const wu = 11 + (i % 9)
    const e0 = 12_000 + i * 410
    const eu = 180 + ((i * 23) % 140)
    return [
      { id: `rd${i}w`, unit: u.unit_number, utility_type: 'water', initial_meter: w0, final_meter: w0 + wu, usage_total: wu, reading_date: '2026-11-25', inputted_by: 'Dedi Setiawan', billed: i % 4 !== 3 },
      { id: `rd${i}e`, unit: u.unit_number, utility_type: 'electricity', initial_meter: e0, final_meter: e0 + eu, usage_total: eu, reading_date: '2026-11-25', inputted_by: 'Dedi Setiawan', billed: true },
    ]
  })

export type AToken = { id: string; unit: string; resident: string; nominal: number; token_code: string | null; status: 'pending' | 'success' | 'failed'; created_at: string }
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
      nominal: [100_000, 200_000, 50_000, 500_000][i % 4],
      token_code: status === 'success' ? `${pad((i * 7919) % 10000, 4)} ${pad((i * 104729) % 10000, 4)} ${pad((i * 1299709) % 10000, 4)} ${pad((i * 15485863) % 10000, 4)} ${pad((i * 32452843) % 10000, 4)}` : null,
      status,
      created_at: `2026-11-${pad(27 - i)}`,
    }
  })

/* ---------- packages ---------- */

export type APackage = {
  id: string
  unit: string
  recipient_name: string
  courier_name: string
  receipt_number: string
  status: 'waiting_pickup' | 'collected'
  received_by: string
  received_at: string
  collected_at?: string
}
const couriers = ['SiCepat', 'JNE', 'J&T', 'ShopeeXpress', 'AnterAja', 'GoSend']
export const aPackages: APackage[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 14)
  .map((u, i): APackage => {
    const c = couriers[i % couriers.length]
    const waiting = i % 3 !== 2
    return {
      id: `pk${i}`,
      unit: u.unit_number,
      recipient_name: u.resident!,
      courier_name: c,
      receipt_number: `${c.slice(0, 3).toUpperCase()}${pad((i * 982451653) % 100000000, 8)}`,
      status: waiting ? 'waiting_pickup' : 'collected',
      received_by: securityStaff[i % 2],
      received_at: `2026-11-${pad(28 - Math.floor(i / 3))} ${pad(9 + (i % 9))}:${pad((i * 13) % 60)}`,
      ...(waiting ? {} : { collected_at: `2026-11-${pad(28 - Math.floor(i / 3))} 19:${pad((i * 7) % 60)}` }),
    }
  })

/* ---------- laundry_orders ---------- */

export type ALaundry = {
  id: string
  unit: string
  resident: string
  service_type: string
  weight_kg: number | null
  item_count: number | null
  total_cost: number
  status: string
  staff: string | null
  created_at: string
  notes?: string
}
const svcTypes = ['kiloan_cuci_setrika', 'kiloan_cuci_kering', 'satuan_dry_clean']
const lStatus = ['order_placed', 'received', 'washing', 'ironing', 'ready_for_pickup', 'completed']
export const aLaundry: ALaundry[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 12)
  .map((u, i): ALaundry => {
    const svc = svcTypes[i % 3]
    const st = lStatus[i % lStatus.length]
    const weighed = st !== 'order_placed'
    const kg = svc === 'satuan_dry_clean' ? null : 3 + ((i * 7) % 6) + 0.5
    const items = svc === 'satuan_dry_clean' ? 2 + (i % 3) : null
    const price = svc === 'kiloan_cuci_setrika' ? 12_000 : svc === 'kiloan_cuci_kering' ? 9_000 : 24_000
    return {
      id: `lo${i}`,
      unit: u.unit_number,
      resident: u.resident!,
      service_type: svc,
      weight_kg: weighed ? kg : null,
      item_count: weighed ? items : null,
      total_cost: weighed ? Math.round((kg ?? items ?? 0) * price) : 0,
      status: st,
      staff: weighed ? laundryStaff[i % 2] : null,
      created_at: `2026-11-${pad(28 - Math.floor(i / 2))}`,
      notes: i % 4 === 0 ? 'Pisahkan baju putih' : undefined,
    }
  })

/* ---------- facilities + facility_bookings ---------- */

export type AFacility = { id: string; name: string; max_capacity: number; open_time: string; close_time: string; slot_duration_minutes: number; is_active: boolean; note: string }
export const aFacilities: AFacility[] = [
  { id: 'f1', name: 'Lapangan Tenis', max_capacity: 4, open_time: '06:00', close_time: '22:00', slot_duration_minutes: 60, is_active: true, note: 'Lantai 3, area outdoor' },
  { id: 'f2', name: 'BBQ Area', max_capacity: 20, open_time: '10:00', close_time: '22:00', slot_duration_minutes: 120, is_active: true, note: 'Rooftop Tower B' },
  { id: 'f3', name: 'Function Room', max_capacity: 80, open_time: '08:00', close_time: '20:00', slot_duration_minutes: 180, is_active: true, note: 'Lantai 2, Tower A' },
  { id: 'f4', name: 'Kolam Renang', max_capacity: 30, open_time: '06:00', close_time: '20:00', slot_duration_minutes: 60, is_active: false, note: 'Lantai 5, Tower A' },
]

export type ABooking = { id: string; facility_id: string; resident: string; unit: string; date: string; start: string; end: string; status: 'confirmed' | 'cancelled' | 'completed' }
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
    }
  })

/* ---------- maintenance_tickets ---------- */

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
  description: string
  resolution_notes?: string
}
export const aTickets: ATicket[] = [
  { id: 'tk1', title: 'Retak dinding balkon', category: 'civil_structure', priority: 'urgent', status: 'open', location: 'A-0503', reporter: 'Lia Anggraini', technician: null, created_at: '2026-11-28', description: 'Retakan memanjang sekitar 1 meter di dinding balkon, makin lebar sejak hujan.' },
  { id: 'tk2', title: 'AC kamar utama bocor', category: 'air_conditioner', priority: 'high', status: 'in_progress', location: 'A-1205', reporter: 'Budi Santoso', technician: 'Andi Pratama', created_at: '2026-11-27', description: 'Air menetes dari unit indoor sejak kemarin malam.' },
  { id: 'tk3', title: 'Lampu koridor lt. 12 mati', category: 'electrical', priority: 'medium', status: 'assigned', location: 'Area publik · Tower A lt. 12', reporter: 'Joko Prasetyo', technician: 'Dedi Setiawan', created_at: '2026-11-27', description: 'Tiga lampu di koridor sisi timur tidak menyala.' },
  { id: 'tk4', title: 'Keran wastafel menetes', category: 'plumbing', priority: 'low', status: 'open', location: 'B-0807', reporter: 'Hendra Wijaya', technician: null, created_at: '2026-11-26', description: 'Keran wastafel kamar mandi terus menetes walau sudah ditutup rapat.' },
  { id: 'tk5', title: 'Pintu lift barang macet', category: 'electrical', priority: 'high', status: 'open', location: 'Area publik · Tower B', reporter: 'Rahmat Hidayat', technician: null, created_at: '2026-11-26', description: 'Pintu lift barang kadang tidak menutup penuh.' },
  { id: 'tk6', title: 'Saluran air kamar mandi mampet', category: 'plumbing', priority: 'medium', status: 'resolved', location: 'B-0603', reporter: 'Fajar Nugroho', technician: 'Wahyu Hidayat', created_at: '2026-11-22', description: 'Air menggenang lama setelah mandi.', resolution_notes: 'Pipa dibersihkan dari rambut dan kerak. Aliran normal.' },
  { id: 'tk7', title: 'Stop kontak ruang tamu mati', category: 'electrical', priority: 'medium', status: 'closed', location: 'A-1205', reporter: 'Budi Santoso', technician: 'Dedi Setiawan', created_at: '2026-11-02', description: 'Dua stop kontak tidak mengalirkan listrik.', resolution_notes: 'MCB jalur 3 rusak dan sudah diganti.' },
]

/* ---------- visitor_passes, parking_slots, vehicles ---------- */

export type AVisitor = {
  id: string
  unit: string
  host: string
  visitor_name: string
  visitor_phone: string
  vehicle_number: string
  pass_code: string
  valid_date: string
  check_in_time?: string
  check_out_time?: string
  status: 'active' | 'checked_in' | 'completed' | 'expired' | 'cancelled'
}
const guests = ['Rudi Hartono', 'Siti Aminah', 'Kurir IKEA', 'Dewi Lestari', 'Andre Wijaya', 'Tukang AC Jaya', 'Pak Darto', 'Melati Sari', 'Teknisi IndiHome', 'Bu Rahma']
export const aVisitors: AVisitor[] = guests.map((g, i): AVisitor => {
  const u = aUnits.filter((x) => x.resident)[i % 12]
  const statusList: AVisitor['status'][] = ['checked_in', 'active', 'active', 'completed', 'expired', 'checked_in', 'active', 'completed', 'cancelled', 'active']
  const status = statusList[i]
  const date = status === 'completed' || status === 'expired' ? `2026-11-${pad(20 + i)}` : i === 2 || i === 9 ? '2026-11-30' : '2026-11-28'
  return {
    id: `vp${i}`,
    unit: u.unit_number,
    host: u.resident!,
    visitor_name: g,
    visitor_phone: phoneOf(i + 80),
    vehicle_number: i % 3 === 0 ? `B ${1000 + i * 391} ${['KJL', 'TRK', 'AW', 'PQ'][i % 4]}` : '',
    pass_code: pad((i * 735411 + 482913) % 1000000, 6),
    valid_date: date,
    ...(status === 'checked_in' || status === 'completed' ? { check_in_time: `${pad(9 + i)}:${pad((i * 17) % 60)}` } : {}),
    ...(status === 'completed' ? { check_out_time: `${pad(15 + (i % 5))}:${pad((i * 11) % 60)}` } : {}),
    status,
  }
})
export const visitorStatusA: Record<AVisitor['status'], St> = {
  active: { label: 'Aktif', tone: 'info' },
  checked_in: { label: 'Di dalam', tone: 'success' },
  completed: { label: 'Selesai', tone: 'neutral' },
  expired: { label: 'Kedaluwarsa', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

export type ASlot = { id: string; slot_code: string; zone: string; vehicle_type: 'car' | 'motorcycle' }
export const aSlots: ASlot[] = [
  ...Array.from({ length: 16 }, (_, i): ASlot => ({ id: `ps-b1-${i}`, slot_code: `B1-C${pad(i + 1)}`, zone: 'Basement 1', vehicle_type: 'car' })),
  ...Array.from({ length: 8 }, (_, i): ASlot => ({ id: `ps-b2-${i}`, slot_code: `B2-C${pad(i + 1)}`, zone: 'Basement 2', vehicle_type: 'car' })),
  ...Array.from({ length: 12 }, (_, i): ASlot => ({ id: `ps-gf-${i}`, slot_code: `GF-M${pad(i + 1)}`, zone: 'Ground Floor', vehicle_type: 'motorcycle' })),
]

export type AVehicle = {
  id: string
  unit: string
  owner: string
  plate_number: string
  vehicle_type: 'car' | 'motorcycle'
  brand_model: string
  slot_id: string | null
  status: 'active' | 'inactive' | 'pending'
  created_at: string
}
const carModels = ['Honda HR-V Putih', 'Toyota Avanza Silver', 'Mitsubishi Xpander Hitam', 'Suzuki Ertiga Abu', 'Toyota Raize Merah', 'Hyundai Creta Biru']
const bikeModels = ['Yamaha NMAX Hitam', 'Honda Vario Putih', 'Honda PCX Merah', 'Vespa Sprint Kuning']
export const aVehicles: AVehicle[] = aUnits
  .filter((u) => u.resident)
  .slice(0, 14)
  .flatMap((u, i): AVehicle[] => {
    const car: AVehicle = {
      id: `vh${i}c`, unit: u.unit_number, owner: u.resident!, plate_number: `B ${1100 + i * 247} ${['KJA', 'PQT', 'RFS', 'TOM', 'ZXA'][i % 5]}`,
      vehicle_type: 'car', brand_model: carModels[i % carModels.length],
      slot_id: i < 12 ? `ps-b1-${i}` : null, status: i === 12 || i === 13 ? 'pending' : 'active', created_at: '2025-03-12',
    }
    if (i % 2) return [car]
    const bike: AVehicle = {
      id: `vh${i}m`, unit: u.unit_number, owner: u.resident!, plate_number: `B ${4000 + i * 133} ${['PQT', 'UVW', 'GHI'][i % 3]}`,
      vehicle_type: 'motorcycle', brand_model: bikeModels[i % bikeModels.length],
      slot_id: i < 10 ? `ps-gf-${i / 2}` : null, status: i === 10 ? 'inactive' : 'active', created_at: '2025-03-12',
    }
    return [car, bike]
  })

/* ---------- moving_renovation_permits ---------- */

export type APermit = {
  id: string
  unit: string
  resident: string
  permit_type: 'moving_in' | 'moving_out' | 'renovation'
  start_date: string
  end_date: string
  contractor_name: string
  worker_count: number
  deposit_amount: number
  deposit_paid: boolean
  status: 'submitted' | 'approved' | 'rejected' | 'in_progress' | 'completed' | 'deposit_refunded'
  notes: string
  created_at: string
  reject_reason?: string
}
export const aPermits: APermit[] = [
  { id: 'pr1', unit: 'B-0603', resident: 'Fajar Nugroho', permit_type: 'renovation', start_date: '2026-12-03', end_date: '2026-12-20', contractor_name: 'PT Bangun Interior', worker_count: 5, deposit_amount: 1_000_000, deposit_paid: false, status: 'submitted', notes: 'Bongkar dan pasang ulang lantai kamar.', created_at: '2026-11-27' },
  { id: 'pr2', unit: 'A-0701', resident: 'Agus Salim', permit_type: 'moving_in', start_date: '2026-12-01', end_date: '2026-12-01', contractor_name: 'Jasa Angkut Prima', worker_count: 4, deposit_amount: 500_000, deposit_paid: false, status: 'submitted', notes: 'Pindahan penghuni baru, barang 1 truk engkel.', created_at: '2026-11-26' },
  { id: 'pr3', unit: 'A-1205', resident: 'Budi Santoso', permit_type: 'renovation', start_date: '2026-11-24', end_date: '2026-12-12', contractor_name: 'CV Rumah Rapi', worker_count: 4, deposit_amount: 1_000_000, deposit_paid: true, status: 'in_progress', notes: 'Renovasi kitchen set dan cat ulang kamar tidur.', created_at: '2026-11-15' },
  { id: 'pr4', unit: 'B-0904', resident: 'Sinta Maharani', permit_type: 'moving_out', start_date: '2026-11-30', end_date: '2026-11-30', contractor_name: 'Lalamove', worker_count: 2, deposit_amount: 500_000, deposit_paid: true, status: 'approved', notes: 'Pindah keluar, kontrak sewa selesai.', created_at: '2026-11-20' },
  { id: 'pr5', unit: 'A-0505', resident: 'Lia Anggraini', permit_type: 'renovation', start_date: '2026-10-05', end_date: '2026-10-25', contractor_name: 'CV Tukang Handal', worker_count: 3, deposit_amount: 1_000_000, deposit_paid: true, status: 'completed', notes: 'Ganti keramik kamar mandi.', created_at: '2026-09-28' },
  { id: 'pr6', unit: 'B-1102', resident: 'Bayu Saputra', permit_type: 'renovation', start_date: '2026-11-29', end_date: '2026-12-02', contractor_name: '-', worker_count: 8, deposit_amount: 1_000_000, deposit_paid: false, status: 'rejected', notes: 'Bobok dinding pembatas.', created_at: '2026-11-21', reject_reason: 'Dinding struktural tidak boleh dibongkar.' },
]

/* ---------- lost_and_found ---------- */

export type ALost = (typeof lostItems)[number] & { reporter: string; claimant?: string }
export const aLost: ALost[] = lostItems.map((l, i) => ({
  ...l,
  reporter: l.mine ? 'Budi Santoso' : i % 2 ? 'Joko Prasetyo' : 'Rahmat Hidayat',
  claimant: l.status === 'claimed' ? 'Citra Ayu' : i === 1 ? 'Gilang Ramadhan' : undefined,
  claim_pending: i === 1 ? true : l.claim_pending,
}))

/* ---------- emergency_alerts ---------- */

export type AAlert = {
  id: string
  unit: string
  triggered_by: string
  alert_type: 'medical' | 'fire' | 'security_threat'
  status: 'triggered' | 'responding' | 'resolved' | 'false_alarm'
  handled_by: string | null
  created_at: string
  resolved_at?: string
}
export const alertStatusA: Record<AAlert['status'], St> = {
  triggered: { label: 'Baru masuk', tone: 'danger' },
  responding: { label: 'Ditangani', tone: 'warning' },
  resolved: { label: 'Selesai', tone: 'success' },
  false_alarm: { label: 'Alarm palsu', tone: 'neutral' },
}
export const aAlerts: AAlert[] = [
  { id: 'al1', unit: 'B-1503', triggered_by: 'Nadia Rahma', alert_type: 'medical', status: 'responding', handled_by: 'Joko Prasetyo', created_at: '2026-11-28 15:53' },
  { id: 'al2', unit: 'A-0903', triggered_by: 'Eko Prasetyo', alert_type: 'security_threat', status: 'triggered', handled_by: null, created_at: '2026-11-28 15:55' },
  { id: 'al3', unit: 'A-1205', triggered_by: 'Budi Santoso', alert_type: 'medical', status: 'resolved', handled_by: 'Joko Prasetyo', created_at: '2026-10-12 21:14', resolved_at: '2026-10-12 21:40' },
  { id: 'al4', unit: 'B-0702', triggered_by: 'Hana Pertiwi', alert_type: 'fire', status: 'resolved', handled_by: 'Rahmat Hidayat', created_at: '2026-09-04 07:22', resolved_at: '2026-09-04 07:51' },
  { id: 'al5', unit: 'A-1205', triggered_by: 'Budi Santoso', alert_type: 'security_threat', status: 'false_alarm', handled_by: 'Rahmat Hidayat', created_at: '2026-08-03 23:40', resolved_at: '2026-08-03 23:46' },
]

/* ---------- announcements ---------- */

export type AAnn = Announcement & { is_published: boolean }
export const aAnns: AAnn[] = [
  ...announcementsFull.map((a) => ({ ...a, is_published: true })),
  {
    id: 'an-draft', category: 'general', date: '2026-12-10', author: 'Sari Wulandari', is_published: false,
    title: 'Survei kepuasan penghuni 2026',
    content: 'Mohon luangkan 5 menit untuk mengisi survei kepuasan layanan gedung. Tautan survei akan dibagikan lewat aplikasi.',
  },
]

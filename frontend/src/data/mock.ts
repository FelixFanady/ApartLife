// Data contoh sementara sampai API backend (Go) siap.
// Nama field mengikuti skema 10 tabel 3NF di dokumen LAPORAN ASSURANCE OF LEARNING.docx.
import { useSyncExternalStore } from 'react'
import type { IconName } from '@/components/Icon'
import type { Tone } from '@/components/ui'

export const unit = {
  id: 'u-main',
  unit_number: 'B3-1205',
  tower_block: 'B3',
  floor: 12,
  status: 'occupied' as const,
}

/** Tanggal "hari ini" untuk demo, supaya hitungan jatuh tempo konsisten dengan data contoh. */
export const TODAY = '2026-11-28'

/* ---------- access_cards (Modul A) ---------- */

export type AccessCard = {
  id: string
  unit_id: string
  rfid_uid: string
  holder_name: string
  authorized_floor: number
}

export const residentAccessCards: AccessCard[] = [
  { id: 'ac1', unit_id: 'u-main', rfid_uid: '27E011B7', holder_name: 'Budi Santoso', authorized_floor: 12 },
  { id: 'ac2', unit_id: 'u-main', rfid_uid: '8A4C90D1', holder_name: 'Rina Santoso', authorized_floor: 12 },
]

/* ---------- utility_tariffs (Modul B) ---------- */

export const tariffs = {
  ipl: { rate_per_unit: 1_232_500, admin_fee: 17_500 },
  electricity: { rate_per_unit: 1_444.7, admin_fee: 2_500 },
  water: { rate_per_unit: 12_000, admin_fee: 2_500 },
}

/* ---------- invoices (Modul B) ---------- */

export type InvoiceType = 'ipl' | 'water' | 'electricity_token'

export type Invoice = {
  id: string
  invoice_number: string
  unit_id: string
  invoice_type: InvoiceType
  total_amount: number
  due_date: string
  payment_status: 'unpaid' | 'pending_verification' | 'paid' | 'cancelled'
  paid_at?: string
  payment_proof_url?: string
  items: { label: string; amount: number }[]
}

const iplItems = [
  { label: 'Iuran pengelolaan lingkungan (IPL)', amount: tariffs.ipl.rate_per_unit },
  { label: 'Biaya admin', amount: tariffs.ipl.admin_fee },
]

const initialInvoices: Invoice[] = [
  {
    id: 'inv-1',
    invoice_number: 'INV/2026/11/0012',
    unit_id: 'u-main',
    invoice_type: 'ipl',
    total_amount: 1_250_000,
    due_date: '2026-12-05',
    payment_status: 'unpaid',
    items: iplItems,
  },
  {
    id: 'inv-2',
    invoice_number: 'INV/2026/11/0013',
    unit_id: 'u-main',
    invoice_type: 'water',
    total_amount: 182_500,
    due_date: '2026-12-05',
    payment_status: 'pending_verification',
    payment_proof_url: 'transfer_air_nov.jpg',
    items: [
      { label: 'Pemakaian 15 m³ × Rp12.000', amount: 180_000 },
      { label: 'Biaya admin', amount: 2_500 },
    ],
  },
  {
    id: 'inv-3',
    invoice_number: 'INV/2026/11/0014',
    unit_id: 'u-main',
    invoice_type: 'electricity_token',
    total_amount: 102_500,
    due_date: '2026-11-30',
    payment_status: 'unpaid',
    items: [
      { label: 'Token listrik prabayar', amount: 100_000 },
      { label: 'Biaya admin', amount: 2_500 },
    ],
  },
  {
    id: 'inv-4',
    invoice_number: 'INV/2026/10/0041',
    unit_id: 'u-main',
    invoice_type: 'ipl',
    total_amount: 1_250_000,
    due_date: '2026-11-05',
    payment_status: 'paid',
    paid_at: '2026-11-03',
    items: iplItems,
  },
  {
    id: 'inv-5',
    invoice_number: 'INV/2026/10/0042',
    unit_id: 'u-main',
    invoice_type: 'electricity_token',
    total_amount: 202_500,
    due_date: '2026-10-21',
    payment_status: 'paid',
    paid_at: '2026-10-21',
    items: [
      { label: 'Token listrik prabayar', amount: 200_000 },
      { label: 'Biaya admin', amount: 2_500 },
    ],
  },
  {
    id: 'inv-6',
    invoice_number: 'INV/2026/10/0043',
    unit_id: 'u-main',
    invoice_type: 'water',
    total_amount: 206_500,
    due_date: '2026-11-05',
    payment_status: 'paid',
    paid_at: '2026-11-04',
    items: [
      { label: 'Pemakaian 17 m³ × Rp12.000', amount: 204_000 },
      { label: 'Biaya admin', amount: 2_500 },
    ],
  },
  {
    id: 'inv-7',
    invoice_number: 'INV/2026/09/0027',
    unit_id: 'u-main',
    invoice_type: 'electricity_token',
    total_amount: 202_500,
    due_date: '2026-09-18',
    payment_status: 'paid',
    paid_at: '2026-09-18',
    items: [
      { label: 'Token listrik prabayar', amount: 200_000 },
      { label: 'Biaya admin', amount: 2_500 },
    ],
  },
]

export const invoiceTypeLabel: Record<string, string> = {
  ipl: 'IPL',
  water: 'Air',
  electricity_token: 'Token Listrik',
}

export const paymentStatus: Record<string, { label: string; tone: Tone }> = {
  unpaid: { label: 'Belum dibayar', tone: 'danger' },
  pending_verification: { label: 'Menunggu verifikasi', tone: 'warning' },
  paid: { label: 'Lunas', tone: 'success' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

/* ---------- utility_records & token_purchases (Modul B) ---------- */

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

export type TokenPurchase = {
  id: string
  unit_id: string
  invoice_id: string
  invoice_number: string
  nominal: number
  token_code: string | null
  status: 'pending' | 'success' | 'failed'
}

const initialTokenPurchases: TokenPurchase[] = [
  { id: 't2', unit_id: 'u-main', invoice_id: 'inv-3', invoice_number: 'INV/2026/11/0014', nominal: 100_000, token_code: null, status: 'pending' },
  { id: 't1', unit_id: 'u-main', invoice_id: 'inv-5', invoice_number: 'INV/2026/10/0042', nominal: 200_000, token_code: '4821 0937 6612 0045 7731', status: 'success' },
  { id: 't0', unit_id: 'u-main', invoice_id: 'inv-7', invoice_number: 'INV/2026/09/0027', nominal: 200_000, token_code: '1290 5521 8834 1107 6642', status: 'success' },
]

export type UtilityType = 'electricity' | 'water'

export type UtilityRecord = {
  id: string
  unit_id: string
  invoice_id: string | null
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
      unit_id: 'u-main',
      invoice_id: type === 'water' && i === usage.length - 1 ? 'inv-2' : type === 'water' && i === usage.length - 2 ? 'inv-6' : null,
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

/* ---------- facilities & facility_bookings (Modul C) ---------- */

export type Facility = {
  id: string
  name: string
  max_capacity: number
  open_time: string
  close_time: string
  slot_duration_minutes: number
  is_active: boolean
  icon: IconName
  tone: string
  note: string
  amenities: readonly string[]
  rules: readonly string[]
}

export const facilities: Facility[] = [
  {
    id: 'f1',
    name: 'Kolam Renang',
    max_capacity: 30,
    open_time: '06:00',
    close_time: '20:00',
    slot_duration_minutes: 60,
    is_active: true,
    icon: 'droplet',
    tone: 'blue',
    note: 'Podium Lt. 5 · Tower B1–B3',
    amenities: ['Shower', 'Loker', 'Lifeguard', 'Kolam anak'],
    rules: ['Wajib memakai pakaian renang', 'Anak di bawah 12 tahun didampingi orang tua', 'Tap kartu akses RFID unit di pintu masuk'],
  },
  {
    id: 'f2',
    name: 'Gimnasium',
    max_capacity: 20,
    open_time: '06:00',
    close_time: '22:00',
    slot_duration_minutes: 60,
    is_active: true,
    icon: 'sparkle',
    tone: 'green',
    note: 'Podium Lt. 3 · Tower B2',
    amenities: ['Treadmill & sepeda', 'Free weights', 'Ruang ganti', 'Air minum'],
    rules: ['Wajib memakai sepatu olahraga bersih', 'Bawa handuk pribadi saat memakai alat', 'Kembalikan beban ke rak setelah digunakan'],
  },
  {
    id: 'f3',
    name: 'Ruang Serbaguna',
    max_capacity: 80,
    open_time: '08:00',
    close_time: '22:00',
    slot_duration_minutes: 180,
    is_active: true,
    icon: 'users',
    tone: 'orange',
    note: 'Lt. Dasar · Tower B3',
    amenities: ['Proyektor', 'Sound system', 'AC', 'Pantry'],
    rules: ['Maksimal 1 slot per unit per hari', 'Dekorasi tanpa paku atau lakban di dinding', 'Kembalikan susunan kursi seperti semula'],
  },
  {
    id: 'f4',
    name: 'Ruang Aerobik',
    max_capacity: 15,
    open_time: '07:00',
    close_time: '21:00',
    slot_duration_minutes: 60,
    is_active: false,
    icon: 'clock',
    tone: 'purple',
    note: 'Podium Lt. 3 · Tower B1',
    amenities: ['Cermin penuh', 'Matras senam', 'Sound system', 'AC'],
    rules: ['Gunakan sepatu indoor yang tidak meninggalkan bekas', 'Matikan audio dan lampu setelah selesai', 'Batalkan slot jika berhalangan hadir'],
  },
]

export type FacilityBooking = {
  id: string
  facility_id: string
  booking_date: string
  start_time: string
  end_time: string
  status: 'confirmed' | 'cancelled' | 'completed'
  created_at: string
}

const initialBookings: FacilityBooking[] = [
  { id: 'b1', facility_id: 'f1', booking_date: '2026-11-29', start_time: '07:00', end_time: '08:00', status: 'confirmed', created_at: '2026-11-27' },
  { id: 'b2', facility_id: 'f2', booking_date: '2026-11-25', start_time: '18:00', end_time: '19:00', status: 'completed', created_at: '2026-11-23' },
]

/* ---------- Reactive resident store (sinkron antar Dashboard, Tagihan, Utilitas, Fasilitas) ---------- */

let invoicesState = initialInvoices
let tokensState = initialTokenPurchases
let bookingsState = initialBookings
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useInvoices() {
  return useSyncExternalStore(subscribe, () => invoicesState)
}

export function submitPaymentProof(id: string, fileName: string) {
  invoicesState = invoicesState.map((i) => (i.id === id ? { ...i, payment_status: 'pending_verification', payment_proof_url: fileName } : i))
  notify()
}

export function useTokenPurchases() {
  return useSyncExternalStore(subscribe, () => tokensState)
}

export function createTokenPurchase(nominal: number) {
  const num = String(15 + invoicesState.length).padStart(4, '0')
  const invId = `inv-${Date.now()}`
  const invNumber = `INV/2026/11/${num}`
  const adminFee = tariffs.electricity.admin_fee
  const inv: Invoice = {
    id: invId,
    invoice_number: invNumber,
    unit_id: unit.id,
    invoice_type: 'electricity_token',
    total_amount: nominal + adminFee,
    due_date: '2026-12-05',
    payment_status: 'unpaid',
    items: [
      { label: 'Token listrik prabayar', amount: nominal },
      { label: 'Biaya admin', amount: adminFee },
    ],
  }
  const tp: TokenPurchase = {
    id: `t-${Date.now()}`,
    unit_id: unit.id,
    invoice_id: invId,
    invoice_number: invNumber,
    nominal,
    token_code: null,
    status: 'pending',
  }
  invoicesState = [inv, ...invoicesState]
  tokensState = [tp, ...tokensState]
  notify()
  return inv
}

export function useFacilityBookings() {
  return useSyncExternalStore(subscribe, () => bookingsState)
}

export function createFacilityBooking(facility_id: string, booking_date: string, start_time: string, end_time: string) {
  const b: FacilityBooking = {
    id: `b-${Date.now()}`,
    facility_id,
    booking_date,
    start_time,
    end_time,
    status: 'confirmed',
    created_at: TODAY,
  }
  bookingsState = [...bookingsState, b]
  notify()
  return b
}

export function cancelFacilityBooking(id: string) {
  bookingsState = bookingsState.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b))
  notify()
}

/* ---------- maintenance_tickets (Modul C) ---------- */

export const tickets = [
  { id: 'm1', title: 'AC kamar utama bocor', category: 'air_conditioner', priority: 'high', status: 'in_progress', unit: 'B3-1205', technician: 'Andi Pratama' },
  { id: 'm2', title: 'Lampu koridor lt. 12 mati', category: 'electrical', priority: 'medium', status: 'assigned', unit: 'Area publik', technician: 'Dedi Setiawan' },
  { id: 'm3', title: 'Keran wastafel menetes', category: 'plumbing', priority: 'low', status: 'open', unit: 'B2-0807', technician: '-' },
  { id: 'm4', title: 'Retak dinding balkon', category: 'civil_structure', priority: 'urgent', status: 'open', unit: 'B1-0503', technician: '-' },
]

export const ticketStatus: Record<string, { label: string; tone: Tone }> = {
  open: { label: 'Baru', tone: 'danger' },
  assigned: { label: 'Ditugaskan', tone: 'warning' },
  in_progress: { label: 'Dikerjakan', tone: 'info' },
  resolved: { label: 'Selesai', tone: 'success' },
  closed: { label: 'Ditutup', tone: 'neutral' },
}

export const adminStats = {
  totalUnits: 500,
  occupied: 452,
  residents: 500,
  outstanding: 87,
  pendingPayments: 14,
  openTickets: 23,
}

export const collectionTrend = [
  { label: 'Jun', value: 412 },
  { label: 'Jul', value: 398 },
  { label: 'Agu', value: 421 },
  { label: 'Sep', value: 405 },
  { label: 'Okt', value: 430 },
  { label: 'Nov', value: 393 },
]

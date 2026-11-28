// Data contoh untuk staf laundry. Kolom mengikuti tabel laundry_orders di dokumen AoL
// (service_type, weight_kg, item_count, total_cost, status, staff_id, notes), ditambah
// field tampilan: kode order, jam masuk, nomor HP penghuni, express, dan riwayat status.
import { useSyncExternalStore } from 'react'
import { laundryPrices } from './mock'

export type LStatus = 'order_placed' | 'received' | 'washing' | 'ironing' | 'ready_for_pickup' | 'completed'

export type LOrder = {
  id: string
  code: string
  unit: string
  resident: string
  phone: string
  service_type: string
  weight_kg: number | null
  item_count: number | null
  total_cost: number
  status: LStatus
  staff: string | null
  created_at: string // ISO tanggal
  time: string // jam pesanan masuk
  express: boolean
  notes?: string
  history: { status: LStatus; at: string; by?: string }[]
}

export const LSTEPS: LStatus[] = ['order_placed', 'received', 'washing', 'ironing', 'ready_for_pickup', 'completed']

/** Label tombol untuk memindahkan pesanan ke status berikutnya. */
export const nextAction: Record<LStatus, string | null> = {
  order_placed: 'Terima pesanan',
  received: 'Mulai cuci',
  washing: 'Mulai setrika',
  ironing: 'Tandai siap diambil',
  ready_for_pickup: 'Serahkan ke penghuni',
  completed: null,
}

export const isPerItem = (svc: string) => laundryPrices[svc].unit === 'item'
export const unitPrice = (o: Pick<LOrder, 'service_type' | 'express'>) => Math.round(laundryPrices[o.service_type].price * (o.express ? 1.5 : 1))
export const qtyOf = (o: Pick<LOrder, 'service_type' | 'weight_kg' | 'item_count'>) => (isPerItem(o.service_type) ? o.item_count : o.weight_kg)
export const qtyText = (o: Pick<LOrder, 'service_type' | 'weight_kg' | 'item_count'>) => {
  const q = qtyOf(o)
  if (q == null) return 'Belum ditimbang'
  return isPerItem(o.service_type) ? `${q} item` : `${String(q).replace('.', ',')} kg`
}
export const next = (s: LStatus): LStatus | null => LSTEPS[LSTEPS.indexOf(s) + 1] ?? null

type Seed = [unit: string, resident: string, svc: string, qty: number | null, status: LStatus, time: string, express?: boolean, notes?: string, day?: string]
const seeds: Seed[] = [
  ['A-1205', 'Budi Santoso', 'kiloan_cuci_setrika', null, 'order_placed', '08:12', false, 'Pisahkan baju putih'],
  ['C-0911', 'Lina Marlina', 'satuan_dry_clean', null, 'order_placed', '08:40', true, 'Jas hitam, ada noda kopi di lengan kiri'],
  ['B-1502', 'Hendra Wijaya', 'kiloan_cuci_kering', null, 'order_placed', '09:05'],
  ['A-0503', 'Siti Aminah', 'kiloan_cuci_setrika', 5.5, 'received', '07:30'],
  ['B-0807', 'Rina Kusuma', 'satuan_dry_clean', 3, 'washing', '07:02', false, 'Kebaya, jangan diperas'],
  ['C-1210', 'Agus Salim', 'kiloan_cuci_kering', 4, 'washing', '06:48', true],
  ['A-0702', 'Dewi Anggraini', 'kiloan_cuci_setrika', 6.5, 'washing', '06:55'],
  ['B-1101', 'Fajar Nugroho', 'kiloan_cuci_setrika', 3.5, 'ironing', '06:30', false, undefined, '2026-11-27'],
  ['A-1508', 'Maria Ulfa', 'kiloan_cuci_setrika', 7, 'ironing', '06:20', false, 'Setrika tanpa pewangi'],
  ['C-0403', 'Yusuf Hakim', 'kiloan_cuci_kering', 5, 'ready_for_pickup', '16:10', false, undefined, '2026-11-27'],
  ['B-0306', 'Putri Ayu', 'satuan_dry_clean', 2, 'ready_for_pickup', '14:45', false, undefined, '2026-11-26'],
  ['A-0901', 'Rudi Hartono', 'kiloan_cuci_setrika', 4.5, 'ready_for_pickup', '06:05', true],
  ['C-0708', 'Nina Kartika', 'kiloan_cuci_setrika', 3, 'completed', '06:00'],
  ['B-1203', 'Bayu Pratama', 'kiloan_cuci_kering', 6, 'completed', '15:20', false, undefined, '2026-11-27'],
  ['A-1102', 'Sri Wahyuni', 'satuan_dry_clean', 4, 'completed', '10:30', false, undefined, '2026-11-27'],
]

const addMin = (time: string, m: number) => {
  const [h, mm] = time.split(':').map(Number)
  const t = Math.min(h * 60 + mm + m, 23 * 60 + 59)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const seeded: LOrder[] = seeds.map(([unit, resident, svc, qty, status, time, express = false, notes, day = '2026-11-28'], i) => {
  const perItem = laundryPrices[svc].unit === 'item'
  const base = { service_type: svc, express }
  const staff = status === 'order_placed' ? null : i % 3 === 2 ? 'Tono Wibowo' : 'Maya Lestari'
  const upTo = LSTEPS.indexOf(status)
  return {
    id: `lq${i + 1}`,
    code: `LDR-${day.slice(8)}${day.slice(5, 7)}-${String(i + 1).padStart(2, '0')}`,
    unit,
    resident,
    phone: `0812-${String(3000 + i * 137).slice(0, 4)}-${String(5100 + i * 211).slice(0, 4)}`,
    service_type: svc,
    weight_kg: perItem ? null : qty,
    item_count: perItem ? qty : null,
    total_cost: qty == null ? 0 : Math.round(qty * unitPrice(base)),
    status,
    staff,
    created_at: day,
    time,
    express,
    notes,
    history: LSTEPS.slice(0, upTo + 1).map((s, k) => ({ status: s, at: addMin(time, k * 50), by: k === 0 ? resident : staff ?? undefined })),
  }
})

/* ---------- Penyimpanan bersama (Dashboard dan Antrian memakai data yang sama) ---------- */

let orders = seeded
const listeners = new Set<() => void>()

export function updateOrder(id: string, patch: Partial<LOrder>) {
  orders = orders.map((o) => (o.id === id ? { ...o, ...patch } : o))
  listeners.forEach((l) => l())
}

export function useLaundryOrders() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => orders,
  )
}

/** Jam demo tetap, sama seperti tanggal demo 28 Nov 2026. */
export const NOW = '10:15'

/** Pesanan harus sudah ditimbang sebelum mulai dicuci. */
export const needsWeight = (o: LOrder) => o.status === 'received' && qtyOf(o) == null

/** Pindahkan pesanan ke status berikutnya (PATCH /api/v1/laundry/orders/:id/status). */
export function advanceOrder(o: LOrder, by: string) {
  const n = next(o.status)
  if (!n || needsWeight(o)) return null
  updateOrder(o.id, { status: n, staff: o.staff ?? by, history: [...o.history, { status: n, at: NOW, by }] })
  return n
}

/** Urutan kerja: express dulu, lalu yang paling lama masuk. */
export const byPriority = (a: LOrder, b: LOrder) =>
  Number(b.express) - Number(a.express) || a.created_at.localeCompare(b.created_at) || a.time.localeCompare(b.time)

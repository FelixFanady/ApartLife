// Data contoh untuk teknisi. Kolom mengikuti tabel maintenance_tickets di dokumen AoL
// (title, description, category, priority, status, unit_id / lokasi, reporter_id,
// assigned_technician_id, resolution_notes, resolved_at), ditambah field tampilan:
// kode tiket, jadwal kunjungan, telepon pelapor, dan riwayat status.
import { useSyncExternalStore } from 'react'

export type TStatus = 'assigned' | 'in_progress' | 'resolved' | 'closed'
export type TPriority = 'low' | 'medium' | 'high' | 'urgent'

export type TTicket = {
  id: string
  code: string
  title: string
  description: string
  category: string
  priority: TPriority
  status: TStatus
  location: string
  is_public: boolean
  reporter: string
  reporter_phone: string
  created_at: string // ISO tanggal
  schedule_date: string | null
  schedule_time: string | null
  resolution_notes?: string
  resolved_at?: string
  history: { status: TStatus; at: string; note?: string }[]
}

export const TSTEPS: TStatus[] = ['assigned', 'in_progress', 'resolved']
export const prioRank: Record<TPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

/** Jam demo tetap, sama seperti tanggal demo 28 Nov 2026. */
export const NOW = '10:15'

const seeded: TTicket[] = [
  {
    id: 't1', code: 'MT-2811-03', title: 'Retak dinding balkon', category: 'civil_structure', priority: 'urgent', status: 'assigned',
    location: 'Unit A-0503', is_public: false, reporter: 'Lia Anggraini', reporter_phone: '0812-7734-1200',
    created_at: '2026-11-28', schedule_date: '2026-11-28', schedule_time: '11:00-12:00',
    description: 'Retakan memanjang sekitar 1 meter di dinding balkon, makin lebar sejak hujan deras kemarin.',
    history: [{ status: 'assigned', at: '28 Nov, 08:30', note: 'Ditugaskan oleh admin' }],
  },
  {
    id: 't2', code: 'MT-2711-01', title: 'AC kamar utama bocor', category: 'air_conditioner', priority: 'high', status: 'in_progress',
    location: 'Unit A-1205', is_public: false, reporter: 'Budi Santoso', reporter_phone: '0812-3456-7890',
    created_at: '2026-11-27', schedule_date: '2026-11-28', schedule_time: '14:00-16:00',
    description: 'Air menetes dari unit indoor sejak kemarin malam, lantai kamar jadi basah.',
    resolution_notes: 'Selang pembuangan tersumbat. Sudah dibersihkan, tinggal cek freon.',
    history: [
      { status: 'assigned', at: '27 Nov, 09:10', note: 'Ditugaskan oleh admin' },
      { status: 'in_progress', at: '28 Nov, 08:05' },
    ],
  },
  {
    id: 't3', code: 'MT-2611-04', title: 'Pintu lift barang macet', category: 'electrical', priority: 'high', status: 'assigned',
    location: 'Area publik · Lift barang Tower B', is_public: true, reporter: 'Rahmat Hidayat', reporter_phone: '0813-2201-5566',
    created_at: '2026-11-26', schedule_date: '2026-11-28', schedule_time: '13:00-14:00',
    description: 'Pintu lift barang kadang tidak menutup penuh dan lift berhenti di lantai 4.',
    history: [{ status: 'assigned', at: '27 Nov, 16:40', note: 'Ditugaskan oleh admin' }],
  },
  {
    id: 't4', code: 'MT-2711-05', title: 'Lampu taman sisi barat mati', category: 'electrical', priority: 'medium', status: 'assigned',
    location: 'Area publik · Taman Tower C', is_public: true, reporter: 'Joko Prasetyo', reporter_phone: '0811-9087-3321',
    created_at: '2026-11-27', schedule_date: '2026-11-29', schedule_time: '09:00-10:00',
    description: 'Lima lampu taman di jalur jogging sisi barat tidak menyala sejak dua malam lalu.',
    history: [{ status: 'assigned', at: '28 Nov, 07:50', note: 'Ditugaskan oleh admin' }],
  },
  {
    id: 't5', code: 'MT-2511-02', title: 'Exhaust fan dapur berisik', category: 'electrical', priority: 'low', status: 'assigned',
    location: 'Unit C-1210', is_public: false, reporter: 'Agus Salim', reporter_phone: '0857-1122-4433',
    created_at: '2026-11-25', schedule_date: '2026-11-30', schedule_time: '10:00-11:00',
    description: 'Exhaust fan dapur berbunyi keras saat dinyalakan, seperti ada yang bergesekan.',
    history: [{ status: 'assigned', at: '26 Nov, 10:15', note: 'Ditugaskan oleh admin' }],
  },
  {
    id: 't6', code: 'MT-2411-06', title: 'AC ruang tamu tidak dingin', category: 'air_conditioner', priority: 'medium', status: 'resolved',
    location: 'Unit B-1502', is_public: false, reporter: 'Hendra Wijaya', reporter_phone: '0812-5566-7788',
    created_at: '2026-11-24', schedule_date: '2026-11-26', schedule_time: '10:00-12:00',
    description: 'AC menyala tapi hanya keluar angin, tidak dingin.',
    resolution_notes: 'Freon diisi ulang (R32) dan filter dibersihkan. Suhu keluar 16°C.', resolved_at: '26 Nov, 11:40',
    history: [
      { status: 'assigned', at: '24 Nov, 13:00', note: 'Ditugaskan oleh admin' },
      { status: 'in_progress', at: '26 Nov, 10:05' },
      { status: 'resolved', at: '26 Nov, 11:40' },
    ],
  },
  {
    id: 't7', code: 'MT-2311-01', title: 'Panel listrik koridor lt. 8 berbau', category: 'electrical', priority: 'urgent', status: 'resolved',
    location: 'Area publik · Tower A lt. 8', is_public: true, reporter: 'Rahmat Hidayat', reporter_phone: '0813-2201-5566',
    created_at: '2026-11-23', schedule_date: '2026-11-23', schedule_time: '15:00-16:00',
    description: 'Tercium bau hangus dari panel listrik koridor.',
    resolution_notes: 'Terminal kabel longgar dan meleleh di MCB 4. Terminal diganti dan semua baut dikencangkan.', resolved_at: '23 Nov, 16:20',
    history: [
      { status: 'assigned', at: '23 Nov, 14:20', note: 'Ditugaskan oleh admin' },
      { status: 'in_progress', at: '23 Nov, 14:45' },
      { status: 'resolved', at: '23 Nov, 16:20' },
    ],
  },
  {
    id: 't8', code: 'MT-0211-03', title: 'Stop kontak ruang tamu mati', category: 'electrical', priority: 'medium', status: 'closed',
    location: 'Unit A-1205', is_public: false, reporter: 'Budi Santoso', reporter_phone: '0812-3456-7890',
    created_at: '2026-11-02', schedule_date: '2026-11-03', schedule_time: '09:00-10:00',
    description: 'Dua stop kontak di dinding ruang tamu tidak mengalirkan listrik.',
    resolution_notes: 'MCB jalur 3 rusak dan sudah diganti.', resolved_at: '3 Nov, 09:50',
    history: [
      { status: 'assigned', at: '2 Nov, 11:00', note: 'Ditugaskan oleh admin' },
      { status: 'in_progress', at: '3 Nov, 09:05' },
      { status: 'resolved', at: '3 Nov, 09:50' },
      { status: 'closed', at: '4 Nov, 08:00', note: 'Ditutup oleh admin' },
    ],
  },
]

/* ---------- Penyimpanan bersama (Dashboard dan Tiket Saya memakai data yang sama) ---------- */

let tickets = seeded
const listeners = new Set<() => void>()

export function updateTicket(id: string, patch: Partial<TTicket>) {
  tickets = tickets.map((t) => (t.id === id ? { ...t, ...patch } : t))
  listeners.forEach((l) => l())
}

export function useTickets() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => tickets,
  )
}

export const isActive = (t: TTicket) => t.status === 'assigned' || t.status === 'in_progress'

/** Urutan kerja: yang sedang dikerjakan, lalu prioritas tertinggi, lalu jadwal paling awal. */
export const byWork = (a: TTicket, b: TTicket) =>
  Number(b.status === 'in_progress') - Number(a.status === 'in_progress') ||
  prioRank[a.priority] - prioRank[b.priority] ||
  `${a.schedule_date}${a.schedule_time}`.localeCompare(`${b.schedule_date}${b.schedule_time}`)

/** PATCH /api/v1/technician/maintenance-tickets/:id/status */
export function startWork(t: TTicket) {
  updateTicket(t.id, { status: 'in_progress', history: [...t.history, { status: 'in_progress', at: `28 Nov, ${NOW}` }] })
}

/** POST /api/v1/technician/maintenance-tickets/:id/resolve */
export function resolveTicket(t: TTicket, notes: string, time: string, checked: boolean) {
  const at = `28 Nov, ${time}`
  updateTicket(t.id, {
    status: 'resolved',
    resolution_notes: notes,
    resolved_at: at,
    history: [...t.history, { status: 'resolved', at, note: checked ? 'Hasil sudah dicek pelapor' : undefined }],
  })
}

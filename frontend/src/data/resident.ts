// Data contoh halaman maintenance penghuni.
// Kolom mengikuti skema tabel maintenance_tickets di dokumen LAPORAN ASSURANCE OF LEARNING.docx.
import { useSyncExternalStore } from 'react'
import type { IconName } from '@/components/Icon'
import type { Tone } from '@/components/ui'
import { TODAY } from './mock'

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
  resolved_at?: string
  location: string
  technician?: string
  resolution_notes?: string
  photo_url?: string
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

const initialMyTickets: Ticket[] = [
  {
    id: 'mt1',
    category: 'air_conditioner',
    title: 'AC kamar utama bocor',
    priority: 'high',
    status: 'in_progress',
    description: 'Air menetes dari unit indoor sejak kemarin malam, lantai jadi basah.',
    created_at: '27 Nov 2026',
    location: 'Unit B3-1205',
    technician: 'Andi Pratama',
  },
  {
    id: 'mt2',
    category: 'plumbing',
    title: 'Keran dapur longgar',
    priority: 'low',
    status: 'resolved',
    description: 'Keran bergoyang dan sedikit merembes saat dibuka penuh.',
    created_at: '18 Nov 2026',
    resolved_at: '19 Nov 2026, 11:20',
    location: 'Unit B3-1205',
    technician: 'Dedi Setiawan',
    resolution_notes: 'Seal keran diganti dan dudukan dikencangkan. Sudah dicek tidak merembes.',
  },
  {
    id: 'mt3',
    category: 'electrical',
    title: 'Stop kontak ruang tamu mati',
    priority: 'medium',
    status: 'closed',
    description: 'Dua stop kontak di dinding ruang tamu tidak mengalirkan listrik.',
    created_at: '2 Nov 2026',
    resolved_at: '3 Nov 2026, 09:50',
    location: 'Unit B3-1205',
    technician: 'Dedi Setiawan',
    resolution_notes: 'MCB jalur 3 rusak dan sudah diganti.',
  },
]

export const myTickets = initialMyTickets

let residentTicketsState = initialMyTickets
const ticketListeners = new Set<() => void>()

export function useResidentTickets() {
  return useSyncExternalStore(
    (cb) => {
      ticketListeners.add(cb)
      return () => ticketListeners.delete(cb)
    },
    () => residentTicketsState,
  )
}

export function addResidentTicket(t: Omit<Ticket, 'id' | 'status' | 'created_at'>) {
  const created: Ticket = {
    ...t,
    id: `mt-${Date.now()}`,
    status: 'open',
    created_at: new Date(`${TODAY}T00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
  }
  residentTicketsState = [created, ...residentTicketsState]
  ticketListeners.forEach((l) => l())
  return created
}

import type { IconName } from '@/components/Icon'
import type { Tone } from '@/components/ui'

const now = new Date()
export const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

export const towers = ['B1', 'B2', 'B3'] as const

export const invoiceTypeLabel: Record<string, string> = {
  ipl: 'IPL Bulanan',
  water: 'Tagihan Air',
  electricity_token: 'Token Listrik',
  permit_deposit: 'Deposit Izin',
  card_replacement: 'Penggantian Kartu',
  laundry: 'Laundry',
}

export const paymentStatus: Record<string, { label: string; tone: Tone }> = {
  unpaid: { label: 'Belum bayar', tone: 'danger' },
  pending_verification: { label: 'Menunggu verifikasi', tone: 'warning' },
  paid: { label: 'Lunas', tone: 'success' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

export const ticketStatus: Record<string, { label: string; tone: Tone }> = {
  open: { label: 'Dilaporkan', tone: 'info' },
  assigned: { label: 'Ditugaskan', tone: 'info' },
  in_progress: { label: 'Dikerjakan', tone: 'warning' },
  resolved: { label: 'Selesai', tone: 'success' },
  closed: { label: 'Ditutup', tone: 'neutral' },
}

export const ticketCategory: Record<string, { label: string; icon: IconName; tone: string }> = {
  plumbing: { label: 'Pipa & Air', icon: 'droplet', tone: 'blue' },
  electrical: { label: 'Listrik', icon: 'bolt', tone: 'amber' },
  hvac: { label: 'AC & Ventilasi', icon: 'alert', tone: 'teal' },
  'no issue': { label: 'Umum / Lainnya', icon: 'wrench', tone: 'neutral' },
}

export const priorityInfo: Record<string, { label: string; tone: Tone; weight: number }> = {
  urgent: { label: 'Mendesak', tone: 'danger', weight: 4 },
  high: { label: 'Tinggi', tone: 'warning', weight: 3 },
  medium: { label: 'Sedang', tone: 'info', weight: 2 },
  low: { label: 'Rendah', tone: 'neutral', weight: 1 },
}

export const bookingStatus: Record<string, { label: string; tone: Tone }> = {
  confirmed: { label: 'Dikonfirmasi', tone: 'info' },
  completed: { label: 'Selesai', tone: 'success' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

export const TOKEN_NOMINALS = [50_000, 100_000, 200_000, 500_000] as const

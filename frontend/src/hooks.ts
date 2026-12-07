/**
 * React hooks yang fetch data dari backend Go.
 * Jika backend mati atau token tidak ada, kembalikan array kosong
 * sehingga halaman bisa tetap menampilkan mock data sebagai fallback.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cancelBookingApi,
  completeBookingApi,
  createBookingApi,
  createTicketApi,
  createTokenPurchaseApi,
  getFacilityAvailability,
  listBookings,
  listFacilities,
  listInvoices,
  listTickets,
  listTokenPurchases,
  listUtilityRecords,
  listUnits,
  listProfiles,
  listAccessCards,
  listTariffs,
  submitPaymentProofApi,
  assignTicketApi,
  updateTicketStatusApi,
  type ApiBooking,
  type ApiFacility,
  type ApiInvoice,
  type ApiSlot,
  type ApiTicket,
  type ApiTokenPurchase,
  type ApiUtilityRecord,
  type ApiUnit,
  type ApiProfile,
  type ApiAccessCard,
  type ApiTariff,
} from './api'

type Status = 'idle' | 'loading' | 'ok' | 'error'

// Re-export tipe yang dipakai halaman
export type { ApiUnit, ApiProfile, ApiAccessCard, ApiTariff, ApiTicket, ApiBooking, ApiInvoice, ApiTokenPurchase, ApiUtilityRecord }

function useFetch<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const run = useCallback(() => {
    setStatus('loading')
    fetcherRef
      .current()
      .then((d) => {
        setData(d)
        setStatus('ok')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, status, reload: run }
}

/* ---------- Invoices ---------- */

export function useApiInvoices(params?: { unit_id?: number; payment_status?: string }) {
  return useFetch<ApiInvoice[]>(
    async () => {
      const page = await listInvoices(params)
      return page.items
    },
    [params?.unit_id, params?.payment_status],
  )
}

export async function apiSubmitProof(id: string, fileName: string) {
  return submitPaymentProofApi(id, fileName)
}

/* ---------- Token purchases ---------- */

export function useApiTokenPurchases(params?: { unit_id?: number }) {
  return useFetch<ApiTokenPurchase[]>(
    async () => {
      const page = await listTokenPurchases(params)
      return page.items
    },
    [params?.unit_id],
  )
}

export async function apiBuyToken(nominal: number) {
  return createTokenPurchaseApi(nominal)
}

/* ---------- Utility records ---------- */

export function useApiUtilityRecords(params?: { unit_id?: number; utility_type?: string }) {
  return useFetch<ApiUtilityRecord[]>(
    async () => {
      const page = await listUtilityRecords(params)
      return page.items
    },
    [params?.unit_id, params?.utility_type],
  )
}

/* ---------- Maintenance tickets ---------- */

export function useApiTickets(params?: { unit_id?: number; status?: string }) {
  return useFetch<ApiTicket[]>(
    async () => {
      const page = await listTickets(params)
      return page.items
    },
    [params?.unit_id, params?.status],
  )
}

export async function apiCreateTicket(body: Parameters<typeof createTicketApi>[0]) {
  return createTicketApi(body)
}

/* ---------- Facilities ---------- */

export function useApiFacilities() {
  return useFetch<ApiFacility[]>(async () => {
    const page = await listFacilities()
    return page.items
  })
}

export function useApiFacilityAvailability(facilityId: string, date: string) {
  return useFetch<ApiSlot[]>(() => getFacilityAvailability(facilityId, date), [facilityId, date])
}

/* ---------- Facility bookings ---------- */

export function useApiBookings(params?: { facility_id?: string; status?: string }) {
  const { data, status, reload } = useFetch<ApiBooking[]>(
    async () => {
      const page = await listBookings(params)
      return page.items
    },
    [params?.facility_id, params?.status],
  )
  return { data, status, reload }
}

export async function apiCreateBooking(body: Parameters<typeof createBookingApi>[0]) {
  return createBookingApi(body)
}

export async function apiCancelBooking(id: string) {
  return cancelBookingApi(id)
}

/* ---------- Units ---------- */

export function useApiUnits(params?: { tower_block?: string; status?: string }) {
  return useFetch(
    async () => {
      const page = await listUnits(params)
      return page.items
    },
    [params?.tower_block, params?.status],
  )
}

/* ---------- Profiles ---------- */

export function useApiProfiles(params?: { role?: string }) {
  return useFetch(
    async () => {
      const page = await listProfiles(params)
      return page.items
    },
    [params?.role],
  )
}

/* ---------- Access cards (admin) ---------- */

export function useApiAccessCards(params?: { unit_id?: number }) {
  return useFetch(
    async () => {
      const page = await listAccessCards(params)
      return page.items
    },
    [params?.unit_id],
  )
}

/* ---------- Tariffs ---------- */

export function useApiTariffs() {
  return useFetch(() => listTariffs())
}

/* ---------- Utility records (admin) ---------- */

export function useApiUtilityRecordsAdmin() {
  return useFetch(async () => {
    const page = await listUtilityRecords()
    return page.items
  })
}

/* ---------- Token purchases (admin) ---------- */

export function useApiTokenPurchasesAdmin() {
  return useFetch(async () => {
    const page = await listTokenPurchases()
    return page.items
  })
}

/* ---------- Invoices (admin) ---------- */

export function useApiInvoicesAdmin(params?: { payment_status?: string }) {
  return useFetch(
    async () => {
      const page = await listInvoices(params)
      return page.items
    },
    [params?.payment_status],
  )
}

/* ---------- Tickets (admin/tech) ---------- */

export function useApiTicketsAll(params?: { status?: string }) {
  return useFetch(
    async () => {
      const page = await listTickets(params)
      return page.items
    },
    [params?.status],
  )
}

export async function apiAssignTicket(id: string, assigned_technician_id: string) {
  return assignTicketApi(id, assigned_technician_id)
}

export async function apiUpdateTicketStatus(id: string, status: string, resolution_notes?: string) {
  return updateTicketStatusApi(id, status, resolution_notes)
}

/* ---------- Facility bookings (admin) ---------- */

export function useApiBookingsAdmin() {
  return useFetch(async () => {
    const page = await listBookings()
    return page.items
  })
}

export async function apiCompleteBooking(id: string) {
  return completeBookingApi(id)
}

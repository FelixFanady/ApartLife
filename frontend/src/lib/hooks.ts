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
  meApi,
  submitPaymentProofApi,
  assignTicketApi,
  updateTicketStatusApi,
  type MeResponse,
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

export type { ApiUnit, ApiProfile, ApiAccessCard, ApiTariff, ApiTicket, ApiBooking, ApiInvoice, ApiTokenPurchase, ApiUtilityRecord }

/** Nama event global saat API gagal; ditampilkan sebagai banner oleh AppShell. */
export const API_ERROR_EVENT = 'hunianhub:api-error'

/**
 * Daftar milik penghuni: jangan memanggil API sebelum unit_id diketahui,
 * supaya data semua unit tidak sempat ikut tampil.
 */
const waitsForUnit = (params?: object) => !!params && 'unit_id' in params && !(params as { unit_id?: number }).unit_id

function useFetch<T>(fetcher: () => Promise<T>, deps: unknown[] = [], enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [status, setStatus] = useState<Status>(enabled ? 'loading' : 'idle')
  const [error, setError] = useState<string | null>(null)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const reqId = useRef(0)

  const run = useCallback(() => {
    const id = ++reqId.current
    setStatus('loading')
    setError(null)
    fetcherRef
      .current()
      .then((d) => {
        if (id !== reqId.current) return // respons lama: abaikan supaya tidak menimpa data baru
        setData(d)
        setStatus('ok')
      })
      .catch((e: unknown) => {
        if (id !== reqId.current) return
        const msg = e instanceof Error ? e.message : 'Gagal memuat data'
        setError(msg)
        setStatus('error')
        window.dispatchEvent(new CustomEvent(API_ERROR_EVENT, { detail: msg }))
      })
  }, [])

  useEffect(() => {
    if (!enabled) {
      reqId.current++
      setStatus('loading') // tetap tampil loading sampai unit diketahui
      return
    }
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled])

  return { data, status, error, reload: run }
}

export function useApiMe() {
  return useFetch<MeResponse>(() => meApi())
}

export function useApiInvoices(params?: { unit_id?: number; payment_status?: string }) {
  return useFetch<ApiInvoice[]>(
    async () => {
      const page = await listInvoices(params)
      return page.items
    },
    [params?.unit_id, params?.payment_status],
    !waitsForUnit(params),
  )
}

export async function apiSubmitProof(id: string, fileName: string) {
  return submitPaymentProofApi(id, fileName)
}

export function useApiTokenPurchases(params?: { unit_id?: number }) {
  return useFetch<ApiTokenPurchase[]>(
    async () => {
      const page = await listTokenPurchases(params)
      return page.items
    },
    [params?.unit_id],
    !waitsForUnit(params),
  )
}

export async function apiBuyToken(nominal: number) {
  return createTokenPurchaseApi(nominal)
}

export function useApiUtilityRecords(params?: { unit_id?: number; utility_type?: string }) {
  return useFetch<ApiUtilityRecord[]>(
    async () => {
      const page = await listUtilityRecords(params)
      return page.items
    },
    [params?.unit_id, params?.utility_type],
    !waitsForUnit(params),
  )
}

export function useApiTickets(params?: { unit_id?: number; status?: string }) {
  return useFetch<ApiTicket[]>(
    async () => {
      const page = await listTickets(params)
      return page.items
    },
    [params?.unit_id, params?.status],
    !waitsForUnit(params),
  )
}

export async function apiCreateTicket(body: Parameters<typeof createTicketApi>[0]) {
  return createTicketApi(body)
}

export function useApiFacilities() {
  return useFetch<ApiFacility[]>(async () => {
    const page = await listFacilities()
    return page.items
  })
}

export function useApiFacilityAvailability(facilityId: string, date: string) {
  return useFetch<ApiSlot[]>(
    () => (facilityId ? getFacilityAvailability(facilityId, date) : Promise.resolve([])),
    [facilityId, date],
  )
}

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

export function useApiUnits(params?: { tower_block?: string; status?: string }) {
  return useFetch(
    async () => {
      const page = await listUnits(params)
      return page.items
    },
    [params?.tower_block, params?.status],
  )
}

export function useApiProfiles(params?: { role?: string }) {
  return useFetch(
    async () => {
      const page = await listProfiles(params)
      return page.items
    },
    [params?.role],
  )
}

export function useApiAccessCards(params?: { unit_id?: number }) {
  return useFetch(
    async () => {
      const page = await listAccessCards(params)
      return page.items
    },
    [params?.unit_id],
    !waitsForUnit(params),
  )
}

export function useApiTariffs() {
  return useFetch(() => listTariffs())
}

export function useApiUtilityRecordsAdmin() {
  return useFetch(async () => {
    const page = await listUtilityRecords()
    return page.items
  })
}

export function useApiTokenPurchasesAdmin() {
  return useFetch(async () => {
    const page = await listTokenPurchases()
    return page.items
  })
}

export function useApiInvoicesAdmin(params?: { payment_status?: string }) {
  return useFetch(
    async () => {
      const page = await listInvoices(params)
      return page.items
    },
    [params?.payment_status],
  )
}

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

export function useApiBookingsAdmin() {
  return useFetch(async () => {
    const page = await listBookings()
    return page.items
  })
}

export async function apiCompleteBooking(id: string) {
  return completeBookingApi(id)
}

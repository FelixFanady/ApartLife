import { clearApiCache, markApiCacheStale } from './cache'

const TOKEN_KEY = 'hunianhub.token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

function authHeaders(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Batas aman jumlah baris per daftar (tabel seed berisi 500 baris). */
const MAX_LIST_ITEMS = 5000
const PAGE_LIMIT = 500 // backend MaxPageLimit = 1000

type ListJson = { data?: unknown; meta?: { total?: number; limit?: number; offset?: number } }

function withPage(path: string, offset: number) {
  const u = new URL(path, window.location.origin)
  u.searchParams.set('limit', String(PAGE_LIMIT))
  u.searchParams.set('offset', String(offset))
  return u.pathname + u.search
}

/** Token kedaluwarsa atau tidak sah: bersihkan sesi lalu kembali ke halaman login. */
function handleUnauthorized(path: string) {
  if (path.includes('/auth/')) return // salah password saat login tidak perlu redirect
  clearToken()
  clearApiCache()
  localStorage.removeItem('hunianhub.session')
  if (!window.location.pathname.startsWith('/login')) window.location.replace('/login?expired=1')
}

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/$/, '')

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401) handleUnauthorized(path)
  return res
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  // GET daftar: ambil semua halaman, bukan hanya 20 baris pertama
  const res = await send(method, method === 'GET' ? withPage(path, 0) : path, body)

  if (!res.ok) {
    let code = 'UNKNOWN'
    let message = res.statusText
    try {
      const json = (await res.json()) as {
        code?: string
        message?: string
        error?: { code?: string; message?: string }
      }
      code = json.error?.code ?? json.code ?? code
      message = json.error?.message ?? json.message ?? message
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, code, message)
  }

  if (method !== 'GET' && !path.includes('/auth/login') && !path.includes('/auth/logout')) {
    markApiCacheStale()
  }

  if (res.status === 204) return undefined as T
  const json = (await res.json()) as ListJson
  if (json && typeof json === 'object' && 'meta' in json && json.meta) {
    const items: unknown[] = Array.isArray(json.data) ? [...json.data] : []
    const total = json.meta.total ?? items.length
    // Ambil halaman berikutnya sampai semua baris terkumpul
    while (method === 'GET' && items.length < total && items.length < MAX_LIST_ITEMS) {
      const next = await send('GET', withPage(path, items.length))
      if (!next.ok) break
      const page = (await next.json()) as ListJson
      const more = Array.isArray(page.data) ? page.data : []
      if (more.length === 0) break
      items.push(...more)
    }
    return {
      items,
      total,
      page: 1,
      page_size: items.length,
    } as T
  }
  if (json && typeof json === 'object' && 'data' in json) {
    return json.data as T
  }
  return json as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
}

export type LoginResponse = {
  access_token: string
  expires_at?: string
  profile: {
    id: string
    full_name: string
    phone_number?: string
    role: 'admin' | 'resident' | 'technician'
    unit_id?: number | null
    resident_type?: string | null
  }
}

export type MeResponse = {
  profile: {
    id: string
    full_name: string
    phone_number: string
    role: 'admin' | 'resident' | 'technician'
    unit_id?: number | null
    resident_type?: string | null
  }
  unit?: ApiUnit | null
  access_cards?: ApiAccessCard[]
}

export type PageResponse<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
}

export async function loginApi(identifier: string, password: string): Promise<LoginResponse> {
  return api.post<LoginResponse>('/api/v1/auth/login', { identifier, password })
}

export async function logoutApi(): Promise<void> {
  return api.post<void>('/api/v1/auth/logout')
}

export async function meApi(): Promise<MeResponse> {
  return api.get<MeResponse>('/api/v1/me')
}

export async function updateMeApi(body: { full_name?: string; phone_number?: string }) {
  return api.patch<MeResponse['profile']>('/api/v1/me', body)
}

export async function changePasswordApi(body: { current_password: string; new_password: string }) {
  return api.post<{ updated: boolean }>('/api/v1/me/password', body)
}

export type ApiInvoice = {
  id: string
  invoice_number: string
  unit_id: number
  invoice_type: string
  total_amount: string
  due_date: string
  payment_status: string
  paid_at?: string | null
  payment_proof_url?: string | null
  items?: { label: string; amount: number }[]
}

export function listInvoices(params?: { unit_id?: number; payment_status?: string; invoice_type?: string }) {
  const q = new URLSearchParams()
  if (params?.unit_id) q.set('unit_id', String(params.unit_id))
  if (params?.payment_status) q.set('payment_status', params.payment_status)
  if (params?.invoice_type) q.set('invoice_type', params.invoice_type)
  return api.get<PageResponse<ApiInvoice>>(`/api/v1/invoices?${q}`)
}

export function getInvoice(id: string) {
  return api.get<ApiInvoice>(`/api/v1/invoices/${id}`)
}

export function submitPaymentProofApi(id: string, payment_proof_url: string) {
  return api.post<ApiInvoice>(`/api/v1/invoices/${id}/payment-proof`, { payment_proof_url })
}

export function verifyInvoiceApi(id: string, action: 'approve' | 'reject') {
  return api.post<ApiInvoice>(`/api/v1/invoices/${id}/verify`, { action })
}

export function cancelInvoiceApi(id: string) {
  return api.post<ApiInvoice>(`/api/v1/invoices/${id}/cancel`)
}

export function createInvoiceApi(body: {
  unit_id: number
  invoice_type: string
  total_amount: number
  due_date: string
}) {
  return api.post<ApiInvoice>('/api/v1/invoices', body)
}

export type ApiTariff = {
  id: string
  utility_type: string
  rate_per_unit: string
  admin_fee: string
}

export function listTariffs() {
  return api.get<ApiTariff[]>('/api/v1/utility-tariffs')
}

export function updateTariffApi(id: string, body: { rate_per_unit: number; admin_fee: number }) {
  return api.patch<ApiTariff>(`/api/v1/utility-tariffs/${id}`, body)
}

export type ApiUtilityRecord = {
  id: string
  unit_id: number
  utility_type: string
  initial_meter: string
  final_meter: string
  usage_total: string
  reading_date: string
  invoice_id?: string | null
}

export function listUtilityRecords(params?: { unit_id?: number; utility_type?: string }) {
  const q = new URLSearchParams()
  if (params?.unit_id) q.set('unit_id', String(params.unit_id))
  if (params?.utility_type) q.set('utility_type', params.utility_type)
  return api.get<PageResponse<ApiUtilityRecord>>(`/api/v1/utility-records?${q}`)
}

export function createUtilityRecordApi(body: {
  unit_id: number
  utility_type: string
  initial_meter: number
  final_meter: number
  reading_date: string
  generate_invoice?: boolean
}) {
  return api.post<ApiUtilityRecord>('/api/v1/utility-records', body)
}

export type ApiTokenPurchase = {
  id: string
  unit_id: number
  invoice_id: string
  invoice_number: string
  nominal: string
  token_code?: string | null
  status: string
}

export function listTokenPurchases(params?: { unit_id?: number }) {
  const q = new URLSearchParams()
  if (params?.unit_id) q.set('unit_id', String(params.unit_id))
  return api.get<PageResponse<ApiTokenPurchase>>(`/api/v1/token-purchases?${q}`)
}

export function createTokenPurchaseApi(nominal: number) {
  return api.post<{ invoice: ApiInvoice; token_purchase: ApiTokenPurchase }>('/api/v1/token-purchases', { nominal })
}

export type ApiTicket = {
  id: string
  title: string
  description: string
  category: string
  priority: string
  status: string
  location?: string | null
  photo_url?: string | null
  unit_id?: number | null
  reported_by?: string | null
  reporter_id?: string | null
  assigned_technician_id?: string | null
  technician_name?: string | null
  created_at: string
  resolved_at?: string | null
  resolution_notes?: string | null
}

export function listTickets(params?: { unit_id?: number; status?: string; priority?: string; category?: string }) {
  const q = new URLSearchParams()
  if (params?.unit_id) q.set('unit_id', String(params.unit_id))
  if (params?.status) q.set('status', params.status)
  if (params?.priority) q.set('priority', params.priority)
  if (params?.category) q.set('category', params.category)
  return api.get<PageResponse<ApiTicket>>(`/api/v1/maintenance-tickets?${q}`)
}

export function getTicket(id: string) {
  return api.get<ApiTicket>(`/api/v1/maintenance-tickets/${id}`)
}

export function createTicketApi(body: {
  unit_id?: number | null
  title: string
  description: string
  category: string
  priority: string
  location?: string
  photo_url?: string
}) {
  return api.post<ApiTicket>('/api/v1/maintenance-tickets', body)
}

export function assignTicketApi(id: string, assigned_technician_id: string) {
  return api.post<ApiTicket>(`/api/v1/maintenance-tickets/${id}/assign`, { assigned_technician_id })
}

export function updateTicketStatusApi(id: string, status: string, resolution_notes?: string) {
  return api.patch<ApiTicket>(`/api/v1/maintenance-tickets/${id}/status`, { status, resolution_notes })
}

export type ApiFacility = {
  id: string
  name: string
  max_capacity: number
  open_time: string
  close_time: string
  slot_duration_minutes: number
  is_active: boolean
}

export type ApiSlot = {
  start_time: string
  end_time: string
  booked?: number
  remaining?: number
  is_available?: boolean
}

export function listFacilities(params?: { is_active?: boolean }) {
  const q = new URLSearchParams()
  if (params?.is_active !== undefined) q.set('is_active', String(params.is_active))
  return api.get<PageResponse<ApiFacility>>(`/api/v1/facilities?${q}`)
}

export function getFacilityAvailability(id: string, date: string) {
  return api.get<ApiSlot[]>(`/api/v1/facilities/${id}/availability?date=${date}`)
}

export function createFacilityApi(body: Omit<ApiFacility, 'id'>) {
  return api.post<ApiFacility>('/api/v1/facilities', body)
}

export function updateFacilityApi(id: string, body: Partial<Omit<ApiFacility, 'id'>>) {
  return api.patch<ApiFacility>(`/api/v1/facilities/${id}`, body)
}

export function deleteFacilityApi(id: string) {
  return api.delete(`/api/v1/facilities/${id}`)
}

export type ApiBooking = {
  id: string
  facility_id: string
  user_id?: string | null
  resident_name?: string | null
  unit_id?: number | null
  resident_id?: string | null
  booking_date: string
  start_time: string
  end_time: string
  status: string
  created_at: string
}

export function listBookings(params?: { facility_id?: string; booking_date?: string; status?: string }) {
  const q = new URLSearchParams()
  if (params?.facility_id) q.set('facility_id', params.facility_id)
  if (params?.booking_date) q.set('booking_date', params.booking_date)
  if (params?.status) q.set('status', params.status)
  return api.get<PageResponse<ApiBooking>>(`/api/v1/facility-bookings?${q}`)
}

export function createBookingApi(body: { facility_id: string; booking_date: string; start_time: string; end_time: string }) {
  return api.post<ApiBooking>('/api/v1/facility-bookings', body)
}

export function cancelBookingApi(id: string) {
  return api.post<ApiBooking>(`/api/v1/facility-bookings/${id}/cancel`)
}

export function completeBookingApi(id: string) {
  return api.post<ApiBooking>(`/api/v1/facility-bookings/${id}/complete`)
}

export type ApiUnit = {
  id: number
  unit_number: string
  tower_block: string
  floor: number
  status: string
}

export function listUnits(params?: { tower_block?: string; status?: string; floor?: number }) {
  const q = new URLSearchParams()
  if (params?.tower_block) q.set('tower_block', params.tower_block)
  if (params?.status) q.set('status', params.status)
  if (params?.floor) q.set('floor', String(params.floor))
  return api.get<PageResponse<ApiUnit>>(`/api/v1/units?${q}`)
}

export function createUnitApi(body: Omit<ApiUnit, 'id'>) {
  return api.post<ApiUnit>('/api/v1/units', body)
}

export function updateUnitApi(id: number, body: Partial<Omit<ApiUnit, 'id'>>) {
  return api.patch<ApiUnit>(`/api/v1/units/${id}`, body)
}

export function deleteUnitApi(id: number) {
  return api.delete(`/api/v1/units/${id}`)
}

export type ApiProfile = {
  id: string
  full_name: string
  email?: string | null
  role: string
  unit_id?: number | null
  phone_number?: string | null
  resident_type?: string | null
  is_active?: boolean
}

export function listProfiles(params?: { role?: string; unit_id?: number }) {
  const q = new URLSearchParams()
  if (params?.role) q.set('role', params.role)
  if (params?.unit_id) q.set('unit_id', String(params.unit_id))
  return api.get<PageResponse<ApiProfile>>(`/api/v1/profiles?${q}`)
}

export function createProfileApi(body: {
  full_name: string
  email?: string
  password?: string
  role: string
  unit_id?: number | null
  resident_type?: string | null
  phone_number: string
}) {
  return api.post<ApiProfile>('/api/v1/profiles', body)
}

export function updateProfileApi(id: string, body: Partial<Omit<ApiProfile, 'id' | 'email'>>) {
  return api.patch<ApiProfile>(`/api/v1/profiles/${id}`, body)
}

export function deleteProfileApi(id: string) {
  return api.delete<{ deleted: boolean }>(`/api/v1/profiles/${id}`)
}

export type ApiAccessCard = {
  id: string
  unit_id: number
  rfid_uid: string
  holder_name: string
  authorized_floor: number
}

export function listAccessCards(params?: { unit_id?: number }) {
  const q = new URLSearchParams()
  if (params?.unit_id) q.set('unit_id', String(params.unit_id))
  return api.get<PageResponse<ApiAccessCard>>(`/api/v1/access-cards?${q}`)
}

export function createAccessCardApi(body: Omit<ApiAccessCard, 'id'>) {
  return api.post<ApiAccessCard>('/api/v1/access-cards', body)
}

export function updateAccessCardApi(id: string, body: Partial<Omit<ApiAccessCard, 'id'>>) {
  return api.patch<ApiAccessCard>(`/api/v1/access-cards/${id}`, body)
}

export function deleteAccessCardApi(id: string) {
  return api.delete<{ deleted: boolean }>(`/api/v1/access-cards/${id}`)
}

import { createContext, useContext, useState, type ReactNode } from 'react'
import { clearToken, loginApi, logoutApi, setToken } from '@/lib/api'
import { clearApiCache } from '@/lib/cache'

export type Role = 'admin' | 'resident' | 'technician'

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  resident: 'Penghuni',
  technician: 'Teknisi',
}

export type Session = {
  id?: string
  name: string
  email: string
  role: Role
  unitId?: number | null
  phoneNumber?: string
}

type AuthValue = {
  session: Session | null
  loginWithApi: (identifier: string, password: string) => Promise<void>
  updateSession: (patch: Partial<Session>) => void
  logout: () => Promise<void>
}

const AuthCtx = createContext<AuthValue | null>(null)
const KEY = 'hunianhub.session'
const VALID_ROLES: Role[] = ['admin', 'resident', 'technician']

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Session
      if (parsed && VALID_ROLES.includes(parsed.role)) return parsed
    } catch {
      localStorage.removeItem(KEY)
    }
    return null
  })

  const saveSession = (s: Session) => {
    localStorage.setItem(KEY, JSON.stringify(s))
    setSession(s)
  }

  const updateSession = (patch: Partial<Session>) => {
    setSession((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...patch }
      localStorage.setItem(KEY, JSON.stringify(next))
      return next
    })
  }

  const loginWithApi = async (identifier: string, password: string) => {
    const res = await loginApi(identifier.trim(), password)
    clearApiCache()
    setToken(res.access_token)
    saveSession({
      id: res.profile.id,
      name: res.profile.full_name,
      email: identifier.trim(),
      role: res.profile.role,
      unitId: res.profile.unit_id,
      phoneNumber: res.profile.phone_number,
    })
  }

  const logout = async () => {
    try {
      await logoutApi()
    } catch {
      // ignore server logout errors
    } finally {
      clearToken()
      clearApiCache()
      localStorage.removeItem(KEY)
      setSession(null)
    }
  }

  return (
    <AuthCtx.Provider value={{ session, loginWithApi, updateSession, logout }}>
      {children}
    </AuthCtx.Provider>
  )
}

export function useAuth() {
  const v = useContext(AuthCtx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}

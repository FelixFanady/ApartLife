import { createContext, useContext, useState, type ReactNode } from 'react'
import { clearToken, loginApi, logoutApi, setToken } from '@/lib/api'

export type Role = 'admin' | 'resident' | 'technician'

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  resident: 'Penghuni',
  technician: 'Teknisi',
}

type Session = { name: string; email: string; role: Role; unitId?: number | null }

type AuthValue = {
  session: Session | null

  loginWithApi: (identifier: string, password: string) => Promise<void>

  login: (s: Session) => void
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

    }
    localStorage.removeItem(KEY)
    return null
  })

  const login = (s: Session) => {
    localStorage.setItem(KEY, JSON.stringify(s))
    setSession(s)
  }

  const loginWithApi = async (identifier: string, password: string) => {
    const res = await loginApi(identifier, password)
    setToken(res.token)
    const s: Session = {
      name: res.profile.full_name,
      email: res.profile.email,
      role: res.profile.role,
      unitId: res.profile.unit_id,
    }
    login(s)
  }

  const logout = async () => {
    try {
      await logoutApi()
    } catch {

    } finally {
      clearToken()
      localStorage.removeItem(KEY)
      setSession(null)
    }
  }

  return <AuthCtx.Provider value={{ session, login, loginWithApi, logout }}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const v = useContext(AuthCtx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}

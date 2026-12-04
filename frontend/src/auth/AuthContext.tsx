import { createContext, useContext, useState, type ReactNode } from 'react'

// Role sesuai kolom profiles.role di dokumen AoL (admin, resident, technician)
export type Role = 'admin' | 'resident' | 'technician'

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  resident: 'Penghuni',
  technician: 'Teknisi',
}

type Session = { name: string; email: string; role: Role }

type AuthValue = {
  session: Session | null
  login: (s: Session) => void
  logout: () => void
}

const AuthCtx = createContext<AuthValue | null>(null)
const KEY = 'hunianhub.session'
const VALID_ROLES: Role[] = ['admin', 'resident', 'technician']

// Sementara disimpan di localStorage. Nanti diganti Supabase Auth signInWithPassword().
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Session
      if (parsed && VALID_ROLES.includes(parsed.role)) return parsed
    } catch {
      // Abaikan sesi tersimpan yang tidak valid
    }
    localStorage.removeItem(KEY)
    return null
  })

  const login = (s: Session) => {
    localStorage.setItem(KEY, JSON.stringify(s))
    setSession(s)
  }
  const logout = () => {
    localStorage.removeItem(KEY)
    setSession(null)
  }

  return <AuthCtx.Provider value={{ session, login, logout }}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const v = useContext(AuthCtx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}

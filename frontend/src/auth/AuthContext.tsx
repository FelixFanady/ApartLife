import { createContext, useContext, useState, type ReactNode } from 'react'

// Role sesuai kolom profiles.role
export type Role = 'admin' | 'resident' | 'laundry_staff' | 'security' | 'technician'

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  resident: 'Resident',
  security: 'Security',
  technician: 'Teknisi',
  laundry_staff: 'Laundry',
}

type Session = { name: string; email: string; role: Role }

type AuthValue = {
  session: Session | null
  login: (s: Session) => void
  logout: () => void
}

const AuthCtx = createContext<AuthValue | null>(null)
const KEY = 'hunianhub.session'

// Sementara disimpan di localStorage. Nanti diganti Supabase Auth signInWithPassword().
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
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

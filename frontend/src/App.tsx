import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { AppShell } from '@/layout/AppShell'
import Login from '@/pages/Login'
import Install from '@/pages/Install'
import Profile from '@/pages/Profile'
import ComingSoon from '@/pages/ComingSoon'
import ResidentDashboard from '@/pages/resident/Dashboard'
import Bills from '@/pages/resident/Bills'
import Utilities from '@/pages/resident/Utilities'
import ResidentFacilities from '@/pages/resident/Facilities'
import ResidentAccessCards from '@/pages/resident/AccessCards'
import Maintenance from '@/pages/resident/Maintenance'
import AdminDashboard from '@/pages/admin/AdminDashboard'
import Units from '@/pages/admin/Units'
import AdminUsers from '@/pages/admin/Users'
import AdminAccessCards from '@/pages/admin/AccessCards'
import AdminBilling from '@/pages/admin/Billing'
import AdminUtilities from '@/pages/admin/Utilities'
import AdminFacilities from '@/pages/admin/Facilities'
import AdminMaintenance from '@/pages/admin/Maintenance'
import TechDashboard from '@/pages/technician/Dashboard'
import TechTickets from '@/pages/technician/Tickets'

function RequireAuth({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  return session ? <>{children}</> : <Navigate to="/login" replace />
}

function Home() {
  const { session } = useAuth()
  if (!session) return null
  if (session.role === 'resident') return <ResidentDashboard />
  if (session.role === 'admin') return <AdminDashboard />
  if (session.role === 'technician') return <TechDashboard />
  return <ComingSoon />
}

function ByRole({ resident, admin }: { resident?: ReactNode; admin?: ReactNode }) {
  const { session } = useAuth()
  if (session?.role === 'admin' && admin) return <>{admin}</>
  if (session?.role === 'resident' && resident) return <>{resident}</>
  return <ComingSoon />
}

export default function App() {
  const { session } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to="/app" replace /> : <Login />} />
      <Route path="/install" element={<Install />} />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Home />} />
        <Route path="tagihan" element={<ByRole resident={<Bills />} admin={<AdminBilling />} />} />
        <Route path="utilitas" element={<ByRole resident={<Utilities />} admin={<AdminUtilities />} />} />
        <Route path="fasilitas" element={<ByRole resident={<ResidentFacilities />} admin={<AdminFacilities />} />} />
        <Route path="maintenance" element={<ByRole resident={<Maintenance />} admin={<AdminMaintenance />} />} />
        <Route path="kartu" element={<ByRole resident={<ResidentAccessCards />} admin={<AdminAccessCards />} />} />
        <Route path="tiket" element={session?.role === 'technician' ? <TechTickets /> : <ComingSoon />} />
        <Route path="unit" element={<ByRole admin={<Units />} />} />
        <Route path="pengguna" element={<ByRole admin={<AdminUsers />} />} />
        <Route path="profil" element={<Profile />} />
        <Route path="*" element={<ComingSoon />} />
      </Route>
      <Route path="*" element={<Navigate to={session ? '/app' : '/login'} replace />} />
    </Routes>
  )
}

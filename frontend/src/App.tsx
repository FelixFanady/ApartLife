import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { AppShell } from '@/layout/AppShell'
import Login from '@/pages/Login'
import Profile from '@/pages/Profile'
import ComingSoon from '@/pages/ComingSoon'
import ResidentDashboard from '@/pages/resident/Dashboard'
import Bills from '@/pages/resident/Bills'
import Utilities from '@/pages/resident/Utilities'
import Services from '@/pages/resident/Services'
import Maintenance from '@/pages/resident/Maintenance'
import Visitors from '@/pages/resident/Visitors'
import Vehicles from '@/pages/resident/Vehicles'
import Permits from '@/pages/resident/Permits'
import LostFound from '@/pages/resident/LostFound'
import Announcements from '@/pages/resident/Announcements'
import Emergency from '@/pages/resident/Emergency'
import AdminDashboard from '@/pages/admin/AdminDashboard'
import Units from '@/pages/admin/Units'
import AdminUsers from '@/pages/admin/Users'
import AdminAccessCards from '@/pages/admin/AccessCards'
import AdminBilling from '@/pages/admin/Billing'
import AdminUtilities from '@/pages/admin/Utilities'
import AdminResidentServices from '@/pages/admin/ResidentServices'
import AdminFacilities from '@/pages/admin/Facilities'
import AdminMaintenance from '@/pages/admin/Maintenance'
import AdminVisitorsParking from '@/pages/admin/VisitorsParking'
import { AdminAnnouncements, AdminEmergency, AdminLostFound, AdminPermits } from '@/pages/admin/Community'
import StaffDashboard from '@/pages/staff/StaffDashboard'
import LaundryDashboard from '@/pages/laundry/Dashboard'
import LaundryQueue from '@/pages/laundry/Queue'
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
  if (session.role === 'laundry_staff') return <LaundryDashboard />
  if (session.role === 'technician') return <TechDashboard />
  return <StaffDashboard role={session.role} />
}

function ResidentOnly({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  return session?.role === 'resident' ? <>{children}</> : <ComingSoon />
}

/** Alamat yang sama, isi berbeda untuk penghuni dan admin. */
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
        <Route path="layanan" element={session?.role === 'admin' ? <AdminResidentServices /> : <Navigate to="/app/layanan/paket" replace />} />
        <Route path="layanan/:tab" element={<ResidentOnly><Services /></ResidentOnly>} />
        <Route path="maintenance" element={<ByRole resident={<Maintenance />} admin={<AdminMaintenance />} />} />
        <Route path="tamu" element={<ByRole resident={<Visitors />} admin={<AdminVisitorsParking />} />} />
        <Route path="kendaraan" element={<ResidentOnly><Vehicles /></ResidentOnly>} />
        <Route path="izin" element={<ByRole resident={<Permits />} admin={<AdminPermits />} />} />
        <Route path="lost-found" element={<ByRole resident={<LostFound />} admin={<AdminLostFound />} />} />
        {/* Pengumuman adalah halaman bersama: admin mengelola, role lain membaca */}
        <Route path="pengumuman" element={session?.role === 'admin' ? <AdminAnnouncements /> : <Announcements />} />
        <Route path="antrian" element={session?.role === 'laundry_staff' ? <LaundryQueue /> : <ComingSoon />} />
        <Route path="tiket" element={session?.role === 'technician' ? <TechTickets /> : <ComingSoon />} />
        <Route path="darurat" element={<ByRole resident={<Emergency />} admin={<AdminEmergency />} />} />
        <Route path="unit" element={<ByRole admin={<Units />} />} />
        <Route path="pengguna" element={<ByRole admin={<AdminUsers />} />} />
        <Route path="kartu" element={<ByRole admin={<AdminAccessCards />} />} />
        <Route path="fasilitas" element={<ByRole admin={<AdminFacilities />} />} />
        <Route path="profil" element={<Profile />} />
        <Route path="*" element={<ComingSoon />} />
      </Route>
      <Route path="*" element={<Navigate to={session ? '/app' : '/login'} replace />} />
    </Routes>
  )
}

import { NavLink, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { useRaffle } from './store/useRaffle'
import DrawPage from './pages/DrawPage'
import ParticipantsPage from './pages/ParticipantsPage'
import PrizesPage from './pages/PrizesPage'
import WinnersPage from './pages/WinnersPage'
import SettingsPage from './pages/SettingsPage'

function AdminLayout() {
  const link = ({ isActive }: { isActive: boolean }) =>
    `block rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-amber-400/15 text-amber-300' : 'text-slate-300 hover:bg-white/5'}`
  return (
    <div className="flex min-h-full">
      <aside className="w-56 shrink-0 border-r border-white/10 p-4">
        <div className="mb-6 px-3 text-lg font-bold">🎟️ Raffle Drawer</div>
        <nav className="space-y-1">
          <NavLink to="/admin/participants" className={link}>Participants</NavLink>
          <NavLink to="/admin/prizes" className={link}>Prizes</NavLink>
          <NavLink to="/admin/winners" className={link}>Winners & audit log</NavLink>
          <NavLink to="/admin/settings" className={link}>Settings & backup</NavLink>
        </nav>
        <NavLink to="/" className="btn btn-primary mt-8 w-full">▶ Go to draw stage</NavLink>
      </aside>
      <main className="min-w-0 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  )
}

export default function App() {
  const hydrated = useRaffle((s) => s.hydrated)
  if (!hydrated) return <div className="grid h-full place-items-center text-slate-400">Loading…</div>
  return (
    <Routes>
      <Route path="/" element={<DrawPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="participants" replace />} />
        <Route path="participants" element={<ParticipantsPage />} />
        <Route path="prizes" element={<PrizesPage />} />
        <Route path="winners" element={<WinnersPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

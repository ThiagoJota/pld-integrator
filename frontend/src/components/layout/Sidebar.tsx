import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, BookMarked, Link2, Server, History, Shield, CalendarClock, Settings, ChevronDown } from 'lucide-react'
import { clsx } from 'clsx'

interface NavItem {
  to: string
  icon: typeof LayoutDashboard
  label: string
}

const topNav: NavItem[] = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/integrations', icon: Link2, label: 'Integrações' },
  { to: '/schedules', icon: CalendarClock, label: 'Agendamentos' },
  { to: '/executions', icon: History, label: 'Execuções' },
]

const setupNav: NavItem[] = [
  { to: '/views', icon: BookMarked, label: 'Views eGuardian' },
  { to: '/tenants', icon: Server, label: 'Tenants' },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
    isActive ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
  )

export function Sidebar() {
  const location = useLocation()
  const setupActive = setupNav.some((item) => location.pathname === item.to)
  const [setupOpen, setSetupOpen] = useState(setupActive)

  return (
    <aside className="w-56 min-h-screen bg-slate-900 flex flex-col">
      <div className="px-5 py-5 border-b border-slate-700">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-white text-sm font-semibold leading-none">Eguardian</p>
            <p className="text-slate-400 text-xs mt-0.5">Integration Hub</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {topNav.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={to === '/'} className={linkClass}>
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}

        {/* Grupo Configuração/Setup */}
        <div className="pt-2">
          <button
            onClick={() => setSetupOpen((o) => !o)}
            className={clsx(
              'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
              setupActive && !setupOpen
                ? 'text-white bg-slate-800'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            )}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left">Configuração</span>
            <ChevronDown className={clsx('w-3.5 h-3.5 transition-transform', setupOpen && 'rotate-180')} />
          </button>

          {setupOpen && (
            <div className="mt-1 ml-3 pl-3 border-l border-slate-700 space-y-1">
              {setupNav.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to} className={linkClass}>
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </nav>

      <div className="px-4 py-3 border-t border-slate-700">
        <p className="text-slate-500 text-xs">PLD — Integração Eguardian</p>
      </div>
    </aside>
  )
}

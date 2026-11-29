import { BookOpen, ChessKnight, Compass, House, LibraryBig, Menu, Puzzle, ScanSearch, Settings2, Swords, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'

const NAV = [
  { to: '/', label: 'Главная', icon: House, group: [] },
  { to: '/learn', label: 'Уроки', icon: BookOpen, group: ['/strategy'] },
  { to: '/openings', label: 'Дебюты', icon: LibraryBig, group: [] },
  { to: '/practice', label: 'Практика', icon: Puzzle, group: ['/endgames', '/coordinates'] },
  { to: '/play', label: 'Играть', icon: Swords, group: [] },
  { to: '/review', label: 'Разбор', icon: ScanSearch, group: [] },
]

export function Layout() {
  const { pathname } = useLocation()
  const [menuFor, setMenuFor] = useState<string>()
  const menu = pathname === menuFor
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <NavLink to="/" className="site-brand">
            <span aria-hidden="true"><ChessKnight size={24} strokeWidth={1.65} /></span>
            <strong>Ход за ходом</strong>
          </NavLink>
          <nav className="site-navigation" aria-label="Основная навигация" data-open={menu}>
            {NAV.map(({ to, label, icon: Icon, group }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMenuFor(undefined)}
                className={({ isActive }) =>
                  isActive || group.some((prefix) => pathname.startsWith(prefix)) ? 'active' : ''
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
            <NavLink to="/tools" className="mobile-tools" onClick={() => setMenuFor(undefined)}>
              <Compass size={18} /> Инструменты
            </NavLink>
            <NavLink to="/settings" className="mobile-tools" onClick={() => setMenuFor(undefined)}>
              <Settings2 size={18} /> Настройки
            </NavLink>
          </nav>
          <div className="site-actions">
            <NavLink to="/tools" aria-label="Инструменты" title="Инструменты">
              <Compass size={19} />
            </NavLink>
            <NavLink to="/settings" aria-label="Настройки" title="Настройки">
              <Settings2 size={19} />
            </NavLink>
          </div>
          <button
            className="site-menu"
            aria-expanded={menu}
            aria-label={menu ? 'Закрыть меню' : 'Открыть меню'}
            onClick={() => setMenuFor(menu ? undefined : pathname)}
          >
            {menu ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>
      <a
        className="skip-content"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        Перейти к содержанию
      </a>
      <main id="main-content" className="site-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}

import { Compass, Menu, Settings2, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router'
import { SITE_SECTIONS, homeSectionId, homeSectionLink, homeSectionPath, sectionIndex, sectionLanding } from '../lib/sectionNavigation'
import { settingsStore } from '../lib/settings'
import { useStore } from '../lib/storage'
import { SectionSelect } from './SectionSelect'

export function Layout() {
  const { pathname, search, key, state } = useLocation()
  const navigationType = useNavigationType()
  const { animations } = useStore(settingsStore)
  const current = sectionIndex(pathname)
  const home = pathname === '/'
  const [activeSection, setActiveSection] = useState<string>(() => homeSectionPath(search))
  const direction = navigationType === 'POP' ? 'back' : state?.sectionDirection === 'back' ? 'back' : 'forward'
  const [menuFor, setMenuFor] = useState<string>()
  const menu = pathname === menuFor
  useLayoutEffect(() => {
    if (!home) return
    const section = homeSectionPath(search)
    const element = document.getElementById(homeSectionId(section))
    if (section !== '/' && element) {
      element.focus({ preventScroll: true })
      element.scrollIntoView({ block: 'start', behavior: 'instant' })
    } else window.scrollTo(0, 0)
  }, [home, key, search])
  useLayoutEffect(() => {
    if (!home) window.scrollTo(0, 0)
  }, [home, pathname])
  useEffect(() => {
    if (!home) return
    const elements = SITE_SECTIONS.map(({ to }) => ({ to, element: document.getElementById(homeSectionId(to)) }))
    let frame: number | undefined
    const update = () => {
      frame = undefined
      const readingLine = Math.min(window.innerHeight * 0.36, 250)
      const visible = elements.findLast(({ element }) => element && element.getBoundingClientRect().top <= readingLine)
      setActiveSection(visible?.to ?? '/')
    }
    const schedule = () => { frame ??= window.requestAnimationFrame(update) }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame !== undefined) window.cancelAnimationFrame(frame)
    }
  }, [home, key])
  useLayoutEffect(() => {
    document.documentElement.dataset.sectionDirection = direction
  }, [direction])
  return (
    <div className="site-shell" data-interface-motion={animations} data-section-direction={direction}>
      <header className="site-header">
        <div className="site-header-inner">
          <NavLink to="/" className="site-brand" viewTransition={animations && pathname !== '/'} state={{ sectionDirection: 'back' }}>
            <strong>Chessboard</strong>
          </NavLink>
          <nav className="site-navigation" aria-label="Основная навигация" data-open={menu}>
            {SITE_SECTIONS.map(({ to, label, icon: Icon, group }, index) => home ? (
              <Link key={to} to={homeSectionLink(to)} className={activeSection === to ? 'active' : undefined}
                aria-current={activeSection === to ? 'location' : undefined} onClick={() => setMenuFor(undefined)}>
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            ) : (
              <NavLink
                key={to}
                to={sectionLanding(to)}
                end={to === '/'}
                viewTransition={animations && index !== current}
                state={{ sectionDirection: index < current ? 'back' : 'forward' }}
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
        <Outlet context={activeSection} />
        {current > 0 && <div className="section-switch-fallback"><SectionSelect /></div>}
      </main>
    </div>
  )
}

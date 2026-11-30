import { ChevronDown } from 'lucide-react'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { SITE_SECTIONS, homeSectionLink, sectionIndex, sectionLanding } from '../lib/sectionNavigation'
import { settingsStore } from '../lib/settings'
import { useStore } from '../lib/storage'

export function SectionSelect() {
  const { pathname } = useLocation()
  const activeHomeSection = useOutletContext<string | undefined>()
  const navigate = useNavigate()
  const { animations } = useStore(settingsStore)
  const home = pathname === '/'
  const current = home ? (activeHomeSection ?? '/') : pathname
  const index = sectionIndex(current)
  if (index < 0) return null
  return (
    <label className="section-select">
      <span>Раздел</span>
      <span className="section-select-control">
        <select value={current} onChange={(event) => {
          const to = event.target.value
          if (home) void navigate(homeSectionLink(to))
          else void navigate(sectionLanding(to), {
            viewTransition: animations,
            state: { sectionDirection: sectionIndex(to) < index ? 'back' : 'forward' },
          })
        }}>
          {SITE_SECTIONS.map(({ to, label }) => <option key={to} value={to}>{label}</option>)}
        </select>
        <ChevronDown size={17} aria-hidden="true" />
      </span>
    </label>
  )
}

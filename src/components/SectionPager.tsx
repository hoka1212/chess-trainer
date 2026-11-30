import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { SITE_SECTIONS, sectionIndex, sectionLanding } from '../lib/sectionNavigation'
import { settingsStore } from '../lib/settings'
import { useStore } from '../lib/storage'

export function SectionPager() {
  const { pathname } = useLocation()
  const { animations } = useStore(settingsStore)
  const index = sectionIndex(pathname)
  if (index < 0) return null
  const current = SITE_SECTIONS[index]
  const previous = SITE_SECTIONS[(index + SITE_SECTIONS.length - 1) % SITE_SECTIONS.length]
  const next = SITE_SECTIONS[(index + 1) % SITE_SECTIONS.length]
  return (
    <nav aria-label="Перелистывание разделов" className="section-pager">
      <Link to={sectionLanding(previous.to)} state={{ sectionDirection: 'back' }} viewTransition={animations} aria-label={`Предыдущий раздел — ${previous.label}`}>
        <ArrowLeft size={18} aria-hidden="true" /><span>{previous.label}</span>
      </Link>
      <span className="section-pager-current" aria-current="page">{current.label}</span>
      <Link to={sectionLanding(next.to)} state={{ sectionDirection: 'forward' }} viewTransition={animations} aria-label={`Следующий раздел — ${next.label}`}>
        <span>{next.label}</span><ArrowRight size={18} aria-hidden="true" />
      </Link>
    </nav>
  )
}

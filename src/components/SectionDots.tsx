import { Link } from 'react-router'
import { SITE_SECTIONS, homeSectionLink, sectionLanding } from '../lib/sectionNavigation'

export function SectionDots({ current, home, motion, onNavigate }: { current: number; home: boolean; motion: boolean; onNavigate: () => void }) {
  return (
    <nav className="section-dots" aria-label="Быстрая навигация" data-interface-motion={motion} data-home={home}>
      {SITE_SECTIONS.map(({ to, label }, index) => (
        <Link
          key={to}
          to={home ? homeSectionLink(to) : sectionLanding(to)}
          aria-label={label}
          aria-current={current === index ? (home ? 'location' : 'page') : undefined}
          onClick={onNavigate}
          viewTransition={motion && !home && current !== index}
          state={{ sectionDirection: index < current ? 'back' : 'forward' }}
        >
          <span className="section-dot" aria-hidden="true" />
          <span className="section-dot-label" aria-hidden="true">{label}</span>
        </Link>
      ))}
    </nav>
  )
}

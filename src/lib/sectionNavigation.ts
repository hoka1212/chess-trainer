import { BookOpen, House, LibraryBig, Puzzle, ScanSearch, Swords } from 'lucide-react'

export const SITE_SECTIONS = [
  { to: '/', label: 'Главная', icon: House, group: [] },
  { to: '/learn', label: 'Уроки', icon: BookOpen, group: ['/strategy'] },
  { to: '/openings', label: 'Дебюты', icon: LibraryBig, group: [] },
  { to: '/practice', label: 'Практика', icon: Puzzle, group: ['/endgames', '/coordinates'] },
  { to: '/play', label: 'Играть', icon: Swords, group: [] },
  { to: '/review', label: 'Разбор', icon: ScanSearch, group: [] },
] as const

export function sectionIndex(pathname: string) {
  return SITE_SECTIONS.findIndex(({ to }) => to === pathname)
}

export function sectionLanding(pathname: string) {
  return pathname === '/play' ? '/play?view=setup' : pathname
}

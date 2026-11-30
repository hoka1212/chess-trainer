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

export function homeSectionId(pathname: string) {
  return `chessboard-${pathname.slice(1) || 'home'}`
}

export function homeSectionLink(pathname: string) {
  return pathname === '/' ? '/' : `/?section=${pathname.slice(1)}`
}

export function homeSectionPath(search: string) {
  const section = new URLSearchParams(search).get('section')
  return SITE_SECTIONS.find(({ to }) => to.slice(1) === section)?.to ?? '/'
}

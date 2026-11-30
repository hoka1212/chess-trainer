import { ArrowDown } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { EditorialPhoto } from './EditorialPhoto'
import { SectionPager } from './SectionPager'
import { PHOTO_FOCUS, editorialArt } from '../lib/editorialPhotos'

const TILES = [
  { x: -171, y: -90, angle: -112, crop: '94% 38%' },
  { x: 83, y: -174, angle: 124, crop: '41% 33%' },
  { x: 180, y: -63, angle: 69, crop: '68% 63%' },
  { x: 160, y: 101, angle: -102, crop: '19% 42%' },
  { x: -16, y: 169, angle: 145, crop: '58% 77%' },
  { x: -174, y: 91, angle: -72, crop: '83% 73%' },
]

export function CoverMotion({ children, motion }: { children: ReactNode; motion: boolean }) {
  const [position, mobile] = PHOTO_FOCUS.match!
  const moveToStudy = () => {
    const target = document.getElementById('study-title')
    const animate = motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ behavior: animate ? 'smooth' : 'instant', block: 'start' })
  }

  return (
    <section className="motion-cover full-bleed" aria-labelledby="cover-title">
      <div
        className="motion-cover-scene"
        aria-hidden="true"
        style={{
          '--cover-photo': `url('${editorialArt('match')}')`,
          '--cover-photo-position': position,
          '--cover-photo-mobile': mobile,
        } as CSSProperties}
      >
        <EditorialPhoto photo="match" className="motion-cover-photo" priority />
        <div className="motion-cover-ink" />
        {motion && (
          <div className="motion-cover-graphic">
            <i className="motion-cover-disc" />
            <i className="motion-cover-rings" />
            {TILES.map((tile, n) => (
              <i className="motion-cover-tile" key={tile.crop} style={{
                '--tile-x': `${tile.x}px`, '--tile-y': `${tile.y}px`, '--tile-angle': `${tile.angle}deg`,
                '--tile-crop': tile.crop, '--tile-delay': `${n * 38}ms`,
              } as CSSProperties} />
            ))}
          </div>
        )}
        <img className="motion-cover-cutout" src={editorialArt('king-cutout')} alt="" decoding="async" />
      </div>
      {children}
      <div className="motion-cover-footer">
        <button type="button" className="motion-cover-scroll" onClick={moveToStudy}>
          <ArrowDown size={17} aria-hidden="true" /> За доску
        </button>
        <SectionPager />
      </div>
    </section>
  )
}

import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { EditorialPhoto } from './EditorialPhoto'
import { editorialArt, type EditorialPhotoName } from '../lib/editorialPhotos'

const SCENES = [
  { photo: 'match', subject: 'king-cutout', label: 'За шахматной доской', position: '62% 49%', smallPosition: '72% 48%' },
  { photo: 'handshake', subject: 'king-cutout', label: 'Перед началом матча', position: '62% 48%', smallPosition: '68% 44%' },
  { photo: 'study-pieces', subject: 'portrait-cutout', label: 'В поисках хода', position: '58% 52%', smallPosition: '55% 49%' },
] as const satisfies readonly { photo: EditorialPhotoName; subject: string; label: string; position: string; smallPosition: string }[]

const TILES = [
  { x: -171, y: -90, angle: -112, crop: '94% 38%' },
  { x: 83, y: -174, angle: 124, crop: '41% 33%' },
  { x: 180, y: -63, angle: 69, crop: '68% 63%' },
  { x: 160, y: 101, angle: -102, crop: '19% 42%' },
  { x: -16, y: 169, angle: 145, crop: '58% 77%' },
  { x: -174, y: 91, angle: -72, crop: '83% 73%' },
]

export function CoverMotion({ children, motion }: { children: ReactNode; motion: boolean }) {
  const [index, setIndex] = useState(0)
  const [take, setTake] = useState(0)
  const scene = SCENES[index]
  const changeScene = (direction: number) => {
    setIndex((current) => (current + direction + SCENES.length) % SCENES.length)
    setTake((current) => current + 1)
  }
  const moveToStudy = () => {
    const target = document.getElementById('study-title')
    const animate = motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ behavior: animate ? 'smooth' : 'instant', block: 'start' })
  }

  return (
    <section className="editorial-cover motion-cover" aria-labelledby="cover-title" data-cover-photo={scene.photo} data-cover-subject={scene.subject}>
      <div
        className="motion-cover-scene"
        key={take}
        aria-hidden="true"
        style={{
          '--cover-photo': `url('${editorialArt(scene.photo)}')`,
          '--cover-photo-position': scene.position,
          '--cover-photo-mobile': scene.smallPosition,
        } as CSSProperties}
      >
        <EditorialPhoto photo={scene.photo} className="motion-cover-photo" priority={take === 0} eager />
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
        <img className="motion-cover-cutout" src={editorialArt(scene.subject)} alt="" decoding="async" />
      </div>
      {children}
      <div className="motion-cover-footer">
        <button type="button" className="motion-cover-scroll" onClick={moveToStudy}>
          <ArrowDown size={17} aria-hidden="true" /> За доску
        </button>
        <div className="motion-cover-controls" role="group" aria-label="Фотографии на обложке">
          <button type="button" aria-label="Предыдущее фото" onClick={() => changeScene(-1)}><ArrowLeft size={19} /></button>
          <span aria-live="polite" className="motion-cover-count"><span className="sr-only">{scene.label}. </span>{index + 1} / {SCENES.length}</span>
          <button type="button" aria-label="Следующее фото" onClick={() => changeScene(1)}><ArrowRight size={19} /></button>
        </div>
      </div>
    </section>
  )
}

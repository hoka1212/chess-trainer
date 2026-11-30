import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { EDITORIAL_PHOTOS, PHOTO_FOCUS, editorialArt, type EditorialCutout, type EditorialPhotoName } from '../lib/editorialPhotos'
import { SectionPager } from './SectionPager'

export function EditorialPhoto({ photo, className, eager, priority, alt = '' }: {
  photo: EditorialPhotoName
  className?: string
  eager?: boolean
  priority?: boolean
  alt?: string
}) {
  const [width, height] = EDITORIAL_PHOTOS[photo]
  return (
    <img
      src={editorialArt(photo)}
      className={className}
      width={width}
      height={height}
      alt={alt}
      loading={eager || priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding={priority ? undefined : 'async'}
    />
  )
}

export function EditorialBackdrop({ photo, cutout, eager, reveal = false }: {
  photo: EditorialPhotoName
  cutout?: EditorialCutout
  eager?: boolean
  reveal?: boolean
}) {
  const artwork = useRef<HTMLDivElement>(null)
  const [position, mobile] = PHOTO_FOCUS[photo] ?? ['center', 'center']
  useEffect(() => {
    const element = artwork.current
    if (!element || !reveal || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      element.dataset.revealed = 'true'
      observer.disconnect()
    }, { threshold: 0.18 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [reveal])
  return (
    <div className="chess-photo-backdrop" ref={artwork} aria-hidden="true" data-subject={cutout}
      style={{ '--photo-position': position, '--photo-position-mobile': mobile } as CSSProperties}>
      <EditorialPhoto photo={photo} className="chess-photo-backdrop-image" eager={eager} />
      {cutout && <img className="chess-photo-backdrop-cutout" src={editorialArt(cutout)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />}
    </div>
  )
}

export function EditorialBand({ titleId, children, photo, cutout, stage = false, className = '' }: {
  titleId?: string
  children: ReactNode
  photo?: EditorialPhotoName
  cutout?: EditorialCutout
  stage?: boolean
  className?: string
}) {
  return (
    <section aria-labelledby={titleId} className={`editorial-band full-bleed ${stage ? 'section-stage' : 'editorial-feature'} ${photo ? 'editorial-band--photo' : ''} ${className}`}>
      {photo && <EditorialBackdrop photo={photo} cutout={cutout} eager={stage} reveal={!stage} />}
      <div className="editorial-band-inner">{children}</div>
      {stage && <div className="editorial-band-navigation"><SectionPager /></div>}
    </section>
  )
}

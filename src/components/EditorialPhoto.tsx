import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { EDITORIAL_PHOTOS, PHOTO_FOCUS, editorialArt, type EditorialCutout, type EditorialPhotoName } from '../lib/editorialPhotos'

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

export function EditorialBackdrop({ photo, cutout, eager, reveal }: {
  photo: EditorialPhotoName
  cutout?: EditorialCutout
  eager?: boolean
  reveal?: 'once' | 'repeat'
}) {
  const artwork = useRef<HTMLDivElement>(null)
  const [position, mobile] = PHOTO_FOCUS[photo] ?? ['center', 'center']
  useEffect(() => {
    const element = artwork.current
    if (!element || !reveal || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.18) {
        element.dataset.revealed = 'true'
        if (reveal === 'once') observer.disconnect()
      } else if (!entry.isIntersecting) delete element.dataset.revealed
    }, { threshold: [0, 0.18] })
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

export function EditorialBand({ titleId, children, photo, cutout, hoverCutout = false, stage = false, replayOnScroll = false, className = '' }: {
  titleId?: string
  children: ReactNode
  photo?: EditorialPhotoName
  cutout?: EditorialCutout
  hoverCutout?: boolean
  stage?: boolean
  replayOnScroll?: boolean
  className?: string
}) {
  return (
    <section aria-labelledby={titleId} className={`editorial-band full-bleed ${stage ? 'section-stage' : 'editorial-feature'} ${photo ? 'editorial-band--photo' : ''} ${className}`}>
      {photo && <EditorialBackdrop photo={photo} cutout={hoverCutout ? undefined : cutout} eager={stage} reveal={stage ? undefined : replayOnScroll ? 'repeat' : 'once'} />}
      <div className="editorial-band-inner">{children}</div>
      {hoverCutout && cutout && (
        <div className="editorial-floating-cutout" aria-hidden="true">
          <img src={editorialArt(cutout)} alt="" loading={replayOnScroll ? 'lazy' : 'eager'} decoding="async" />
        </div>
      )}
    </section>
  )
}

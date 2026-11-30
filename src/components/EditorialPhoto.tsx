import type { CSSProperties } from 'react'
import { EDITORIAL_PHOTOS, editorialArt, type EditorialPhotoName } from '../lib/editorialPhotos'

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

export function EditorialBackdrop({ photo, cutout, position }: {
  photo: EditorialPhotoName
  cutout?: 'king-cutout' | 'portrait-cutout'
  position?: string
}) {
  return (
    <div className="chess-photo-backdrop" aria-hidden="true" style={position ? { '--photo-position': position } as CSSProperties : undefined}>
      <EditorialPhoto photo={photo} className="chess-photo-backdrop-image" eager />
      {cutout && <img className="chess-photo-backdrop-cutout" src={editorialArt(cutout)} alt="" loading="lazy" decoding="async" />}
    </div>
  )
}

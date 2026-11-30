export const EDITORIAL_PHOTOS = {
  match: [735, 490],
  handshake: [730, 464],
  'match-analysis': [736, 483],
  'study-pieces': [736, 403],
  'champion-at-board': [735, 960],
  'light-on-board': [736, 552],
  'fischer-at-board': [286, 358],
  'fischer-after-play': [736, 535],
  'chess-room': [500, 385],
  library: [395, 600],
  'quiet-night': [736, 530],
  'lamplit-game': [640, 457],
  'painted-board': [640, 533],
  'tournament-hall': [736, 561],
  grandmasters: [550, 394],
  'close-game': [736, 736],
  'champion-portrait': [600, 900],
  'study-portrait': [438, 500],
  'board-overhead': [736, 981],
  'fallen-king': [736, 1104],
  'feline-checkmate': [736, 1104],
} as const

export type EditorialPhotoName = keyof typeof EDITORIAL_PHOTOS
export type EditorialCutout = 'king-cutout' | 'knight-cutout' | 'rook-cutout' | 'bishop-cutout' | 'portrait-cutout'
export const editorialArt = (name: EditorialPhotoName | EditorialCutout) => `${import.meta.env.BASE_URL}editorial/motion/${name}.webp`

export const SECTION_ART = {
  '/learn': { photo: 'library' },
  '/openings': { photo: 'handshake', cutout: 'knight-cutout' },
  '/practice': { photo: 'fischer-after-play', cutout: 'rook-cutout' },
  '/play': { photo: 'study-pieces', cutout: 'portrait-cutout' },
  '/review': { photo: 'grandmasters', cutout: 'bishop-cutout' },
  '/tools': { photo: 'feline-checkmate', cutout: 'king-cutout' },
} as const satisfies Record<string, { photo: EditorialPhotoName; cutout?: EditorialCutout }>

// Put the subject in the visible right-hand area of each composition, including narrow crops.
export const PHOTO_FOCUS: Partial<Record<EditorialPhotoName, [desktop: string, mobile: string]>> = {
  match: ['62% 42%', '72% 38%'],
  handshake: ['65% 18%', '71% 11%'],
  'match-analysis': ['31% 28%', '34% 24%'],
  'study-pieces': ['52% 52%', '51% 53%'],
  'light-on-board': ['58% 43%', '58% 43%'],
  'fischer-after-play': ['48% 66%', '28% 67%'],
  'chess-room': ['61% 52%', '61% 44%'],
  library: ['51% 16%', '53% 13%'],
  'quiet-night': ['58% 36%', '64% 34%'],
  'lamplit-game': ['58% 30%', '56% 28%'],
  'painted-board': ['54% 15%', '52% 15%'],
  'tournament-hall': ['64% 36%', '65% 34%'],
  grandmasters: ['58% 13%', '65% 12%'],
  'close-game': ['54% 28%', '52% 20%'],
  'champion-portrait': ['center 27%', 'center 22%'],
  'study-portrait': ['51% 24%', '52% 19%'],
  'board-overhead': ['center 50%', 'center 51%'],
  'fallen-king': ['49% 56%', '51% 56%'],
  'feline-checkmate': ['69% 30%', '69% 24%'],
}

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
export const editorialArt = (name: string) => `${import.meta.env.BASE_URL}editorial/motion/${name}.webp`

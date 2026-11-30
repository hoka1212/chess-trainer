import { defaultPieces, type PieceRenderObject } from 'react-chessboard'
import type { PieceSet } from '../lib/settings'

function imageRenderers(set: Exclude<PieceSet, 'classic'>): PieceRenderObject {
  return Object.fromEntries(
    Object.keys(defaultPieces).map((piece) => [
      piece,
      () => (
        <img
          alt=""
          src={`${import.meta.env.BASE_URL}pieces/${set}/${piece}.svg`}
          width={45}
          height={45}
          draggable={false}
          className="pointer-events-none block h-full w-full object-contain"
        />
      ),
    ]),
  )
}

export const PIECE_RENDERERS: Record<PieceSet, PieceRenderObject> = {
  classic: defaultPieces,
  chessnut: imageRenderers('chessnut'),
  spatial: imageRenderers('spatial'),
  celtic: imageRenderers('celtic'),
  fantasy: imageRenderers('fantasy'),
}

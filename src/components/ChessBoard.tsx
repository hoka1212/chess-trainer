import { Chess, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Chessboard,
  type Arrow,
  type PieceDropHandlerArgs,
  type SquareHandlerArgs,
} from 'react-chessboard'
import { BOARD_THEMES, settingsStore } from '../store'
import { keyboardSquareStyle, notationInk, useBoardKeys } from '../lib/boardKeys'
import { MaterialBar } from './MaterialBar'
import { PIECE_RENDERERS } from './chessPieceRenderers'
import { useStore } from '../lib/storage'

export interface BoardMove {
  from: string
  to: string
  promotion?: string
}

interface ChessBoardProps {
  id: string
  fen: string
  orientation: 'white' | 'black'
  /** Можно ли двигать фигуры. */
  interactive?: boolean
  /** Чьими фигурами можно ходить (по умолчанию — тот, чей ход в FEN). */
  movableColor?: 'w' | 'b'
  /** Вернуть false, чтобы отклонить ход (фигура вернётся на место). */
  onMove?: (move: BoardMove) => boolean
  lastMove?: { from: string; to: string } | null
  arrows?: Arrow[]
  /** Дополнительная подсветка клеток (поверх стандартной). */
  highlights?: Record<string, CSSProperties>
  showNotation?: boolean
  /** Показывать взятые фигуры и счёт материала над и под доской. */
  showMaterial?: boolean
  /** Подписи сторон для полос материала: сверху и снизу доски. */
  materialLabels?: { top?: string; bottom?: string }
  /** Класс колонки с доской и полосами материала (размер доски на конкретной странице). */
  columnClassName?: string
}

const LAST_MOVE = 'rgba(170, 170, 82, 0.62)'
const SELECTED = 'rgba(141, 167, 92, 0.78)'
const PIECE_NAMES = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' } as const

function pieceLabel(piece: NonNullable<ReturnType<Chess['get']>>) {
  const color = piece.color === 'w' ? 'бел' : 'чёрн'
  return `${color}${piece.type === 'p' || piece.type === 'r' ? 'ая' : 'ый'} ${PIECE_NAMES[piece.type]}`
}

function isPromotion(chess: Chess, from: string, to: string): boolean {
  const piece = chess.get(from as Square)
  if (!piece || piece.type !== 'p') return false
  return (piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1')
}

export function ChessBoard({
  id,
  fen,
  orientation,
  interactive = true,
  movableColor,
  onMove,
  lastMove,
  arrows,
  highlights,
  showNotation,
  showMaterial,
  materialLabels,
  columnClassName = 'board-column',
}: ChessBoardProps) {
  const settings = useStore(settingsStore)
  const theme = BOARD_THEMES[settings.boardTheme]
  const pieces = PIECE_RENDERERS[settings.pieceSet]
  const chess = useMemo(() => {
    try {
      return new Chess(fen)
    } catch {
      return new Chess()
    }
  }, [fen])
  const turn = chess.turn()
  const canMoveColor = movableColor ?? turn
  // Выделение и выбор превращения привязаны к позиции: новая позиция их сбрасывает.
  const [selection, setSelection] = useState<{ fen: string; square: string } | null>(null)
  const [promotion, setPromotion] = useState<{ fen: string; from: string; to: string } | null>(null)
  const selected = selection?.fen === fen ? selection.square : null
  const pendingPromotion = promotion?.fen === fen ? promotion : null
  const setSelected = (square: string | null) => setSelection(square ? { fen, square } : null)
  const setPendingPromotion = (p: { from: string; to: string } | null) => setPromotion(p ? { fen, ...p } : null)

  const targets = useMemo(() => {
    if (!selected) return []
    return chess.moves({ square: selected as Square, verbose: true }).map((m) => m.to as string)
  }, [chess, selected])

  const tryMove = (from: string, to: string): boolean => {
    if (!onMove) return false
    const legal = chess.moves({ square: from as Square, verbose: true }).some((m) => m.to === to)
    if (legal && isPromotion(chess, from, to)) {
      setPendingPromotion({ from, to })
      return false
    }
    setSelected(null)
    return onMove({ from, to })
  }

  const ownPiece = (pieceType: string | undefined) =>
    !!pieceType && pieceType[0] === canMoveColor && turn === canMoveColor

  const selectSquare = (square: string) => {
    if (!interactive || pendingPromotion) return
    const piece = chess.get(square as Square)
    const canSelect = !!piece && piece.color === canMoveColor && turn === canMoveColor
    if (selected && selected !== square && !canSelect) {
      tryMove(selected, square)
      setSelected(null)
      return
    }
    if (canSelect) setSelected(selected === square ? null : square)
    else setSelected(null)
  }
  const handleSquareClick = ({ square }: SquareHandlerArgs) => selectSquare(square)
  const keyboard = useBoardKeys(orientation, selectSquare)
  const atCursor = chess.get(keyboard.cursor)
  const boardElement = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = boardElement.current
    if (!element) return
    // The library exposes drag handles as buttons. Use the board as the single tab stop.
    const labelPieces = () => {
      for (const handle of element.querySelectorAll<HTMLElement>('[aria-roledescription="draggable"]')) {
        const square = handle.closest<HTMLElement>('[data-square]')?.dataset.square as Square | undefined
        const piece = square && chess.get(square)
        if (handle.tabIndex !== -1) handle.tabIndex = -1
        if (piece) handle.setAttribute('aria-label', `${pieceLabel(piece)} ${square}`)
      }
    }
    labelPieces()
    const releases = new MutationObserver(labelPieces)
    releases.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex'] })
    return () => releases.disconnect()
  }, [chess])

  const handleDrop = ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
    if (!interactive || !targetSquare || sourceSquare === targetSquare) return false
    return tryMove(sourceSquare, targetSquare)
  }

  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {}
    const add = (sq: string, style: CSSProperties) => {
      styles[sq] = { ...styles[sq], ...style }
    }
    if (lastMove) {
      add(lastMove.from, { backgroundColor: LAST_MOVE })
      add(lastMove.to, { backgroundColor: LAST_MOVE })
    }
    if (chess.inCheck()) {
      const king = chess
        .board()
        .flat()
        .find((p) => p && p.type === 'k' && p.color === turn)
      if (king) {
        const mate = chess.isCheckmate()
        add(king.square, {
          background: mate
            ? 'radial-gradient(circle, #ff9b9b 0%, #e44858 64%, #a71933 100%)'
            : 'radial-gradient(circle, #ff996a 0%, #ee7147 43%, transparent 83%)',
          ...(mate ? { boxShadow: 'inset 0 0 0 3px #ffd8df, inset 0 0 0 5px #bd1237' } : {}),
        })
      }
    }
    if (selected) {
      add(selected, { backgroundColor: SELECTED })
      for (const t of targets) {
        const occupied = !!chess.get(t as Square)
        add(t, {
          background: occupied
            ? 'radial-gradient(circle, transparent 58%, rgba(20, 30, 20, 0.35) 60%)'
            : 'radial-gradient(circle, rgba(20, 30, 20, 0.32) 24%, transparent 26%)',
          cursor: 'pointer',
        })
      }
    }
    if (highlights) for (const [sq, st] of Object.entries(highlights)) add(sq, st)
    if (keyboard.focused) add(keyboard.cursor, keyboardSquareStyle)
    return styles
  }, [lastMove, chess, turn, selected, targets, highlights, keyboard.cursor, keyboard.focused])

  const promoColor = pendingPromotion ? (chess.get(pendingPromotion.from as Square)?.color ?? 'w') : 'w'

  const board = (
    <div
      ref={boardElement}
      className={`relative select-none ${showMaterial ? 'aspect-square w-full' : 'board-frame'}`}
      {...(interactive && onMove ? keyboard.tabProps : {})}
      role="group"
      aria-label={interactive && onMove ? 'Шахматная доска. Стрелки выбирают клетку, Enter выбирает фигуру и затем её цель.' : 'Шахматная доска'}
    >
      <Chessboard
        options={{
          id,
          position: fen,
          pieces,
          boardOrientation: orientation,
          allowDragging: interactive && !!onMove,
          canDragPiece: ({ piece }) => interactive && ownPiece(piece.pieceType),
          onPieceDrop: handleDrop,
          onSquareClick: handleSquareClick,
          onPieceDrag: ({ square }) => square && setSelected(square),
          squareStyles,
          arrows: arrows ?? [],
          allowDrawingArrows: true,
          showNotation: showNotation ?? settings.showNotation,
          showAnimations: false,
          darkSquareStyle: { backgroundColor: theme.dark },
          lightSquareStyle: { backgroundColor: theme.light },
          darkSquareNotationStyle: { color: notationInk(theme.dark), fontWeight: 700 },
          lightSquareNotationStyle: { color: notationInk(theme.light), fontWeight: 700 },
          boardStyle: {
            borderRadius: 3,
            overflow: 'hidden',
            boxShadow: '0 0 0 1px #5d3e2b, 0 3px 0 1px #634530, 0 6px 12px rgba(64, 42, 25, 0.15)',
          },
          dropSquareStyle: { boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.6)' },
        }}
      />
      {keyboard.focused && (
        <span className="sr-only" role="status">
          {atCursor ? pieceLabel(atCursor) : 'пустая клетка'} {keyboard.cursor}.
          {selected && ` Выбрана фигура на ${selected}. Возможные поля: ${targets.join(', ')}.`}
        </span>
      )}
      {pendingPromotion && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-md bg-black/60 animate-fade-in">
          <div className="rounded-xl bg-surface-2 p-3 shadow-2xl" role="dialog" aria-label="Превращение пешки" onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setPendingPromotion(null)
              boardElement.current?.focus()
            }
          }}>
            <p className="mb-2 text-center text-sm text-muted">Превращение пешки</p>
            <div className="flex gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((p) => {
                const key = `${promoColor}${p.toUpperCase()}`
                const render = pieces[key]
                return (
                  <button
                    key={p}
                    type="button"
                    autoFocus={p === 'q'}
                    aria-label={`Превратить пешку в ${{ q: 'ферзя', r: 'ладью', b: 'слона', n: 'коня' }[p]}`}
                    className="size-16 rounded-lg bg-surface-3 p-1 transition hover:bg-accent/30"
                    onClick={() => {
                      const move = { from: pendingPromotion.from, to: pendingPromotion.to, promotion: p }
                      setPendingPromotion(null)
                      setSelected(null)
                      onMove?.(move)
                      boardElement.current?.focus()
                    }}
                  >
                    {render?.()}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              className="mt-2 w-full text-sm text-muted hover:text-fg"
              onClick={() => { setPendingPromotion(null); boardElement.current?.focus() }}
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  )

  if (!showMaterial) return board
  const bottom = orientation === 'white' ? 'w' : 'b'
  const top = bottom === 'w' ? 'b' : 'w'
  return (
    <div className={columnClassName}>
      <MaterialBar fen={fen} color={top} label={materialLabels?.top} pieceSet={settings.pieceSet} />
      {board}
      <MaterialBar fen={fen} color={bottom} label={materialLabels?.bottom} pieceSet={settings.pieceSet} />
    </div>
  )
}

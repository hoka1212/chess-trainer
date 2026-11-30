import { ChessBoard } from './ChessBoard'
import { PIECE_RENDERERS } from './chessPieceRenderers'
import { BOARD_THEMES, PIECE_SETS, type BoardTheme, type PieceSet, type Settings } from '../lib/settings'
import '../board-appearance.css'

type Appearance = Pick<Settings, 'boardTheme' | 'pieceSet'>
const PREVIEW_POSITION = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 7'

export function BoardAppearance({ boardTheme, pieceSet, onChange }: Appearance & {
  onChange: (patch: Partial<Appearance>) => void
}) {
  const palette = BOARD_THEMES[boardTheme]
  return (
    <section className="board-appearance" aria-labelledby="board-appearance-title">
      <h2 id="board-appearance-title">Оформление доски</h2>
      <div className="board-appearance-layout">
        <figure className="board-appearance-preview">
          <div className="board-appearance-position">
            <ChessBoard id="settings-board-preview" fen={PREVIEW_POSITION} orientation="white" interactive={false} />
          </div>
          <figcaption>{palette.name} · {PIECE_SETS[pieceSet]}</figcaption>
        </figure>
        <div className="board-appearance-controls">
          <fieldset>
            <legend>Цвет доски</legend>
            <div className="board-appearance-options">
              {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((key) => {
                const theme = BOARD_THEMES[key]
                return (
                  <label className="board-appearance-option" key={key}>
                    <input type="radio" className="sr-only" name="board-theme" checked={boardTheme === key}
                      onChange={() => onChange({ boardTheme: key })} />
                    <span className="board-palette-sample" aria-hidden="true" style={{
                      backgroundImage: `conic-gradient(${theme.dark} 25%, ${theme.light} 0 50%, ${theme.dark} 0 75%, ${theme.light} 0)`,
                    }} />
                    <span>{theme.name}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend>Набор фигур</legend>
            <div className="board-appearance-options">
              {(Object.keys(PIECE_SETS) as PieceSet[]).map((key) => (
                <label className="board-appearance-option" key={key}>
                  <input type="radio" className="sr-only" name="piece-set" checked={pieceSet === key}
                    onChange={() => onChange({ pieceSet: key })} />
                  <span className="piece-set-sample" aria-hidden="true">
                    <span style={{ backgroundColor: palette.dark }}>{PIECE_RENDERERS[key].wN()}</span>
                    <span style={{ backgroundColor: palette.light }}>{PIECE_RENDERERS[key].bQ()}</span>
                  </span>
                  <span>{PIECE_SETS[key]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <a className="board-appearance-credits" href={`${import.meta.env.BASE_URL}pieces/NOTICE.txt`} target="_blank" rel="noreferrer">
            Авторы наборов фигур
          </a>
        </div>
      </div>
    </section>
  )
}

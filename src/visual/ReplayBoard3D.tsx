import { Canvas, useThree } from '@react-three/fiber'
import type { Chess, PieceSymbol } from 'chess.js'
import { Cuboid, RotateCcw } from 'lucide-react'
import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { LatheGeometry, OrthographicCamera, Shape, Vector2 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { BOARD_THEMES, settingsStore } from '../lib/settings'
import { useStore } from '../lib/storage'

type View = 'perspective' | 'top'
const squares = Array.from({ length: 64 }, (_, i) => ({ row: Math.floor(i / 8), file: i % 8 }))
const files = 'abcdefgh'

const profile = (points: number[][]) =>
  new LatheGeometry(
    points.map(([r, h]) => new Vector2(r, h)),
    22,
  )
const base = [
  [0, 0],
  [0.31, 0],
  [0.34, 0.055],
  [0.33, 0.11],
  [0.28, 0.16],
  [0.22, 0.21],
]
const bodies: Record<PieceSymbol, LatheGeometry> = {
  p: profile([...base, [0.16, 0.32], [0.15, 0.42], [0.2, 0.49], [0.11, 0.55], [0, 0.57]]),
  r: profile([...base, [0.21, 0.41], [0.23, 0.64], [0.28, 0.71], [0.28, 0.79], [0, 0.79]]),
  n: profile([...base, [0.21, 0.33], [0, 0.33]]),
  b: profile([...base, [0.14, 0.55], [0.21, 0.65], [0.19, 0.72], [0.12, 0.82], [0, 0.92]]),
  q: profile([...base, [0.14, 0.63], [0.24, 0.76], [0.29, 0.91], [0.2, 0.94], [0, 0.94]]),
  k: profile([...base, [0.16, 0.65], [0.24, 0.79], [0.19, 0.92], [0, 0.96]]),
}

const horse = new Shape()
horse.moveTo(-0.22, 0.27)
horse.bezierCurveTo(-0.19, 0.45, -0.07, 0.5, -0.07, 0.63)
horse.lineTo(-0.28, 0.55)
horse.lineTo(-0.32, 0.66)
horse.lineTo(-0.15, 0.83)
horse.lineTo(-0.09, 0.94)
horse.lineTo(-0.01, 0.86)
horse.bezierCurveTo(0.17, 0.88, 0.29, 0.64, 0.24, 0.27)
horse.closePath()

const finish = (white: boolean) => ({
  color: white ? '#f1dfbe' : '#453629',
  roughness: white ? 0.46 : 0.38,
  metalness: white ? 0.08 : 0.2,
})

function Piece({ type, white }: { type: PieceSymbol; white: boolean }) {
  const material = finish(white)
  return (
    <group rotation={[0, white ? -0.14 : Math.PI - 0.14, 0]}>
      <mesh geometry={bodies[type]}>
        <meshStandardMaterial {...material} />
      </mesh>
      {(type === 'p' || type === 'b') && (
        <mesh position={[0, type === 'p' ? 0.57 : 0.93, 0]}>
          <sphereGeometry args={[type === 'p' ? 0.135 : 0.057, 16, 12]} />
          <meshStandardMaterial {...material} />
        </mesh>
      )}
      {type === 'n' && (
        <mesh position={[0, 0, -0.105]}>
          <extrudeGeometry
            args={[
              horse,
              { depth: 0.21, bevelEnabled: true, bevelSize: 0.033, bevelThickness: 0.035, bevelSegments: 2 },
            ]}
          />
          <meshStandardMaterial {...material} />
        </mesh>
      )}
      {(type === 'r' || type === 'q') &&
        Array.from({ length: type === 'r' ? 4 : 6 }, (_, i) => {
          const angle = (i * Math.PI) / (type === 'r' ? 2 : 3)
          const radius = type === 'r' ? 0.2 : 0.23
          return (
            <mesh
              key={i}
              position={[Math.cos(angle) * radius, type === 'r' ? 0.82 : 0.95, Math.sin(angle) * radius]}
              rotation={[0, -angle, 0]}
            >
              {type === 'r' ? <boxGeometry args={[0.16, 0.12, 0.16]} /> : <sphereGeometry args={[0.065, 12, 8]} />}
              <meshStandardMaterial {...material} />
            </mesh>
          )
        })}
      {type === 'k' && (
        <>
          <mesh position={[0, 1.04, 0]}>
            <boxGeometry args={[0.1, 0.28, 0.1]} />
            <meshStandardMaterial {...material} />
          </mesh>
          <mesh position={[0, 1.09, 0]}>
            <boxGeometry args={[0.27, 0.09, 0.095]} />
            <meshStandardMaterial {...material} />
          </mesh>
        </>
      )}
    </group>
  )
}

function Camera({ view, revision }: { view: View; revision: number }) {
  const { camera, gl, size, invalidate } = useThree()
  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return
    const controls = new OrbitControls(camera, gl.domElement)
    const lens = controls.object
    lens.zoom = Math.min(size.width / 11.9, size.height / 10.9)
    if (view === 'top') lens.position.set(0, 13, 0.001)
    else lens.position.set(4.7, 9, 11.1)
    lens.updateProjectionMatrix()
    controls.target.set(0, 0.08, 0)
    controls.enablePan = false
    controls.enableZoom = false
    controls.maxPolarAngle = Math.PI * 0.45
    controls.addEventListener('change', () => invalidate())
    controls.update()
    invalidate()
    return () => controls.dispose()
  }, [camera, gl, size.width, size.height, invalidate, view, revision])
  return null
}

const fallback = (
  <p className="work-tip" role="status">
    Объёмная графика недоступна. Выберите режим 2D.
  </p>
)

class BoardBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? fallback : this.props.children
  }
}

export default function ReplayBoard3D({ board, orientation }: { board: Chess; orientation: 'white' | 'black' }) {
  const [view, setView] = useState<View>('perspective')
  const [revision, setRevision] = useState(0)
  const { boardTheme } = useStore(settingsStore)
  const palette = BOARD_THEMES[boardTheme]
  const fen = board.fen()
  const tiles = useMemo(() => {
    const grid = board.board()
    const last = board.history({ verbose: true }).at(-1)
    const turn = board.turn()
    const check = board.inCheck()
    const mate = board.isCheckmate()
    return squares.map(({ row, file }) => {
      const piece = grid[row][file]
      const square = files[file] + (8 - row)
      const highlight = last && (last.from === square || last.to === square)
      const inCheck = check && piece?.type === 'k' && piece.color === turn
      const dark = (row + file) % 2
      const paint = inCheck ? (mate ? '#d35464' : '#c98a59') : highlight ? '#97a369' : dark ? palette.dark : palette.light
      return { piece, square, row, file, paint }
    })
  }, [board, palette])

  return (
    <section className="work-board replay-renderer" aria-label="Объёмная доска">
      <div className="work-board-top">
        <Cuboid size={17} aria-hidden="true" />
        <span>
          {board.isCheckmate()
            ? 'Мат'
            : board.isGameOver()
              ? 'Партия завершена'
              : board.turn() === 'w'
                ? 'Ход белых'
                : 'Ход чёрных'}
        </span>
        <div className="replay-camera-actions" role="group" aria-label="Камера доски">
          <button
            type="button"
            className="work-link"
            aria-pressed={view === 'top'}
            onClick={() => setView(view === 'top' ? 'perspective' : 'top')}
          >
            {view === 'top' ? 'Под углом' : 'Сверху'}
          </button>
          <button
            type="button"
            className="work-icon"
            title="Сбросить ракурс"
            aria-label="Сбросить ракурс"
            onClick={() => setRevision((n) => n + 1)}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <div className="replay-canvas" data-position={fen}>
        <BoardBoundary>
          <Canvas orthographic camera={{ near: 0.1, far: 50 }} dpr={[1, 1.4]} frameloop="demand" fallback={fallback}>
            <Suspense fallback={null}>
              <Camera view={view} revision={revision} />
              <ambientLight intensity={1.05} />
              <hemisphereLight color="#ffedd2" groundColor="#5b5041" intensity={1.45} />
              <directionalLight position={[5, 10, -3]} color="#f8eace" intensity={1.75} />
              <group rotation={[0, orientation === 'black' ? Math.PI : 0, 0]}>
                <mesh position={[0, -0.16, 0]}>
                  <boxGeometry args={[8.35, 0.34, 8.35]} />
                  <meshStandardMaterial color="#513522" roughness={0.63} metalness={0.12} />
                </mesh>
                {tiles.map(({ piece, square, row, file, paint }) => (
                  <group key={square} position={[file - 3.5, 0, row - 3.5]}>
                    <mesh position={[0, 0.015, 0]}>
                      <boxGeometry args={[1.002, 0.036, 1.002]} />
                      <meshStandardMaterial color={paint} roughness={0.78} />
                    </mesh>
                    {piece && (
                      <group position={[0, 0.04, 0]}>
                        <Piece type={piece.type} white={piece.color === 'w'} />
                      </group>
                    )}
                  </group>
                ))}
              </group>
            </Suspense>
          </Canvas>
        </BoardBoundary>
      </div>
      <p className="work-muted replay-instruction">Поверните доску перетаскиванием, а ходы листайте под доской.</p>
    </section>
  )
}

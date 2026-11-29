import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { ShaderGradient, ShaderGradientCanvas } from '@shadergradient/react'
import { LiquidGlass } from 'liquid-glass-js'
import { Component, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Group, ShaderMaterial, TextureLoader, Vector2, Vector3 } from 'three'
import fragment from './liquid-logo.glsl?raw'

const knightUrl = import.meta.env.BASE_URL + 'studio-knight.svg'
const vertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

class EffectBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function RefractingLens() {
  const background = useRef<HTMLDivElement>(null)
  const anchor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!anchor.current || !background.current) return
    const element = anchor.current
    const rect = element.getBoundingClientRect()
    const glass = new LiquidGlass({
      background: background.current,
      width: rect.width,
      height: rect.height,
      x: rect.left,
      y: rect.top,
      depth: 14,
      radius: rect.height / 2,
      scale: 21,
      chroma: 0.13,
      glow: 0.16,
      edge: 0.66,
      tint: 0.15,
      tintColor: '#559b94',
      draggable: false,
      zIndex: 14,
    })
    const positionLens = () => {
      const next = element.getBoundingClientRect()
      if (next.width !== glass.params.width || next.height !== glass.params.height) {
        glass.set({ width: next.width, height: next.height, radius: next.height / 2 })
      }
      glass.moveTo(next.left, next.top)
    }
    window.addEventListener('scroll', positionLens, { passive: true })
    window.addEventListener('resize', positionLens)
    return () => {
      window.removeEventListener('scroll', positionLens)
      window.removeEventListener('resize', positionLens)
      glass.destroy()
    }
  }, [])

  return (
    <>
      <div className="hero-lens-source" ref={background} />
      <div className="hero-lens-anchor" ref={anchor} />
    </>
  )
}

function KnightStage({ animate, onReady }: { animate: boolean; onReady: () => void }) {
  const texture = useLoader(TextureLoader, knightUrl)
  const knight = useRef<Group>(null)
  const metal = useRef<ShaderMaterial>(null)
  const viewportWidth = useThree((state) => state.viewport.width)
  const uniforms = useMemo(
    () => ({
      u_resolution: { value: new Vector2(512, 512) },
      u_time: { value: 2.1 },
      u_speed: { value: 0.55 },
      u_iterations: { value: 10 },
      u_scale: { value: 0.083 },
      u_dotFactor: { value: 0.25 },
      u_vOffset: { value: 0.32 },
      u_intensityFactor: { value: 0.2 },
      u_expFactor: { value: 0.4 },
      u_colorFactors: { value: new Vector3(0.5, 0.1, 0.9) },
      u_colorShift: { value: 0.25 },
      u_dotMultiplier: { value: 0.35 },
      u_noiseIntensity: { value: 1.15 },
      u_logoTexture: { value: texture },
      u_logoScale: { value: 1.0 },
      u_logoInteractStrength: { value: 0.75 },
    }),
    [texture],
  )

  useFrame(({ clock }) => {
    if (!animate || !knight.current || !metal.current) return
    const time = clock.elapsedTime
    metal.current.uniforms.u_time.value = time + 2.1
    knight.current.position.y = Math.sin(time * 0.95) * 0.12 + 0.4
    knight.current.rotation.y = Math.sin(time * 0.7) * 0.17
  })

  useEffect(onReady, [onReady])

  return (
    <group scale={Math.min(1, viewportWidth / 6.4)}>
      <group position={[0, -0.61, 0]} rotation={[-1.13, 0, -0.15]}>
        <mesh>
          <torusGeometry args={[2.28, 0.012, 6, 96]} />
          <meshBasicMaterial color="#a1ede3" transparent opacity={0.62} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.72, 0.02, 6, 96, Math.PI * 1.65]} />
          <meshBasicMaterial color="#cdff79" transparent opacity={0.78} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.35, 0.009, 5, 76]} />
          <meshBasicMaterial color="#74dbb8" transparent opacity={0.48} />
        </mesh>
      </group>
      <group ref={knight} position={[0, 0.4, 0.25]} rotation={[0.06, 0, 0]}>
        <mesh position={[0.07, -0.05, -0.04]}>
          <planeGeometry args={[4.3, 4.3]} />
          <meshBasicMaterial map={texture} color="#729b8f" transparent alphaTest={0.3} />
        </mesh>
        <mesh>
          <planeGeometry args={[4.3, 4.3]} />
          <shaderMaterial ref={metal} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent />
        </mesh>
      </group>
    </group>
  )
}

export default function HeroEffects() {
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [webgl, setWebgl] = useState(false)
  const [ready, setReady] = useState(false)
  const [motion, setMotion] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setMotion(!reduced.matches)
    reduced.addEventListener('change', update)
    const detection = window.requestAnimationFrame(() => {
      update()
      const probe = document.createElement('canvas').getContext('webgl2')
      setWebgl(!!probe)
      probe?.getExtension('WEBGL_lose_context')?.loseContext()
    })

    const observation = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '40px',
    })
    if (host.current) observation.observe(host.current)
    return () => {
      reduced.removeEventListener('change', update)
      window.cancelAnimationFrame(detection)
      observation.disconnect()
    }
  }, [])

  const onReady = useCallback(() => setReady(true), [])

  return (
    <div ref={host} className="hero-effects" data-ready={visible && ready}>
      {visible && webgl && (
        <>
          <EffectBoundary>
            <div className="hero-shader">
              <ShaderGradientCanvas pixelDensity={0.75} pointerEvents="none" fov={45} powerPreference="low-power">
                <ShaderGradient
                  control="props"
                  type="waterPlane"
                  color1="#112021"
                  color2="#288674"
                  color3="#44563a"
                  cAzimuthAngle={170}
                  cPolarAngle={70}
                  cDistance={4.4}
                  cameraZoom={1.4}
                  positionY={0.9}
                  rotationX={45}
                  animate="off"
                  uTime={2.2}
                  uDensity={1.2}
                  uStrength={2.3}
                  lightType="3d"
                  brightness={1.05}
                  grain="off"
                  enableTransition={false}
                  enableCameraUpdate={false}
                />
              </ShaderGradientCanvas>
            </div>
          </EffectBoundary>
          <EffectBoundary>
            <div className="hero-knight-render">
              <Canvas
                camera={{ position: [0, 0, 7], fov: 45 }}
                dpr={[1, 1.35]}
                gl={{ alpha: true, powerPreference: 'low-power' }}
                frameloop={motion ? 'always' : 'demand'}
              >
                <KnightStage animate={motion} onReady={onReady} />
              </Canvas>
            </div>
          </EffectBoundary>
        </>
      )}
      {visible && (
        <EffectBoundary>
          <RefractingLens />
        </EffectBoundary>
      )}
    </div>
  )
}

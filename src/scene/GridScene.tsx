import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { WALL, WEIGHT, type Grid, type PathFrame } from '../algos/pathfinding'
import { HOT, ramp } from '../ui/colors'
import { Stage } from './Stage'

export type View = 'tilted' | 'top'

interface Props {
  grid: Grid
  version: number
  frame: React.RefObject<PathFrame | null>
  tick: number
  view: View
  onPaintStart: (cell: number) => void
  onPaintMove: (cell: number) => void
  onPaintEnd: () => void
}

const C_EMPTY = new THREE.Color('#1b1640')
const C_WALL = new THREE.Color('#4a3d9e')
const C_WEIGHT = new THREE.Color('#ff9f43')
const C_FRONTIER = new THREE.Color('#ffffff')

function Cells({ grid, version, frame, tick, onPaintStart, onPaintMove, onPaintEnd }: Omit<Props, 'view'>) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const N = grid.cols * grid.rows
  const h = useRef(new Float32Array(N))
  const pop = useRef(new Float32Array(N))
  const seen = useRef(new Uint8Array(N))
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])
  const target = useMemo(() => new THREE.Color(), [])
  const colors = useRef<Float32Array>(new Float32Array(N * 3))

  useEffect(() => {
    h.current = new Float32Array(N).fill(0.12)
    pop.current = new Float32Array(N)
    seen.current = new Uint8Array(N)
    colors.current = new Float32Array(N * 3)
  }, [N])

  // Raycasting on an InstancedMesh is pre-filtered by its bounding sphere,
  // which three.js computes once from the initial (all-at-origin) matrices.
  // Give it a sphere that covers the whole board so every cell can be clicked.
  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const r = Math.hypot(grid.cols, grid.rows) / 2 + 2
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), r)
    m.boundingBox = new THREE.Box3(
      new THREE.Vector3(-grid.cols / 2 - 1, -1, -grid.rows / 2 - 1),
      new THREE.Vector3(grid.cols / 2 + 1, 3, grid.rows / 2 + 1),
    )
  }, [grid.cols, grid.rows, N])


  // New search: clear the pop-in markers.
  useEffect(() => {
    if (!frame.current) seen.current.fill(0)
  }, [tick, version, frame])

  const pathSet = useRef(new Set<number>())
  useEffect(() => {
    pathSet.current = new Set(frame.current?.path ?? [])
  }, [tick, frame])

  useFrame((_, dt) => {
    const m = mesh.current
    if (!m) return
    const f = frame.current
    const ox = -(grid.cols - 1) / 2
    const oz = -(grid.rows - 1) / 2
    const total = Math.max(1, f?.visitedCount ?? 1)
    const k = Math.min(1, dt * 14)
    for (let i = 0; i < N; i++) {
      const cell = grid.cells[i]
      let th = 0.12
      if (cell === WALL) { th = 0.8; target.copy(C_WALL) }
      else if (pathSet.current.has(i)) { th = 0.5; target.copy(HOT.path).multiplyScalar(2.8) }
      else if (f && f.current === i) { th = 0.5; target.copy(C_FRONTIER).multiplyScalar(2.5) }
      else if (f && f.order[i] >= 0) {
        th = 0.24
        ramp(f.order[i] / total, target).multiplyScalar(1.35)
        if (!seen.current[i]) { seen.current[i] = 1; pop.current[i] = 1 }
      } else if (f && f.frontier.has(i)) { th = 0.28; target.copy(C_FRONTIER).multiplyScalar(0.9) }
      else if (cell === WEIGHT) { th = 0.5; target.copy(C_WEIGHT) }
      else target.copy(C_EMPTY)
      if (cell === WEIGHT && f && f.order[i] >= 0 && !pathSet.current.has(i)) { th = 0.5; target.lerp(C_WEIGHT, 0.5) }

      pop.current[i] = Math.max(0, pop.current[i] - dt * 2.8)
      h.current[i] += (th - h.current[i]) * k
      const height = h.current[i] + Math.sin(pop.current[i] * Math.PI) * 0.55
      dummy.position.set(ox + (i % grid.cols), height / 2, oz + Math.floor(i / grid.cols))
      dummy.scale.set(0.9, height, 0.9)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)

      const c = colors.current
      col.setRGB(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]).lerp(target, Math.min(1, dt * 10))
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b
      m.setColorAt(i, col)
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  const cellOf = (e: ThreeEvent<PointerEvent>) => (e.instanceId != null ? e.instanceId : -1)

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, N]}
      key={N}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        onPaintStart(cellOf(e))
      }}
      onPointerMove={(e) => {
        if (e.buttons !== 1) return
        e.stopPropagation()
        onPaintMove(cellOf(e))
      }}
      onPointerUp={onPaintEnd}
    >
      <boxGeometry />
      <meshStandardMaterial roughness={0.55} metalness={0.15} toneMapped={false} />
    </instancedMesh>
  )
}

function Marker({ grid, cell, kind, onGrab }: { grid: Grid; cell: number; kind: 'start' | 'end'; onGrab: () => void }) {
  const ref = useRef<THREE.Group>(null)
  const x = -(grid.cols - 1) / 2 + (cell % grid.cols)
  const z = -(grid.rows - 1) / 2 + Math.floor(cell / grid.cols)
  useFrame((s, dt) => {
    if (!ref.current) return
    ref.current.position.x += (x - ref.current.position.x) * Math.min(1, dt * 16)
    ref.current.position.z += (z - ref.current.position.z) * Math.min(1, dt * 16)
    ref.current.position.y = 0.9 + Math.sin(s.clock.elapsedTime * 2 + (kind === 'end' ? 1.5 : 0)) * 0.12
    ref.current.rotation.y += dt * 1.2
  })
  const c = (kind === 'start' ? HOT.start : HOT.end).clone().multiplyScalar(2.4)
  return (
    <group ref={ref} position={[x, 0.9, z]} onPointerDown={(e) => { if (e.button === 0) { e.stopPropagation(); onGrab() } }}>
      <mesh>
        {kind === 'start' ? <cylinderGeometry args={[0.32, 0.32, 0.5, 24]} /> : <octahedronGeometry args={[0.42]} />}
        <meshBasicMaterial color={c} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]}>
        <ringGeometry args={[0.42, 0.5, 32]} />
        <meshBasicMaterial color={c} toneMapped={false} transparent opacity={0.8} />
      </mesh>
    </group>
  )
}

function CameraView({ view, grid }: { view: View; grid: Grid }) {
  const { camera, size } = useThree()
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null
  const goal = useRef<THREE.Vector3 | null>(null)
  useEffect(() => {
    // Distance that fits the whole board in view for this canvas shape.
    const tanV = Math.tan(THREE.MathUtils.degToRad(20))
    const aspect = size.width / Math.max(1, size.height)
    const fitW = (grid.cols / 2 + 1) / (tanV * aspect)
    const fitH = (grid.rows / 2 + 1.5) / tanV
    const d = Math.max(fitW, fitH) * (view === 'top' ? 1.02 : 1.08)
    goal.current = view === 'top' ? new THREE.Vector3(0, d, 0.01) : new THREE.Vector3(0, d * 0.8, d * 0.6)
  }, [view, grid.cols, grid.rows, size.width, size.height])
  useFrame((_, dt) => {
    if (!goal.current) return
    camera.position.lerp(goal.current, Math.min(1, dt * 4))
    controls?.target.set(0, 0, 0)
    controls?.update()
    if (camera.position.distanceTo(goal.current) < 0.02) goal.current = null
  })
  return null
}

export function GridScene(p: Props) {
  const grabbed = useRef<'start' | 'end' | null>(null)
  return (
    <Stage camera={{ position: [0, 30, 26], fov: 40 }}>
      <Cells
        grid={p.grid}
        version={p.version}
        frame={p.frame}
        tick={p.tick}
        onPaintStart={(c) => p.onPaintStart(c)}
        onPaintMove={p.onPaintMove}
        onPaintEnd={() => { grabbed.current = null; p.onPaintEnd() }}
      />
      <Marker grid={p.grid} cell={p.grid.start} kind="start" onGrab={() => p.onPaintStart(p.grid.start)} />
      <Marker grid={p.grid} cell={p.grid.end} kind="end" onGrab={() => p.onPaintStart(p.grid.end)} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[p.grid.cols + 1.2, p.grid.rows + 1.2]} />
        <meshStandardMaterial color="#120e2c" />
      </mesh>
      <CameraView view={p.view} grid={p.grid} />
      <OrbitControls
        makeDefault
        enablePan={false}
        mouseButtons={{ LEFT: undefined as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
        touches={{ ONE: undefined as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }}
        maxPolarAngle={1.25}
        minDistance={10}
        maxDistance={140}
      />
    </Stage>
  )
}

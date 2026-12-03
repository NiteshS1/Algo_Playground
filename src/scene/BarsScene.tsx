import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { SortFrame } from '../algos/sorting'
import { HOT, ramp } from '../ui/colors'
import { Stage } from './Stage'

const WIDTH = 16
const HEIGHT = 7

interface Props {
  data: number[]
  frame: React.RefObject<SortFrame | null>
  tick: number
}

function Bars({ data, frame, tick }: Props) {
  const n = data.length
  const bars = useRef<THREE.InstancedMesh>(null)
  const mirror = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const color = useMemo(() => new THREE.Color(), [])
  const max = useMemo(() => Math.max(...data), [data])
  // Smoothed heights so swaps glide instead of snapping.
  const heights = useRef<Float32Array>(new Float32Array(0))
  const flash = useRef<Float32Array>(new Float32Array(0))

  useEffect(() => {
    heights.current = Float32Array.from(data, (v) => v / max)
    flash.current = new Float32Array(n)
  }, [data, max, n])

  useEffect(() => {
    const f = frame.current
    if (!f) return
    const mark = (i: number, v: number) => { if (i >= 0 && i < n) flash.current[i] = Math.max(flash.current[i], v) }
    if (f.compare) { mark(f.compare[0], 1); mark(f.compare[1], 1) }
    if (f.swap) { mark(f.swap[0], 2); mark(f.swap[1], 2) }
  }, [tick, frame, n])

  useFrame((_, dt) => {
    const f = frame.current
    const arr = f?.arr ?? data
    const gap = n > 100 ? 0.02 : 0.08
    const bw = WIDTH / n
    const k = Math.min(1, dt * 18)
    for (let i = 0; i < n; i++) {
      const target = arr[i] / max
      heights.current[i] += (target - heights.current[i]) * k
      flash.current[i] = Math.max(0, flash.current[i] - dt * 6)
      const h = Math.max(0.02, heights.current[i] * HEIGHT)
      dummy.position.set(-WIDTH / 2 + bw * (i + 0.5), h / 2, 0)
      dummy.scale.set(bw * (1 - gap * 2) , h, Math.min(0.9, bw * 3))
      dummy.updateMatrix()
      bars.current!.setMatrixAt(i, dummy.matrix)
      mirror.current!.setMatrixAt(i, dummy.matrix)

      ramp(target, color)
      const fl = flash.current[i]
      if (f?.sorted.has(i)) color.lerp(HOT.swap, 0.18)
      if (f?.pivot === i) color.copy(HOT.pivot).multiplyScalar(1.6)
      if (fl > 0) color.lerp(fl > 1 ? HOT.swap : HOT.compare, Math.min(1, fl)).multiplyScalar(1 + Math.min(1, fl) * 1.6)
      bars.current!.setColorAt(i, color)
      mirror.current!.setColorAt(i, color)
    }
    for (const m of [bars.current!, mirror.current!]) {
      m.count = n
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  })

  return (
    <group position={[0, -2.6, 0]}>
      <instancedMesh ref={bars} args={[undefined, undefined, Math.max(1, n)]} key={`b${n}`}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.35} metalness={0.1} toneMapped={false} />
      </instancedMesh>
      {/* faux reflection */}
      <group scale={[1, -1, 1]}>
        <instancedMesh ref={mirror} args={[undefined, undefined, Math.max(1, n)]} key={`m${n}`}>
          <boxGeometry />
          <meshBasicMaterial transparent opacity={0.12} depthWrite={false} />
        </instancedMesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <planeGeometry args={[60, 30]} />
        <meshBasicMaterial color="#08061a" transparent opacity={0.72} />
      </mesh>
      <gridHelper args={[60, 60, '#2a2160', '#171236']} position={[0, 0.002, 0]} />
    </group>
  )
}

function Fit() {
  const { camera, size } = useThree()
  useEffect(() => {
    const tanV = Math.tan(THREE.MathUtils.degToRad(22.5))
    const aspect = size.width / Math.max(1, size.height)
    const d = Math.max(13, (WIDTH / 2 + 1.2) / (tanV * aspect), (HEIGHT / 2 + 1.5) / tanV)
    camera.position.setLength(d)
  }, [camera, size.width, size.height])
  return null
}

export function BarsScene(p: Props) {
  return (
    <Stage camera={{ position: [0, 3.2, 15], fov: 45 }}>
      <Bars {...p} />
      <Fit />
      <OrbitControls enablePan={false} minDistance={8} maxDistance={60} minPolarAngle={0.6} maxPolarAngle={Math.PI / 2 - 0.02} minAzimuthAngle={-0.9} maxAzimuthAngle={0.9} target={[0, 0.2, 0]} />
    </Stage>
  )
}

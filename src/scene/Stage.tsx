import type { ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'

/** Shared 3D canvas: fog, lights and a soft bloom so highlights glow. */
export function Stage({ children, camera }: { children: ReactNode; camera: { position: [number, number, number]; fov: number } }) {
  return (
    <Canvas className="stage3d" camera={camera} dpr={[1, 2]} gl={{ antialias: true }}>
      <color attach="background" args={['#08061a']} />
      <fog attach="fog" args={['#08061a', 30, 130]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 14, 8]} intensity={1.4} />
      <directionalLight position={[-8, 6, -6]} intensity={0.35} color="#7b5cff" />
      {children}
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.55} />
        <Vignette offset={0.3} darkness={0.7} />
      </EffectComposer>
    </Canvas>
  )
}

import React, { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Center, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { TransportMode } from '../../types/safety';
import { WebGLErrorBoundary } from '../WebGLErrorBoundary';

const MODEL_PATHS: Record<TransportMode, string> = {
  autopilot: './models/autopilot.glb',
  manual: './models/manual.glb',
  chauffeur: './models/chauffeur.glb',
};

useGLTF.preload(MODEL_PATHS.autopilot);
useGLTF.preload(MODEL_PATHS.manual);
useGLTF.preload(MODEL_PATHS.chauffeur);

interface LoadedCarProps {
  url: string;
  hovered: boolean;
}

const LoadedCar: React.FC<LoadedCarProps> = ({ url, hovered }) => {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);

  const clonedScene = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * (hovered ? 0.95 : 0.42);
    }
  });

  return (
    <group ref={groupRef} rotation={[0, Math.PI * 0.25, 0]}>
      <Center>
        <primitive object={clonedScene} scale={1.15} />
      </Center>
    </group>
  );
};

interface CarModel3DProps {
  type: TransportMode;
}

export const CarModel3D: React.FC<CarModel3DProps> = ({ type }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="car-stage-compact"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <WebGLErrorBoundary fallbackLabel="Modelo 3D">
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [2.8, 1.85, 3.1], fov: 34 }}
          gl={{ antialias: true, alpha: true }}
        >
          <ambientLight intensity={0.85} />
          <hemisphereLight args={['#FFFFFF', '#DCE2EC', 0.7]} />
          <directionalLight position={[4, 6, 4]} intensity={1.35} castShadow />
          <directionalLight position={[-4, 3, -3]} intensity={0.5} color="#E2E8F0" />
          <Suspense fallback={null}>
            <LoadedCar url={MODEL_PATHS[type]} hovered={hovered} />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};

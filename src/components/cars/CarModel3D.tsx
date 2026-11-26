import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Center, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { TransportMode } from '../../types/safety';
import { WebGLErrorBoundary } from '../WebGLErrorBoundary';

const MODEL_PATHS: Record<TransportMode, string> = {
  autopilot: './models/autopilot.glb',
  manual: './models/manual.glb',
};

const DEPLOY_DURATION_SEC = 0.62;
const RETRACT_DURATION_SEC = 0.28;
const BASE_Y_ROTATION = Math.PI * 0.25;
const DEPLOY_SWEEP_ANGLE = Math.PI * 0.72;

useGLTF.preload(MODEL_PATHS.autopilot);
useGLTF.preload(MODEL_PATHS.manual);

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface LoadedCarProps {
  url: string;
  hovered: boolean;
  isExiting: boolean;
}

const LoadedCar: React.FC<LoadedCarProps> = ({ url, hovered, isExiting }) => {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);

  const deployProgressRef = useRef(reducedMotion ? 1 : 0);
  const retractProgressRef = useRef(0);
  const spinAngleRef = useRef(BASE_Y_ROTATION);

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

  useEffect(() => {
    deployProgressRef.current = reducedMotion ? 1 : 0;
    retractProgressRef.current = 0;
    spinAngleRef.current = BASE_Y_ROTATION;
  }, [url, reducedMotion]);

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    if (!group) return;

    const delta = Math.min(rawDelta, 0.05);
    spinAngleRef.current += delta * (hovered ? 0.95 : 0.42);

    if (reducedMotion) {
      group.scale.setScalar(1);
      group.position.y = 0;
      group.rotation.set(0, spinAngleRef.current, 0);
      return;
    }

    if (isExiting) {
      retractProgressRef.current = Math.min(
        1,
        retractProgressRef.current + delta / RETRACT_DURATION_SEC
      );
      const r = easeInCubic(retractProgressRef.current);
      const scale = THREE.MathUtils.lerp(1, 0.35, r);
      const y = THREE.MathUtils.lerp(0, -0.45, r);
      const rotX = THREE.MathUtils.lerp(0, -0.12, r);
      const rotY = spinAngleRef.current + r * Math.PI * 0.35;

      group.scale.setScalar(Math.max(0.001, scale));
      group.position.y = y;
      group.rotation.set(rotX, rotY, 0);
      return;
    }

    retractProgressRef.current = 0;
    if (deployProgressRef.current < 1) {
      deployProgressRef.current = Math.min(
        1,
        deployProgressRef.current + delta / DEPLOY_DURATION_SEC
      );
    }

    const p = deployProgressRef.current;
    const scale = 0.25 + 0.75 * easeOutBack(p);
    const easedMove = easeOutCubic(p);
    const y = (1 - easedMove) * -0.52;
    const rotX = (1 - easedMove) * 0.16;
    const rotY = spinAngleRef.current - (1 - easedMove) * DEPLOY_SWEEP_ANGLE;

    group.scale.setScalar(Math.max(0.001, scale));
    group.position.y = y;
    group.rotation.set(rotX, rotY, 0);
  });

  return (
    <group
      ref={groupRef}
      scale={reducedMotion ? 1 : 0.25}
      position={[0, reducedMotion ? 0 : -0.52, 0]}
      rotation={[
        reducedMotion ? 0 : 0.16,
        BASE_Y_ROTATION - (reducedMotion ? 0 : DEPLOY_SWEEP_ANGLE),
        0,
      ]}
    >
      <Center>
        <primitive object={clonedScene} scale={1.15} />
      </Center>
    </group>
  );
};

interface CarModel3DProps {
  type: TransportMode;
  isExiting?: boolean;
}

export const CarModel3D: React.FC<CarModel3DProps> = ({ type, isExiting = false }) => {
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
            <LoadedCar url={MODEL_PATHS[type]} hovered={hovered} isExiting={isExiting} />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};

import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bounds, useGLTF } from '@react-three/drei';
import { WebGLErrorBoundary } from '../WebGLErrorBoundary';

function TaxiModel() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/chauffeur.glb`);
  return <primitive object={scene} />;
}

export default function PresentationTaxi() {
  return (
    <WebGLErrorBoundary fallbackLabel="Taxi 3D">
      <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [4, 2.1, 5], fov: 30 }}>
        <ambientLight intensity={1.25} />
        <directionalLight position={[3, 5, 4]} intensity={2.6} />
        <directionalLight position={[-3, 2, -4]} intensity={1.4} color="#ffe2a0" />
        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.12}><TaxiModel /></Bounds>
        </Suspense>
      </Canvas>
    </WebGLErrorBoundary>
  );
}

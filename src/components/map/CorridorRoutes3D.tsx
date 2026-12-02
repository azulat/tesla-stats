import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HIGHWAY_CORRIDORS } from '../../data/corridors';
import type { TransportMode } from '../../types/safety';
import { projectLonLat } from '../../utils/mapProjection';
import { MODE_ACCENTS } from '../../utils/palette';

interface CorridorRoutes3DProps {
  visible: boolean;
  mode: TransportMode;
  maxStateHeight: number;
  selectedCorridorId?: string | null;
  onSelectCorridor?: (corridorId: string) => void;
}

const PULSES_PER_CORRIDOR = 4;

export const CorridorRoutes3D: React.FC<CorridorRoutes3DProps> = ({
  visible,
  mode,
  maxStateHeight,
  selectedCorridorId,
  onSelectCorridor,
}) => {
  const [hoveredCorridorId, setHoveredCorridorId] = useState<string | null>(null);
  const pulseMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const elevation = Math.max(0.32, Math.min(1.05, maxStateHeight * 0.72));

  const curves = useMemo(() => {
    return HIGHWAY_CORRIDORS.map((corridor) => {
      const pts: THREE.Vector3[] = [];
      for (const [lon, lat] of corridor.coords) {
        const p = projectLonLat(lon, lat);
        if (p) {
          pts.push(new THREE.Vector3(p[0], elevation, p[1]));
        }
      }
      if (pts.length < 2) return null;
      const curve = new THREE.CatmullRomCurve3(pts);
      const geometry = new THREE.TubeGeometry(curve, 52, 0.021, 6, false);
      return { id: corridor.id, curve, geometry };
    }).filter((c): c is { id: string; curve: THREE.CatmullRomCurve3; geometry: THREE.TubeGeometry } => c !== null);
  }, [elevation]);

  const accent = MODE_ACCENTS[mode];
  const totalPulses = curves.length * PULSES_PER_CORRIDOR;

  useFrame(({ clock }) => {
    if (!visible || !pulseMeshRef.current) return;
    const tBase = clock.getElapsedTime() * 0.085;
    let idx = 0;
    for (let c = 0; c < curves.length; c++) {
      const { curve } = curves[c];
      for (let p = 0; p < PULSES_PER_CORRIDOR; p++) {
        const u = (tBase + c * 0.13 + p / PULSES_PER_CORRIDOR) % 1;
        const pos = curve.getPointAt(u);
        dummy.position.copy(pos);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        pulseMeshRef.current.setMatrixAt(idx++, dummy.matrix);
      }
    }
    pulseMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!visible) return null;

  return (
    <group>
      {curves.map((item) => {
        const isHighlighted =
          selectedCorridorId === item.id || hoveredCorridorId === item.id;
        return (
          <mesh
            key={item.id}
            geometry={item.geometry}
            onClick={(e) => {
              e.stopPropagation();
              onSelectCorridor?.(item.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredCorridorId(item.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredCorridorId(null);
              document.body.style.cursor = 'auto';
            }}
          >
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={isHighlighted ? 0.55 : 0.14}
              transparent
              opacity={isHighlighted ? 0.85 : 0.5}
              roughness={0.4}
            />
          </mesh>
        );
      })}
      <instancedMesh
        ref={pulseMeshRef}
        args={[undefined, undefined, totalPulses]}
        raycast={() => null}
      >
        <sphereGeometry args={[0.042, 10, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.55} />
      </instancedMesh>
    </group>
  );
};

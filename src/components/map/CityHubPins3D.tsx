import React, { useMemo, useState } from 'react';
import type { CityHub } from '../../types/safety';
import { projectLonLat } from '../../utils/mapProjection';
import { FATALITY_COLOR, MODE_ACCENTS } from '../../utils/palette';

interface CityHubPins3DProps {
  hubs: CityHub[];
  stateHeights: Record<string, number>;
  selectedHubId: string | null;
  onSelectHub: (hub: CityHub) => void;
}

export const CityHubPins3D: React.FC<CityHubPins3DProps> = ({
  hubs,
  stateHeights,
  selectedHubId,
  onSelectHub,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const projectedHubs = useMemo(
    () =>
      hubs
        .filter((hub) => hub.kind !== 'taxi_tlc')
        .map((hub) => {
          const p = projectLonLat(hub.lon, hub.lat);
          return p ? { hub, wx: p[0], wz: p[1] } : null;
        })
        .filter((x): x is { hub: CityHub; wx: number; wz: number } => x !== null),
    [hubs]
  );

  return (
    <group>
      {projectedHubs.map(({ hub, wx, wz }) => {
        const y = (stateHeights[hub.state] ?? 0.16) + 0.06;
        const isSelected = selectedHubId === hub.id;
        const isHovered = hoveredId === hub.id;
        const isCaseStudy = hub.kind === 'case_study';
        const color = isCaseStudy ? FATALITY_COLOR : MODE_ACCENTS.autopilot;
        const scale = isSelected ? 1.45 : isHovered ? 1.25 : 1;

        return (
          <group
            key={hub.id}
            position={[wx, y, wz]}
            scale={[scale, scale, scale]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectHub(hub);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(hub.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredId(null);
              document.body.style.cursor = 'auto';
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
              <ringGeometry args={[0.075, 0.115, 24]} />
              <meshBasicMaterial color={color} transparent opacity={0.85} />
            </mesh>
            {isCaseStudy && (
              <>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, 0]}>
                  <ringGeometry args={[0.135, 0.165, 24]} />
                  <meshBasicMaterial color={color} transparent opacity={0.5} />
                </mesh>
                <mesh position={[0, 0.11, 0]}>
                  <cylinderGeometry args={[0.012, 0.012, 0.22, 8]} />
                  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} />
                </mesh>
              </>
            )}
            <mesh position={[0, isCaseStudy ? 0.22 : 0.06, 0]} castShadow>
              <sphereGeometry args={[isCaseStudy ? 0.065 : 0.055, 16, 16]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={isSelected ? 0.9 : isCaseStudy ? 0.55 : 0.35}
                roughness={0.25}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

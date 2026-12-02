import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  IncidentPoint,
  MetricKey,
  PeriodId,
  SystemFilter,
  TransportMode,
} from '../../types/safety';
import { projectLonLat } from '../../utils/mapProjection';
import { FATALITY_COLOR, MODE_ACCENTS } from '../../utils/palette';

interface IncidentPoints3DProps {
  points: IncidentPoint[];
  stateHeights: Record<string, number>;
  visible: boolean;
  metric: MetricKey;
  mode: TransportMode;
  selectedState: string | null;
  systemFilter: SystemFilter;
  period: PeriodId;
}

function matchesPointFilters(
  pt: IncidentPoint,
  systemFilter: SystemFilter,
  period: PeriodId
): boolean {
  if (systemFilter !== 'all' && pt.system !== systemFilter) return false;
  if (period === '2019') return false;
  const match = pt.date.match(/\b(\d{4})\b/);
  const yr = match ? Number(match[1]) : NaN;
  if (period === '2021') return yr === 2021;
  if (period === '2023-2026') {
    return Number.isFinite(yr) && yr >= 2023;
  }
  return true;
}

export const IncidentPoints3D: React.FC<IncidentPoints3DProps> = ({
  points,
  stateHeights,
  visible,
  metric,
  mode,
  selectedState,
  systemFilter,
  period,
}) => {
  const nonFatalRef = useRef<THREE.InstancedMesh>(null);
  const fatalRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const { nonFatal, fatal } = useMemo(() => {
    const nf: Array<IncidentPoint & { wx: number; wz: number }> = [];
    const ft: Array<IncidentPoint & { wx: number; wz: number }> = [];
    for (const pt of points) {
      const proj = projectLonLat(pt.lon, pt.lat);
      if (!proj) continue;
      const enriched = { ...pt, wx: proj[0], wz: proj[1] };
      if (pt.severity === 'fatality') {
        ft.push(enriched);
      } else {
        nf.push(enriched);
      }
    }
    return { nonFatal: nf, fatal: ft };
  }, [points]);

  useEffect(() => {
    if (!visible) return;
    if (nonFatalRef.current) {
      nonFatal.forEach((pt, i) => {
        const stH = stateHeights[pt.state] ?? 0.16;
        const inState = !selectedState || pt.state === selectedState;
        const inFilter = matchesPointFilters(pt, systemFilter, period);
        const s = inState && inFilter ? (metric === 'fatalities' ? 0.35 : 1) : 0.001;
        dummy.position.set(pt.wx, stH + 0.025, pt.wz);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        nonFatalRef.current!.setMatrixAt(i, dummy.matrix);
      });
      nonFatalRef.current.instanceMatrix.needsUpdate = true;
    }

    if (fatalRef.current) {
      fatal.forEach((pt, i) => {
        const stH = stateHeights[pt.state] ?? 0.16;
        const active = !selectedState || pt.state === selectedState;
        const inFilter = matchesPointFilters(pt, systemFilter, period);
        const heightScale = inFilter ? (metric === 'fatalities' ? 1.35 : 0.72) : 0.001;
        const radiusScale = inFilter
          ? active
            ? metric === 'fatalities'
              ? 1.2
              : 0.85
            : 0.25
          : 0.001;
        const beaconH = 0.28 * heightScale;
        dummy.position.set(pt.wx, stH + beaconH * 0.5 + 0.015, pt.wz);
        dummy.scale.set(radiusScale, heightScale, radiusScale);
        dummy.updateMatrix();
        fatalRef.current!.setMatrixAt(i, dummy.matrix);
      });
      fatalRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [visible, nonFatal, fatal, stateHeights, metric, selectedState, systemFilter, period, dummy]);

  useFrame(({ clock }) => {
    if (!visible || !fatalRef.current || metric !== 'fatalities') return;
    const pulse = 1 + Math.sin(clock.getElapsedTime() * 3.2) * 0.08;
    fatal.forEach((pt, i) => {
      const stH = stateHeights[pt.state] ?? 0.16;
      const active = !selectedState || pt.state === selectedState;
      const inFilter = matchesPointFilters(pt, systemFilter, period);
      const hScale = inFilter ? 1.35 * pulse : 0.001;
      const rScale = inFilter ? (active ? 1.2 : 0.25) : 0.001;
      dummy.position.set(pt.wx, stH + 0.28 * hScale * 0.5 + 0.015, pt.wz);
      dummy.scale.set(rScale, hScale, rScale);
      dummy.updateMatrix();
      fatalRef.current!.setMatrixAt(i, dummy.matrix);
    });
    fatalRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!visible) return null;

  const dotColor = MODE_ACCENTS[mode];

  return (
    <group>
      <instancedMesh
        ref={nonFatalRef}
        args={[undefined, undefined, Math.max(1, nonFatal.length)]}
        raycast={() => null}
      >
        <cylinderGeometry args={[0.032, 0.032, 0.04, 8]} />
        <meshStandardMaterial
          color={dotColor}
          emissive={dotColor}
          emissiveIntensity={0.12}
          transparent
          opacity={metric === 'fatalities' ? 0.22 : 0.76}
        />
      </instancedMesh>

      <instancedMesh
        ref={fatalRef}
        args={[undefined, undefined, Math.max(1, fatal.length)]}
        castShadow
        raycast={() => null}
      >
        <cylinderGeometry args={[0.018, 0.038, 0.28, 10]} />
        <meshStandardMaterial
          color={FATALITY_COLOR}
          emissive={FATALITY_COLOR}
          emissiveIntensity={metric === 'fatalities' ? 0.65 : 0.3}
          roughness={0.3}
        />
      </instancedMesh>
    </group>
  );
};

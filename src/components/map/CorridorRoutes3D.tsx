import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HIGHWAY_CORRIDORS } from '../../data/corridors';
import type { TransportMode } from '../../types/safety';
import { projectLonLat } from '../../utils/mapProjection';
import { MODE_ACCENTS } from '../../utils/palette';
import type { StatePolygon2D } from './USMap3D';

interface CorridorRoutes3DProps {
  visible: boolean;
  mode: TransportMode;
  stateHeights: Record<string, number>;
  statePolygons: StatePolygon2D[];
  selectedCorridorId?: string | null;
  onSelectCorridor?: (corridorId: string) => void;
}

interface CorridorData {
  id: string;
  tubularSegments: number;
  samplePts: THREE.Vector3[];
  sampleStates: string[][];
  geometry: THREE.TubeGeometry;
  basePositions: Float32Array;
  currentY: Float32Array;
  targetY: Float32Array;
  rawY: Float32Array;
  bufA: Float32Array;
  bufB: Float32Array;
  dirty: boolean;
}

const PULSES_PER_CORRIDOR = 4;
const TUBE_RADIUS = 0.021;
const RADIAL_SEGMENTS = 6;
const SAMPLE_STEP = 0.07;
const MIN_SEGMENTS = 48;
const MAX_SEGMENTS = 180;
const BEVEL_SCALE = 1.016;
const ROUTE_CLEARANCE = 0.055;
const PROBE_EPS = 0.04;
const DILATION_RADIUS = 6;
const SMOOTH_RADIUS = 2;
const SMOOTH_PASSES = 3;

const PROBE_OFFSETS: readonly [number, number][] = [
  [0, 0],
  [PROBE_EPS, 0],
  [-PROBE_EPS, 0],
  [0, PROBE_EPS],
  [0, -PROBE_EPS],
];

function pointInRing2D(px: number, pz: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const zi = ring[i][1];
    const xj = ring[j][0];
    const zj = ring[j][1];
    const intersects =
      zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function findStatesAtPoint(
  wx: number,
  wz: number,
  statePolygons: StatePolygon2D[]
): string[] {
  const matched: string[] = [];
  for (const poly of statePolygons) {
    let hit = false;
    for (const [ox, oz] of PROBE_OFFSETS) {
      const px = wx + ox;
      const pz = wz + oz;
      if (px < poly.minX || px > poly.maxX || pz < poly.minZ || pz > poly.maxZ) {
        continue;
      }
      for (const ring of poly.rings) {
        if (pointInRing2D(px, pz, ring)) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    if (hit) {
      matched.push(poly.code);
    }
  }
  return matched;
}

function computeTargetHeights(
  item: CorridorData,
  stateHeights: Record<string, number>
): void {
  const { sampleStates, rawY, targetY, bufA, bufB } = item;
  const count = sampleStates.length;

  for (let i = 0; i < count; i++) {
    const codes = sampleStates[i];
    let maxH = 0.14;
    if (codes.length > 0) {
      maxH = 0;
      for (let k = 0; k < codes.length; k++) {
        const h = stateHeights[codes[k]] ?? 0.14;
        if (h > maxH) maxH = h;
      }
    }
    rawY[i] = maxH * BEVEL_SCALE + ROUTE_CLEARANCE;
  }

  for (let i = 0; i < count; i++) {
    const lo = Math.max(0, i - DILATION_RADIUS);
    const hi = Math.min(count - 1, i + DILATION_RADIUS);
    let m = rawY[lo];
    for (let j = lo + 1; j <= hi; j++) {
      if (rawY[j] > m) m = rawY[j];
    }
    bufB[i] = m;
  }

  let src = bufB;
  let dst = bufA;
  const windowSize = SMOOTH_RADIUS * 2 + 1;
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    for (let i = 0; i < count; i++) {
      let sum = 0;
      for (let d = -SMOOTH_RADIUS; d <= SMOOTH_RADIUS; d++) {
        const idx = i + d;
        const clamped = idx < 0 ? 0 : idx >= count ? count - 1 : idx;
        sum += src[clamped];
      }
      dst[i] = sum / windowSize;
    }
    const tmp = src;
    src = dst;
    dst = tmp;
  }

  for (let i = 0; i < count; i++) {
    targetY[i] = src[i] > rawY[i] ? src[i] : rawY[i];
  }
  item.dirty = true;
}

function applyHeightsToGeometry(item: CorridorData): void {
  const posAttr = item.geometry.attributes.position as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  const ringStride = RADIAL_SEGMENTS + 1;

  for (let i = 0; i <= item.tubularSegments; i++) {
    const y = item.currentY[i];
    const baseIdx = i * ringStride;
    for (let j = 0; j < ringStride; j++) {
      const vIdx = baseIdx + j;
      posArr[vIdx * 3 + 1] = item.basePositions[vIdx * 3 + 1] + y;
    }
  }

  posAttr.needsUpdate = true;
  item.geometry.computeVertexNormals();
  item.geometry.computeBoundingSphere();
}

export const CorridorRoutes3D: React.FC<CorridorRoutes3DProps> = ({
  visible,
  mode,
  stateHeights,
  statePolygons,
  selectedCorridorId,
  onSelectCorridor,
}) => {
  const [hoveredCorridorId, setHoveredCorridorId] = useState<string | null>(null);
  const pulseMeshRef = useRef<THREE.InstancedMesh>(null);
  const initializedDataRef = useRef<CorridorData[] | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const corridorsData = useMemo<CorridorData[]>(() => {
    const initialY = 0.15 * BEVEL_SCALE + ROUTE_CLEARANCE;
    const result: CorridorData[] = [];
    for (const corridor of HIGHWAY_CORRIDORS) {
      const pts: THREE.Vector3[] = [];
      for (const [lon, lat] of corridor.coords) {
        const p = projectLonLat(lon, lat);
        if (p) {
          pts.push(new THREE.Vector3(p[0], 0, p[1]));
        }
      }
      if (pts.length < 2) continue;

      const flatCurve = new THREE.CatmullRomCurve3(pts);
      const tubularSegments = Math.max(
        MIN_SEGMENTS,
        Math.min(MAX_SEGMENTS, Math.round(flatCurve.getLength() / SAMPLE_STEP))
      );
      const samplePts = flatCurve.getSpacedPoints(tubularSegments);
      const sampleCount = tubularSegments + 1;

      const sampleStates: string[][] = new Array(sampleCount);
      for (let i = 0; i < sampleCount; i++) {
        sampleStates[i] = findStatesAtPoint(
          samplePts[i].x,
          samplePts[i].z,
          statePolygons
        );
      }

      // Gap-fill samples over water/bays using nearest previous and next land samples
      const prevIdx = new Int32Array(sampleCount).fill(-1);
      let lastNonEmpty = -1;
      for (let i = 0; i < sampleCount; i++) {
        if (sampleStates[i].length > 0) lastNonEmpty = i;
        prevIdx[i] = lastNonEmpty;
      }
      let nextNonEmpty = -1;
      for (let i = sampleCount - 1; i >= 0; i--) {
        if (sampleStates[i].length > 0) {
          nextNonEmpty = i;
        } else {
          const combined = new Set<string>();
          if (prevIdx[i] !== -1) {
            for (const c of sampleStates[prevIdx[i]]) combined.add(c);
          }
          if (nextNonEmpty !== -1) {
            for (const c of sampleStates[nextNonEmpty]) combined.add(c);
          }
          if (combined.size > 0) {
            sampleStates[i] = Array.from(combined);
          }
        }
      }

      const geometry = new THREE.TubeGeometry(
        flatCurve,
        tubularSegments,
        TUBE_RADIUS,
        RADIAL_SEGMENTS,
        false
      );
      const basePositions = new Float32Array(geometry.attributes.position.array);
      const currentY = new Float32Array(sampleCount).fill(initialY);
      const targetY = new Float32Array(sampleCount).fill(initialY);
      const rawY = new Float32Array(sampleCount).fill(initialY);
      const bufA = new Float32Array(sampleCount);
      const bufB = new Float32Array(sampleCount);

      result.push({
        id: corridor.id,
        tubularSegments,
        samplePts,
        sampleStates,
        geometry,
        basePositions,
        currentY,
        targetY,
        rawY,
        bufA,
        bufB,
        dirty: true,
      });
    }
    return result;
  }, [statePolygons]);

  useEffect(() => {
    return () => {
      for (const item of corridorsData) {
        item.geometry.dispose();
      }
    };
  }, [corridorsData]);

  useEffect(() => {
    const isFirstRun = initializedDataRef.current !== corridorsData;
    for (const item of corridorsData) {
      computeTargetHeights(item, stateHeights);
      if (isFirstRun) {
        applyHeightsToGeometry(item);
      }
    }
    initializedDataRef.current = corridorsData;
  }, [corridorsData, stateHeights]);

  const accent = MODE_ACCENTS[mode];
  const totalPulses = corridorsData.length * PULSES_PER_CORRIDOR;

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const k = Math.min(1, delta * 6.5);

    for (let c = 0; c < corridorsData.length; c++) {
      const item = corridorsData[c];
      let maxDiff = 0;
      const len = item.currentY.length;
      for (let i = 0; i < len; i++) {
        const nextY = THREE.MathUtils.lerp(item.currentY[i], item.targetY[i], k);
        const diff = Math.abs(item.targetY[i] - nextY);
        if (diff > maxDiff) maxDiff = diff;
        item.currentY[i] = nextY;
      }

      if (maxDiff > 0.0005) {
        applyHeightsToGeometry(item);
        item.dirty = true;
      } else if (item.dirty) {
        item.currentY.set(item.targetY);
        applyHeightsToGeometry(item);
        item.dirty = false;
      }
    }

    if (!visible || !pulseMeshRef.current) return;
    const tBase = clock.getElapsedTime() * 0.085;
    let idx = 0;
    for (let c = 0; c < corridorsData.length; c++) {
      const item = corridorsData[c];
      const { samplePts, currentY, tubularSegments } = item;
      for (let p = 0; p < PULSES_PER_CORRIDOR; p++) {
        const u = (tBase + c * 0.13 + p / PULSES_PER_CORRIDOR) % 1;
        const f = u * tubularSegments;
        const i0 = Math.floor(f);
        const i1 = Math.min(tubularSegments, i0 + 1);
        const alpha = f - i0;

        const p0 = samplePts[i0];
        const p1 = samplePts[i1];
        const x = p0.x + (p1.x - p0.x) * alpha;
        const y = currentY[i0] + (currentY[i1] - currentY[i0]) * alpha;
        const z = p0.z + (p1.z - p0.z) * alpha;

        dummy.position.set(x, y, z);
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
      {corridorsData.map((item) => {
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

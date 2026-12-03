import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import usAtlas from 'us-atlas/states-10m.json';

import type {
  AutopilotScenarioId,
  CityHub,
  MetricKey,
  PeriodId,
  SafetyDataset,
  StateMetrics,
  SystemFilter,
  TransportMode,
} from '../../types/safety';
import {
  FIPS_TO_POSTAL,
  getCameraTargetForState,
  projectLonLat,
} from '../../utils/mapProjection';
import { getStateRampColor, MODE_ACCENTS } from '../../utils/palette';
import { CorridorRoutes3D } from './CorridorRoutes3D';
import { IncidentPoints3D } from './IncidentPoints3D';
import { CityHubPins3D } from './CityHubPins3D';
import { WebGLErrorBoundary } from '../WebGLErrorBoundary';

export interface HoveredTooltipInfo {
  name: string;
  code: string;
  x: number;
  y: number;
}

export interface StatePolygon2D {
  code: string;
  rings: [number, number][][];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface USMap3DProps {
  dataset: SafetyDataset;
  hubs: CityHub[];
  metric: MetricKey;
  mode: TransportMode;
  scenario: AutopilotScenarioId;
  period: PeriodId;
  systemFilter: SystemFilter;
  selectedState: string | null;
  selectedHub: CityHub | null;
  selectedCorridorId: string | null;
  showRoutes: boolean;
  showPoints: boolean;
  onSelectState: (code: string | null) => void;
  onSelectHub: (hub: CityHub) => void;
  onSelectCorridor: (corridorId: string) => void;
  onTooltipChange: (info: HoveredTooltipInfo | null) => void;
  onSelectedTooltipChange: (info: HoveredTooltipInfo | null) => void;
}

interface BuiltStateGeo {
  code: string;
  geometry: THREE.ExtrudeGeometry;
  rings: [number, number, number][][];
  centroid: [number, number];
}

function buildStateGeometries(): BuiltStateGeo[] {
  const topology = usAtlas as unknown as Topology<{ states: GeometryCollection }>;
  const fc = feature(topology, topology.objects.states);
  const results: BuiltStateGeo[] = [];

  for (const feat of fc.features) {
    const fips = String(feat.id ?? '').padStart(2, '0');
    const code = FIPS_TO_POSTAL[fips];
    if (!code || !feat.geometry) continue;

    const polygons: number[][][][] =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates]
        : feat.geometry.type === 'MultiPolygon'
        ? feat.geometry.coordinates
        : [];

    const shapes: THREE.Shape[] = [];
    const rings: [number, number, number][][] = [];
    let sumX = 0;
    let sumZ = 0;
    let count = 0;

    for (const poly of polygons) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      const shape = new THREE.Shape();
      const ring3D: [number, number, number][] = [];
      let started = false;
      for (const coord of outer) {
        const p = projectLonLat(coord[0], coord[1]);
        if (!p) continue;
        const [wx, wz] = p;
        ring3D.push([wx, 1.0, wz]);
        if (!started) {
          shape.moveTo(wx, -wz);
          started = true;
        } else {
          shape.lineTo(wx, -wz);
        }
        sumX += wx;
        sumZ += wz;
        count++;
      }
      if (started) {
        shape.closePath();
        shapes.push(shape);
      }
      if (ring3D.length >= 3) {
        // Cerrar explícitamente el anillo perimetral
        const first = ring3D[0];
        const last = ring3D[ring3D.length - 1];
        if (first[0] !== last[0] || first[2] !== last[2]) {
          ring3D.push([first[0], 1.0, first[2]]);
        }
        rings.push(ring3D);
      }
    }

    if (shapes.length === 0 || count === 0) continue;

    const geometry = new THREE.ExtrudeGeometry(shapes, {
      depth: 1,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 4,
    });
    geometry.computeVertexNormals();

    results.push({
      code,
      geometry,
      rings,
      centroid: [sumX / count, sumZ / count],
    });
  }

  return results;
}

function computeStateIntensity(
  st: StateMetrics | undefined,
  mode: TransportMode,
  scenario: AutopilotScenarioId,
  metric: MetricKey,
  maxSgoAdas: number,
  maxSgoAds: number,
  maxSgoFatalities: number
): number {
  if (!st) return 0.08;
  if (mode === 'autopilot') {
    if (metric === 'crashes') {
      const count = scenario === 'city_robotaxi' ? st.sgoAdsTotal : st.sgoAdasTotal;
      const denom = scenario === 'city_robotaxi' ? maxSgoAds : maxSgoAdas;
      return count > 0 ? Math.sqrt(count / Math.max(1, denom)) : 0.02;
    }
    return st.sgoFatalities > 0
      ? 0.25 + 0.75 * (st.sgoFatalities / Math.max(1, maxSgoFatalities))
      : 0.04;
  }
  return Math.max(0.05, Math.min(1, (st.manualDeathsPer100MKm - 0.35) / 0.85));
}

interface StateMeshProps {
  item: BuiltStateGeo;
  targetHeight: number;
  targetColor: THREE.Color;
  outlineColor: string;
  isSelected: boolean;
  isHovered: boolean;
  registerMesh: (code: string, mesh: THREE.Mesh | null) => void;
}

const StateMesh: React.FC<StateMeshProps> = ({
  item,
  targetHeight,
  targetColor,
  outlineColor,
  isSelected,
  isHovered,
  registerMesh,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const borderGroupRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      mesh.scale.set(1, 1, 0.15);
      mesh.userData.stateCode = item.code;
      registerMesh(item.code, mesh);
    }
    return () => registerMesh(item.code, null);
  }, [item.code, registerMesh]);

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 6.5);
    if (meshRef.current) {
      meshRef.current.scale.z = THREE.MathUtils.lerp(meshRef.current.scale.z, targetHeight, k);
      if (borderGroupRef.current) {
        borderGroupRef.current.scale.y = meshRef.current.scale.z + 0.022;
      }
    }
    if (matRef.current) {
      matRef.current.color.lerp(targetColor, k);
    }
  });

  const showBorder = isSelected || isHovered;
  const borderColor = isSelected ? outlineColor : '#111827';
  const lineWidth = isSelected ? 2.8 : 2.1;

  return (
    <group>
      <mesh
        ref={meshRef}
        geometry={item.geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          ref={matRef}
          color={targetColor}
          roughness={isSelected ? 0.45 : 0.72}
          metalness={0.04}
        />
      </mesh>

      {/* Contorno perimetral real con grosor nítido en pantalla (sin stencil buffer) */}
      {showBorder && (
        <group ref={borderGroupRef} scale={[1, targetHeight + 0.022, 1]}>
          {item.rings.map((ring, idx) => (
            <Line
              key={idx}
              points={ring}
              color={borderColor}
              lineWidth={lineWidth}
              raycast={() => null}
            />
          ))}
        </group>
      )}
    </group>
  );
};

interface CameraAndPickerProps {
  hasSelection: boolean;
  goalPosition: [number, number, number];
  goalTarget: [number, number, number];
  stateMeshesRef: React.MutableRefObject<Record<string, THREE.Mesh>>;
  centroidMap: Record<string, [number, number]>;
  stateHeights: Record<string, number>;
  dataset: SafetyDataset;
  selectedState: string | null;
  onHoverCodeChange: (code: string | null) => void;
  onSelectState: (code: string | null) => void;
  onTooltipChange: (info: HoveredTooltipInfo | null) => void;
  onSelectedTooltipChange: (info: HoveredTooltipInfo | null) => void;
}

const NATIONAL_TARGET: [number, number, number] = [-2.5, 0, 0.2];
const NATIONAL_DIST = 18;
const PERSP_FOV = 36;
const CAM_NEAR = 0.5;
const CAM_FAR = 80;

const CameraAndPicker: React.FC<CameraAndPickerProps> = ({
  hasSelection,
  goalPosition,
  goalTarget,
  stateMeshesRef,
  centroidMap,
  stateHeights,
  dataset,
  selectedState,
  onHoverCodeChange,
  onSelectState,
  onTooltipChange,
  onSelectedTooltipChange,
}) => {
  const { size, gl } = useThree();
  const camRef = useRef<THREE.PerspectiveCamera>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const shadowMatRef = useRef<THREE.ShadowMaterial>(null);

  const blendRef = useRef(0);
  const currentTargetRef = useRef(new THREE.Vector3(...NATIONAL_TARGET));
  const currentOffsetDirRef = useRef(new THREE.Vector3(0, 1, 0.015).normalize());
  const currentDistRef = useRef(NATIONAL_DIST);

  const desiredTargetVec = useMemo(() => new THREE.Vector3(), []);
  const desiredDirVec = useMemo(() => new THREE.Vector3(), []);
  const perspOffsetVec = useMemo(() => new THREE.Vector3(), []);
  const topDirVec = useMemo(() => new THREE.Vector3(0, 1, 0.015).normalize(), []);
  const orthoMat = useMemo(() => new THREE.Matrix4(), []);
  const perspMat = useMemo(() => new THREE.Matrix4(), []);

  // Estado del puntero y raycaster propio (100% sincronizado con la cámara en cada frame)
  const pointerNdcRef = useRef<{ x: number; y: number; inside: boolean }>({
    x: 0,
    y: 0,
    inside: false,
  });
  const pickerRaycaster = useMemo(() => new THREE.Raycaster(), []);
  const nearPt = useMemo(() => new THREE.Vector3(), []);
  const farPt = useMemo(() => new THREE.Vector3(), []);
  const projVec = useMemo(() => new THREE.Vector3(), []);

  const currentHoveredRef = useRef<string | null>(null);
  const lastTooltipRef = useRef<{ code: string | null; x: number; y: number }>({
    code: null,
    x: -999,
    y: -999,
  });
  const lastSelectedTooltipRef = useRef<{ code: string | null; x: number; y: number }>({
    code: null,
    x: -999,
    y: -999,
  });
  const selectedStateRef = useRef<string | null>(selectedState);
  selectedStateRef.current = selectedState;

  // Escuchar mouse directamente sobre el DOM del canvas (ignora cualquier card flotante)
  useEffect(() => {
    const dom = gl.domElement;

    const updatePointer = (e: PointerEvent) => {
      if (e.target !== dom) {
        pointerNdcRef.current.inside = false;
        return;
      }
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdcRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdcRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerNdcRef.current.inside = true;
    };

    const onLeave = () => {
      pointerNdcRef.current.inside = false;
    };

    const onClick = (e: MouseEvent) => {
      if (e.target !== dom || !camRef.current) return;
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      camRef.current.updateMatrixWorld();
      nearPt.set(nx, ny, -1).unproject(camRef.current);
      farPt.set(nx, ny, 1).unproject(camRef.current);
      pickerRaycaster.ray.origin.copy(nearPt);
      pickerRaycaster.ray.direction.copy(farPt).sub(nearPt).normalize();

      const meshes = Object.values(stateMeshesRef.current);
      const hits = pickerRaycaster.intersectObjects(meshes, false);
      const hitCode = (hits[0]?.object.userData?.stateCode as string | undefined) ?? null;

      if (hitCode) {
        onSelectState(selectedStateRef.current === hitCode ? null : hitCode);
      } else if (selectedStateRef.current) {
        onSelectState(null);
      }
    };

    window.addEventListener('pointermove', updatePointer, { passive: true });
    dom.addEventListener('pointerleave', onLeave);
    dom.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('pointermove', updatePointer);
      dom.removeEventListener('pointerleave', onLeave);
      dom.removeEventListener('click', onClick);
      document.body.style.cursor = 'auto';
    };
  }, [gl, nearPt, farPt, pickerRaycaster, stateMeshesRef, onSelectState]);

  useEffect(() => {
    if (camRef.current) {
      camRef.current.position.set(-2.5, NATIONAL_DIST, 0.47);
      camRef.current.lookAt(...NATIONAL_TARGET);
    }
    if (keyLightRef.current) {
      keyLightRef.current.position.set(-2.5, 24, 0.2);
      keyLightRef.current.intensity = 0.85;
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = 0.95;
    }
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity = 0;
    }
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const targetBlend = hasSelection ? 1 : 0;
    blendRef.current = THREE.MathUtils.damp(blendRef.current, targetBlend, 4.2, delta);
    const rawB = blendRef.current < 0.0005 ? 0 : blendRef.current > 0.9995 ? 1 : blendRef.current;
    const b = rawB * rawB * (3 - 2 * rawB);

    if (hasSelection) {
      desiredTargetVec.set(...goalTarget);
    } else {
      desiredTargetVec.set(...NATIONAL_TARGET);
    }
    currentTargetRef.current.lerp(desiredTargetVec, 1 - Math.exp(-5.4 * delta));

    let targetDist = NATIONAL_DIST;
    if (hasSelection) {
      perspOffsetVec.set(
        goalPosition[0] - goalTarget[0],
        goalPosition[1] - goalTarget[1],
        goalPosition[2] - goalTarget[2]
      );
      targetDist = Math.max(2.5, perspOffsetVec.length());
      desiredDirVec.copy(perspOffsetVec).normalize();
      currentOffsetDirRef.current.lerp(desiredDirVec, 1 - Math.exp(-5.0 * delta)).normalize();
    } else {
      const rotK = 1 - Math.exp(-9.5 * delta);
      const yawK = 1 - Math.exp(-14.0 * delta);
      currentOffsetDirRef.current.x = THREE.MathUtils.lerp(currentOffsetDirRef.current.x, 0, yawK);
      currentOffsetDirRef.current.y = THREE.MathUtils.lerp(
        currentOffsetDirRef.current.y,
        topDirVec.y,
        rotK
      );
      currentOffsetDirRef.current.z = THREE.MathUtils.lerp(
        currentOffsetDirRef.current.z,
        topDirVec.z,
        rotK
      );
      if (Math.abs(currentOffsetDirRef.current.x) < 0.0008) {
        currentOffsetDirRef.current.x = 0;
      }
      currentOffsetDirRef.current.normalize();
    }

    currentDistRef.current = THREE.MathUtils.damp(currentDistRef.current, targetDist, 4.5, delta);
    const dist = currentDistRef.current;

    if (camRef.current) {
      const aspect = Math.max(0.5, size.width / Math.max(1, size.height));
      const halfHOrtho = Math.max(6.0, 10.4 / aspect);
      const halfHPersp = dist * Math.tan(THREE.MathUtils.degToRad(PERSP_FOV / 2));
      const halfH = THREE.MathUtils.lerp(halfHOrtho, halfHPersp, b);
      const halfW = halfH * aspect;

      orthoMat.makeOrthographic(-halfW, halfW, halfH, -halfH, CAM_NEAR, CAM_FAR);
      const pTop = (CAM_NEAR * halfH) / dist;
      const pRight = (CAM_NEAR * halfW) / dist;
      perspMat.makePerspective(-pRight, pRight, pTop, -pTop, CAM_NEAR, CAM_FAR);

      const te = camRef.current.projectionMatrix.elements;
      const oe = orthoMat.elements;
      const pe = perspMat.elements;
      for (let i = 0; i < 16; i++) {
        te[i] = oe[i] + (pe[i] - oe[i]) * b;
      }
      camRef.current.projectionMatrixInverse.copy(camRef.current.projectionMatrix).invert();

      camRef.current.position
        .copy(currentTargetRef.current)
        .addScaledVector(currentOffsetDirRef.current, dist);
      camRef.current.lookAt(currentTargetRef.current);
      camRef.current.updateMatrixWorld(true);

      // Raycast exacto del frame actual contra los 51 estados
      let hitCode: string | null = null;
      if (pointerNdcRef.current.inside) {
        const { x, y } = pointerNdcRef.current;
        nearPt.set(x, y, -1).unproject(camRef.current);
        farPt.set(x, y, 1).unproject(camRef.current);
        pickerRaycaster.ray.origin.copy(nearPt);
        pickerRaycaster.ray.direction.copy(farPt).sub(nearPt).normalize();

        const meshes = Object.values(stateMeshesRef.current);
        const hits = pickerRaycaster.intersectObjects(meshes, false);
        hitCode = (hits[0]?.object.userData?.stateCode as string | undefined) ?? null;
      }

      if (hitCode !== currentHoveredRef.current) {
        currentHoveredRef.current = hitCode;
        document.body.style.cursor = hitCode ? 'pointer' : 'auto';
        onHoverCodeChange(hitCode);
      }

      // Proyectar centroide del estado actualmente bajo el mouse
      if (hitCode && centroidMap[hitCode]) {
        const [cx, cz] = centroidMap[hitCode];
        const h = stateHeights[hitCode] ?? 0.16;
        projVec.set(cx, h + 0.14, cz);
        projVec.project(camRef.current);
        const sx = Math.round((projVec.x * 0.5 + 0.5) * size.width);
        const sy = Math.round((-projVec.y * 0.5 + 0.5) * size.height);
        const prev = lastTooltipRef.current;
        if (prev.code !== hitCode || Math.abs(prev.x - sx) > 1 || Math.abs(prev.y - sy) > 1) {
          lastTooltipRef.current = { code: hitCode, x: sx, y: sy };
          onTooltipChange({
            name: dataset.states[hitCode]?.name ?? hitCode,
            code: hitCode,
            x: sx,
            y: sy,
          });
        }
      } else if (lastTooltipRef.current.code !== null) {
        lastTooltipRef.current = { code: null, x: -999, y: -999 };
        onTooltipChange(null);
      }

      // Project centroid of the currently focused/selected state for its persistent tooltip
      const activeCode = selectedStateRef.current;
      if (activeCode && centroidMap[activeCode]) {
        const [cx, cz] = centroidMap[activeCode];
        const h = stateHeights[activeCode] ?? 0.16;
        projVec.set(cx, h + 0.14, cz);
        projVec.project(camRef.current);
        if (projVec.z <= 1) {
          const sx = Math.round((projVec.x * 0.5 + 0.5) * size.width);
          const sy = Math.round((-projVec.y * 0.5 + 0.5) * size.height);
          const prevSel = lastSelectedTooltipRef.current;
          if (
            prevSel.code !== activeCode ||
            Math.abs(prevSel.x - sx) > 1 ||
            Math.abs(prevSel.y - sy) > 1
          ) {
            lastSelectedTooltipRef.current = { code: activeCode, x: sx, y: sy };
            onSelectedTooltipChange({
              name: dataset.states[activeCode]?.name ?? activeCode,
              code: activeCode,
              x: sx,
              y: sy,
            });
          }
        }
      } else if (lastSelectedTooltipRef.current.code !== null) {
        lastSelectedTooltipRef.current = { code: null, x: -999, y: -999 };
        onSelectedTooltipChange(null);
      }
    }

    if (keyLightRef.current) {
      keyLightRef.current.position.set(
        THREE.MathUtils.lerp(-2.5, 9, b),
        THREE.MathUtils.lerp(24, 13.5, b),
        THREE.MathUtils.lerp(0.2, 8, b)
      );
      keyLightRef.current.intensity = THREE.MathUtils.lerp(0.85, 1.38, b);
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.95, 0.56, b);
    }
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity = 0.16 * b * b;
    }
  });

  return (
    <>
      <PerspectiveCamera
        ref={camRef}
        makeDefault
        manual
        fov={PERSP_FOV}
        near={CAM_NEAR}
        far={CAM_FAR}
      />

      <ambientLight ref={ambientRef} />
      <hemisphereLight args={['#FFFFFF', '#DCE2EC', 0.58]} />
      <directionalLight
        ref={keyLightRef}
        color="#FFFBF2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={42}
        shadow-bias={-0.0004}
        shadow-radius={3}
      />
      <directionalLight position={[-10, 6.5, -9]} intensity={0.35} color="#E2E8F0" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.008, 0]} receiveShadow>
        <planeGeometry args={[48, 36]} />
        <shadowMaterial ref={shadowMatRef} transparent />
      </mesh>
    </>
  );
};

export const USMap3D: React.FC<USMap3DProps> = ({
  dataset,
  hubs,
  metric,
  mode,
  scenario,
  period,
  systemFilter,
  selectedState,
  selectedHub,
  selectedCorridorId,
  showRoutes,
  showPoints,
  onSelectState,
  onSelectHub,
  onSelectCorridor,
  onTooltipChange,
  onSelectedTooltipChange,
}) => {
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const stateMeshesRef = useRef<Record<string, THREE.Mesh>>({});
  const statesGeo = useMemo(() => buildStateGeometries(), []);

  const registerMesh = useMemo(
    () => (code: string, mesh: THREE.Mesh | null) => {
      if (mesh) {
        stateMeshesRef.current[code] = mesh;
      } else {
        delete stateMeshesRef.current[code];
      }
    },
    []
  );

  const centroidMap = useMemo(() => {
    const map: Record<string, [number, number]> = {};
    for (const s of statesGeo) {
      map[s.code] = s.centroid;
    }
    return map;
  }, [statesGeo]);

  const statePolygons = useMemo<StatePolygon2D[]>(() => {
    return statesGeo.map((item) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const rings: [number, number][][] = item.rings.map((ring) =>
        ring.map(([wx, , wz]) => {
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
          return [wx, wz];
        })
      );
      return {
        code: item.code,
        rings,
        minX,
        maxX,
        minZ,
        maxZ,
      };
    });
  }, [statesGeo]);

  const { maxSgoAdas, maxSgoAds, maxSgoFatalities } = useMemo(() => {
    let mAdas = 1;
    let mAds = 1;
    let mf = 1;
    for (const st of Object.values(dataset.states)) {
      if (st.sgoAdasTotal > mAdas) mAdas = st.sgoAdasTotal;
      if (st.sgoAdsTotal > mAds) mAds = st.sgoAdsTotal;
      if (st.sgoFatalities > mf) mf = st.sgoFatalities;
    }
    return { maxSgoAdas: mAdas, maxSgoAds: mAds, maxSgoFatalities: mf };
  }, [dataset.states]);

  const { stateHeights, stateColors } = useMemo(() => {
    const heights: Record<string, number> = {};
    const colors: Record<string, THREE.Color> = {};

    for (const item of statesGeo) {
      const st = dataset.states[item.code];
      const intensity = computeStateIntensity(
        st,
        mode,
        scenario,
        metric,
        maxSgoAdas,
        maxSgoAds,
        maxSgoFatalities
      );
      const isSelected = selectedState === item.code;
      const isHovered = hoveredCode === item.code;
      const h = 0.12 + intensity * 0.96 + (isSelected ? 0.16 : isHovered ? 0.08 : 0);
      heights[item.code] = h;

      colors[item.code] = getStateRampColor(intensity, mode, new THREE.Color());
    }

    return { stateHeights: heights, stateColors: colors };
  }, [
    statesGeo,
    dataset.states,
    mode,
    scenario,
    metric,
    maxSgoAdas,
    maxSgoAds,
    maxSgoFatalities,
    selectedState,
    hoveredCode,
  ]);

  const hasSelection = Boolean(selectedState || selectedHub);

  const cameraGoal = useMemo(() => {
    if (selectedHub) {
      const p = projectLonLat(selectedHub.lon, selectedHub.lat);
      if (p) return getCameraTargetForState(p[0], p[1], selectedHub.state);
    }
    if (selectedState && centroidMap[selectedState]) {
      const [cx, cz] = centroidMap[selectedState];
      return getCameraTargetForState(cx, cz, selectedState);
    }
    return {
      position: [-2.5, NATIONAL_DIST, 0.47] as [number, number, number],
      target: NATIONAL_TARGET,
    };
  }, [selectedState, selectedHub, centroidMap]);

  const outlineColor = MODE_ACCENTS[mode];

  return (
    <WebGLErrorBoundary fallbackLabel="No se pudo iniciar el mapa 3D WebGL en este navegador.">
      <Canvas shadows="percentage" dpr={[1, 2]} gl={{ antialias: true }}>
        <color attach="background" args={['#F6F7F9']} />

        <CameraAndPicker
          hasSelection={hasSelection}
          goalPosition={cameraGoal.position}
          goalTarget={cameraGoal.target}
          stateMeshesRef={stateMeshesRef}
          centroidMap={centroidMap}
          stateHeights={stateHeights}
          dataset={dataset}
          selectedState={selectedState}
          onHoverCodeChange={setHoveredCode}
          onSelectState={onSelectState}
          onTooltipChange={onTooltipChange}
          onSelectedTooltipChange={onSelectedTooltipChange}
        />

        <group>
          {statesGeo.map((item) => (
            <StateMesh
              key={item.code}
              item={item}
              targetHeight={stateHeights[item.code] ?? 0.14}
              targetColor={stateColors[item.code]}
              outlineColor={outlineColor}
              isSelected={selectedState === item.code}
              isHovered={hoveredCode === item.code}
              registerMesh={registerMesh}
            />
          ))}
        </group>

        <CorridorRoutes3D
          visible={showRoutes}
          mode={mode}
          stateHeights={stateHeights}
          statePolygons={statePolygons}
          selectedCorridorId={selectedCorridorId}
          onSelectCorridor={onSelectCorridor}
        />

        <IncidentPoints3D
          points={dataset.points}
          stateHeights={stateHeights}
          visible={showPoints}
          metric={metric}
          mode={mode}
          selectedState={selectedState}
          systemFilter={systemFilter}
          period={period}
        />

        <CityHubPins3D
          hubs={hubs}
          stateHeights={stateHeights}
          selectedHubId={selectedHub?.id ?? null}
          onSelectHub={onSelectHub}
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
};

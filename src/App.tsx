import React, { useCallback, useEffect, useMemo, useState } from 'react';
import rawData from './data/safetyData.json';
import type {
  CityHub,
  MetricKey,
  SafetyDataset,
  TransportMode,
} from './types/safety';
import { USMap3D, type HoveredTooltipInfo } from './components/map/USMap3D';
import { MapOverlayHUD } from './components/map/MapOverlayHUD';
import { ComparisonBlocks } from './components/ComparisonBlocks';

const dataset = rawData as unknown as SafetyDataset;
const MODE_ORDER: TransportMode[] = ['autopilot', 'manual', 'chauffeur'];

export const App: React.FC = () => {
  const [metric, setMetric] = useState<MetricKey>('crashes');
  const [mode, setMode] = useState<TransportMode>('autopilot');
  const [selectedStateCode, setSelectedStateCode] = useState<string | null>(null);
  const [selectedHub, setSelectedHub] = useState<CityHub | null>(null);
  const [tooltip, setTooltip] = useState<HoveredTooltipInfo | null>(null);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showPoints, setShowPoints] = useState(true);

  const orderedStates = useMemo(
    () =>
      Object.values(dataset.states).sort((a, b) =>
        a.name.localeCompare(b.name, 'es')
      ),
    []
  );

  const stateIndexMap = useMemo(() => {
    const map: Record<string, number> = {};
    orderedStates.forEach((st, i) => {
      map[st.code] = i + 1; // 1-based (#1..#51)
    });
    return map;
  }, [orderedStates]);

  const clearSelection = useCallback(() => {
    setSelectedStateCode(null);
    setSelectedHub(null);
  }, []);

  const stepState = useCallback(
    (delta: -1 | 1) => {
      setSelectedHub(null);
      setSelectedStateCode((prev) => {
        const total = orderedStates.length;
        if (total === 0) return null;
        if (!prev) {
          return delta > 0 ? orderedStates[0].code : orderedStates[total - 1].code;
        }
        const currentIdx = orderedStates.findIndex((s) => s.code === prev);
        if (currentIdx === -1) return orderedStates[0].code;
        const nextIdx = (currentIdx + delta + total) % total;
        return orderedStates[nextIdx].code;
      });
    },
    [orderedStates]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        clearSelection();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepState(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepState(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMode((prev) => MODE_ORDER[(MODE_ORDER.indexOf(prev) + 1) % MODE_ORDER.length]);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMode(
          (prev) =>
            MODE_ORDER[(MODE_ORDER.indexOf(prev) - 1 + MODE_ORDER.length) % MODE_ORDER.length]
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearSelection, stepState]);

  const selectedState = selectedStateCode ? dataset.states[selectedStateCode] ?? null : null;
  const selectedStateNumber = selectedStateCode ? stateIndexMap[selectedStateCode] ?? null : null;

  const handleSelectState = (code: string | null) => {
    setSelectedHub(null);
    setSelectedStateCode(code);
  };

  const handleSelectHub = (hub: CityHub) => {
    setSelectedHub(hub);
    setSelectedStateCode(hub.state);
    setMode(hub.kind === 'taxi_tlc' ? 'chauffeur' : 'autopilot');
  };

  return (
    <main className="fullscreen-stage" aria-label="Mapa 3D interactivo de seguridad vial">
      <USMap3D
        dataset={dataset}
        metric={metric}
        mode={mode}
        selectedState={selectedStateCode}
        selectedHub={selectedHub}
        showRoutes={showRoutes}
        showPoints={showPoints}
        onSelectState={handleSelectState}
        onSelectHub={handleSelectHub}
        onTooltipChange={setTooltip}
      />

      <MapOverlayHUD
        dataset={dataset}
        metric={metric}
        mode={mode}
        selectedState={selectedState}
        selectedStateNumber={selectedStateNumber}
        totalStates={orderedStates.length}
        selectedHub={selectedHub}
        tooltip={tooltip}
        showRoutes={showRoutes}
        showPoints={showPoints}
        onChangeMetric={setMetric}
        onToggleRoutes={() => setShowRoutes((v) => !v)}
        onTogglePoints={() => setShowPoints((v) => !v)}
        onPrevState={() => stepState(-1)}
        onNextState={() => stepState(1)}
        onClearSelection={clearSelection}
      />

      <ComparisonBlocks
        dataset={dataset}
        metric={metric}
        mode={mode}
        selectedState={selectedState}
        onSelectMode={setMode}
      />
    </main>
  );
};

export default App;

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import rawData from './data/safetyData.json';
import type {
  AutopilotScenarioId,
  CityHub,
  MapViewMode,
  MetricKey,
  PeriodId,
  SafetyDataset,
  SystemFilter,
  TransportMode,
} from './types/safety';
import {
  getStorySteps,
  HUB_ENRICHMENTS,
  KEY_LARGO_HUB,
  STORY_STEPS_SUMMARY,
} from './data/reliabilityEvidence';
import { USMap3D, type HoveredTooltipInfo } from './components/map/USMap3D';
import { LeftNarrativePanel, MapOverlayHUD } from './components/map/MapOverlayHUD';
import { ComparisonBlocks } from './components/ComparisonBlocks';

const dataset = rawData as unknown as SafetyDataset;
const MODE_ORDER: TransportMode[] = ['autopilot', 'manual'];
const INITIAL_STEP = STORY_STEPS_SUMMARY[0];

export const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<MapViewMode>('summary');
  const [metric, setMetric] = useState<MetricKey>(INITIAL_STEP.metric);
  const [mode, setMode] = useState<TransportMode>(INITIAL_STEP.mode);
  const [scenario, setScenario] = useState<AutopilotScenarioId>(INITIAL_STEP.scenario);
  const [period, setPeriod] = useState<PeriodId>(INITIAL_STEP.period);
  const [systemFilter, setSystemFilter] = useState<SystemFilter>(INITIAL_STEP.systemFilter);
  const [activeStep, setActiveStep] = useState<number | null>(INITIAL_STEP.id);
  const [showSourcesDrawer, setShowSourcesDrawer] = useState(false);
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(null);
  const [selectedStateCode, setSelectedStateCode] = useState<string | null>(
    INITIAL_STEP.selectedState
  );
  const [selectedHub, setSelectedHub] = useState<CityHub | null>(null);
  const [tooltip, setTooltip] = useState<HoveredTooltipInfo | null>(null);
  const [selectedTooltip, setSelectedTooltip] = useState<HoveredTooltipInfo | null>(null);
  const [showRoutes, setShowRoutes] = useState(INITIAL_STEP.showRoutes);
  const [showPoints, setShowPoints] = useState(INITIAL_STEP.showPoints);

  const allHubs = useMemo<CityHub[]>(() => {
    const enriched = dataset.hubs.map((hub) => {
      const extra = HUB_ENRICHMENTS[hub.id];
      return extra ? { ...hub, ...extra } : hub;
    });
    return [...enriched, KEY_LARGO_HUB];
  }, []);

  const orderedStates = useMemo(
    () =>
      Object.values(dataset.states).sort((a, b) =>
        a.name.localeCompare(b.name, 'es')
      ),
    []
  );

  const clearSelection = useCallback(() => {
    setSelectedStateCode(null);
    setSelectedHub(null);
    setSelectedCorridorId(null);
  }, []);

  const storySteps = useMemo(() => getStorySteps(viewMode), [viewMode]);

  const activateStep = useCallback(
    (stepId: number | null, overrideViewMode?: MapViewMode) => {
      if (stepId === null) {
        setActiveStep(null);
        setPeriod('2021-2025');
        setSystemFilter('all');
        return;
      }
      const steps = getStorySteps(overrideViewMode ?? viewMode);
      const step = steps.find((s) => s.id === stepId);
      if (!step) return;
      setActiveStep(step.id);
      setMode(step.mode);
      setMetric(step.metric);
      setScenario(step.scenario);
      setPeriod(step.period);
      setSystemFilter(step.systemFilter);
      setShowRoutes(step.showRoutes);
      setShowPoints(step.showPoints);
      setSelectedCorridorId(null);
      if (step.selectedHubId) {
        const hub = allHubs.find((h) => h.id === step.selectedHubId) ?? null;
        setSelectedHub(hub);
        setSelectedStateCode(hub ? hub.state : step.selectedState);
      } else {
        setSelectedHub(null);
        setSelectedStateCode(step.selectedState);
      }
    },
    [allHubs, viewMode]
  );

  const handleChangeViewMode = useCallback(
    (nextMode: MapViewMode) => {
      setViewMode(nextMode);
      if (
        nextMode === 'summary' &&
        activeStep !== null &&
        activeStep > STORY_STEPS_SUMMARY.length
      ) {
        activateStep(STORY_STEPS_SUMMARY.length, 'summary');
      }
    },
    [activeStep, activateStep]
  );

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
        if (showSourcesDrawer) {
          setShowSourcesDrawer(false);
          return;
        }
        clearSelection();
        setActiveStep(null);
        setPeriod('2021-2025');
        setSystemFilter('all');
      } else if (e.key >= '1' && e.key <= String(storySteps.length)) {
        activateStep(Number(e.key));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (activeStep !== null) {
          activateStep(activeStep < storySteps.length ? activeStep + 1 : 1);
        } else {
          stepState(1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (activeStep !== null) {
          activateStep(activeStep > 1 ? activeStep - 1 : storySteps.length);
        } else {
          stepState(-1);
        }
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
  }, [activateStep, activeStep, clearSelection, showSourcesDrawer, stepState, storySteps.length]);

  const selectedState = selectedStateCode ? dataset.states[selectedStateCode] ?? null : null;
  const hideComparisonCard = activeStep === 3 || activeStep === 4;

  const handleSelectState = (code: string | null) => {
    setActiveStep(null);
    setPeriod('2021-2025');
    setSystemFilter('all');
    setSelectedHub(null);
    setSelectedStateCode(code);
  };

  const handleSelectHub = (hub: CityHub) => {
    setActiveStep(null);
    setPeriod('2021-2025');
    setSystemFilter('all');
    setSelectedHub(hub);
    setSelectedStateCode(hub.state);
    setMode('autopilot');
  };

  const handleSelectCorridor = (corridorId: string) => {
    activateStep(3);
    setSelectedCorridorId(corridorId);
  };

  const handleChangeScenario = useCallback((nextScenario: AutopilotScenarioId) => {
    setScenario(nextScenario);
    setMode('autopilot');
    if (nextScenario === 'highway') {
      setSystemFilter('ADAS');
      setShowRoutes(true);
    } else {
      setSystemFilter('ADS');
      setShowRoutes(false);
      setShowPoints(true);
    }
  }, []);

  return (
    <main
      className={`fullscreen-stage view-${viewMode}`}
      aria-label="Mapa 3D interactivo de seguridad vial"
    >
      <USMap3D
        dataset={dataset}
        hubs={allHubs}
        metric={metric}
        mode={mode}
        scenario={scenario}
        period={period}
        systemFilter={systemFilter}
        selectedState={selectedStateCode}
        selectedHub={selectedHub}
        selectedCorridorId={selectedCorridorId}
        showRoutes={showRoutes}
        showPoints={showPoints}
        onSelectState={handleSelectState}
        onSelectHub={handleSelectHub}
        onSelectCorridor={handleSelectCorridor}
        onTooltipChange={setTooltip}
        onSelectedTooltipChange={setSelectedTooltip}
      />

      <MapOverlayHUD
        dataset={dataset}
        metric={metric}
        mode={mode}
        viewMode={viewMode}
        activeStep={activeStep}
        showSourcesDrawer={showSourcesDrawer}
        tooltip={tooltip}
        selectedTooltip={selectedTooltip}
        showRoutes={showRoutes}
        showPoints={showPoints}
        onChangeMetric={setMetric}
        onChangeViewMode={handleChangeViewMode}
        onToggleRoutes={() => setShowRoutes((v) => !v)}
        onTogglePoints={() => setShowPoints((v) => !v)}
        onOpenSources={() => setShowSourcesDrawer(true)}
        onCloseSources={() => setShowSourcesDrawer(false)}
        onSelectStep={activateStep}
      />

      <div
        className={`left-detail-stack ${hideComparisonCard ? 'is-centered-single' : ''}`}
        aria-label="Información y comparativa"
      >
        <LeftNarrativePanel
          dataset={dataset}
          metric={metric}
          mode={mode}
          scenario={scenario}
          viewMode={viewMode}
          activeStep={activeStep}
          selectedState={selectedState}
          selectedHub={selectedHub}
          onSelectStep={activateStep}
          onPrevState={() => stepState(-1)}
          onNextState={() => stepState(1)}
          onClearSelection={clearSelection}
        />

        {!hideComparisonCard && (
          <ComparisonBlocks
            dataset={dataset}
            metric={metric}
            mode={mode}
            scenario={scenario}
            viewMode={viewMode}
            selectedState={selectedState}
            onSelectMode={setMode}
            onChangeScenario={handleChangeScenario}
          />
        )}
      </div>
    </main>
  );
};

export default App;

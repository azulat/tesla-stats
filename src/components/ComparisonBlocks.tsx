import React, { useEffect, useMemo, useState } from 'react';
import type {
  MetricKey,
  SafetyDataset,
  StateMetrics,
  TransportMode,
} from '../types/safety';
import { formatNumber, formatPerMillionKmValue } from '../utils/formatters';
import { CarModel3D } from './cars/CarModel3D';

const STAGE_COLLAPSE_MS = 340;

interface CollapsibleCarStageProps {
  type: TransportMode;
  isActive: boolean;
}

const CollapsibleCarStage: React.FC<CollapsibleCarStageProps> = ({ type, isActive }) => {
  const [shouldRender, setShouldRender] = useState(isActive);
  const [isOpen, setIsOpen] = useState(isActive);

  useEffect(() => {
    if (isActive) {
      setShouldRender(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsOpen(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsOpen(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, STAGE_COLLAPSE_MS);
    return () => window.clearTimeout(timer);
  }, [isActive]);

  return (
    <div
      className={`car-stage-collapse ${isOpen ? 'is-open' : ''}`}
      aria-hidden={!isActive}
    >
      <div className="car-stage-collapse-inner">
        {shouldRender && <CarModel3D type={type} isExiting={!isActive} />}
      </div>
    </div>
  );
};

interface ComparisonBlocksProps {
  dataset: SafetyDataset;
  metric: MetricKey;
  mode: TransportMode;
  selectedState: StateMetrics | null;
  onSelectMode: (m: TransportMode) => void;
}

export const ComparisonBlocks: React.FC<ComparisonBlocksProps> = ({
  dataset,
  metric,
  mode,
  selectedState,
  onSelectMode,
}) => {
  const nb = dataset.nationalBenchmarks;
  const sgo = dataset.sgoSummary;

  // Totales anuales estimados de accidentes manuales a partir de VMT nacional/estatal
  const totalUsVmtKm = useMemo(
    () =>
      Object.values(dataset.states).reduce((acc, st) => acc + st.manualVmtMillionsKm, 0),
    [dataset.states]
  );

  const manualCrashRate = selectedState
    ? selectedState.manualEstCrashesPer100MKm
    : nb.manual.crashesPer100MKm;
  const manualFatalRate = selectedState
    ? selectedState.manualDeathsPer100MKm
    : nb.manual.fatalitiesPer100MKm;

  const autoCrashRate = nb.autopilot.crashesPer100MKm;
  const autoFatalRate = nb.autopilot.fatalitiesPer100MKm;

  const maxCrash = Math.max(autoCrashRate, manualCrashRate, 0.01);
  const maxFatal = Math.max(autoFatalRate, manualFatalRate, 0.001);

  const manualTotalCrashes = selectedState
    ? Math.round((selectedState.manualVmtMillionsKm / 100) * selectedState.manualEstCrashesPer100MKm)
    : Math.round((totalUsVmtKm / 100) * nb.manual.crashesPer100MKm);

  const manualTotalFatalities = selectedState
    ? selectedState.manualDeaths
    : nb.manual.usTotalDeaths;

  const autoTotalCrashes = selectedState ? selectedState.sgoTotal : sgo.totalUnique;
  const autoTotalFatalities = selectedState
    ? selectedState.sgoFatalities
    : sgo.adasFatalities + sgo.adsFatalities;

  const cards: Array<{
    key: TransportMode;
    label: string;
    scope: string;
    crashRate: number;
    fatalRate: number;
    totalCrashesText: string;
    totalFatalitiesText: string;
    colorVar: string;
  }> = [
    {
      key: 'autopilot',
      label: 'Autopilotados',
      scope: selectedState ? selectedState.name : 'Tesla · Waymo',
      crashRate: autoCrashRate,
      fatalRate: autoFatalRate,
      totalCrashesText: formatNumber(autoTotalCrashes),
      totalFatalitiesText: formatNumber(autoTotalFatalities),
      colorVar: 'var(--autopilot)',
    },
    {
      key: 'manual',
      label: 'Auto manual',
      scope: selectedState ? selectedState.name : 'Estados Unidos',
      crashRate: manualCrashRate,
      fatalRate: manualFatalRate,
      totalCrashesText:
        manualTotalCrashes >= 1_000_000
          ? `~${formatNumber(manualTotalCrashes / 1_000_000, 1)} M`
          : `~${formatNumber(manualTotalCrashes)}`,
      totalFatalitiesText: formatNumber(manualTotalFatalities),
      colorVar: 'var(--manual)',
    },
  ];

  return (
    <aside className="right-cards-stack" aria-label="Comparativa por tipo de vehículo">
      {cards.map((card) => {
        const isActive = mode === card.key;
        return (
          <article
            key={card.key}
            className={`car-card mode-${card.key} ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelectMode(card.key)}
          >
            <div className="car-card-top">
              <span className={`car-card-name mode-${card.key}`}>
                <span className={`dot dot-${card.key}`} />
                {card.label}
              </span>
              <span className="car-card-scope">{card.scope}</span>
            </div>

            <CollapsibleCarStage type={card.key} isActive={isActive} />

            {/* Barra única según la métrica seleccionada (accidentes o fatalidades) */}
            <div className="dual-bars">
              {metric === 'crashes' ? (
                <div className="dual-bar-item is-focused">
                  <div className="dual-bar-head">
                    <span className="dual-bar-label">Accidentes / M km</span>
                    <span className="dual-bar-val mono" style={{ color: card.colorVar }}>
                      {formatPerMillionKmValue(card.crashRate, 'crashes')}
                    </span>
                  </div>
                  <div className="bar-track" aria-hidden="true">
                    <div
                      className={`bar-fill mode-${card.key}`}
                      style={{ width: `${Math.max(8, (card.crashRate / maxCrash) * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="dual-bar-item is-focused">
                  <div className="dual-bar-head">
                    <span className="dual-bar-label">Fatalidades / M km</span>
                    <span className="dual-bar-val mono" style={{ color: 'var(--fatality)' }}>
                      {formatPerMillionKmValue(card.fatalRate, 'fatalities')}
                    </span>
                  </div>
                  <div className="bar-track" aria-hidden="true">
                    <div
                      className="bar-fill mode-fatality"
                      style={{ width: `${Math.max(8, (card.fatalRate / maxFatal) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Total visible en la card seleccionada según la métrica activa */}
            <div
              className={`card-totals-collapse ${isActive ? 'is-open' : ''}`}
              aria-hidden={!isActive}
            >
              <div className="card-totals-collapse-inner">
                <div className="card-totals">
                  {metric === 'crashes' ? (
                    <div className="card-total-box">
                      <span>Accidentes totales</span>
                      <strong className="mono">{card.totalCrashesText}</strong>
                    </div>
                  ) : (
                    <div className="card-total-box">
                      <span>Fatalidades totales</span>
                      <strong className="mono" style={{ color: 'var(--fatality)' }}>
                        {card.totalFatalitiesText}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </aside>
  );
};

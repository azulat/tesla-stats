import React, { useEffect, useMemo, useState } from 'react';
import type {
  AutopilotScenarioId,
  MetricKey,
  SafetyDataset,
  StateMetrics,
  TransportMode,
} from '../types/safety';
import { AUTOPILOT_SCENARIOS } from '../data/reliabilityEvidence';
import { formatNumber, formatPerMillionKmValue } from '../utils/formatters';
import { CarModel3D } from './cars/CarModel3D';

const STAGE_COLLAPSE_MS = 340;
const SCENARIO_ORDER: AutopilotScenarioId[] = ['highway', 'city_robotaxi'];
const US_AVG_DEATHS_PER_100K = 11.5;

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
  scenario: AutopilotScenarioId;
  selectedState: StateMetrics | null;
  onSelectMode: (m: TransportMode) => void;
  onChangeScenario: (s: AutopilotScenarioId) => void;
}

export const ComparisonBlocks: React.FC<ComparisonBlocksProps> = ({
  dataset,
  metric,
  mode,
  scenario,
  selectedState,
  onSelectMode,
  onChangeScenario,
}) => {
  const nb = dataset.nationalBenchmarks;
  const sgo = dataset.sgoSummary;
  const activeScenario = AUTOPILOT_SCENARIOS[scenario];

  const {
    totalUsVmtKm,
    maxStateSgoTotal,
    maxStateSgoFatalities,
    maxStateDeathsPer100k,
    totalSgoNational,
  } = useMemo(() => {
    let vmt = 0;
    let maxSgo = 1;
    let maxSgoFat = 1;
    let maxPopRate = 1;
    let totalSgo = 0;
    for (const st of Object.values(dataset.states)) {
      vmt += st.manualVmtMillionsKm;
      totalSgo += st.sgoTotal;
      if (st.sgoTotal > maxSgo) maxSgo = st.sgoTotal;
      if (st.sgoFatalities > maxSgoFat) maxSgoFat = st.sgoFatalities;
      if (st.manualDeathsPer100kPop > maxPopRate) maxPopRate = st.manualDeathsPer100kPop;
    }
    return {
      totalUsVmtKm: vmt,
      maxStateSgoTotal: maxSgo,
      maxStateSgoFatalities: maxSgoFat,
      maxStateDeathsPer100k: maxPopRate,
      totalSgoNational: Math.max(1, totalSgo),
    };
  }, [dataset.states]);

  const manualCrashRate = nb.manual.crashesPer100MKm;
  const manualFatalRate = nb.manual.fatalitiesPer100MKm;
  const autoCrashRate = activeScenario.crashesPer100MKm;
  const autoFatalRate = activeScenario.fatalitiesPer100MKm;

  const maxCrash = Math.max(autoCrashRate, manualCrashRate, 0.01);
  const maxFatal = Math.max(autoFatalRate, manualFatalRate, 0.001);

  const manualTotalCrashes = Math.round((totalUsVmtKm / 100) * nb.manual.crashesPer100MKm);
  const manualTotalFatalities = nb.manual.usTotalDeaths;
  const autoTotalCrashes = sgo.totalUnique;
  const autoTotalFatalities = sgo.adasFatalities + sgo.adsFatalities;

  const cards = useMemo(() => {
    if (selectedState) {
      const stateSharePct = (selectedState.sgoTotal / totalSgoNational) * 100;
      const shareLabel =
        selectedState.sgoTotal === 0
          ? '0% del país'
          : stateSharePct < 0.1
          ? '<0,1% del país'
          : `${formatNumber(stateSharePct, 1)}% del país`;

      const popDiff = selectedState.manualDeathsPer100kPop - US_AVG_DEATHS_PER_100K;
      const popBadge =
        Math.abs(popDiff) < 0.5
          ? 'igual a EE. UU.'
          : popDiff > 0
          ? `+${formatNumber(popDiff, 1)} vs EE. UU.`
          : `${formatNumber(popDiff, 1)} vs EE. UU.`;

      const autoBarPct =
        metric === 'crashes'
          ? selectedState.sgoTotal > 0
            ? Math.max(6, (selectedState.sgoTotal / maxStateSgoTotal) * 100)
            : 0
          : selectedState.sgoFatalities > 0
          ? Math.max(8, (selectedState.sgoFatalities / maxStateSgoFatalities) * 100)
          : 0;

      const manualBarPct = Math.max(
        8,
        (selectedState.manualDeathsPer100kPop / maxStateDeathsPer100k) * 100
      );

      return [
        {
          key: 'autopilot' as TransportMode,
          label: 'Autopilotados',
          scope: selectedState.name,
          barLabel:
            metric === 'crashes' ? 'Choques (leves a graves)' : 'Fallecidos reportados',
          barValue:
            metric === 'crashes'
              ? formatNumber(selectedState.sgoTotal)
              : formatNumber(selectedState.sgoFatalities),
          barPct: autoBarPct,
          barFillClass:
            metric === 'fatalities' ? 'mode-fatality' : 'mode-autopilot',
          barColor:
            metric === 'fatalities' ? 'var(--fatality)' : 'var(--autopilot)',
          badge: metric === 'crashes' ? shareLabel : null,
          badgeTone: 'autopilot' as const,
          totalLabel:
            metric === 'crashes'
              ? 'Con fallecidos · Tesla / Waymo'
              : 'Sobre choques totales (leves a graves)',
          totalValue:
            metric === 'crashes'
              ? `${formatNumber(selectedState.sgoFatalities)} · ${formatNumber(
                  selectedState.sgoTeslaTotal
                )} / ${formatNumber(selectedState.sgoWaymoTotal)}`
              : `${formatNumber(selectedState.sgoTotal)} choques`,
          sourceCaption: 'Reportes federales NHTSA 2021–2025 (sin km por estado)',
        },
        {
          key: 'manual' as TransportMode,
          label: 'Auto manual',
          scope: selectedState.name,
          barLabel: 'Muertes / 100k hab.',
          barValue: formatNumber(selectedState.manualDeathsPer100kPop, 1),
          barPct: manualBarPct,
          barFillClass: metric === 'fatalities' ? 'mode-fatality' : 'mode-manual',
          barColor: metric === 'fatalities' ? 'var(--fatality)' : 'var(--manual)',
          badge: popBadge,
          badgeTone: (popDiff > 0 ? 'fatality' : 'autopilot') as 'fatality' | 'autopilot',
          totalLabel: 'Fallecidos (2021–2025)',
          totalValue: `${formatNumber(selectedState.manualDeaths)} (~${formatNumber(
            Math.round(selectedState.manualDeaths / 5)
          )}/año)`,
          sourceCaption: 'Registro federal IIHS / NHTSA 2021–2025',
        },
      ];
    }

    return [
      {
        key: 'autopilot' as TransportMode,
        label: 'Autopilotados',
        scope: activeScenario.scope,
        barLabel:
          metric === 'crashes' ? 'Choques / M km' : 'Fallecidos / M km',
        barValue: formatPerMillionKmValue(
          metric === 'crashes' ? autoCrashRate : autoFatalRate,
          metric
        ),
        barPct:
          metric === 'crashes'
            ? Math.max(8, (autoCrashRate / maxCrash) * 100)
            : autoFatalRate > 0
            ? Math.max(8, (autoFatalRate / maxFatal) * 100)
            : 0,
        barFillClass:
          metric === 'fatalities' || scenario === 'city_robotaxi'
            ? 'mode-fatality'
            : 'mode-autopilot',
        barColor:
          metric === 'fatalities' || scenario === 'city_robotaxi'
            ? 'var(--fatality)'
            : 'var(--autopilot)',
        badge: metric === 'crashes' ? activeScenario.badge : null,
        badgeTone: activeScenario.badgeTone ?? ('autopilot' as const),
        totalLabel:
          metric === 'crashes' ? 'Choques totales' : 'Fallecidos totales',
        totalValue:
          metric === 'crashes'
            ? activeScenario.totalCrashesLabel ?? formatNumber(autoTotalCrashes)
            : activeScenario.totalFatalitiesLabel ?? formatNumber(autoTotalFatalities),
        sourceCaption:
          scenario === 'highway'
            ? 'Tesla Q3 2025 · solo choques con airbag (autopista)'
            : 'Reportes federales NHTSA 2025–2026 · todos los choques (ciudad)',
      },
      {
        key: 'manual' as TransportMode,
        label: 'Auto manual',
        scope: 'Estados Unidos',
        barLabel:
          metric === 'crashes' ? 'Choques / M km' : 'Fallecidos / M km',
        barValue: formatPerMillionKmValue(
          metric === 'crashes' ? manualCrashRate : manualFatalRate,
          metric
        ),
        barPct:
          metric === 'crashes'
            ? Math.max(8, (manualCrashRate / maxCrash) * 100)
            : Math.max(8, (manualFatalRate / maxFatal) * 100),
        barFillClass: metric === 'fatalities' ? 'mode-fatality' : 'mode-manual',
        barColor: metric === 'fatalities' ? 'var(--fatality)' : 'var(--manual)',
        badge: null,
        badgeTone: 'autopilot' as const,
        totalLabel:
          metric === 'crashes' ? 'Choques totales' : 'Fallecidos totales',
        totalValue:
          metric === 'crashes'
            ? `~${formatNumber(manualTotalCrashes / 1_000_000, 1)} M`
            : formatNumber(manualTotalFatalities),
        sourceCaption: 'Registro federal NHTSA 2021–2025 · todos los caminos EE. UU.',
      },
    ];
  }, [
    selectedState,
    metric,
    totalSgoNational,
    maxStateSgoTotal,
    maxStateSgoFatalities,
    maxStateDeathsPer100k,
    activeScenario,
    autoCrashRate,
    autoFatalRate,
    maxCrash,
    maxFatal,
    scenario,
    autoTotalCrashes,
    autoTotalFatalities,
    manualCrashRate,
    manualFatalRate,
    manualTotalCrashes,
    manualTotalFatalities,
  ]);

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

            {card.key === 'autopilot' && !selectedState && (
              <div
                className="odd-scenario-switch two-cols"
                role="group"
                aria-label="Escenario de manejo"
                onClick={(e) => e.stopPropagation()}
              >
                {SCENARIO_ORDER.map((id) => {
                  const cfg = AUTOPILOT_SCENARIOS[id];
                  const active = scenario === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`odd-scenario-btn ${active ? 'active' : ''} ${
                        id === 'city_robotaxi' && active ? 'is-alert' : ''
                      }`}
                      onClick={() => {
                        onChangeScenario(id);
                        if (mode !== 'autopilot') onSelectMode('autopilot');
                      }}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            )}

            <CollapsibleCarStage type={card.key} isActive={isActive} />

            <div className="dual-bars">
              <div className="dual-bar-item is-focused">
                <div className="dual-bar-head">
                  <span className="dual-bar-label">
                    {card.barLabel}
                    {card.badge && (
                      <span className={`scenario-badge tone-${card.badgeTone}`}>
                        {card.badge}
                      </span>
                    )}
                  </span>
                  <span className="dual-bar-val mono" style={{ color: card.barColor }}>
                    {card.barValue}
                  </span>
                </div>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className={`bar-fill ${card.barFillClass}`}
                    style={{ width: `${card.barPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="card-source-caption">{card.sourceCaption}</div>

            <div
              className={`card-totals-collapse ${isActive ? 'is-open' : ''}`}
              aria-hidden={!isActive}
            >
              <div className="card-totals-collapse-inner">
                <div className="card-totals">
                  <div className="card-total-box">
                    <span>{card.totalLabel}</span>
                    <strong
                      className="mono"
                      style={
                        metric === 'fatalities'
                          ? { color: 'var(--fatality)' }
                          : undefined
                      }
                    >
                      {card.totalValue}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </aside>
  );
};

import React, { useMemo } from 'react';
import type {
  AutopilotScenarioId,
  MapViewMode,
  MetricKey,
  SafetyDataset,
  StateMetrics,
  TransportMode,
} from '../types/safety';
import {
  AUTOPILOT_SCENARIOS,
  HUMAN_MINOR_CRASHES_PER_100M_KM,
} from '../data/reliabilityEvidence';
import { formatNumber, formatPerMillionKmValue } from '../utils/formatters';
import { CarModel3D } from './cars/CarModel3D';

const SCENARIO_ORDER: AutopilotScenarioId[] = ['highway', 'city_robotaxi'];
const US_AVG_DEATHS_PER_100K = 11.5;

interface ComparisonBlocksProps {
  dataset: SafetyDataset;
  metric: MetricKey;
  mode: TransportMode;
  scenario: AutopilotScenarioId;
  viewMode: MapViewMode;
  selectedState: StateMetrics | null;
  onSelectMode: (m: TransportMode) => void;
  onChangeScenario: (s: AutopilotScenarioId) => void;
}

export const ComparisonBlocks: React.FC<ComparisonBlocksProps> = ({
  dataset,
  metric,
  mode,
  scenario,
  viewMode,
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
    maxStateManualDeaths,
    totalSgoNational,
  } = useMemo(() => {
    let vmt = 0;
    let maxSgo = 1;
    let maxSgoFat = 1;
    let maxPopRate = 1;
    let maxManualDeaths = 1;
    let totalSgo = 0;
    for (const st of Object.values(dataset.states)) {
      vmt += st.manualVmtMillionsKm;
      totalSgo += st.sgoTotal;
      if (st.sgoTotal > maxSgo) maxSgo = st.sgoTotal;
      if (st.sgoFatalities > maxSgoFat) maxSgoFat = st.sgoFatalities;
      if (st.manualDeathsPer100kPop > maxPopRate) maxPopRate = st.manualDeathsPer100kPop;
      if (st.manualDeaths > maxManualDeaths) maxManualDeaths = st.manualDeaths;
    }
    return {
      totalUsVmtKm: vmt,
      maxStateSgoTotal: maxSgo,
      maxStateSgoFatalities: maxSgoFat,
      maxStateDeathsPer100k: maxPopRate,
      maxStateManualDeaths: maxManualDeaths,
      totalSgoNational: Math.max(1, totalSgo),
    };
  }, [dataset.states]);

  const manualCrashRate =
    scenario === 'city_robotaxi'
      ? HUMAN_MINOR_CRASHES_PER_100M_KM
      : nb.manual.crashesPer100MKm;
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

      const manualBarPct =
        metric === 'fatalities'
          ? Math.max(8, (selectedState.manualDeaths / maxStateManualDeaths) * 100)
          : Math.max(8, (selectedState.manualDeathsPer100kPop / maxStateDeathsPer100k) * 100);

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
          barLabel:
            metric === 'fatalities' ? 'Fallecidos (2021–2025)' : 'Muertes / 100k hab.',
          barValue:
            metric === 'fatalities'
              ? formatNumber(selectedState.manualDeaths)
              : formatNumber(selectedState.manualDeathsPer100kPop, 1),
          barPct: manualBarPct,
          barFillClass: metric === 'fatalities' ? 'mode-fatality' : 'mode-manual',
          barColor: metric === 'fatalities' ? 'var(--fatality)' : 'var(--manual)',
          badge: popBadge,
          badgeTone: (popDiff > 0 ? 'fatality' : 'autopilot') as 'fatality' | 'autopilot',
          totalLabel:
            metric === 'fatalities' ? 'Muertes / 100k hab.' : 'Fallecidos (2021–2025)',
          totalValue:
            metric === 'fatalities'
              ? `${formatNumber(selectedState.manualDeathsPer100kPop, 1)} / 100k hab.`
              : `${formatNumber(selectedState.manualDeaths)} (~${formatNumber(
                  Math.round(selectedState.manualDeaths / 5)
                )}/año)`,
          sourceCaption:
            metric === 'fatalities'
              ? 'Registro federal IIHS / NHTSA 2021–2025'
              : 'Registro IIHS / NHTSA 2021–2025 · sin choques leves por estado',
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
            : 'NHTSA SGO jun. 2025 – ene. 2026 · todos los choques (ciudad)',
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
          metric === 'fatalities'
            ? 'Fallecidos totales'
            : scenario === 'city_robotaxi'
            ? 'Referencia humana'
            : 'Choques totales',
        totalValue:
          metric === 'fatalities'
            ? formatNumber(manualTotalFatalities)
            : scenario === 'city_robotaxi'
            ? '1 cada 369.000 km'
            : `~${formatNumber(manualTotalCrashes / 1_000_000, 1)} M`,
        sourceCaption:
          metric === 'fatalities'
            ? 'Registro federal NHTSA 2021–2025 · todos los caminos EE. UU.'
            : scenario === 'city_robotaxi'
            ? 'Tesla / NHTSA · choques leves incluidos (229k mi)'
            : 'NHTSA / Tesla · choques graves / airbag (todos los caminos)',
      },
    ];
  }, [
    selectedState,
    metric,
    totalSgoNational,
    maxStateSgoTotal,
    maxStateSgoFatalities,
    maxStateDeathsPer100k,
    maxStateManualDeaths,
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

  const headerMeta = selectedState
    ? selectedState.name
    : metric === 'crashes'
    ? 'Choques / M km'
    : 'Fallecidos / M km';

  return (
    <section
      className="comparison-card is-fixed-card"
      aria-label="Comparativa por tipo de vehículo"
    >
      <div className="comparison-card-head">
        <span className="comparison-card-unit mono">{headerMeta}</span>

        {!selectedState && (
          <div
            className="odd-scenario-switch two-cols is-inline"
            role="group"
            aria-label="Escenario de manejo"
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
      </div>

      <div className="comparison-grid">
        {cards.map((card) => {
          const isActive = mode === card.key;
          return (
            <article
              key={card.key}
              className={`comparison-tile mode-${card.key} ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelectMode(card.key)}
            >
              <div className="comparison-tile-head">
                <span className={`comparison-row-name mode-${card.key}`}>
                  <span className={`dot dot-${card.key}`} />
                  {card.label}
                </span>
                {viewMode === 'detailed' && (
                  <span className="comparison-tile-scope">{card.scope}</span>
                )}
              </div>

              <CarModel3D type={card.key} isExiting={false} />

              <div className="comparison-tile-kpi">
                <strong className="comparison-kpi-val mono" style={{ color: card.barColor }}>
                  {card.barValue}
                </strong>
                {card.badge && (
                  <span className={`scenario-badge tone-${card.badgeTone}`}>
                    {card.badge}
                  </span>
                )}
              </div>

              <div className="bar-track" aria-hidden="true">
                <div
                  className={`bar-fill ${card.barFillClass}`}
                  style={{ width: `${card.barPct}%` }}
                />
              </div>

              {viewMode === 'detailed' ? (
                <>
                  <div className="comparison-tile-detail-foot">
                    <span>{card.totalLabel}</span>
                    <strong className="mono">{card.totalValue}</strong>
                  </div>
                  <div className="comparison-tile-source">{card.sourceCaption}</div>
                </>
              ) : (
                <div className="comparison-tile-foot mono">{card.totalValue}</div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};

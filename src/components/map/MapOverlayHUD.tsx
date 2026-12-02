import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Flag, MapPin, Route, X } from 'lucide-react';
import type {
  CityHub,
  MetricKey,
  SafetyDataset,
  StateMetrics,
  TransportMode,
} from '../../types/safety';
import { formatNumber, formatPerMillionKm } from '../../utils/formatters';
import type { HoveredTooltipInfo } from './USMap3D';

interface MapOverlayHUDProps {
  dataset: SafetyDataset;
  metric: MetricKey;
  mode: TransportMode;
  selectedState: StateMetrics | null;
  selectedHub: CityHub | null;
  tooltip: HoveredTooltipInfo | null;
  selectedTooltip: HoveredTooltipInfo | null;
  showRoutes: boolean;
  showPoints: boolean;
  onChangeMetric: (m: MetricKey) => void;
  onToggleRoutes: () => void;
  onTogglePoints: () => void;
  onPrevState: () => void;
  onNextState: () => void;
  onClearSelection: () => void;
}

const MODE_LABELS: Record<TransportMode, string> = {
  autopilot: 'Autopilotados',
  manual: 'Auto manual',
};

export const MapOverlayHUD: React.FC<MapOverlayHUDProps> = ({
  dataset,
  metric,
  mode,
  selectedState,
  selectedHub,
  tooltip,
  selectedTooltip,
  showRoutes,
  showPoints,
  onChangeMetric,
  onToggleRoutes,
  onTogglePoints,
  onPrevState,
  onNextState,
  onClearSelection,
}) => {
  const stateCardData = useMemo(() => {
    if (!selectedState) return null;
    const nb = dataset.nationalBenchmarks;

    if (mode === 'autopilot') {
      const autopilotEstVmtKm =
        selectedHub?.milesMillions !== undefined
          ? selectedHub.milesMillions * dataset.mileToKm
          : selectedState.sgoAdasTotal * nb.autopilot.teslaKmPerCrashM +
            selectedState.sgoAdsTotal * 0.6;

      return {
        rows: [
          {
            label: `Tasa (${metric === 'crashes' ? 'accidentes' : 'fatalidades'})`,
            value: formatPerMillionKm(
              metric === 'crashes'
                ? nb.autopilot.crashesPer100MKm
                : nb.autopilot.fatalitiesPer100MKm,
              metric
            ),
            color: metric === 'fatalities' ? 'var(--fatality)' : 'var(--autopilot)',
            dotClass: 'dot-autopilot',
          },
          {
            label: 'Accidentes registrados',
            value: formatNumber(selectedState.sgoTotal),
          },
          {
            label: 'Asistidos (Tesla y otros)',
            value: formatNumber(selectedState.sgoAdasTotal),
          },
          {
            label: 'Autónomos urbanos (Waymo y otros)',
            value: formatNumber(selectedState.sgoAdsTotal),
          },
          {
            label: 'Fallecidos (autopilotados)',
            value: formatNumber(selectedState.sgoFatalities),
            color: 'var(--fatality)',
          },
          {
            label: 'Tránsito total',
            value:
              autopilotEstVmtKm > 0
                ? `${selectedHub?.milesMillions ? '' : '~'}${formatNumber(autopilotEstVmtKm, selectedHub?.milesMillions ? 1 : 0)} M km`
                : 'Sin registros',
          },
        ],
      };
    }

    const estCrashes = Math.round(
      (selectedState.manualVmtMillionsKm / 100) * selectedState.manualEstCrashesPer100MKm
    );
    const estInjuries = Math.round(
      (selectedState.manualVmtMillionsKm / 100) * selectedState.manualEstInjuriesPer100MKm
    );

    return {
      rows: [
        {
          label: `Tasa (${metric === 'crashes' ? 'accidentes' : 'fatalidades'})`,
          value: formatPerMillionKm(
            metric === 'crashes'
              ? selectedState.manualEstCrashesPer100MKm
              : selectedState.manualDeathsPer100MKm,
            metric
          ),
          color: metric === 'fatalities' ? 'var(--fatality)' : 'var(--manual)',
          dotClass: 'dot-manual',
        },
        {
          label: 'Accidentes estimados',
          value: `~${formatNumber(estCrashes)}`,
        },
        {
          label: 'Lesionados estimados',
          value: `~${formatNumber(estInjuries)}`,
        },
        {
          label: 'Fallecidos (auto manual)',
          value: formatNumber(selectedState.manualDeaths),
          color: 'var(--fatality)',
        },
        {
          label: 'Tasa poblacional',
          value: `${formatNumber(selectedState.manualDeathsPer100kPop, 1)} / 100k hab.`,
        },
        {
          label: 'Tránsito total',
          value: `${formatNumber(selectedState.manualVmtMillionsKm, 0)} M km`,
        },
      ],
    };
  }, [dataset, metric, mode, selectedHub, selectedState]);
  return (
    <>
      <div className="floating-controls">
        <div className="control-pill" role="group" aria-label="Métrica">
          <button
            type="button"
            className={`seg-btn ${metric === 'crashes' ? 'active' : ''}`}
            onClick={() => onChangeMetric('crashes')}
          >
            Accidentes
          </button>
          <button
            type="button"
            className={`seg-btn metric-fatalities ${metric === 'fatalities' ? 'active' : ''}`}
            onClick={() => onChangeMetric('fatalities')}
          >
            <span className="dot dot-fatality" />
            Fatalidades
          </button>
        </div>

        <button
          type="button"
          className={`chip-btn ${showRoutes ? 'active' : ''}`}
          onClick={onToggleRoutes}
        >
          <Route size={14} />
          Rutas
        </button>

        <button
          type="button"
          className={`chip-btn ${showPoints ? 'active' : ''}`}
          onClick={onTogglePoints}
        >
          <MapPin size={14} />
          Puntos
        </button>
        <a className="chip-btn map-final-link" href="#final">
          <Flag size={14} aria-hidden="true" />
          Final
        </a>
      </div>

      <div className="period-badge mono">Período 2021–2025</div>

      <div className="left-detail-stack">
        {selectedState && stateCardData && (
          <section className="state-detail-card" aria-label={`Estadísticas de ${selectedState.name}`}>
            <div className="state-detail-header">
              <div className="state-title-wrap">
                <h2 className="state-detail-title">
                  {selectedHub ? `${selectedHub.name}, ${selectedState.name}` : selectedState.name}
                </h2>
              </div>
              <div className="state-header-actions">
                <button
                  type="button"
                  className="state-close-btn"
                  onClick={onPrevState}
                  title="Estado anterior (←)"
                  aria-label="Estado anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  className="state-close-btn"
                  onClick={onNextState}
                  title="Estado siguiente (→)"
                  aria-label="Estado siguiente"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="state-close-btn"
                  onClick={onClearSelection}
                  title="Volver a todo el país (Esc)"
                  aria-label="Cerrar vista de estado y volver a todo el país"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className={`state-mode-pill mode-${mode}`}>
              <span className={`dot dot-${mode}`} />
              {MODE_LABELS[mode]}
            </div>

            <div className="state-stat-list">
              {stateCardData.rows.map((row) => (
                <div className="state-stat-row" key={row.label}>
                  <span className="state-stat-label">
                    {row.dotClass && <span className={`dot ${row.dotClass}`} />}
                    {row.label}
                  </span>
                  <span
                    className="state-stat-value mono"
                    style={row.color ? { color: row.color } : undefined}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {selectedTooltip && (
        <div
          className={`state-center-tooltip is-selected mode-${mode}`}
          style={{
            left: selectedTooltip.x,
            top: selectedTooltip.y,
          }}
        >
          <span>{selectedTooltip.name}</span>
          <span className="state-tooltip-code mono">{selectedTooltip.code}</span>
        </div>
      )}

      {tooltip && tooltip.code !== selectedTooltip?.code && (
        <div
          className="state-center-tooltip"
          style={{
            left: tooltip.x,
            top: tooltip.y,
          }}
        >
          <span>{tooltip.name}</span>
          <span className="state-tooltip-code mono">{tooltip.code}</span>
        </div>
      )}

      <div className="bottom-left-watermark">
        DATA4QUALITY 2026 · Trabajo Final Integrador · AACSW · UTN FRRe
      </div>
    </>
  );
};

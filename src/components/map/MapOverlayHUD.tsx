import React from 'react';
import { ChevronLeft, ChevronRight, MapPin, Route, X } from 'lucide-react';
import type { CityHub, MetricKey, StateMetrics } from '../../types/safety';
import { formatNumber, formatPerMillionKm } from '../../utils/formatters';
import type { HoveredTooltipInfo } from './USMap3D';

interface MapOverlayHUDProps {
  metric: MetricKey;
  selectedState: StateMetrics | null;
  selectedStateNumber: number | null;
  totalStates: number;
  selectedHub: CityHub | null;
  tooltip: HoveredTooltipInfo | null;
  showRoutes: boolean;
  showPoints: boolean;
  onChangeMetric: (m: MetricKey) => void;
  onToggleRoutes: () => void;
  onTogglePoints: () => void;
  onPrevState: () => void;
  onNextState: () => void;
  onClearSelection: () => void;
}

export const MapOverlayHUD: React.FC<MapOverlayHUDProps> = ({
  metric,
  selectedState,
  selectedStateNumber,
  totalStates,
  selectedHub,
  tooltip,
  showRoutes,
  showPoints,
  onChangeMetric,
  onToggleRoutes,
  onTogglePoints,
  onPrevState,
  onNextState,
  onClearSelection,
}) => {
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
      </div>

      <div className="period-badge mono">Período 2021–2024</div>

      <div className="left-detail-stack">
        {selectedState && (
          <section className="state-detail-card" aria-label={`Estadísticas de ${selectedState.name}`}>
            <div className="state-detail-header">
              <div className="state-title-wrap">
                {selectedStateNumber !== null && (
                  <span className="state-order-badge mono">
                    #{selectedStateNumber}/{totalStates}
                  </span>
                )}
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

            <div className="state-stat-list">
              <div className="state-stat-row">
                <span className="state-stat-label">
                  <span className="dot dot-manual" />
                  Auto manual ({metric === 'crashes' ? 'accidentes' : 'fatalidades'})
                </span>
                <span className="state-stat-value mono" style={{ color: 'var(--manual)' }}>
                  {formatPerMillionKm(
                    metric === 'crashes'
                      ? selectedState.manualEstCrashesPer100MKm
                      : selectedState.manualDeathsPer100MKm,
                    metric
                  )}
                </span>
              </div>

              <div className="state-stat-row">
                <span className="state-stat-label">
                  <span className="dot dot-autopilot" />
                  Autopilotados registrados
                </span>
                <span className="state-stat-value mono" style={{ color: 'var(--autopilot)' }}>
                  {metric === 'fatalities'
                    ? `${formatNumber(selectedState.sgoFatalities)} fatalidades`
                    : `${formatNumber(selectedState.sgoTotal)} accidentes`}
                </span>
              </div>

              <div className="state-stat-row">
                <span className="state-stat-label">Asistidos (Tesla y otros)</span>
                <span className="state-stat-value mono">
                  {formatNumber(selectedState.sgoAdasTotal)}
                </span>
              </div>

              <div className="state-stat-row">
                <span className="state-stat-label">Autónomos urbanos (Waymo y otros)</span>
                <span className="state-stat-value mono">
                  {formatNumber(selectedState.sgoAdsTotal)}
                </span>
              </div>

              <div className="state-stat-row">
                <span className="state-stat-label">Tránsito del estado</span>
                <span className="state-stat-value mono">
                  {formatNumber(selectedState.manualVmtMillionsKm, 0)} M km
                </span>
              </div>

              <div className="state-stat-row">
                <span className="state-stat-label">Fallecidos viales</span>
                <span className="state-stat-value mono" style={{ color: 'var(--fatality)' }}>
                  {formatNumber(selectedState.manualDeaths)}
                </span>
              </div>
            </div>

            <p className="state-sub-note">
              {selectedHub
                ? selectedHub.detail
                : selectedState.hasLocalChauffeurData
                ? 'En Nueva York taxis y apps registran entre 1,47 y 1,94 incidentes con heridos por millón de km en tráfico urbano denso.'
                : 'Para Con chofer, Uber publica únicamente la tasa nacional de Estados Unidos (0,0054 fatalidades / M km).'}
            </p>
          </section>
        )}
      </div>

      {tooltip && (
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

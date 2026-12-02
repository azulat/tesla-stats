import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  MapPin,
  Route,
  X,
} from 'lucide-react';
import type {
  CityHub,
  MetricKey,
  SafetyDataset,
  StateMetrics,
  TransportMode,
} from '../../types/safety';
import {
  EXTRA_SOURCES,
  ISEECARS_AUDIT,
  NHTSA_EA22002,
  STORY_STEPS,
} from '../../data/reliabilityEvidence';
import { formatNumber } from '../../utils/formatters';
import type { HoveredTooltipInfo } from './USMap3D';

interface MapOverlayHUDProps {
  dataset: SafetyDataset;
  metric: MetricKey;
  mode: TransportMode;
  activeStep: number | null;
  showSourcesDrawer: boolean;
  selectedState: StateMetrics | null;
  selectedHub: CityHub | null;
  tooltip: HoveredTooltipInfo | null;
  selectedTooltip: HoveredTooltipInfo | null;
  showRoutes: boolean;
  showPoints: boolean;
  onChangeMetric: (m: MetricKey) => void;
  onToggleRoutes: () => void;
  onTogglePoints: () => void;
  onOpenSources: () => void;
  onCloseSources: () => void;
  onSelectStep: (stepId: number | null) => void;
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
  activeStep,
  showSourcesDrawer,
  selectedState,
  selectedHub,
  tooltip,
  selectedTooltip,
  showRoutes,
  showPoints,
  onChangeMetric,
  onToggleRoutes,
  onTogglePoints,
  onOpenSources,
  onCloseSources,
  onSelectStep,
  onPrevState,
  onNextState,
  onClearSelection,
}) => {
  const currentStep =
    activeStep !== null
      ? STORY_STEPS.find((s) => s.id === activeStep) ?? null
      : null;

  const allSources = useMemo(
    () =>
      [...EXTRA_SOURCES, ...dataset.sources].filter(
        (src) =>
          !src.id.toLowerCase().includes('ansv') &&
          !src.id.toLowerCase().includes('argentina')
      ),
    [dataset.sources]
  );

  const totalSgoNational = useMemo(
    () =>
      Math.max(
        1,
        Object.values(dataset.states).reduce((acc, st) => acc + st.sgoTotal, 0)
      ),
    [dataset.states]
  );

  const stateCardData = useMemo(() => {
    if (!selectedState) return null;

    if (mode === 'autopilot') {
      const sharePct = (selectedState.sgoTotal / totalSgoNational) * 100;
      const shareText =
        selectedState.sgoTotal === 0
          ? '0%'
          : sharePct < 0.1
          ? '<0,1%'
          : `${formatNumber(sharePct, 1)}%`;

      return {
        sourceLabel: 'NHTSA SGO · 2021–2025',
        footnote:
          'Incluye desde roces leves hasta choques graves reportados a la NHTSA. No implica culpa ni hay datos de km por estado.',
        rows: [
          {
            label: 'Choques totales (leves a graves)',
            value: `${formatNumber(selectedState.sgoTotal)} (${shareText} de EE. UU.)`,
            color: 'var(--autopilot)',
            dotClass: 'dot-autopilot',
          },
          {
            label: 'Tesla / Waymo',
            value: `${formatNumber(selectedState.sgoTeslaTotal)} Tesla · ${formatNumber(
              selectedState.sgoWaymoTotal
            )} Waymo`,
          },
          {
            label: 'Entorno (autopista / ciudad)',
            value: `${formatNumber(selectedState.sgoHighwayCount)} autop. · ${formatNumber(
              selectedState.sgoUrbanCount
            )} ciudad`,
          },
          {
            label: 'Con heridos',
            value: formatNumber(selectedState.sgoInjuries),
          },
          {
            label: 'Fallecidos',
            value: formatNumber(selectedState.sgoFatalities),
            color: 'var(--fatality)',
          },
        ],
      };
    }

    return {
      sourceLabel: 'IIHS / FARS · 2021–2025',
      footnote: 'Registro federal oficial de mortalidad vial (IIHS / NHTSA FARS).',
      rows: [
        {
          label: 'Fallecidos (acum. 5 años)',
          value: formatNumber(selectedState.manualDeaths),
          color: 'var(--fatality)',
          dotClass: 'dot-manual',
        },
        {
          label: 'Promedio anual',
          value: `~${formatNumber(Math.round(selectedState.manualDeaths / 5))} / año`,
        },
        {
          label: 'Tasa poblacional',
          value: `${formatNumber(selectedState.manualDeathsPer100kPop, 1)} / 100k hab. (EE. UU.: 11,5)`,
        },
        {
          label: 'Tasa por distancia',
          value: `${formatNumber(selectedState.manualDeathsPer100MKm, 2)} / 100M km (EE. UU.: 0,74)`,
        },
        {
          label: 'Población',
          value: formatNumber(selectedState.manualPopulation),
        },
        {
          label: 'Tránsito total (5 años)',
          value: `${formatNumber(selectedState.manualVmtMillionsKm, 0)} M km`,
        },
      ],
    };
  }, [mode, selectedState, totalSgoNational]);

  return (
    <>
      <div className="floating-controls">
        <div className="control-pill" role="group" aria-label="Métrica">
          <button
            type="button"
            className={`seg-btn ${metric === 'crashes' ? 'active' : ''}`}
            onClick={() => onChangeMetric('crashes')}
            title="Todos los choques reportados (leves a graves)"
          >
            Choques
          </button>
          <button
            type="button"
            className={`seg-btn metric-fatalities ${metric === 'fatalities' ? 'active' : ''}`}
            onClick={() => onChangeMetric('fatalities')}
            title="Solo incidentes con víctimas fatales"
          >
            <span className="dot dot-fatality" />
            Fallecidos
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

      <div className="top-right-controls">
        <button
          type="button"
          className="chip-btn"
          onClick={onOpenSources}
          title="Fuentes oficiales, auditoría y metodología"
        >
          <BookOpen size={14} />
          Fuentes y datos
        </button>
      </div>

      <div className="left-detail-stack">
        {currentStep ? (
          <section
            className="state-detail-card story-card"
            aria-label={`Paso ${currentStep.id} de ${STORY_STEPS.length}`}
          >
            <div className="state-detail-header">
              <div className="story-header-meta">
                <span className="story-step-kicker mono">
                  Paso {currentStep.id}/{STORY_STEPS.length}
                </span>
                <span className="story-quality-tag">{currentStep.qualityTag}</span>
              </div>
              <button
                type="button"
                className="state-close-btn"
                onClick={() => onSelectStep(null)}
                title="Cerrar guía y explorar libremente"
                aria-label="Cerrar guía y explorar libremente"
              >
                <X size={14} />
              </button>
            </div>

            <h2 className="story-title">{currentStep.title}</h2>
            <p className="story-lead">{currentStep.lead}</p>

            {currentStep.stats.length > 0 && (
              <div className="story-stats-list">
                {currentStep.stats.map((st) => (
                  <div className="story-stat-row" key={st.label}>
                    <strong
                      className="story-stat-val mono"
                      style={
                        st.accent === 'fatality'
                          ? { color: 'var(--fatality)' }
                          : st.accent === 'autopilot'
                          ? { color: 'var(--autopilot)' }
                          : undefined
                      }
                    >
                      {st.value}
                    </strong>
                    <span className="story-stat-label">{st.label}</span>
                  </div>
                ))}
              </div>
            )}

            {currentStep.compareColumns && (
              <div className="story-compare-grid">
                {[currentStep.compareColumns.left, currentStep.compareColumns.right].map(
                  (col) => (
                    <div className={`story-compare-col tone-${col.tone}`} key={col.title}>
                      <div className="story-compare-head">
                        <strong>{col.title}</strong>
                        <span className="story-compare-badge mono">{col.badge}</span>
                      </div>
                      <ul className="story-compare-list">
                        {col.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  )
                )}
              </div>
            )}

            {currentStep.showFailureBars && (
              <div className="story-failures-block">
                <div className="ea-pattern-list">
                  {NHTSA_EA22002.patterns.map((p) => (
                    <div className="ea-pattern-item" key={p.label}>
                      <div className="ea-pattern-head">
                        <span>{p.label}</span>
                        <strong className="mono">{p.count}</strong>
                      </div>
                      <div className="bar-track" aria-hidden="true">
                        <div
                          className="bar-fill mode-autopilot"
                          style={{
                            width: `${Math.round((p.count / NHTSA_EA22002.analyzed) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {currentStep.failureFootnote && (
                  <div className="story-failure-chips">
                    {currentStep.failureFootnote.map((item) => (
                      <span className="story-failure-chip" key={item}>
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="story-takeaway">{currentStep.takeaway}</div>

            <div className="story-nav-footer">
              <button
                type="button"
                className="story-nav-btn"
                disabled={currentStep.id === 1}
                onClick={() => onSelectStep(Math.max(1, currentStep.id - 1))}
              >
                <ArrowLeft size={14} />
                Anterior
              </button>
              {currentStep.id < STORY_STEPS.length ? (
                <button
                  type="button"
                  className="story-nav-btn is-primary"
                  onClick={() => onSelectStep(currentStep.id + 1)}
                >
                  Siguiente
                  <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  className="story-nav-btn is-primary"
                  onClick={() => onSelectStep(1)}
                >
                  Volver al inicio
                </button>
              )}
            </div>
          </section>
        ) : selectedState && stateCardData ? (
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

              <div className="state-pills-row">
                <div className={`state-mode-pill mode-${mode}`}>
                  <span className={`dot dot-${mode}`} />
                  {MODE_LABELS[mode]}
                </div>
                <span className="state-source-badge mono">{stateCardData.sourceLabel}</span>
              </div>

              {selectedHub && (
                <div
                  className={`hub-case-box ${
                    selectedHub.kind === 'case_study' ? 'is-case-study' : ''
                  }`}
                >
                  {selectedHub.caseBadge && (
                    <span className="hub-case-badge mono">{selectedHub.caseBadge}</span>
                  )}
                  <div className="hub-case-headline">{selectedHub.headline}</div>
                  <div className="hub-case-metric">{selectedHub.metricLabel}</div>
                  <p className="hub-case-detail">{selectedHub.detail}</p>
                  {selectedHub.caseFacts && selectedHub.caseFacts.length > 0 && (
                    <div className="hub-case-facts">
                      {selectedHub.caseFacts.map((fact) => (
                        <div className="hub-case-fact-row" key={fact.label}>
                          <span>{fact.label}</span>
                          <strong
                            className="mono"
                            style={
                              fact.accent === 'fatality'
                                ? { color: 'var(--fatality)' }
                                : undefined
                            }
                          >
                            {fact.value}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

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

              <p className="state-source-note">{stateCardData.footnote}</p>

              <button
                type="button"
                className="back-to-story-link"
                onClick={() => onSelectStep(1)}
              >
                Volver al recorrido guiado →
              </button>
            </section>
          ) : (
            <div className="freeroam-hint-pill">
              <strong>Modo libre</strong> · Hacé clic en cualquier estado o pin para ver sus datos reales (2021–2025)
            </div>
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

      <div className="presentation-dock" aria-label="Modo de navegación">
        <div className="presentation-stepper">
          {STORY_STEPS.map((step) => (
            <button
              key={step.id}
              type="button"
              className={`act-btn ${activeStep === step.id ? 'active' : ''}`}
              onClick={() => onSelectStep(activeStep === step.id ? null : step.id)}
              title={`Atajo teclado: ${step.id}`}
            >
              {step.navLabel}
            </button>
          ))}
          <span className="stepper-divider" aria-hidden="true" />
          <button
            type="button"
            className={`act-btn is-freeroam ${activeStep === null ? 'active' : ''}`}
            onClick={() => onSelectStep(null)}
            title="Explorar el mapa libremente (Esc)"
          >
            Explorar mapa
          </button>
        </div>
      </div>

      {showSourcesDrawer && (
        <div
          className="sources-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Fuentes, auditoría de métricas y referencia local"
          onClick={onCloseSources}
        >
          <div className="sources-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="sources-drawer-header">
              <div>
                <h2 className="sources-drawer-title">Fuentes, Auditoría y Metodología</h2>
                <p className="sources-drawer-subtitle">
                  Datos corroborados · Conversión unificada 1 milla = 1,60934 km
                </p>
              </div>
              <button
                type="button"
                className="state-close-btn"
                onClick={onCloseSources}
                aria-label="Cerrar panel de fuentes"
              >
                <X size={15} />
              </button>
            </div>

            <div className="sources-drawer-body">
              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  Detalle técnico NHTSA {NHTSA_EA22002.id} ({NHTSA_EA22002.period})
                </h3>
                <div className="audit-highlight-grid">
                  <div className="audit-stat-box">
                    <span>Choques revisados / analizados</span>
                    <strong className="mono">
                      {formatNumber(NHTSA_EA22002.reviewed)} → {formatNumber(NHTSA_EA22002.analyzed)}
                    </strong>
                  </div>
                  <div className="audit-stat-box is-alert">
                    <span>Recall {NHTSA_EA22002.recallId} + {NHTSA_EA22002.queryId}</span>
                    <strong className="mono">
                      {formatNumber(NHTSA_EA22002.recallVehicles)} autos · +{NHTSA_EA22002.postOtaCrashes} post-OTA
                    </strong>
                  </div>
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  Auditoría de métricas: iSeeCars vs Snopes / IIHS
                </h3>
                <div className="audit-highlight-grid">
                  <div className="audit-stat-box is-alert">
                    <span>Tesla ({ISEECARS_AUDIT.window})</span>
                    <strong className="mono">{ISEECARS_AUDIT.teslaRate} / 1.000M mi</strong>
                  </div>
                  <div className="audit-stat-box">
                    <span>Promedio EE. UU. en estudio</span>
                    <strong className="mono">{ISEECARS_AUDIT.usAvgRate} / 1.000M mi</strong>
                  </div>
                </div>
                <ul className="drawer-bullet-list">
                  {ISEECARS_AUDIT.caveats.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">Fuentes primarias y corroboradas (EE. UU.)</h3>
                <div className="sources-list">
                  {allSources.map((src) => (
                    <article className="source-card" key={src.id}>
                      <div className="source-card-top">
                        <div>
                          <div className="source-card-title">{src.title}</div>
                          <div className="source-card-org">
                            {src.organization} · <span className="mono">{src.period}</span>
                          </div>
                        </div>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="source-ext-link"
                          aria-label={`Abrir fuente ${src.title}`}
                        >
                          <ExternalLink size={14} />
                        </a>
                      </div>
                      <p className="source-card-text">
                        <strong>Alcance:</strong> {src.scope}
                      </p>
                      <p className="source-card-text is-limit">
                        <strong>Limitación:</strong> {src.limitation}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      <div className="bottom-left-watermark">
        DATA4QUALITY 2026 · Trabajo Final Integrador · AACSW · UTN FRRe
      </div>
    </>
  );
};

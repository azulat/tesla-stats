import type {
  AutopilotScenarioId,
  CityHub,
  CityHubCaseFact,
  MapViewMode,
  MetricKey,
  PeriodId,
  SourceReference,
  SystemFilter,
  TransportMode,
} from '../types/safety';

export interface AutopilotScenarioConfig {
  id: AutopilotScenarioId;
  label: string;
  crashesPer100MKm: number;
  fatalitiesPer100MKm: number;
  scope: string;
  badge: string | null;
  badgeTone?: 'fatality' | 'autopilot';
  totalCrashesLabel?: string;
  totalFatalitiesLabel?: string;
}

export const HUMAN_MINOR_CRASHES_PER_100M_KM = 271.4;

export const AUTOPILOT_SCENARIOS: Record<AutopilotScenarioId, AutopilotScenarioConfig> = {
  highway: {
    id: 'highway',
    label: 'En autopista',
    crashesPer100MKm: 9.77,
    fatalitiesPer100MKm: 0.32,
    scope: 'Autopilot N2 · Autopista',
    badge: 'Solo airbag',
    badgeTone: 'autopilot',
    totalCrashesLabel: '3.432 choques',
    totalFatalitiesLabel: '61 fallecidos',
  },
  city_robotaxi: {
    id: 'city_robotaxi',
    label: 'En ciudad',
    crashesPer100MKm: 1087,
    fatalitiesPer100MKm: 0,
    scope: 'Robotaxi Austin',
    badge: '~4× más',
    badgeTone: 'fatality',
    totalCrashesLabel: '14 choques (1,3M km)',
    totalFatalitiesLabel: '0 fallecidos',
  },
};

export const NHTSA_EA22002 = {
  id: 'EA22-002',
  period: 'Ene. 2018 – Ago. 2023',
  reviewed: 956,
  discarded: 489,
  analyzed: 467,
  patterns: [
    { label: 'No frenó ante obstáculo', count: 211 },
    { label: 'Pavimento mojado', count: 145 },
    { label: 'Se desconectó sin aviso', count: 111 },
  ],
  fatalCrashes: 13,
  fatalities: 14,
  recallId: '23V-838',
  recallVehicles: 2031220,
  recallDate: 'Dic. 2023',
  queryId: 'RQ24-009',
  postOtaCrashes: 20,
  queryDate: 'Abr. 2024',
};

export const ISEECARS_AUDIT = {
  teslaRate: 5.6,
  usAvgRate: 2.8,
  unit: 'choques fatales / 1.000M millas',
  window: 'Modelos 2018–2022 (FARS)',
  caveats: [
    'Snopes advierte que iSeeCars normalizó con su propia estimación de millas (>8M autos en 2022), cuyos datos no son públicos ni auditables.',
    'El IIHS (que evalúa por modelo, no por marca) no incluyó ningún Tesla entre los 20 con mayor mortalidad de conductores y premió al Model Y 2024 como Top Safety Pick.',
    'El analista de iSeeCars (Karl Brauer) señaló que el resultado refleja comportamiento del conductor y condiciones de manejo tanto como diseño.',
  ],
};

export const KEY_LARGO_HUB: CityHub = {
  id: 'key-largo',
  name: 'Key Largo',
  state: 'FL',
  lon: -80.4473,
  lat: 25.0865,
  kind: 'case_study',
  caseBadge: 'FALLO USD 243M',
  headline: 'Condena ratificada por USD 243M (feb. 2026)',
  metricLabel: 'Piloto automático activo fuera de autopista a ~100 km/h (25/04/2019)',
  detail:
    'Un Tesla chocó un vehículo estacionado mientras el conductor buscaba su celular (1 fallecida, 1 herido grave). La Justicia asignó 33% de responsabilidad a Tesla por no bloquear su uso fuera de autopista.',
  caseFacts: [
    { label: 'Indemnización (33% Tesla)', value: 'USD 42,6 M' },
    { label: 'Multa punitiva (mismo juicio civil)', value: 'USD 200 M', accent: 'fatality' },
    { label: 'Total ratificado (feb. 2026)', value: 'USD 242,6 M (~243 M)', accent: 'fatality' },
  ],
};

export const HUB_ENRICHMENTS: Record<
  string,
  { caseBadge: string; caseFacts: CityHubCaseFact[] }
> = {
  aus: {
    caseBadge: 'ROBOTAXIS 2025–2026',
    caseFacts: [
      { label: 'Flota piloto en Austin', value: '~42 unidades (con operador)' },
      { label: 'Choques reportados (Austin)', value: '14 en ~1,3M km (jun. 2025 – ene. 2026)', accent: 'fatality' },
      { label: 'Frecuencia vs choques leves humanos', value: '1 / ~92.000 km (~4× peor)', accent: 'fatality' },
    ],
  },
  sf: {
    caseBadge: 'ROBOTAXIS 2025–2026',
    caseFacts: [
      { label: 'Piloto Austin (referencia Tesla)', value: '14 choques en ~1,3M km', accent: 'fatality' },
      { label: 'Condiciones de manejo', value: 'De día y con buen clima' },
      { label: 'Transparencia inicial', value: 'Detalles reservados bajo CBI' },
    ],
  },
};

export const EXTRA_SOURCES: SourceReference[] = [
  {
    id: 'nhtsa-ea22002',
    title: 'Investigación NHTSA EA22-002, Recall 23V-838 y Query RQ24-009',
    organization: 'NHTSA — Office of Defects Investigation',
    period: 'Ene. 2018 – Abr. 2024',
    url: 'https://static.nhtsa.gov/odi/inv/2022/INCLA-EA22002-14498.pdf',
    scope: '956 choques revisados, 467 analizados en profundidad (211 frontales, 145 baja tracción, 111 desactivación de Autosteer) y 13 fatales.',
    limitation: 'Cubre reportes bajo sospecha de uso de Autopilot; derivó en el retiro de 2.031.220 vehículos y una investigación posterior por 20 choques post-OTA.',
  },
  {
    id: 'robotaxis-2026',
    title: 'Reportes de choques de flota piloto Robotaxi (Austin)',
    organization: 'NHTSA SGO · Fortune · Electrek',
    period: 'Jun. 2025 – Ene. 2026',
    url: 'https://fortune.com/2026/02/18/tesla-robotaxi-safety-concerns-crashes-elon-musk-big-bet/',
    scope: '14 choques registrados en ~1,3M km (800.000 millas): 1 choque cada ~92.000 km (10,87 / M km), mayormente roces a baja velocidad bajo SGO, frente a 1 cada 369.000 km en choques leves humanos (2,71 / M km).',
    limitation: 'Operación acotada (~42 unidades en Austin con operador/seguimiento) y detalles parcialmente reservados bajo confidencialidad comercial (CBI).',
  },
  {
    id: 'key-largo-verdict',
    title: 'Fallo judicial civil federal — Caso Key Largo (25/04/2019)',
    organization: 'Corte Federal de Distrito (Miami) · CNA / Reuters',
    period: 'Veredicto ago. 2025 · Ratificado 20 feb. 2026',
    url: 'https://www.channelnewsasia.com/business/us-judge-upholds-243-million-verdict-against-tesla-over-fatal-autopilot-crash-5943166',
    scope: 'Condena de USD 242,6M (~243M): USD 42,6M compensatorios (33% de responsabilidad de Tesla sobre USD 129M) + USD 200M punitivos.',
    limitation: 'Caso civil federal específico en primera instancia; corresponde íntegramente al mismo juicio civil (no a una causa penal).',
  },
  {
    id: 'iseecars-snopes',
    title: 'Tasa de accidentes fatales por marca (iSeeCars) y verificación Snopes / IIHS',
    organization: 'iSeeCars / FARS · Snopes · IIHS',
    period: 'Modelos 2018–2022 (publicado nov. 2024 – ene. 2025)',
    url: 'https://www.snopes.com/news/2025/01/11/tesla-fatality-rates/',
    scope: 'iSeeCars reportó 5,6 accidentes fatales por 1.000M de millas para Tesla frente a 2,8 promedio nacional.',
    limitation: 'Snopes señala que iSeeCars estimó las millas con datos propios no públicos; el IIHS no ubicó modelos Tesla en su top 20 de mortalidad.',
  },
  {
    id: 'baseline-2019-2021',
    title: 'Línea base de siniestralidad vial en EE. UU. (2021–2025)',
    organization: 'NHTSA FARS / IIHS',
    period: '2021–2025 (5 años completos)',
    url: 'https://www.iihs.org/topics/fatality-statistics/detail/state-by-state',
    scope: '202.539 fallecidos acumulados (43.230 en 2021 revisado / 42.939 preliminar; 39.254 en 2024 a 1,19 / 100M mi = 0,0074 / M km; 36.640 estimado 2025).',
    limitation: 'Cubre la totalidad del parque automotor y condiciones climáticas; criterios estatales pueden diferir levemente del registro federal.',
  },
];

export interface StoryStat {
  value: string;
  label: string;
  accent?: 'fatality' | 'autopilot' | 'manual';
}

export interface StoryCompareColumn {
  title: string;
  badge: string;
  tone: 'autopilot' | 'fatality';
  heroValue?: string;
  heroLabel?: string;
  bullets: string[];
}

export interface StoryStep {
  id: number;
  navLabel: string;
  qualityTag: string;
  title: string;
  lead: string;
  heroStat?: StoryStat;
  compareStat?: StoryStat;
  stats: StoryStat[];
  compareColumns?: {
    left: StoryCompareColumn;
    right: StoryCompareColumn;
  };
  showFailureBars?: boolean;
  failureFootnote?: string[];
  takeaway: string;
  mode: TransportMode;
  metric: MetricKey;
  scenario: AutopilotScenarioId;
  period: PeriodId;
  systemFilter: SystemFilter;
  selectedState: string | null;
  selectedHubId: string | null;
  showRoutes: boolean;
  showPoints: boolean;
}

export const STORY_STEPS_SUMMARY: StoryStep[] = [
  {
    id: 1,
    navLabel: '1. El problema',
    qualityTag: 'Línea base humana',
    title: '¿Qué tan peligroso es manejar hoy?',
    lead: '',
    heroStat: {
      value: '202.539',
      label: 'Muertes viales EE. UU. · 2021–2025',
      accent: 'fatality',
    },
    stats: [
      { value: '0,0074 / M km', label: 'Tasa mortal humana (IIHS/FARS)' },
      { value: '1 de cada 3', label: 'Con alcohol · >12k/año por velocidad' },
    ],
    takeaway: 'Un sistema autónomo debe superar este estándar real.',
    mode: 'manual',
    metric: 'fatalities',
    scenario: 'highway',
    period: '2021-2025',
    systemFilter: 'all',
    selectedState: null,
    selectedHubId: null,
    showRoutes: false,
    showPoints: false,
  },
  {
    id: 2,
    navLabel: '2. Autopista vs. Ciudad',
    qualityTag: 'Autopista vs. ciudad',
    title: 'En ciudad choca ~4× más que un humano',
    lead: '',
    heroStat: {
      value: '1 cada 92.000 km',
      label: 'Robotaxi Austin · 14 choques en 1,3M km',
      accent: 'fatality',
    },
    compareStat: {
      value: '1 cada 369.000 km',
      label: 'Referencia humano · choques leves',
      accent: 'autopilot',
    },
    stats: [],
    takeaway: 'Rendir bien en autopista no garantiza seguridad en ciudad.',
    mode: 'autopilot',
    metric: 'crashes',
    scenario: 'city_robotaxi',
    period: '2023-2026',
    systemFilter: 'ADS',
    selectedState: null,
    selectedHubId: null,
    showRoutes: false,
    showPoints: true,
  },
  {
    id: 3,
    navLabel: '3. Por qué fallan',
    qualityTag: 'Fallas repetidas',
    title: '467 choques con Autopilot (Nivel 2)',
    lead: '',
    heroStat: {
      value: '467 choques',
      label: 'NHTSA EA22-002 · 13 fatales (14 fallecidos)',
      accent: 'fatality',
    },
    stats: [],
    showFailureBars: true,
    takeaway: 'Un parche OTA no alcanza sin límites claros de uso.',
    mode: 'autopilot',
    metric: 'crashes',
    scenario: 'highway',
    period: '2021-2025',
    systemFilter: 'ADAS',
    selectedState: null,
    selectedHubId: null,
    showRoutes: true,
    showPoints: true,
  },
  {
    id: 4,
    navLabel: '4. Caso Key Largo',
    qualityTag: 'Falta de límites',
    title: 'Caso 2019: condena por falta de límites',
    lead: '',
    heroStat: {
      value: 'USD 243 M',
      label: 'Condena ratificada feb. 2026 (33% Tesla)',
      accent: 'fatality',
    },
    stats: [
      { value: 'USD 42,6 M', label: 'Indemnización (33% Tesla, 67% conductor)' },
      { value: 'USD 200 M', label: 'Multa punitiva · sin bloqueo fuera de autopista', accent: 'fatality' },
    ],
    takeaway: 'Sin límites de operación (ODD), el costo son vidas y condenas.',
    mode: 'autopilot',
    metric: 'fatalities',
    scenario: 'highway',
    period: '2019',
    systemFilter: 'all',
    selectedState: 'FL',
    selectedHubId: 'key-largo',
    showRoutes: true,
    showPoints: true,
  },
];

export const STORY_STEPS_DETAILED: StoryStep[] = [
  {
    id: 1,
    navLabel: '1. El problema',
    qualityTag: 'Línea base humana',
    title: '¿Qué tan peligroso es manejar hoy?',
    lead: 'Medimos la línea base humana en EE. UU. (2021–2025) antes de evaluar sistemas asistidos o autónomos.',
    stats: [
      { value: '202.539', label: 'Muertes viales en EE. UU. · 2021–2025 (~40.500/año)', accent: 'fatality' },
      { value: '0,0074 / M km', label: 'Tasa mortal humana · 1,19 / 100M mi (IIHS/FARS)' },
      { value: '1 de cada 3', label: 'Involucró alcohol · >12.000/año por velocidad' },
    ],
    takeaway: 'Un sistema autónomo debe superar este estándar real.',
    mode: 'manual',
    metric: 'fatalities',
    scenario: 'highway',
    period: '2021-2025',
    systemFilter: 'all',
    selectedState: null,
    selectedHubId: null,
    showRoutes: false,
    showPoints: false,
  },
  {
    id: 2,
    navLabel: '2. Autopista vs. Ciudad',
    qualityTag: 'Autopista vs. ciudad',
    title: 'En autopista rinde bien, en ciudad choca ~4× más',
    lead: 'En autopista (Nivel 2, solo airbag) reporta pocos choques; en ciudad con Robotaxis piloto (todos los roces SGO) la frecuencia se invierte.',
    stats: [
      { value: '1 cada 92.000 km', label: 'Robotaxi Austin (14 choques en 1,3M km)', accent: 'fatality' },
      { value: '1 cada 369.000 km', label: 'Referencia humano (choques leves)', accent: 'autopilot' },
    ],
    takeaway: 'Rendir bien en autopista no garantiza seguridad en ciudad.',
    mode: 'autopilot',
    metric: 'crashes',
    scenario: 'city_robotaxi',
    period: '2023-2026',
    systemFilter: 'ADS',
    selectedState: null,
    selectedHubId: null,
    showRoutes: false,
    showPoints: true,
  },
  {
    id: 3,
    navLabel: '3. Por qué fallan',
    qualityTag: 'Fallas repetidas',
    title: '467 choques evitables con Autopilot (Nivel 2)',
    lead: 'NHTSA (EA22-002, 2018–2023) halló tres fallas repetidas. Tras actualizar 2,03M autos, los choques siguieron.',
    stats: [],
    showFailureBars: true,
    failureFootnote: [
      '13 fatales (14 fallecidos)',
      'Recall 23V-838 (2,03M)',
      'RQ24-009 (+20 post-OTA)',
    ],
    takeaway: 'Un parche OTA no alcanza sin límites claros de uso.',
    mode: 'autopilot',
    metric: 'crashes',
    scenario: 'highway',
    period: '2021-2025',
    systemFilter: 'ADAS',
    selectedState: null,
    selectedHubId: null,
    showRoutes: true,
    showPoints: true,
  },
  {
    id: 4,
    navLabel: '4. Caso Key Largo',
    qualityTag: 'Falta de límites',
    title: 'Caso 2019: USD 243M por falta de límites',
    lead: 'En 2019 (Key Largo, FL), un Tesla con Autopilot chocó a ~100 km/h fuera de autopista (1 fallecida). Fallo ratificado feb. 2026.',
    stats: [
      { value: 'USD 42,6 M', label: 'Indemnización (33% Tesla, 67% conductor)' },
      { value: 'USD 200 M → 243 M', label: 'Multa punitiva + total ratificado feb. 2026', accent: 'fatality' },
    ],
    takeaway: 'Sin límites de operación (ODD), el costo son vidas y condenas.',
    mode: 'autopilot',
    metric: 'fatalities',
    scenario: 'highway',
    period: '2019',
    systemFilter: 'all',
    selectedState: 'FL',
    selectedHubId: 'key-largo',
    showRoutes: true,
    showPoints: true,
  },
  /*
  {
    id: 5,
    navLabel: '5. Waymo vs. Tesla',
    qualityTag: 'Dos enfoques',
    title: 'Mismo objetivo, resultados opuestos',
    lead: 'Con datos federales de EE. UU., comparar un sistema acotado a zonas habilitadas (Waymo) frente a uno sin límites estrictos (Tesla) muestra la diferencia.',
    stats: [],
    compareColumns: {
      left: {
        title: 'Waymo · Autónomo L4',
        badge: 'Solo zonas habilitadas',
        tone: 'autopilot',
        bullets: [
          '-82% choques con heridos (-95% graves)',
          '2 fallecidos sobre 2.471 choques (95,5% ciudad)',
          '271,3M millas sin conductor en ciudades acotadas',
        ],
      },
      right: {
        title: 'Tesla · Asistido / Piloto',
        badge: 'Sin bloqueo de zona',
        tone: 'fatality',
        bullets: [
          '61 fallecidos sobre 3.432 choques (66,9% autopista)',
          '~4× más choques en piloto urbano (1 / 92k km)',
          '2,03M autos a revisión + 20 choques tras actualización',
        ],
      },
    },
    takeaway: 'El problema no es la IA: la diferencia está en delimitar dónde puede operar, tolerar fallos y validar cada cambio.',
    mode: 'autopilot',
    metric: 'fatalities',
    scenario: 'city_robotaxi',
    period: '2021-2025',
    systemFilter: 'all',
    selectedState: 'AZ',
    selectedHubId: 'phx',
    showRoutes: false,
    showPoints: true,
  },
  */
];

export const STORY_STEPS: StoryStep[] = STORY_STEPS_SUMMARY;

export const STEP2_HIGHWAY_OVERRIDE: Record<
  MapViewMode,
  Pick<StoryStep, 'title' | 'lead' | 'heroStat' | 'compareStat' | 'stats'>
> = {
  summary: {
    title: 'En autopista reporta ~9× menos choques',
    lead: '',
    heroStat: {
      value: '1 cada 10,2M km',
      label: 'Autopilot en autopista · solo airbag (Tesla Q3 2025)',
      accent: 'autopilot',
    },
    compareStat: {
      value: '1 cada 1,13M km',
      label: 'Referencia humano · choques graves (todos los caminos)',
      accent: 'manual',
    },
    stats: [],
  },
  detailed: {
    title: 'En autopista reporta ~9× menos choques (solo airbag)',
    lead: 'Con Autopilot (Nivel 2) en autopistas, Tesla reporta choques con airbag cada 10,2M km frente a 1,13M km del promedio humano en todos los caminos.',
    stats: [
      {
        value: '1 cada 10,2M km',
        label: 'Autopilot en autopista · solo airbag (Tesla Q3 2025)',
        accent: 'autopilot',
      },
      {
        value: '1 cada 1,13M km',
        label: 'Referencia humano · choques graves (todos los caminos)',
        accent: 'manual',
      },
    ],
  },
};

export function getStorySteps(viewMode: MapViewMode): StoryStep[] {
  return viewMode === 'detailed' ? STORY_STEPS_DETAILED : STORY_STEPS_SUMMARY;
}

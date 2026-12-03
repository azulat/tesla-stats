export type MetricKey = 'crashes' | 'fatalities';
export type TransportMode = 'autopilot' | 'manual';
export type AutopilotScenarioId = 'highway' | 'city_robotaxi';
export type PeriodId = '2021-2025' | '2019' | '2021' | '2023-2026';
export type SystemFilter = 'all' | 'ADAS' | 'ADS';
export type MapViewMode = 'summary' | 'detailed';

export interface StateMetrics {
  code: string;
  name: string;
  sgoTotal: number;
  sgoInjuries: number;
  sgoFatalities: number;
  sgoAdasTotal: number;
  sgoAdsTotal: number;
  sgoTeslaTotal: number;
  sgoWaymoTotal: number;
  sgoHighwayCount: number;
  sgoUrbanCount: number;
  manualPopulation: number;
  manualVmtMillionsMiles: number;
  manualVmtMillionsKm: number;
  manualDeaths: number;
  manualDeathsPer100kPop: number;
  manualDeathsPer100MMiles: number;
  manualDeathsPer100MKm: number;
  manualEstCrashesPer100MKm: number;
  manualEstInjuriesPer100MKm: number;
  hasLocalChauffeurData: boolean;
}

export interface IncidentPoint {
  id: string;
  lon: number;
  lat: number;
  state: string;
  city: string;
  system: 'ADAS' | 'ADS';
  entity: string;
  severity: 'fatality' | 'injury' | 'property';
  roadway: 'highway' | 'urban' | 'other';
  date: string;
}

export interface CityHubCaseFact {
  label: string;
  value: string;
  accent?: 'fatality' | 'autopilot' | 'manual';
}

export interface CityHub {
  id: string;
  name: string;
  state: string;
  lon: number;
  lat: number;
  kind: 'waymo' | 'av_mixed' | 'taxi_tlc' | 'case_study';
  headline: string;
  metricLabel: string;
  detail: string;
  milesMillions?: number;
  injuryReductionPct?: number;
  caseBadge?: string;
  caseFacts?: CityHubCaseFact[];
}

export interface SourceReference {
  id: string;
  title: string;
  organization: string;
  period: string;
  url: string;
  scope: string;
  limitation: string;
}

export interface SafetyDataset {
  generatedAt: string;
  mileToKm: number;
  sgoSummary: {
    totalUnique: number;
    adasUnique: number;
    adsUnique: number;
    adasFatalities: number;
    adsFatalities: number;
    adasInjuries: number;
    adsInjuries: number;
    adasHighwayPct: number;
    adsUrbanPct: number;
    teslaCount: number;
    waymoCount: number;
  };
  nationalBenchmarks: {
    autopilot: {
      crashesPer100MKm: number;
      injuriesPer100MKm: number;
      fatalitiesPer100MKm: number;
      teslaMilesPerCrashM: number;
      teslaKmPerCrashM: number;
      waymoDriverlessMilesM: number;
      waymoInjuryReductionPct: number;
      waymoSeriousInjuryReductionPct: number;
    };
    manual: {
      crashesPer100MKm: number;
      injuriesPer100MKm: number;
      fatalitiesPer100MKm: number;
      usTotalDeaths: number;
      usMilesPerCrashK: number;
      usKmPerCrashM: number;
    };
    chauffeur: {
      crashesPer100MKm: number;
      injuriesPer100MKm: number;
      fatalitiesPer100MKm: number;
      uberFatalitiesPer100MMiles: number;
      nycTlcInjuryPerMillionMilesLow: number;
      nycTlcInjuryPerMillionMilesHigh: number;
    };
  };
  argentinaReference: {
    source: string;
    year: number;
    fatalities: number;
    fatalCrashes: number;
    ratePer100kHab: number;
    usRatePer100kHab: number;
    autoSharePct: number;
    motoSharePct: number;
    note: string;
  };
  states: Record<string, StateMetrics>;
  points: IncidentPoint[];
  hubs: CityHub[];
  sources: SourceReference[];
}

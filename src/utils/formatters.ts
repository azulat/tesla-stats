import type { MetricKey } from '../types/safety';

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Expresa cualquier tasa (almacenada cada 100 millones de km)
 * de forma uniforme POR MILLÓN DE KM.
 */
export function toPerMillionKm(ratePer100MKm: number): number {
  return ratePer100MKm / 100;
}

export function formatPerMillionKmValue(ratePer100MKm: number, metric: MetricKey): string {
  const val = toPerMillionKm(ratePer100MKm);
  if (val === 0) return '0';
  if (metric === 'fatalities') {
    return formatNumber(val, 4);
  }
  return formatNumber(val, 2);
}

export function formatPerMillionKm(ratePer100MKm: number, metric: MetricKey): string {
  return `${formatPerMillionKmValue(ratePer100MKm, metric)} / M km`;
}

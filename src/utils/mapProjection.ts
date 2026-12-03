import { geoAlbersUsa } from 'd3-geo';

export const MAP_SCALE = 0.0155;

export const usProjection = geoAlbersUsa().scale(1280).translate([0, 0]);

export function projectLonLat(lon: number, lat: number): [number, number] | null {
  const projected = usProjection([lon, lat]);
  if (!projected) return null;
  return [projected[0] * MAP_SCALE, projected[1] * MAP_SCALE];
}

export const FIPS_TO_POSTAL: Record<string, string> = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO',
  '09': 'CT', '10': 'DE', '11': 'DC', '12': 'FL', '13': 'GA', '15': 'HI',
  '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY',
  '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN',
  '28': 'MS', '29': 'MO', '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH',
  '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH',
  '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD',
  '47': 'TN', '48': 'TX', '49': 'UT', '50': 'VT', '51': 'VA', '53': 'WA',
  '54': 'WV', '55': 'WI', '56': 'WY',
};

/**
 * Vista nacional inicial centrada visualmente en el área libre
 * a la izquierda de las 3 cards flotantes de la derecha.
 */
export const DEFAULT_CAMERA = {
  position: [1.1, 8.3, 10.1] as [number, number, number],
  target: [1.05, 0.12, 0.25] as [number, number, number],
};

/**
 * Ángulo cinematográfico dinámico al enfocar un estado o ciudad.
 */
export function getCameraTargetForState(
  wx: number,
  wz: number,
  stateCode: string
): { position: [number, number, number]; target: [number, number, number] } {
  const isWest = wx < -2.4;
  const isEast = wx > 2.4;
  const isSmallEast = ['NY', 'NJ', 'CT', 'MA', 'RI', 'DE', 'MD', 'DC'].includes(stateCode);
  const isSouthwest = ['NV', 'AZ'].includes(stateCode);

  const xShift = -1.35;

  if (isSouthwest) {
    return {
      position: [wx - 3.4 + xShift, 6.2, wz + 7.4],
      target: [wx + xShift, 0.28, wz],
    };
  }

  const distY = isSmallEast ? 5.8 : 7.6;
  const offsetZ = isSmallEast ? 6.2 : 8.2;
  const offsetX = isWest ? -3.8 : isEast ? 3.8 : wx * -0.35;

  return {
    position: [wx + offsetX + xShift, distY, wz + offsetZ],
    target: [wx + xShift, 0.28, wz],
  };
}

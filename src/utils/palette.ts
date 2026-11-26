import * as THREE from 'three';
import type { TransportMode } from '../types/safety';

/**
 * Paleta editorial arquitectónica (solo modo claro, SIN rojo/azul electoral):
 *  - Autopilotados: Esmeralda / Teal
 *  - Auto manual:   Ámbar / Ocre cálido
 *  - Con chofer:    Violeta editorial
 *  - Fatalidades:   Magenta profundo
 *  - Landmarks:     Blanco yeso mate
 */
export const MODE_ACCENTS: Record<TransportMode, string> = {
  autopilot: '#0F766E',
  manual: '#B45309',
  chauffeur: '#6D28D9',
};

export const FATALITY_COLOR = '#BE185D';
export const LANDMARK_WHITE = '#FFFFFF';

const STATE_RAMPS: Record<TransportMode, [string, string, string]> = {
  autopilot: ['#F3F6F5', '#99F6E4', '#0F766E'],
  manual: ['#FAF7F2', '#FDE68A', '#B45309'],
  chauffeur: ['#F7F5FB', '#DDD6FE', '#6D28D9'],
};

const _c0 = new THREE.Color();
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

export function getStateRampColor(
  t: number,
  mode: TransportMode,
  out = new THREE.Color()
): THREE.Color {
  const clamped = Math.max(0, Math.min(1, t));
  const [low, mid, high] = STATE_RAMPS[mode];
  _c0.set(low);
  _c1.set(mid);
  _c2.set(high);
  if (clamped < 0.5) {
    return out.copy(_c0).lerp(_c1, clamped * 2);
  }
  return out.copy(_c1).lerp(_c2, (clamped - 0.5) * 2);
}

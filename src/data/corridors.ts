export interface HighwayCorridor {
  id: string;
  name: string;
  label: string;
  coords: [number, number][]; // [lon, lat]
}

/**
 * 7 corredores interestatales principales de EE.UU. donde se concentra
 * el tránsito de larga distancia y el uso de conducción asistida en autopista.
 */
export const HIGHWAY_CORRIDORS: HighwayCorridor[] = [
  {
    id: 'I-5',
    name: 'I-5 · Costa Oeste',
    label: 'San Diego – LA – Sacramento – Seattle',
    coords: [
      [-117.16, 32.72],
      [-118.24, 34.05],
      [-119.02, 35.37],
      [-121.49, 38.58],
      [-122.39, 40.59],
      [-122.68, 45.52],
      [-122.33, 47.61],
    ],
  },
  {
    id: 'I-10',
    name: 'I-10 · Corredor Sur',
    label: 'Los Ángeles – Phoenix – Houston – Jacksonville',
    coords: [
      [-118.49, 34.02],
      [-116.54, 33.83],
      [-112.07, 33.45],
      [-110.97, 32.22],
      [-106.49, 31.76],
      [-98.49, 29.42],
      [-95.37, 29.76],
      [-90.07, 29.95],
      [-84.28, 30.44],
      [-81.66, 30.33],
    ],
  },
  {
    id: 'I-95',
    name: 'I-95 · Costa Este',
    label: 'Miami – Washington D.C. – Nueva York – Boston',
    coords: [
      [-80.19, 25.76],
      [-81.66, 30.33],
      [-81.09, 32.08],
      [-77.44, 37.54],
      [-77.04, 38.91],
      [-75.17, 39.95],
      [-74.01, 40.71],
      [-71.06, 42.36],
    ],
  },
  {
    id: 'I-35',
    name: 'I-35 · Eje Central',
    label: 'San Antonio – Austin – Dallas – Minneapolis',
    coords: [
      [-98.49, 29.42],
      [-97.74, 30.27],
      [-96.80, 32.78],
      [-97.52, 35.47],
      [-97.34, 37.69],
      [-94.58, 39.10],
      [-93.61, 41.59],
      [-93.26, 44.98],
    ],
  },
  {
    id: 'I-80',
    name: 'I-80 · Transcontinental Norte',
    label: 'San Francisco – Salt Lake – Chicago – Nueva York',
    coords: [
      [-122.42, 37.77],
      [-121.49, 38.58],
      [-119.81, 39.53],
      [-111.89, 40.76],
      [-104.82, 41.14],
      [-95.93, 41.26],
      [-93.61, 41.59],
      [-87.63, 41.88],
      [-81.69, 41.50],
      [-74.01, 40.71],
    ],
  },
  {
    id: 'I-75',
    name: 'I-75 · Florida a Midwest',
    label: 'Miami – Tampa – Atlanta – Detroit',
    coords: [
      [-80.19, 25.76],
      [-81.79, 26.14],
      [-82.46, 27.95],
      [-82.32, 29.65],
      [-84.39, 33.75],
      [-85.31, 35.05],
      [-83.92, 35.96],
      [-84.51, 39.10],
      [-83.05, 42.33],
    ],
  },
  {
    id: 'I-40',
    name: 'I-40 · Ruta Central-Sur',
    label: 'California – Arizona – Oklahoma – Nashville',
    coords: [
      [-117.02, 34.90],
      [-111.65, 35.20],
      [-106.65, 35.08],
      [-101.83, 35.22],
      [-97.52, 35.47],
      [-92.29, 34.75],
      [-90.05, 35.15],
      [-86.78, 36.16],
      [-78.64, 35.78],
    ],
  },
];

# Fuentes y Metodología — DATA4QUALITY 2026

Registro completo de las fuentes oficiales utilizadas en el dataset (`src/data/safetyData.json`, generado de forma reproducible mediante `scripts/build_dataset.py`).

- **Conversión de unidades:** `1 milla = 1,60934 km`. Todas las tasas presentadas en pantalla están unificadas **por millón de kilómetros recorridos (`/ M km`)**.
- **Ventana temporal unificada (`2021–2025`, 5 años completos):** Tanto los totales de **Auto manual** (`43.230 + 42.514 + 40.901 + 39.254 + 36.640 = 202.539` muertes NHTSA FARS 2021–2025 y 5 años de kilómetros recorridos) como los de **Autopilotados** (todos los reportes deduplicados de `Archive-2021-2025` + vigente con fecha entre 2021 y 2025) corresponden exactamente al mismo período de 5 años. En **Con chofer** se muestra el equivalente de 5 años del informe de seguridad de Uber en EE.UU. (`~253` fatalidades).

| Fuente | Organismo | Período | Alcance y limitaciones | Enlace |
| :--- | :--- | :--- | :--- | :--- |
| Standing General Order 2021-01 (ADS & ADAS) | NHTSA (U.S. DOT) | 2021–2026 (continuo) | Incidentes reportados con sistemas asistidos (Nivel 2) y autónomos (Nivel 3–5). Las coordenadas exactas están redactadas por privacidad; los puntos se ubican por ciudad y estado declarados. | https://www.nhtsa.gov/laws-regulations/standing-general-order-crash-reporting |
| Fatality Facts: State by State (FARS / FHWA) | IIHS / NHTSA / FHWA | 2021–2025 (2025 vía *Early Estimate* DOT HS 813 800) | Población, millas recorridas, fallecidos y tasas de mortalidad vial para los 50 estados + DC. Incluye todas las condiciones reales de manejo. | https://www.iihs.org/topics/fatality-statistics/detail/state-by-state |
| Vehicle Safety Report | Tesla, Inc. | 2024–2025 (Q3 2025: 6,36 M millas/choque) | Millas por colisión con despliegue de airbag usando Autopilot / FSD Supervised. Predominan kilómetros recorridos en autopistas. | https://www.tesla.com/VehicleSafetyReport |
| Safety Impact Hub | Waymo LLC | Acumulado hasta 2025 (>271 M millas sin conductor) | Reducción de choques con heridos (-82%) y heridas graves (-95%) frente a conductores humanos en las mismas calles urbanas acotadas. | https://waymo.com/safety/impact/ |
| U.S. Safety Report | Uber Technologies | Informes bienales EE.UU. (0,87 fatalidades / 100M millas) | Tasa nacional de fatalidades viales. Uber no publica desglose por estado, por lo que se mantiene como referencia nacional. | https://www.uber.com/us/en/about/reports/us-safety-report/ |
| TLC Safety & Local Law 31 Crash Data | NYC Taxi & Limousine Commission | Series urbanas NYC | Siniestralidad de taxis y vehículos de alquiler con chofer en Nueva York (entorno hiperurbano de baja velocidad). | https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page |
| Anuario Estadístico de Siniestralidad Vial 2025 | ANSV (Argentina) | 2025 (4.060 víctimas fatales; 8,8 cada 100.000 hab.) | Referencia contextual local normalizada por población (no por km recorridos); incluye un 46% de víctimas en motocicleta. | https://www.argentina.gob.ar/seguridadvial/observatoriovialnacional |

## Assets 3D
- **Modelos de vehículos (`.glb`):** *Kenney Car Kit* (licencia CC0 — dominio público), almacenados localmente en `public/models/` (`autopilot.glb`, `manual.glb`, `chauffeur.glb`).
- **Cartografía de EE.UU.:** `us-atlas/states-10m.json` (dominio público, U.S. Census Bureau).

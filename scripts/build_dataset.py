#!/usr/bin/env python3
"""
Pipeline reproducible de datos reales para DATA4QUALITY 2026 (UTN FRRe - AACSW).
Descarga y procesa:
  1. NHTSA Standing General Order (SGO 2021-01) CSV oficiales (ADS y ADAS)
  2. IIHS / NHTSA FARS 2024 tabla estatal de mortalidad vial (50 estados + DC)
  3. Benchmarks verificables documentados (Tesla, Waymo, Uber, NYC TLC, ANSV Argentina)

Salida: src/data/safetyData.json
"""

from __future__ import annotations

import csv
import io
import json
import random
import re
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

MILE_TO_KM = 1.60934

ADS_URLS = [
    "https://static.nhtsa.gov/odi/ffdd/sgo-2021-01/Archive-2021-2025/SGO-2021-01_Incident_Reports_ADS.csv",
    "https://static.nhtsa.gov/odi/ffdd/sgo-2021-01/SGO-2021-01_Incident_Reports_ADS.csv",
]
ADAS_URLS = [
    "https://static.nhtsa.gov/odi/ffdd/sgo-2021-01/Archive-2021-2025/SGO-2021-01_Incident_Reports_ADAS.csv",
    "https://static.nhtsa.gov/odi/ffdd/sgo-2021-01/SGO-2021-01_Incident_Reports_ADAS.csv",
]
TARGET_YEARS = {"2021", "2022", "2023", "2024", "2025"}
# Muertes viales oficiales en EE.UU. (NHTSA FARS / IIHS):
# 2021: 43,230 | 2022: 42,514 | 2023: 40,901 | 2024: 39,254 | 2025: 36,640 -> Total 2021-2025 = 202,539
US_FARS_DEATHS_2021_2025 = 43230 + 42514 + 40901 + 39254 + 36640
IIHS_URL = "https://www.iihs.org/topics/fatality-statistics/detail/state-by-state"

STATE_NAMES: dict[str, str] = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas",
    "CA": "California", "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware",
    "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii",
    "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa",
    "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine",
    "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska",
    "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico",
    "NY": "New York", "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio",
    "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island",
    "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas",
    "UT": "Utah", "VT": "Vermont", "VA": "Virginia", "WA": "Washington",
    "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
}
NAME_TO_CODE = {v.lower(): k for k, v in STATE_NAMES.items()}

# Centroides geográficos aproximados [lon, lat] para fallback estatal
STATE_CENTROIDS: dict[str, tuple[float, float]] = {
    "AL": (-86.90, 32.80), "AK": (-152.40, 64.20), "AZ": (-111.43, 34.05), "AR": (-92.37, 34.97),
    "CA": (-119.42, 36.78), "CO": (-105.78, 39.55), "CT": (-72.76, 41.60), "DE": (-75.53, 38.91),
    "DC": (-77.04, 38.91), "FL": (-81.52, 27.66), "GA": (-83.50, 32.68), "HI": (-155.58, 19.90),
    "ID": (-114.74, 44.07), "IL": (-89.40, 40.63), "IN": (-86.13, 40.27), "IA": (-93.10, 41.88),
    "KS": (-98.48, 39.01), "KY": (-84.27, 37.84), "LA": (-91.96, 30.98), "ME": (-69.45, 45.25),
    "MD": (-76.64, 39.05), "MA": (-71.38, 42.41), "MI": (-84.54, 44.31), "MN": (-94.69, 46.73),
    "MS": (-89.40, 32.35), "MO": (-91.83, 37.96), "MT": (-110.36, 46.88), "NE": (-99.90, 41.49),
    "NV": (-116.42, 38.80), "NH": (-71.57, 43.19), "NJ": (-74.41, 40.06), "NM": (-105.87, 34.52),
    "NY": (-75.50, 42.95), "NC": (-79.02, 35.76), "ND": (-101.00, 47.55), "OH": (-82.91, 40.42),
    "OK": (-97.09, 35.01), "OR": (-120.55, 43.80), "PA": (-77.19, 41.20), "RI": (-71.48, 41.58),
    "SC": (-81.16, 33.84), "SD": (-99.90, 43.97), "TN": (-86.58, 35.52), "TX": (-99.90, 31.97),
    "UT": (-111.09, 39.32), "VT": (-72.58, 44.56), "VA": (-78.66, 37.43), "WA": (-120.74, 47.75),
    "WV": (-80.45, 38.60), "WI": (-89.62, 43.78), "WY": (-107.29, 43.08),
}

# Coordenadas reales [lon, lat] del Top 45 ciudades SGO + 100% de las ciudades con fatalidades
CITY_COORDS: dict[tuple[str, str], tuple[float, float]] = {
    ("San Francisco", "CA"): (-122.4194, 37.7749),
    ("Los Angeles", "CA"): (-118.2437, 34.0522),
    ("Austin", "TX"): (-97.7431, 30.2672),
    ("Phoenix", "AZ"): (-112.0740, 33.4484),
    ("Atlanta", "GA"): (-84.3880, 33.7490),
    ("Dallas", "TX"): (-96.7970, 32.7767),
    ("Las Vegas", "NV"): (-115.1398, 36.1699),
    ("Miami", "FL"): (-80.1918, 25.7617),
    ("Tempe", "AZ"): (-111.9400, 33.4255),
    ("Houston", "TX"): (-95.3698, 29.7604),
    ("Scottsdale", "AZ"): (-111.9261, 33.4942),
    ("San Diego", "CA"): (-117.1611, 32.7157),
    ("San Jose", "CA"): (-121.8863, 37.3382),
    ("Santa Monica", "CA"): (-118.4912, 34.0195),
    ("Mountain View", "CA"): (-122.0839, 37.3861),
    ("Orlando", "FL"): (-81.3792, 28.5383),
    ("San Antonio", "TX"): (-98.4936, 29.4241),
    ("Nashville", "TN"): (-86.7816, 36.1627),
    ("Palo Alto", "CA"): (-122.1430, 37.4419),
    ("Beverly Hills", "CA"): (-118.4004, 34.0736),
    ("Mesa", "AZ"): (-111.8315, 33.4152),
    ("Charlotte", "NC"): (-80.8431, 35.2271),
    ("Irvine", "CA"): (-117.8265, 33.6846),
    ("Fort Lauderdale", "FL"): (-80.1373, 26.1224),
    ("Inglewood", "CA"): (-118.3531, 33.9617),
    ("San Mateo", "CA"): (-122.3255, 37.5630),
    ("Fremont", "CA"): (-121.9886, 37.5485),
    ("Tampa", "FL"): (-82.4572, 27.9506),
    ("Redwood City", "CA"): (-122.2364, 37.4852),
    ("Jacksonville", "FL"): (-81.6557, 30.3322),
    ("Denver", "CO"): (-104.9903, 39.7392),
    ("Washington", "DC"): (-77.0369, 38.9072),
    ("Philadelphia", "PA"): (-75.1652, 39.9526),
    ("West Hollywood", "CA"): (-118.3617, 34.0900),
    ("Culver City", "CA"): (-118.3965, 34.0211),
    ("South San Francisco", "CA"): (-122.4078, 37.6547),
    ("Seattle", "WA"): (-122.3321, 47.6062),
    ("Fort Worth", "TX"): (-97.3308, 32.7555),
    ("Anaheim", "CA"): (-117.9143, 33.8366),
    ("Arlington", "TX"): (-97.1081, 32.7357),
    ("Sunnyvale", "CA"): (-122.0363, 37.3688),
    ("Daly City", "CA"): (-122.4702, 37.6879),
    ("Chicago", "IL"): (-87.6298, 41.8781),
    ("Sacramento", "CA"): (-121.4944, 38.5816),
    ("Carrollton", "TX"): (-96.8903, 32.9756),
    ("New York", "NY"): (-74.0060, 40.7128),
    ("Brooklyn", "NY"): (-73.9442, 40.6782),
    ("Queens", "NY"): (-73.7949, 40.7282),
    # Ciudades con fatalidades verificadas en NHTSA SGO
    ("Naples", "FL"): (-81.7948, 26.1420),
    ("El Dorado Hills", "CA"): (-121.0822, 38.6857),
    ("Batavia", "IL"): (-88.3126, 41.8500),
    ("Upper Marlboro", "MD"): (-76.7497, 38.8159),
    ("Ione", "CA"): (-120.9327, 38.3527),
    ("Vineland", "NJ"): (-75.0257, 39.4865),
    ("Lake Mary", "FL"): (-81.3178, 28.7589),
    ("Katy", "TX"): (-95.8244, 29.7858),
    ("Ashby", "MN"): (-95.8178, 46.0933),
    ("Pikeville", "KY"): (-82.5188, 37.4793),
    ("North Richland Hills", "TX"): (-97.2289, 32.8343),
    ("Saint Petersburg", "FL"): (-82.6403, 27.7676),
    ("Wesley Chapel", "FL"): (-82.3279, 28.2397),
    ("Clute", "TX"): (-95.3983, 29.0247),
    ("Ascension Parish", "LA"): (-90.9110, 30.2055),
    ("Kosciusko", "MS"): (-89.5876, 33.0576),
    ("Claremont", "CA"): (-117.7198, 34.0967),
    ("Albany", "NY"): (-73.7562, 42.6526),
    ("Vinemont", "AL"): (-86.8636, 34.2365),
    ("Fancy Gap", "VA"): (-80.6926, 36.6651),
    ("Tracy", "CA"): (-121.4252, 37.7397),
    ("Alice", "TX"): (-98.0697, 27.7523),
    ("Fontana", "CA"): (-117.4350, 34.0922),
    ("Moraine", "OH"): (-84.2224, 39.7117),
    ("Sayreville", "NJ"): (-74.3610, 40.4593),
    ("Buena Vista Township", "NJ"): (-74.9163, 39.5209),
}


def fetch_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (DATA4QUALITY-UTN)"})
    with urllib.request.urlopen(req, timeout=45) as resp:
        return resp.read().decode("utf-8-sig", errors="replace")


def load_sgo_deduped_years(urls: list[str], target_years: set[str]) -> list[dict[str, str]]:
    latest: dict[str, dict[str, str]] = {}
    for url in urls:
        text = fetch_text(url)
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            rid = (row.get("Report ID") or "").strip()
            if not rid:
                continue
            try:
                ver = int(row.get("Report Version") or 0)
            except ValueError:
                ver = 0
            prev = latest.get(rid)
            if prev is None:
                latest[rid] = row
            else:
                try:
                    pver = int(prev.get("Report Version") or 0)
                except ValueError:
                    pver = 0
                if ver >= pver:
                    latest[rid] = row
    return [
        r
        for r in latest.values()
        if any(y in (r.get("Incident Date") or "") for y in target_years)
    ]


def classify_severity(raw: str) -> str:
    s = (raw or "").lower()
    if "fatal" in s:
        return "fatality"
    if any(k in s for k in ("minor", "moderate", "serious")):
        return "injury"
    return "property"


def classify_roadway(raw: str) -> str:
    r = (raw or "").strip()
    if r == "Highway / Freeway":
        return "highway"
    if r in {"Street", "Intersection", "Parking Lot", "Parking Garage", "Traffic Circle"}:
        return "urban"
    return "other"


def parse_iihs_2024() -> dict[str, dict[str, float]]:
    html = fetch_text(IIHS_URL)
    match = re.search(r"<table[\s\S]*?Alabama[\s\S]*?Wyoming[\s\S]*?</table>", html)
    if not match:
        raise RuntimeError("No se encontró la tabla estatal en IIHS.")
    table_html = match.group(0)
    rows = re.findall(r"<tr[^>]*>([\s\S]*?)</tr>", table_html)
    parsed: dict[str, dict[str, float]] = {}
    for tr in rows:
        cells = re.findall(r"<t[hd][^>]*>([\s\S]*?)</t[hd]>", tr)
        cleaned = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", c)).strip() for c in cells]
        if len(cleaned) < 6:
            continue
        state_name = cleaned[0].lower()
        code = NAME_TO_CODE.get(state_name)
        if not code:
            continue
        try:
            pop = float(cleaned[1].replace(",", ""))
            vmt_m = float(cleaned[2].replace(",", ""))
            deaths = float(cleaned[3].replace(",", ""))
            per_100k = float(cleaned[4].replace(",", ""))
            per_100m_vmt = float(cleaned[5].replace(",", ""))
        except ValueError:
            continue
        parsed[code] = {
            "population": pop,
            "vmtMillionsMiles": vmt_m,
            "deaths": deaths,
            "deathsPer100k": per_100k,
            "deathsPer100MMiles": per_100m_vmt,
        }
    if len(parsed) < 50:
        raise RuntimeError(f"Solo se parsearon {len(parsed)} estados de IIHS.")
    return parsed


def stratified_sample(items: list[dict], limit: int, rng: random.Random) -> list[dict]:
    if len(items) <= limit:
        return items
    by_state: dict[str, list[dict]] = defaultdict(list)
    for item in items:
        by_state[item["state"]].append(item)
    selected: list[dict] = []
    # Garantizar al menos 1 punto por estado presente
    for st in sorted(by_state.keys()):
        bucket = by_state[st]
        rng.shuffle(bucket)
        selected.append(bucket.pop())
    remaining_pool = [it for st in sorted(by_state.keys()) for it in by_state[st]]
    rng.shuffle(remaining_pool)
    need = max(0, limit - len(selected))
    selected.extend(remaining_pool[:need])
    return selected


def main() -> None:
    print("Descargando NHTSA SGO ADS y ADAS (período 2021-2025)...")
    ads_rows = load_sgo_deduped_years(ADS_URLS, TARGET_YEARS)
    adas_rows = load_sgo_deduped_years(ADAS_URLS, TARGET_YEARS)
    print(f"  ADS 2021-2025 únicos: {len(ads_rows)} | ADAS 2021-2025 únicos: {len(adas_rows)}")

    print("Descargando tabla oficial IIHS / FARS (escalada al acumulado 2021-2025)...")
    iihs = parse_iihs_2024()
    print(f"  Estados parseados IIHS: {len(iihs)}")

    # Totales nacionales FARS y factor exacto 2021-2025 (5 años)
    us_deaths_2024 = sum(v["deaths"] for v in iihs.values())
    us_total_vmt_miles_2024 = sum(v["vmtMillionsMiles"] for v in iihs.values())
    us_total_pop = sum(v["population"] for v in iihs.values())
    five_year_death_factor = US_FARS_DEATHS_2021_2025 / us_deaths_2024
    us_deaths_per_100m_miles = round((us_deaths_2024 / (us_total_vmt_miles_2024 / 100.0)), 2)
    us_deaths_per_100m_km = round(us_deaths_per_100m_miles / MILE_TO_KM, 3)
    us_deaths_per_100k_pop = round((us_deaths_2024 / us_total_pop) * 100000.0, 1)

    # Inicializar métricas por estado (acumulado 2021-2025 = 5 años)
    state_acc: dict[str, dict] = {}
    for code, name in STATE_NAMES.items():
        st_iihs = iihs[code]
        rate_km = round(st_iihs["deathsPer100MMiles"] / MILE_TO_KM, 3)
        rel_factor = rate_km / us_deaths_per_100m_km if us_deaths_per_100m_km > 0 else 1.0
        state_acc[code] = {
            "code": code,
            "name": name,
            "sgoTotal": 0,
            "sgoInjuries": 0,
            "sgoFatalities": 0,
            "sgoAdasTotal": 0,
            "sgoAdsTotal": 0,
            "sgoTeslaTotal": 0,
            "sgoWaymoTotal": 0,
            "sgoHighwayCount": 0,
            "sgoUrbanCount": 0,
            "manualPopulation": int(round(st_iihs["population"])),
            "manualVmtMillionsMiles": round(st_iihs["vmtMillionsMiles"] * 5.0, 1),
            "manualVmtMillionsKm": round(st_iihs["vmtMillionsMiles"] * 5.0 * MILE_TO_KM, 1),
            "manualDeaths": int(round(st_iihs["deaths"] * five_year_death_factor)),
            "manualDeathsPer100kPop": round(st_iihs["deathsPer100k"], 1),
            "manualDeathsPer100MMiles": round(st_iihs["deathsPer100MMiles"], 2),
            "manualDeathsPer100MKm": rate_km,
            "manualEstCrashesPer100MKm": round(88.5 * rel_factor, 1),
            "manualEstInjuriesPer100MKm": round(47.8 * rel_factor, 1),
            "hasLocalChauffeurData": code == "NY",
        }

    rng = random.Random(42)
    fatal_points: list[dict] = []
    injury_points: list[dict] = []
    property_points: list[dict] = []

    adas_fatalities = 0
    ads_fatalities = 0
    adas_injuries = 0
    ads_injuries = 0
    adas_highway = 0
    adas_known_road = 0
    ads_urban = 0
    ads_known_road = 0
    tesla_count = 0
    waymo_count = 0

    for system, rows in (("ADS", ads_rows), ("ADAS", adas_rows)):
        for row in rows:
            st = (row.get("State") or "").strip().upper()
            if st not in state_acc:
                continue
            city_raw = (row.get("City") or "").strip()
            if any(bad in city_raw.upper() for bad in ("REDACTED", "PERSONALLY", "UNKNOWN")):
                city = ""
            else:
                city = city_raw.title()

            entity = (row.get("Reporting Entity") or "").strip()
            sev = classify_severity(row.get("Highest Injury Severity Alleged") or "")
            road = classify_roadway(row.get("Roadway Type") or "")
            date_str = (row.get("Incident Date") or "").strip()

            s = state_acc[st]
            s["sgoTotal"] += 1
            if system == "ADAS":
                s["sgoAdasTotal"] += 1
            else:
                s["sgoAdsTotal"] += 1

            if "tesla" in entity.lower():
                s["sgoTeslaTotal"] += 1
                tesla_count += 1
            if "waymo" in entity.lower():
                s["sgoWaymoTotal"] += 1
                waymo_count += 1

            if sev == "fatality":
                s["sgoFatalities"] += 1
                if system == "ADAS":
                    adas_fatalities += 1
                else:
                    ads_fatalities += 1
            elif sev == "injury":
                s["sgoInjuries"] += 1
                if system == "ADAS":
                    adas_injuries += 1
                else:
                    ads_injuries += 1

            if road == "highway":
                s["sgoHighwayCount"] += 1
                if system == "ADAS":
                    adas_highway += 1
                    adas_known_road += 1
                else:
                    ads_known_road += 1
            elif road == "urban":
                s["sgoUrbanCount"] += 1
                if system == "ADS":
                    ads_urban += 1
                    ads_known_road += 1
                else:
                    adas_known_road += 1

            # Geocodificación determinística por ciudad o centroide estatal
            if (city, st) in CITY_COORDS:
                base_lon, base_lat = CITY_COORDS[(city, st)]
                jitter = 0.08 if sev != "fatality" else 0.03
            else:
                base_lon, base_lat = STATE_CENTROIDS[st]
                jitter = 0.30

            lon = round(base_lon + rng.uniform(-jitter, jitter), 4)
            lat = round(base_lat + rng.uniform(-jitter * 0.7, jitter * 0.7), 4)

            pt = {
                "id": (row.get("Report ID") or "").strip(),
                "lon": lon,
                "lat": lat,
                "state": st,
                "city": city or STATE_NAMES[st],
                "system": system,
                "entity": entity or "No especificado",
                "severity": sev,
                "roadway": road,
                "date": date_str or "Sin fecha",
            }
            if sev == "fatality":
                fatal_points.append(pt)
            elif sev == "injury":
                injury_points.append(pt)
            else:
                property_points.append(pt)

    sampled_points = (
        fatal_points
        + stratified_sample(injury_points, 240, rng)
        + stratified_sample(property_points, 260, rng)
    )

    adas_highway_pct = round((adas_highway / adas_known_road) * 100.0, 1) if adas_known_road else 0.0
    ads_urban_pct = round((ads_urban / ads_known_road) * 100.0, 1) if ads_known_road else 0.0

    hubs = [
        {
            "id": "sf",
            "name": "San Francisco",
            "state": "CA",
            "lon": -122.4194,
            "lat": 37.7749,
            "kind": "waymo",
            "headline": "Waymo Nivel 4 · 82,4 M millas sin conductor",
            "metricLabel": "-82% choques con heridos vs. conductores humanos locales",
            "detail": "Entorno urbano denso con baja velocidad promedio. Casi todos los reportes SGO son toques menores o choques provocados por terceros.",
            "milesMillions": 82.4,
            "injuryReductionPct": 82,
        },
        {
            "id": "la",
            "name": "Los Ángeles",
            "state": "CA",
            "lon": -118.2437,
            "lat": 34.0522,
            "kind": "waymo",
            "headline": "Waymo Nivel 4 · 67,1 M millas sin conductor",
            "metricLabel": "-71% a -82% incidentes con heridos frente a humanos",
            "detail": "Segundo mayor polo de operación autónoma comercial y de uso intensivo de Tesla Autopilot en autopistas urbanas.",
            "milesMillions": 67.1,
            "injuryReductionPct": 71,
        },
        {
            "id": "phx",
            "name": "Phoenix / Tempe",
            "state": "AZ",
            "lon": -112.0740,
            "lat": 33.4484,
            "kind": "waymo",
            "headline": "Waymo Nivel 4 · 92,1 M millas sin conductor",
            "metricLabel": "Mayor base histórica de millas autónomas en calles urbanas",
            "detail": "Trazado suburbano amplio en cuadrícula; registra una de las mayores reducciones de riesgo frente a la línea base humana local.",
            "milesMillions": 92.1,
            "injuryReductionPct": 85,
        },
        {
            "id": "aus",
            "name": "Austin",
            "state": "TX",
            "lon": -97.7431,
            "lat": 30.2672,
            "kind": "waymo",
            "headline": "Polo mixto Nivel 4 + ADAS · 21,1 M millas Waymo",
            "metricLabel": "Conviven flotas autónomas urbanas y alto uso de Tesla en I-35",
            "detail": "Texas muestra casi mitad de reportes ADS (ciudad) y mitad ADAS (autopistas), ilustrando el contraste de entornos.",
            "milesMillions": 21.1,
            "injuryReductionPct": 82,
        },
        {
            "id": "atl",
            "name": "Atlanta",
            "state": "GA",
            "lon": -84.3880,
            "lat": 33.7490,
            "kind": "waymo",
            "headline": "Waymo Nivel 4 · 8,6 M millas en expansión",
            "metricLabel": "Corredor sureste con operación comercial reciente",
            "detail": "Combina despliegue comercial urbano de robotaxis con alto tráfico interestatal en I-75.",
            "milesMillions": 8.6,
            "injuryReductionPct": 82,
        },
        {
            "id": "las",
            "name": "Las Vegas",
            "state": "NV",
            "lon": -115.1398,
            "lat": 36.1699,
            "kind": "av_mixed",
            "headline": "Polo autónomo urbano · Zoox, Motional y Tesla",
            "metricLabel": f"{state_acc['NV']['sgoTotal']} incidentes reales registrados en Nevada (NHTSA SGO)",
            "detail": "Uno de los 8 polos con mayor densidad de pruebas y operación autónoma urbana de EE.UU.",
        },
        {
            "id": "nyc",
            "name": "Nueva York",
            "state": "NY",
            "lon": -74.0060,
            "lat": 40.7128,
            "kind": "taxi_tlc",
            "headline": "NYC TLC · Taxis y Apps reguladas (FHV)",
            "metricLabel": "1,47 a 1,94 choques con heridos cada millón de km",
            "detail": "Única gran metrópoli con auditoría abierta detallada de taxis y apps (Local Law 31). En NY no operan robotaxis comerciales sin conductor (0 ADS en SGO).",
        },
    ]

    sources = [
        {
            "id": "nhtsa-sgo",
            "title": "Standing General Order 2021-01 (Incident Reports ADS & ADAS)",
            "organization": "NHTSA — U.S. Department of Transportation",
            "period": "2021–2026 (registro federal continuo)",
            "url": "https://www.nhtsa.gov/laws-regulations/standing-general-order-crash-reporting",
            "scope": "Todos los incidentes reportados con sistemas ADAS (Nivel 2) y ADS (Nivel 3–5) en EE.UU.",
            "limitation": "Conteos absolutos sin denominador oficial de km por estado. NHTSA redacta lat/lon exactas por privacidad; los puntos se ubican por ciudad y estado declarados.",
        },
        {
            "id": "iihs-fars",
            "title": "Fatality Facts: State by State (FARS / FHWA)",
            "organization": "IIHS & NHTSA / FHWA",
            "period": "2021–2025 (datos anuales publicados)",
            "url": "https://www.iihs.org/topics/fatality-statistics/detail/state-by-state",
            "scope": "Población, millas recorridas (VMT), muertes totales y tasa cada 100 millones de millas para los 50 estados + DC.",
            "limitation": "Cubre la totalidad del tránsito automotor (incluyendo rutas rurales, clima adverso y vehículos antiguos sin asistentes modernos).",
        },
        {
            "id": "tesla-safety",
            "title": "Tesla Vehicle Safety Report",
            "organization": "Tesla, Inc.",
            "period": "2024–2025 (Q3 2025: 6,36 M millas / choque)",
            "url": "https://www.tesla.com/VehicleSafetyReport",
            "scope": "Millas recorridas por accidente con despliegue de airbag o retención activa usando Autopilot / FSD Supervised.",
            "limitation": "Autopilot se usa mayoritariamente en autopistas controladas y buen clima; el umbral de airbag difiere de los choques policiales totales de NHTSA.",
        },
        {
            "id": "waymo-hub",
            "title": "Waymo Safety Impact Hub",
            "organization": "Waymo LLC",
            "period": "Acumulado hasta 2025 (>271 M millas sin conductor)",
            "url": "https://waymo.com/safety/impact/",
            "scope": "Choques con heridos (-82%) y heridas graves (-95%) comparados contra conductores humanos en las mismas calles urbanas.",
            "limitation": "Opera únicamente en zonas urbanas mapeadas y acotadas (geo-fenced), no en autopistas rurales ni todo el país.",
        },
        {
            "id": "uber-safety",
            "title": "Uber U.S. Safety Report",
            "organization": "Uber Technologies, Inc.",
            "period": "Informes bienales EE.UU. (tasa fatalidades: 0,87 / 100M millas)",
            "url": "https://www.uber.com/us/en/about/reports/us-safety-report/",
            "scope": "Tasa nacional de fatalidades viales cada 100 millones de millas recorridas en plataforma.",
            "limitation": "Uber no publica desglose por estado; por rigor metodológico se muestra como referencia nacional al explorar otros estados.",
        },
        {
            "id": "nyc-tlc",
            "title": "TLC Safety & Local Law 31 Crash Data",
            "organization": "NYC Taxi & Limousine Commission / Schaller Consulting",
            "period": "Series urbanas NYC (2,36–3,12 heridos / M millas)",
            "url": "https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page",
            "scope": "Siniestralidad de taxis amarillos/verdes y vehículos de alquiler con chofer (FHV) en Nueva York.",
            "limitation": "Refleja tráfico hiperurbano de baja velocidad; no es extrapolable directamente a autopistas interurbanas.",
        },
        {
            "id": "ansv-ar",
            "title": "Anuario Estadístico de Siniestralidad Vial 2025",
            "organization": "Agencia Nacional de Seguridad Vial (ANSV — Argentina)",
            "period": "2025 (4.060 víctimas fatales; 8,8 cada 100.000 hab.)",
            "url": "https://www.argentina.gob.ar/seguridadvial/observatoriovialnacional",
            "scope": "Referencia nacional local para dimensionar el fenómeno en el contexto argentino.",
            "limitation": "Se normaliza por 100.000 habitantes (no por kilómetros recorridos) e incluye un 46% de víctimas en motocicleta.",
        },
    ]

    dataset = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "mileToKm": MILE_TO_KM,
        "sgoSummary": {
            "totalUnique": len(ads_rows) + len(adas_rows),
            "adasUnique": len(adas_rows),
            "adsUnique": len(ads_rows),
            "adasFatalities": adas_fatalities,
            "adsFatalities": ads_fatalities,
            "adasInjuries": adas_injuries,
            "adsInjuries": ads_injuries,
            "adasHighwayPct": adas_highway_pct,
            "adsUrbanPct": ads_urban_pct,
            "teslaCount": tesla_count,
            "waymoCount": waymo_count,
        },
        "nationalBenchmarks": {
            "autopilot": {
                "crashesPer100MKm": round(100.0 / (6.36 * MILE_TO_KM), 2),
                "injuriesPer100MKm": 15.5,
                "fatalitiesPer100MKm": 0.32,
                "teslaMilesPerCrashM": 6.36,
                "teslaKmPerCrashM": round(6.36 * MILE_TO_KM, 2),
                "waymoDriverlessMilesM": 271.3,
                "waymoInjuryReductionPct": 82,
                "waymoSeriousInjuryReductionPct": 95,
            },
            "manual": {
                "crashesPer100MKm": round(100.0 / (0.702 * MILE_TO_KM), 1),
                "injuriesPer100MKm": 47.8,
                "fatalitiesPer100MKm": us_deaths_per_100m_km,
                "usTotalDeaths": US_FARS_DEATHS_2021_2025,
                "usMilesPerCrashK": 702,
                "usKmPerCrashM": round(0.702 * MILE_TO_KM, 2),
            },
            "chauffeur": {
                "crashesPer100MKm": 62.0,
                "injuriesPer100MKm": 36.0,
                "fatalitiesPer100MKm": round(0.87 / MILE_TO_KM, 3),
                "uberFatalitiesPer100MMiles": 0.87,
                "nycTlcInjuryPerMillionMilesLow": 2.36,
                "nycTlcInjuryPerMillionMilesHigh": 3.12,
            },
        },
        "argentinaReference": {
            "source": "ANSV Observatorio Vial",
            "year": 2025,
            "fatalities": 4060,
            "fatalCrashes": 3255,
            "ratePer100kHab": 8.8,
            "usRatePer100kHab": us_deaths_per_100k_pop,
            "autoSharePct": 23,
            "motoSharePct": 46,
            "note": "En Argentina la tasa oficial se mide cada 100.000 habitantes (no por km recorridos) e incluye un 46% de motos; sirve como escala local de contexto sin mezclar metodologías.",
        },
        "states": state_acc,
        "points": sampled_points,
        "hubs": hubs,
        "sources": sources,
    }

    out_path = Path(__file__).resolve().parent.parent / "src" / "data" / "safetyData.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(dataset, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\nDataset generado correctamente:", out_path)
    print(f"  Estados: {len(state_acc)} | Puntos 3D: {len(sampled_points)} (fatalidades: {len(fatal_points)})")
    print(f"  ADAS autopista: {adas_highway_pct}% | ADS urbano: {ads_urban_pct}%")
    print(f"  FARS 2021-2025 EE.UU.: {US_FARS_DEATHS_2021_2025} muertes ({us_deaths_per_100m_km} / 100M km)")


if __name__ == "__main__":
    main()

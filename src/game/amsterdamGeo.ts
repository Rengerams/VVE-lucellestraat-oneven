import * as THREE from 'three';

export const EXPLORE_RADIUS_METERS = 5000;
export const CHUNK_SIZE = 240;

// Real-world WGS84 anchor at Lucellestraat 1-35, Amsterdam-West (1055 HV)
const ORIGIN_LAT = 52.3806;
const ORIGIN_LON = 4.8535;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LON = 67980;

export function toWgs84(x: number, z: number): { lat: number; lon: number } {
  return {
    lat: ORIGIN_LAT - z / METERS_PER_DEG_LAT,
    lon: ORIGIN_LON + x / METERS_PER_DEG_LON,
  };
}

export interface RectBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CanalSpec {
  id: string;
  name: string;
  axis: 'ew' | 'ns';
  center: number; // z for ew, x for ns
  halfWidth: number;
  minSpan: number; // min x for ew, min z for ns
  maxSpan: number; // max x for ew, max z for ns
}

export interface BridgeSpec {
  id: string;
  cx: number;
  cz: number;
  axis: 'ew' | 'ns'; // direction road travels across bridge
  roadHalfWidth: number;
  halfSpan: number; // distance from canal center to bank edge + approach ramp
  deckLift: number;
}

export interface ParkSpec {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface LandmarkSpec {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  kind:
    | 'tower'
    | 'spire'
    | 'palace'
    | 'station'
    | 'arch'
    | 'museum'
    | 'gasholder'
    | 'mercator';
  width: number;
  depth: number;
  height: number;
  spireHeight?: number;
  copper?: boolean;
}

// Primary East-West avenues (z coordinates in meters from Lucellestraat)
export const EW_AVENUES: readonly number[] = [
  -1440, // Teleportboulevard / Sloterdijk
  -920,  // Transformatorweg / Westergas
  -680,  // Haarlemmerweg
  -440,  // Erasmuspark Noord
  -180,  // Bos en Lommerweg
  12.1,  // Lucellestraat continuous axis
  260,   // Jan van Galenstraat
  560,   // Jan Evertsenstraat / Mercatorplein
  1050,  // Kinkerstraat / Postjesweg
  1520,  // Overtoom / Surinameplein
  2050,  // Museumstraat / Cornelis Lelylaan
  2850,  // Stadionweg / Apollolaan
  3580,  // De Boelelaan / Zuidas
  4350,  // Amsterdamse Bos Noorddreef
];

// Primary North-South avenues (x coordinates in meters from Lucellestraat)
export const NS_AVENUES: readonly number[] = [
  -3600, // Geuzenveld / Ookmeerweg
  -2650, // Slotermeer / Lambertus Zijlplein
  -1650, // Meer en Vaart / Sloterplas Promenade
  -920,  // Sloterpark Oost / Burg. van Leeuwenlaan
  -360,  // Wiltzanghlaan / Hoofdweg West
  -48,   // Lidewijdestraat (just west of Lucellestraat 1-35)
  48,    // Granidastraat (just east of Lucellestraat 1-35)
  240,   // Hoofdweg / Mercatorplein
  480,   // Admiraal de Ruijterweg
  1150,  // Bilderdijkstraat / Oud-West
  1580,  // Nassaukade / Marnixstraat
  2580,  // Damrak / Rokin / Vijzelstraat
  3250,  // Weesperstraat / Wibautstraat
  4100,  // Linnaeusstraat / Oosterpark
];

export const RING_A10_X = -560;
const RING_A10_HALF_WIDTH = 15;

export const SLOTERPLAS_BOUNDS: RectBounds = {
  minX: -2220,
  maxX: -980,
  minZ: 290,
  maxZ: 1490,
};

export const NIEUWE_MEER_BOUNDS: RectBounds = {
  minX: -2450,
  maxX: 250,
  minZ: 3680,
  maxZ: 4600,
};

// South shoreline Z of Het IJ harbor as a function of X (gentler SE slant toward Centraal/Oosterdok)
export function getHetIjSouthZ(x: number): number {
  return -1690 + THREE.MathUtils.clamp(x * 0.14, -220, 520);
}

export const AMSTERDAM_CANALS: readonly CanalSpec[] = [
  {
    id: 'erasmusgracht',
    name: 'Erasmusgracht',
    axis: 'ew',
    center: -240,
    halfWidth: 16,
    minSpan: -3900,
    maxSpan: 804,
  },
  {
    id: 'haarlemmertrekvaart',
    name: 'Haarlemmertrekvaart',
    axis: 'ew',
    center: -740,
    halfWidth: 17,
    minSpan: -4400,
    maxSpan: 1700,
  },
  {
    id: 'kostverlorenvaart',
    name: 'Kostverlorenvaart',
    axis: 'ns',
    center: 820,
    halfWidth: 18,
    minSpan: -1620,
    maxSpan: 2450,
  },
  {
    id: 'prinsengracht',
    name: 'Prinsengracht',
    axis: 'ns',
    center: 1720,
    halfWidth: 13,
    minSpan: -980,
    maxSpan: 1880,
  },
  {
    id: 'keizersgracht',
    name: 'Keizersgracht',
    axis: 'ns',
    center: 1940,
    halfWidth: 13,
    minSpan: -980,
    maxSpan: 1880,
  },
  {
    id: 'herengracht',
    name: 'Herengracht',
    axis: 'ns',
    center: 2160,
    halfWidth: 13,
    minSpan: -980,
    maxSpan: 1880,
  },
  {
    id: 'singel',
    name: 'Singel',
    axis: 'ns',
    center: 2380,
    halfWidth: 14,
    minSpan: -980,
    maxSpan: 1880,
  },
  {
    id: 'amstel',
    name: 'Amstel',
    axis: 'ns',
    center: 3020,
    halfWidth: 42,
    minSpan: -780,
    maxSpan: 4950,
  },
];

export const AMSTERDAM_PARKS: readonly ParkSpec[] = [
  { id: 'erasmuspark', name: 'Erasmuspark', minX: -430, maxX: -100, minZ: -580, maxZ: -265 },
  { id: 'rembrandtpark', name: 'Rembrandtpark', minX: -440, maxX: -120, minZ: 590, maxZ: 1620 },
  { id: 'westerpark', name: 'Westerpark & Westergasfabriek', minX: 900, maxX: 1820, minZ: -1220, maxZ: -780 },
  { id: 'vondelpark', name: 'Vondelpark', minX: 1220, maxX: 2120, minZ: 1410, maxZ: 2140 },
  { id: 'sloterpark', name: 'Sloterpark', minX: -2450, maxX: -880, minZ: 160, maxZ: 1620 },
  { id: 'amsterdamse-bos', name: 'Amsterdamse Bos', minX: -1800, maxX: 1400, minZ: 3420, maxZ: 4950 },
  { id: 'flevopark-oosterpark', name: 'Oosterpark', minX: 3420, maxX: 3980, minZ: 920, maxZ: 1460 },
];

// Single-source bridge list generated from exact road-canal intersections + Sloterplas & IJ crossings
export const AMSTERDAM_BRIDGES: readonly BridgeSpec[] = (() => {
  const list: BridgeSpec[] = [];
  for (const canal of AMSTERDAM_CANALS) {
    if (canal.axis === 'ew') {
      for (const rx of NS_AVENUES) {
        if (rx >= canal.minSpan && rx <= canal.maxSpan && Math.abs(rx - RING_A10_X) > 40) {
          list.push({
            id: `bridge-${canal.id}-${Math.round(rx)}`,
            cx: rx,
            cz: canal.center,
            axis: 'ns',
            roadHalfWidth: 7.5,
            halfSpan: canal.halfWidth + 14,
            deckLift: 1.55,
          });
        }
      }
    } else {
      for (const rz of EW_AVENUES) {
        if (rz >= canal.minSpan && rz <= canal.maxSpan) {
          list.push({
            id: `bridge-${canal.id}-${Math.round(rz)}`,
            cx: canal.center,
            cz: rz,
            axis: 'ew',
            roadHalfWidth: 7.5,
            halfSpan: canal.halfWidth + 16,
            deckLift: canal.id === 'amstel' ? 2.4 : 1.55,
          });
        }
      }
    }
  }
  // Sloterplas Scenic Foot/Drive Bridge along x = -1650 (Meer en Vaart crossing)
  list.push({
    id: 'bridge-sloterplas',
    cx: -1650,
    cz: (SLOTERPLAS_BOUNDS.minZ + SLOTERPLAS_BOUNDS.maxZ) * 0.5,
    axis: 'ns',
    roadHalfWidth: 8.5,
    halfSpan: (SLOTERPLAS_BOUNDS.maxZ - SLOTERPLAS_BOUNDS.minZ) * 0.5 + 18,
    deckLift: 2.2,
  });
  // IJ Waterfront Bridge / Pier from Centraal Station (x=2580) to Amsterdam-Noord (A'DAM Lookout)
  list.push({
    id: 'bridge-ij-centraal-noord',
    cx: 2580,
    cz: -1820,
    axis: 'ns',
    roadHalfWidth: 9.5,
    halfSpan: 760,
    deckLift: 6.5,
  });
  return list;
})();

export const AMSTERDAM_LANDMARKS: readonly LandmarkSpec[] = [
  {
    id: 'mercatorplein',
    name: 'Mercatorplein Berlage-torens',
    district: 'De Baarsjes',
    x: 240,
    z: 560,
    kind: 'mercator',
    width: 34,
    depth: 22,
    height: 36,
    spireHeight: 12,
  },
  {
    id: 'sloterdijk-millennium',
    name: 'Millennium Tower Sloterdijk',
    district: 'Sloterdijk',
    x: -880,
    z: -1240,
    kind: 'tower',
    width: 44,
    depth: 36,
    height: 98,
    spireHeight: 12,
  },
  {
    id: 'sloterdijk-crystal',
    name: 'Crystal Tower',
    district: 'Sloterdijk',
    x: -1060,
    z: -1340,
    kind: 'tower',
    width: 38,
    depth: 38,
    height: 88,
    spireHeight: 6,
  },
  {
    id: 'westergas',
    name: 'Westergasfabriek Gashouder',
    district: 'Westerpark',
    x: 1320,
    z: -980,
    kind: 'gasholder',
    width: 68,
    depth: 68,
    height: 24,
  },
  {
    id: 'pontsteiger',
    name: 'Pontsteiger IJ-Waterfront',
    district: 'Houthavens',
    x: 1420,
    z: -1580,
    kind: 'arch',
    width: 96,
    depth: 28,
    height: 78,
  },
  {
    id: 'westerkerk',
    name: 'Westerkerk',
    district: 'Jordaan / Grachtengordel',
    x: 1830,
    z: -140,
    kind: 'spire',
    width: 24,
    depth: 24,
    height: 54,
    spireHeight: 31,
    copper: true,
  },
  {
    id: 'paleis-dam',
    name: 'Koninklijk Paleis op de Dam',
    district: 'Centrum / De Dam',
    x: 2490,
    z: -120,
    kind: 'palace',
    width: 78,
    depth: 52,
    height: 30,
    spireHeight: 14,
  },
  {
    id: 'centraal-station',
    name: 'Amsterdam Centraal',
    district: 'Centrum / IJ-oever',
    x: 2580,
    z: -940,
    kind: 'station',
    width: 170,
    depth: 34,
    height: 30,
    spireHeight: 14,
  },
  {
    id: 'adam-toren',
    name: "A'DAM Toren & EYE",
    district: 'Amsterdam-Noord',
    x: 2680,
    z: -2420,
    kind: 'tower',
    width: 40,
    depth: 32,
    height: 82,
    spireHeight: 16,
  },
  {
    id: 'rijksmuseum',
    name: 'Rijksmuseum & Museumplein',
    district: 'Museumkwartier',
    x: 2040,
    z: 2020,
    kind: 'museum',
    width: 132,
    depth: 44,
    height: 32,
    spireHeight: 18,
  },
  {
    id: 'rembrandt-toren',
    name: 'Rembrandt Toren (150m)',
    district: 'Amstel / Omval',
    x: 3420,
    z: 3320,
    kind: 'tower',
    width: 42,
    depth: 42,
    height: 126,
    spireHeight: 24,
  },
  {
    id: 'zuidas-symphony',
    name: 'Zuidas Symphony & WTC',
    district: 'Zuidas',
    x: 2380,
    z: 3680,
    kind: 'tower',
    width: 54,
    depth: 38,
    height: 108,
    spireHeight: 6,
  },
];

export const WIND_TURBINE_COORDS: ReadonlyArray<[number, number]> = [
  [-1550, -2180],
  [-1950, -2420],
  [-2420, -2280],
  [-2950, -2620],
  [-3450, -2450],
  [-4100, -2850],
];

export const RING_A10_PORTAL_ZS: readonly number[] = [
  -1440, -920, -440, -180, 12.1, 260, 560, 1050, 1520, 2050,
];

// Fast O(1) check whether (x, z) lies on a navigable bridge over water
export function findBridgeAt(x: number, z: number): BridgeSpec | null {
  for (let i = 0; i < AMSTERDAM_BRIDGES.length; i++) {
    const b = AMSTERDAM_BRIDGES[i];
    if (b.axis === 'ns') {
      if (Math.abs(x - b.cx) <= b.roadHalfWidth && Math.abs(z - b.cz) <= b.halfSpan) {
        return b;
      }
    } else {
      if (Math.abs(z - b.cz) <= b.roadHalfWidth && Math.abs(x - b.cx) <= b.halfSpan) {
        return b;
      }
    }
  }
  return null;
}

// Smooth arched bridge elevation (0 at shoreline, smooth cosine peak over canal center)
export function getAmsterdamBridgeElevation(x: number, z: number): number {
  const b = findBridgeAt(x, z);
  if (!b) return 0;
  const dist = b.axis === 'ns' ? Math.abs(z - b.cz) : Math.abs(x - b.cx);
  const t = THREE.MathUtils.clamp(dist / b.halfSpan, 0, 1);
  return b.deckLift * 0.5 * (1 + Math.cos(Math.PI * t));
}

// Exact check whether (x, z) lies on open water without a bridge above it
export function isOverWaterWithoutBridge(x: number, z: number): boolean {
  if (findBridgeAt(x, z)) return false;

  // Het IJ northern harbor channel (keeps Amsterdam-Noord land above z < ijSouthZ - 950)
  const ijSouth = getHetIjSouthZ(x);
  if (z < ijSouth && z > ijSouth - 920) return true;

  if (
    x > SLOTERPLAS_BOUNDS.minX &&
    x < SLOTERPLAS_BOUNDS.maxX &&
    z > SLOTERPLAS_BOUNDS.minZ &&
    z < SLOTERPLAS_BOUNDS.maxZ
  ) {
    return true;
  }

  if (
    x > NIEUWE_MEER_BOUNDS.minX &&
    x < NIEUWE_MEER_BOUNDS.maxX &&
    z > NIEUWE_MEER_BOUNDS.minZ &&
    z < NIEUWE_MEER_BOUNDS.maxZ
  ) {
    return true;
  }

  for (let i = 0; i < AMSTERDAM_CANALS.length; i++) {
    const c = AMSTERDAM_CANALS[i];
    if (c.axis === 'ew') {
      if (x >= c.minSpan && x <= c.maxSpan && Math.abs(z - c.center) <= c.halfWidth) {
        return true;
      }
    } else {
      if (z >= c.minSpan && z <= c.maxSpan && Math.abs(x - c.center) <= c.halfWidth) {
        return true;
      }
    }
  }
  return false;
}

export function isNearRoadCenterline(x: number, z: number, pad = 10): boolean {
  for (let i = 0; i < EW_AVENUES.length; i++) {
    if (Math.abs(z - EW_AVENUES[i]) <= pad) return true;
  }
  for (let i = 0; i < NS_AVENUES.length; i++) {
    if (Math.abs(x - NS_AVENUES[i]) <= pad) return true;
  }
  return Math.abs(x - RING_A10_X) <= RING_A10_HALF_WIDTH + pad;
}

export function findParkAt(x: number, z: number): ParkSpec | null {
  for (let i = 0; i < AMSTERDAM_PARKS.length; i++) {
    const p = AMSTERDAM_PARKS[i];
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) return p;
  }
  return null;
}

// Human-readable neighborhood / district resolver for the HUD & Radar
export function getAmsterdamDistrictLabel(x: number, z: number): string {
  const dist = Math.hypot(x, z);
  if (dist < 42) return 'Lucellestraat 1–35 · Bos en Lommer';
  if (Math.abs(x - RING_A10_X) < 35) return 'Ring A10 West · Einsteinweg';

  const park = findParkAt(x, z);
  if (park) return park.name;

  if (z < getHetIjSouthZ(x) - 820) return 'Amsterdam-Noord · Overhoek / NDSM';
  if (z < getHetIjSouthZ(x) + 60) return "Het IJ Waterfront / 't IJ";
  if (x < -940 && z >= 180 && z <= 1650) return 'Sloterplas · Nieuw-West';
  if (x < -600 && z < -800) return 'Sloterdijk / Westpoort';
  if (x < -600) return x < -2400 ? 'Osdorp / Geuzenveld (Nieuw-West)' : 'Slotermeer / Bos en Lommer';
  if (x > 2950 && z > 2400) return 'Amstelkwartier / Omval';
  if (x > 1650 && z > 2950) return 'Zuidas · Buitenveldert';
  if (x > 2360 && z >= -1100 && z <= 1400) return 'Centrum · De Dam & Centraal';
  if (x >= 1580 && x <= 2420 && z >= -950 && z <= 1850) return 'Grachtengordel · Jordaan';
  if (x > 820 && x < 1650 && z >= -600 && z <= 2150) return 'Oud-West · Kinkerbuurt';
  if (x > 2800) return 'Amsterdam-Oost · Watergraafsmeer';
  if (z > 2150) return 'Amsterdam-Zuid · Stadionbuurt';
  if (x > 40 && z > 220) return 'De Baarsjes · Mercatorplein';
  if (z < -220 && Math.abs(z + 240) < 42) return 'Erasmusgracht · Bos en Lommer';
  return 'Bos en Lommer · Amsterdam-West';
}

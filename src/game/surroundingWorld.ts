import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMSTERDAM_BRIDGES,
  AMSTERDAM_CANALS,
  AMSTERDAM_LANDMARKS,
  AMSTERDAM_PARKS,
  CHUNK_SIZE,
  EW_AVENUES,
  EXPLORE_RADIUS_METERS,
  findBridgeAt,
  findParkAt,
  getHetIjSouthZ,
  isNearRoadCenterline,
  isOverWaterWithoutBridge,
  NIEUWE_MEER_BOUNDS,
  NS_AVENUES,
  RING_A10_PORTAL_ZS,
  RING_A10_X,
  SLOTERPLAS_BOUNDS,
  WIND_TURBINE_COORDS,
  type LandmarkSpec,
} from './amsterdamGeo';

type Resources = Array<{ dispose(): void }>;

interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface SurroundingWorldController {
  update: (
    elapsed: number,
    duskFactor: number,
    rainFactor: number,
    playerX: number,
    playerZ: number
  ) => void;
  isBlocked: (x: number, z: number, radius: number, playerY: number) => boolean;
  clipRay: (
    ax: number,
    ay: number,
    az: number,
    dx: number,
    dy: number,
    dz: number,
    bestT: number
  ) => number;
}

function createRng(seedInit: number) {
  let seed = seedInit >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function freezeObject(obj: THREE.Object3D) {
  obj.matrixAutoUpdate = false;
  obj.updateMatrix();
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}

function rayAabbHitT(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  c: BuildingCollider
): number | null {
  const pad = 0.25;
  const bounds: [[number, number, number, number], [number, number, number, number], [number, number, number, number]] = [
    [ox, dx, c.minX - pad, c.maxX + pad],
    [oy, dy, 0, c.maxY],
    [oz, dz, c.minZ - pad, c.maxZ + pad],
  ];
  let tmin = 0;
  let tmax = 1;
  for (let i = 0; i < 3; i++) {
    const [o, d, bMin, bMax] = bounds[i];
    if (Math.abs(d) < 1e-6) {
      if (o < bMin || o > bMax) return null;
      continue;
    }
    let t1 = (bMin - o) / d;
    let t2 = (bMax - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin > 0 && tmin <= 1 ? tmin : null;
}

function createUrbanTerrainTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(512, 512);
  const [rCanvas, rCtx] = createCanvas(512, 512);
  const rng = createRng(1055);

  ctx.fillStyle = '#585c55';
  ctx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, 512, 512);

  const tones = ['#61635c', '#515b4b', '#676359', '#4d5256', '#56614c'];
  for (let i = 0; i < 640; i++) {
    const x = Math.floor(rng() * 32) * 16;
    const y = Math.floor(rng() * 32) * 16;
    const w = 16 + Math.floor(rng() * 3) * 16;
    const h = 16 + Math.floor(rng() * 3) * 16;
    ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
    ctx.fillRect(x, y, w, h);

    const rVal = 195 + Math.floor(rng() * 45);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(x, y, w, h);
  }

  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,20,24,0.07)';
    ctx.fillRect(Math.floor(rng() * 512), Math.floor(rng() * 512), 2, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(160, 160);
  map.anisotropy = Math.min(8, maxAniso);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(160, 160);
  roughnessMap.anisotropy = Math.min(4, maxAniso);

  return { map, roughnessMap };
}

function createFacadeTextures(
  maxAniso: number,
  style: 'brick' | 'canal' | 'glass'
): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(512, 256);
  const [eCanvas, eCtx] = createCanvas(512, 256);
  const rng = createRng(style === 'brick' ? 1939 : style === 'canal' ? 1648 : 2026);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 256);

  if (style === 'glass') {
    ctx.fillStyle = '#314454';
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = '#1f2a35';
      ctx.fillRect(0, y, 512, 4);
      for (let x = 0; x < 512; x += 16) {
        const tint = rng();
        ctx.fillStyle = tint > 0.65 ? '#7296b0' : tint > 0.3 ? '#52738c' : '#3d5669';
        ctx.fillRect(x + 1, y + 4, 14, 11);
        if (rng() < 0.38) {
          eCtx.fillStyle = rng() > 0.22 ? '#ffe4b0' : '#bde4ff';
          eCtx.fillRect(x + 2, y + 5, 12, 9);
        }
      }
    }
  } else {
    ctx.fillStyle = style === 'canal' ? '#58413a' : '#a4755b';
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(230,210,185,0.2)' : 'rgba(35,22,15,0.16)';
      ctx.fillRect(0, y, 512, 1);
    }
    ctx.fillStyle = '#37302c';
    ctx.fillRect(0, 224, 512, 32);

    const floorYs = [18, 70, 122, 174];
    const glowPalette = ['#ffd89b', '#ffb86c', '#ffe8b8', '#f5c27b'];
    const cols = style === 'canal' ? 12 : 10;
    const stepX = 512 / cols;

    for (let row = 0; row < floorYs.length; row++) {
      const wy = floorYs[row];
      for (let col = 0; col < cols; col++) {
        const wx = Math.round(col * stepX + 8);
        const ww = style === 'canal' ? 24 : 30;
        ctx.fillStyle = '#dcd2c0';
        ctx.fillRect(wx - 2, wy - 4, ww + 4, 3);
        ctx.fillStyle = '#3f352e';
        ctx.fillRect(wx - 2, wy + 34, ww + 4, 3);
        ctx.fillStyle = '#ece6d9';
        ctx.fillRect(wx, wy, ww, 34);
        ctx.fillStyle = ['#2c3a47', '#3a4c59', '#212c36', '#4f626e'][Math.floor(rng() * 4)];
        ctx.fillRect(wx + 2, wy + 2, ww / 2 - 3, 30);
        ctx.fillRect(wx + ww / 2 + 1, wy + 2, ww / 2 - 3, 30);
        if (rng() < 0.45) {
          eCtx.fillStyle = glowPalette[Math.floor(rng() * glowPalette.length)];
          eCtx.fillRect(wx + 2, wy + 2, ww / 2 - 3, 30);
          if (rng() > 0.25) eCtx.fillRect(wx + ww / 2 + 1, wy + 2, ww / 2 - 3, 30);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (style === 'glass') map.repeat.set(2, 2.5);
  map.anisotropy = Math.min(8, maxAniso);

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  if (style === 'glass') emissiveMap.repeat.set(2, 2.5);
  emissiveMap.anisotropy = Math.min(4, maxAniso);

  return { map, emissiveMap };
}

function createAsphaltRoadTexture(maxAniso: number, lanes: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(1010 + lanes);

  ctx.fillStyle = '#2d3239';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const shade = 38 + Math.floor(rng() * 22);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
    ctx.fillRect(Math.floor(rng() * 256), Math.floor(rng() * 256), 2, 2);
  }
  ctx.fillStyle = '#d8dee6';
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);
  if (lanes >= 4) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(123, 0, 10, 256);
    for (let y = 8; y < 256; y += 44) {
      ctx.fillRect(66, y, 4, 22);
      ctx.fillRect(186, y, 4, 22);
    }
  } else {
    ctx.fillStyle = '#e2e8f0';
    for (let y = 8; y < 256; y += 40) ctx.fillRect(126, y, 4, 20);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createWaterBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(404);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const v = rng() > 0.5 ? 168 : 92;
    ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    ctx.fillRect(rng() * 256, rng() * 256, 10 + rng() * 28, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 64);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createParkGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(707);
  ctx.fillStyle = '#4c6f3c';
  ctx.fillRect(0, 0, 256, 256);
  const greens = ['#597f45', '#426433', '#668c4f', '#3d5a30'];
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
    ctx.fillRect(rng() * 256, rng() * 256, 4, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(48, 48);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

interface ChunkBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  colorHex: number;
  isCanalStyle: boolean;
  isGlass: boolean;
  pitchedRoof: boolean;
  collider: BuildingCollider;
}

interface ChunkTree {
  x: number;
  z: number;
  s: number;
  hue: number;
}

interface ChunkRoadStrip {
  x: number;
  z: number;
  w: number;
  d: number;
}

interface ChunkSpec {
  key: string;
  cx: number;
  cz: number;
  centerX: number;
  centerZ: number;
  buildings: ChunkBuilding[];
  trees: ChunkTree[];
  localRoads: ChunkRoadStrip[];
  lampCoords: Array<[number, number]>;
}

const BRICK_TONES = [0xc49574, 0xae7257, 0xd4b18c, 0x9a6b54, 0xb88468, 0x8e5f4d, 0xc9a07c];
const CANAL_TONES = [0x6e473b, 0x4b3b36, 0x845444, 0x3b483d, 0x5c4c44, 0x9c6d56];
const GLASS_TONES = [0x88a9bf, 0x7393ab, 0x9fb8c9, 0x678399];

function isValidBuildingSpot(x: number, z: number, halfW: number, halfD: number): boolean {
  // Stay well outside inner Lucellestraat 1-35 & immediate neighbor block zone
  if (Math.abs(x) < 46 + halfW && z > -24 - halfD && z < 36 + halfD) {
    return false;
  }
  // Keep clear of Ring A10 West highway deck corridor
  if (Math.abs(x - RING_A10_X) < 26 + halfW) return false;
  // Keep clear of parks
  if (findParkAt(x - halfW, z - halfD) || findParkAt(x + halfW, z + halfD) || findParkAt(x, z)) {
    return false;
  }
  // Keep clear of major road corridors
  if (isNearRoadCenterline(x, z, 11 + Math.max(halfW, halfD))) return false;
  // Keep clear of canals, lakes & Het IJ shoreline
  const pts: Array<[number, number]> = [
    [x, z],
    [x - halfW - 6, z - halfD - 6],
    [x + halfW + 6, z - halfD - 6],
    [x - halfW - 6, z + halfD + 6],
    [x + halfW + 6, z + halfD + 6],
  ];
  for (let i = 0; i < pts.length; i++) {
    if (isOverWaterWithoutBridge(pts[i][0], pts[i][1]) || findBridgeAt(pts[i][0], pts[i][1])) {
      return false;
    }
  }
  // Keep clear of major landmark plazas
  for (let i = 0; i < AMSTERDAM_LANDMARKS.length; i++) {
    const lm = AMSTERDAM_LANDMARKS[i];
    if (Math.abs(x - lm.x) < lm.width * 0.65 + halfW + 18 && Math.abs(z - lm.z) < lm.depth * 0.65 + halfD + 18) {
      return false;
    }
  }
  return true;
}

function buildChunkSpec(cx: number, cz: number): ChunkSpec {
  const centerX = cx * CHUNK_SIZE;
  const centerZ = cz * CHUNK_SIZE;
  const rng = createRng(cx * 73856093 ^ cz * 19349663 ^ 1055231);

  const buildings: ChunkBuilding[] = [];
  const trees: ChunkTree[] = [];
  const localRoads: ChunkRoadStrip[] = [];
  const lampCoords: Array<[number, number]> = [];

  const inCore = cx === 0 && cz === 0;
  const inGrachtengordel = centerX >= 1580 && centerX <= 2650 && centerZ >= -1100 && centerZ <= 1900;
  const inZuidasSloterdijk =
    (centerX < -650 && centerZ < -750) || (centerX > 1800 && centerZ > 2900);

  // Secondary neighborhood street cross-ribbons inside each 240m chunk
  const localCrossZ = centerZ;
  const localCrossX = centerX;
  if (!inCore && !isOverWaterWithoutBridge(centerX, localCrossZ) && !findParkAt(centerX, localCrossZ)) {
    if (Math.abs(localCrossX - RING_A10_X) > 36) {
      localRoads.push({ x: centerX, z: localCrossZ, w: CHUNK_SIZE - 16, d: 8.5 });
    }
  }

  // Deterministic grid parcels inside chunk (4x4 parcels, 60m spacing)
  const step = 60;
  for (let ox = -90; ox <= 90; ox += step) {
    for (let oz = -90; oz <= 90; oz += step) {
      const px = centerX + ox + (rng() - 0.5) * 6;
      const pz = centerZ + oz + (rng() - 0.5) * 6;
      const dist = Math.hypot(px, pz);
      if (dist > EXPLORE_RADIUS_METERS - 25) continue;

      const park = findParkAt(px, pz);
      if (park) {
        if (!isNearRoadCenterline(px, pz, 12)) {
          trees.push({ x: px, z: pz, s: 0.9 + rng() * 0.65, hue: 0.24 + (rng() - 0.5) * 0.05 });
          if (rng() > 0.45) {
            trees.push({
              x: px + (rng() - 0.5) * 18,
              z: pz + (rng() - 0.5) * 18,
              s: 0.8 + rng() * 0.5,
              hue: 0.27 + (rng() - 0.5) * 0.04,
            });
          }
        }
        continue;
      }

      // Canal bank promenade streetlamps & elm trees
      if (isNearRoadCenterline(px, pz, 18) && !isNearRoadCenterline(px, pz, 9) && !isOverWaterWithoutBridge(px, pz)) {
        if (rng() > 0.35) {
          trees.push({ x: px, z: pz, s: 0.82 + rng() * 0.3, hue: 0.25 });
        } else {
          lampCoords.push([px, pz]);
        }
        continue;
      }

      // Avoid covering secondary chunk road strip
      if (localRoads.length > 0 && Math.abs(pz - localCrossZ) < 12) {
        if (rng() > 0.55 && !isOverWaterWithoutBridge(px, pz)) {
          lampCoords.push([px, pz + (pz >= localCrossZ ? 6 : -6)]);
        }
        continue;
      }

      if (rng() < 0.16) continue; // open inner garden / court

      const rotY = rng() > 0.55 ? Math.PI / 2 : 0;
      const wBase = inGrachtengordel ? 12 + rng() * 10 : 22 + rng() * 16;
      const dBase = inGrachtengordel ? 11 + rng() * 7 : 12 + rng() * 9;
      const worldHalfX = (rotY === 0 ? wBase : dBase) * 0.5;
      const worldHalfZ = (rotY === 0 ? dBase : wBase) * 0.5;

      if (!isValidBuildingSpot(px, pz, worldHalfX, worldHalfZ)) continue;

      const isGlass = inZuidasSloterdijk && rng() < 0.48;
      const h = isGlass
        ? 28 + rng() * 44
        : inGrachtengordel
        ? 14 + rng() * 7
        : 11.5 + rng() * 7.5;

      const colorHex = isGlass
        ? GLASS_TONES[Math.floor(rng() * GLASS_TONES.length)]
        : inGrachtengordel
        ? CANAL_TONES[Math.floor(rng() * CANAL_TONES.length)]
        : BRICK_TONES[Math.floor(rng() * BRICK_TONES.length)];

      buildings.push({
        x: px,
        z: pz,
        w: wBase,
        d: dBase,
        h,
        rotY,
        colorHex,
        isCanalStyle: inGrachtengordel && !isGlass,
        isGlass,
        pitchedRoof: !isGlass && (inGrachtengordel || rng() > 0.32),
        collider: {
          minX: px - worldHalfX,
          maxX: px + worldHalfX,
          minZ: pz - worldHalfZ,
          maxZ: pz + worldHalfZ,
          maxY: h + 2.5,
        },
      });
    }
  }

  return {
    key: `${cx},${cz}`,
    cx,
    cz,
    centerX,
    centerZ,
    buildings,
    trees,
    localRoads,
    lampCoords,
  };
}

/**
 * Full 5 km radius explorable Amsterdam world engine with chunk streaming,
 * dynamic LOD0/LOD1/LOD2 instancing, walkable canal bridges, and O(1) collision.
 */
export function buildAmsterdamSurrounding(
  scene: THREE.Scene,
  maxAniso: number,
  disposables: Resources
): SurroundingWorldController {
  const root = new THREE.Group();
  root.name = 'AmsterdamOpenWorld5km';

  // Shared Textures & PBR Materials
  const terrainTex = createUrbanTerrainTextures(maxAniso);
  const brickTex = createFacadeTextures(maxAniso, 'brick');
  const canalTex = createFacadeTextures(maxAniso, 'canal');
  const towerTex = createFacadeTextures(maxAniso, 'glass');
  const aveTex = createAsphaltRoadTexture(maxAniso, 2);
  const hwyTex = createAsphaltRoadTexture(maxAniso, 4);
  const waterBump = createWaterBumpTexture(maxAniso);
  const grassTex = createParkGrassTexture(maxAniso);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex.map,
    roughnessMap: terrainTex.roughnessMap,
    roughness: 0.94,
    metalness: 0.02,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1b3b42,
    bumpMap: waterBump,
    bumpScale: 0.04,
    roughness: 0.1,
    metalness: 0.35,
    envMapIntensity: 1.5,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.92,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex.map,
    emissiveMap: brickTex.emissiveMap,
    emissive: 0xffb36b,
    emissiveIntensity: 0,
    roughness: 0.86,
    metalness: 0.03,
  });
  const canalBrickMat = new THREE.MeshStandardMaterial({
    map: canalTex.map,
    emissiveMap: canalTex.emissiveMap,
    emissive: 0xffb36b,
    emissiveIntensity: 0,
    roughness: 0.84,
    metalness: 0.04,
  });
  const glassTowerMat = new THREE.MeshStandardMaterial({
    map: towerTex.map,
    emissiveMap: towerTex.emissiveMap,
    emissive: 0xffd28a,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.65,
    envMapIntensity: 1.25,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x4b423d,
    roughness: 0.78,
    metalness: 0.08,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x8a9199,
    roughness: 0.82,
    metalness: 0.08,
  });
  const quayMat = new THREE.MeshStandardMaterial({ color: 0x574c45, roughness: 0.88 });
  const avenueMat = new THREE.MeshStandardMaterial({ map: aveTex, roughness: 0.82, metalness: 0.05 });
  const highwayMat = new THREE.MeshStandardMaterial({ map: hwyTex, roughness: 0.78, metalness: 0.08 });
  const parkCanopyMat = new THREE.MeshStandardMaterial({ color: 0x4b7438, roughness: 0.88 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.94 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.5, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
  });
  const turbineWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf0,
    roughness: 0.38,
    metalness: 0.18,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0x4c7c6d,
    roughness: 0.45,
    metalness: 0.35,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff3322 });

  disposables.push(
    terrainTex.map,
    terrainTex.roughnessMap,
    brickTex.map,
    brickTex.emissiveMap,
    canalTex.map,
    canalTex.emissiveMap,
    towerTex.map,
    towerTex.emissiveMap,
    aveTex,
    hwyTex,
    waterBump,
    grassTex,
    terrainMat,
    waterMat,
    grassMat,
    brickMat,
    canalBrickMat,
    glassTowerMat,
    slateRoofMat,
    concreteMat,
    quayMat,
    avenueMat,
    highwayMat,
    parkCanopyMat,
    trunkMat,
    poleMat,
    lampGlowMat,
    turbineWhiteMat,
    copperMat,
    beaconMat,
    headlightMat,
    taillightMat
  );

  // Shared Unit Geometries
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const roofGeo = new THREE.CylinderGeometry(0.45, 0.72, 1, 4);
  roofGeo.rotateY(Math.PI / 4);
  const canopyGeo = new THREE.IcosahedronGeometry(2.6, 1);
  const lampGlobeGeo = new THREE.SphereGeometry(0.24, 8, 6);
  disposables.push(boxGeo, cylGeo, roofGeo, canopyGeo, lampGlobeGeo);

  // 1. Continuous 6.2 km-radius horizon ground plane
  const terrainGeo = new THREE.CircleGeometry(6200, 72);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.rotation.x = -Math.PI / 2;
  terrainMesh.position.y = -0.14;
  freezeObject(terrainMesh);
  root.add(terrainMesh);
  disposables.push(terrainGeo);

  // 2. Macro Water Bodies (Canals, Sloterplas, Nieuwe Meer, Het IJ) + Quay Walls
  const waterParts: Array<[number, number, number, number]> = [
    [SLOTERPLAS_BOUNDS.minX + (SLOTERPLAS_BOUNDS.maxX - SLOTERPLAS_BOUNDS.minX) * 0.5,
      SLOTERPLAS_BOUNDS.minZ + (SLOTERPLAS_BOUNDS.maxZ - SLOTERPLAS_BOUNDS.minZ) * 0.5,
      SLOTERPLAS_BOUNDS.maxX - SLOTERPLAS_BOUNDS.minX,
      SLOTERPLAS_BOUNDS.maxZ - SLOTERPLAS_BOUNDS.minZ],
    [NIEUWE_MEER_BOUNDS.minX + (NIEUWE_MEER_BOUNDS.maxX - NIEUWE_MEER_BOUNDS.minX) * 0.5,
      NIEUWE_MEER_BOUNDS.minZ + (NIEUWE_MEER_BOUNDS.maxZ - NIEUWE_MEER_BOUNDS.minZ) * 0.5,
      NIEUWE_MEER_BOUNDS.maxX - NIEUWE_MEER_BOUNDS.minX,
      NIEUWE_MEER_BOUNDS.maxZ - NIEUWE_MEER_BOUNDS.minZ],
  ];
  for (let x = -4800; x <= 4800; x += 600) {
    waterParts.push([x, getHetIjSouthZ(x) - 460, 620, 920]);
  }
  AMSTERDAM_CANALS.forEach((c) => {
    const len = c.maxSpan - c.minSpan;
    const mid = (c.minSpan + c.maxSpan) * 0.5;
    if (c.axis === 'ew') waterParts.push([mid, c.center, len, c.halfWidth * 2]);
    else waterParts.push([c.center, mid, c.halfWidth * 2, len]);
  });

  const dummy = new THREE.Object3D();
  const watersInst = new THREE.InstancedMesh(boxGeo, waterMat, waterParts.length);
  waterParts.forEach(([x, z, w, d], i) => {
    dummy.position.set(x, -0.08, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w, 0.06, d);
    dummy.updateMatrix();
    watersInst.setMatrixAt(i, dummy.matrix);
  });
  watersInst.instanceMatrix.needsUpdate = true;
  watersInst.computeBoundingSphere();
  freezeObject(watersInst);
  root.add(watersInst);
  disposables.push(watersInst);

  // Masonry canal embankment curbs
  const quayDefs: Array<[number, number, number, number]> = [];
  AMSTERDAM_CANALS.forEach((c) => {
    const len = c.maxSpan - c.minSpan;
    const mid = (c.minSpan + c.maxSpan) * 0.5;
    if (c.axis === 'ew') {
      quayDefs.push([mid, c.center - c.halfWidth - 0.8, len, 1.8]);
      quayDefs.push([mid, c.center + c.halfWidth + 0.8, len, 1.8]);
    } else {
      quayDefs.push([c.center - c.halfWidth - 0.8, mid, 1.8, len]);
      quayDefs.push([c.center + c.halfWidth + 0.8, mid, 1.8, len]);
    }
  });
  const quaysInst = new THREE.InstancedMesh(boxGeo, quayMat, quayDefs.length);
  quayDefs.forEach(([x, z, w, d], i) => {
    dummy.position.set(x, -0.1, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w, 0.55, d);
    dummy.updateMatrix();
    quaysInst.setMatrixAt(i, dummy.matrix);
  });
  quaysInst.instanceMatrix.needsUpdate = true;
  quaysInst.computeBoundingSphere();
  freezeObject(quaysInst);
  root.add(quaysInst);
  disposables.push(quaysInst);

  // 3. Parks (Green Ground Pads)
  const parksInst = new THREE.InstancedMesh(boxGeo, grassMat, AMSTERDAM_PARKS.length);
  AMSTERDAM_PARKS.forEach((p, i) => {
    dummy.position.set((p.minX + p.maxX) * 0.5, -0.04, (p.minZ + p.maxZ) * 0.5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(p.maxX - p.minX, 0.08, p.maxZ - p.minZ);
    dummy.updateMatrix();
    parksInst.setMatrixAt(i, dummy.matrix);
  });
  parksInst.instanceMatrix.needsUpdate = true;
  parksInst.computeBoundingSphere();
  freezeObject(parksInst);
  root.add(parksInst);
  disposables.push(parksInst);

  // 4. Primary Amsterdam Road Arteries (excluding water openings & Lucellestraat core)
  const roadMatrices: THREE.Matrix4[] = [];
  const pushRoadSeg = (cx: number, cz: number, w: number, d: number, y = 0.01) => {
    dummy.position.set(cx, y, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w, 0.04, d);
    dummy.updateMatrix();
    roadMatrices.push(dummy.matrix.clone());
  };

  EW_AVENUES.forEach((rz) => {
    if (Math.abs(rz - 12.1) < 2) {
      // Seamless continuation from Lucellestraat roadway x=-38..38 into surrounding city
      pushRoadSeg(-2480, 12.1, 4880, 6.2, 0.014);
      pushRoadSeg(2480, 12.1, 4880, 6.2, 0.014);
    } else {
      const span = Math.sqrt(Math.max(0, EXPLORE_RADIUS_METERS * EXPLORE_RADIUS_METERS - rz * rz));
      if (span > 120) pushRoadSeg(0, rz, span * 2, 13.5);
    }
  });
  NS_AVENUES.forEach((rx) => {
    const span = Math.sqrt(Math.max(0, EXPLORE_RADIUS_METERS * EXPLORE_RADIUS_METERS - rx * rx));
    if (Math.abs(rx) < 42) {
      pushRoadSeg(rx, -span * 0.5 - 22, 12, span - 44);
      pushRoadSeg(rx, span * 0.5 + 22, 12, span - 44);
    } else if (span > 120) {
      pushRoadSeg(rx, 0, 13.5, span * 2);
    }
  });

  const avenuesInst = new THREE.InstancedMesh(boxGeo, avenueMat, roadMatrices.length);
  roadMatrices.forEach((m, i) => avenuesInst.setMatrixAt(i, m));
  avenuesInst.instanceMatrix.needsUpdate = true;
  avenuesInst.computeBoundingSphere();
  freezeObject(avenuesInst);
  root.add(avenuesInst);
  disposables.push(avenuesInst);

  // 5. Walkable Arched Amsterdam Canal Bridges & Stone/Iron Parapets
  const BRIDGE_SEGS = 8;
  const bridgeDeckCount = AMSTERDAM_BRIDGES.length * BRIDGE_SEGS;
  const bridgeRailCount = AMSTERDAM_BRIDGES.length * 2;
  const bridgeDecksInst = new THREE.InstancedMesh(boxGeo, avenueMat, bridgeDeckCount);
  const bridgeRailsInst = new THREE.InstancedMesh(boxGeo, quayMat, bridgeRailCount);
  let bDeckIdx = 0;
  let bRailIdx = 0;

  AMSTERDAM_BRIDGES.forEach((b) => {
    const segLen = (b.halfSpan * 2) / BRIDGE_SEGS;
    for (let s = 0; s < BRIDGE_SEGS; s++) {
      const offset = -b.halfSpan + (s + 0.5) * segLen;
      const t = Math.min(1, Math.abs(offset) / b.halfSpan);
      const lift = b.deckLift * 0.5 * (1 + Math.cos(Math.PI * t));
      const nextT = Math.min(1, (Math.abs(offset) + segLen * 0.5) / b.halfSpan);
      const prevT = Math.min(1, Math.max(0, Math.abs(offset) - segLen * 0.5) / b.halfSpan);
      const slope = Math.atan2(
        b.deckLift * 0.5 * (Math.cos(Math.PI * prevT) - Math.cos(Math.PI * nextT)),
        segLen
      );
      const sign = offset >= 0 ? 1 : -1;
      if (b.axis === 'ns') {
        dummy.position.set(b.cx, lift - 0.14, b.cz + offset);
        dummy.rotation.set(sign * slope, 0, 0);
        dummy.scale.set(b.roadHalfWidth * 2, 0.36, segLen + 0.45);
      } else {
        dummy.position.set(b.cx + offset, lift - 0.14, b.cz);
        dummy.rotation.set(0, 0, -sign * slope);
        dummy.scale.set(segLen + 0.45, 0.36, b.roadHalfWidth * 2);
      }
      dummy.updateMatrix();
      bridgeDecksInst.setMatrixAt(bDeckIdx++, dummy.matrix);
    }

    // Side parapet curbs along the bridge length
    for (const side of [-1, 1]) {
      if (b.axis === 'ns') {
        dummy.position.set(b.cx + side * (b.roadHalfWidth - 0.35), b.deckLift * 0.55 + 0.45, b.cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.65, 1.05, b.halfSpan * 2);
      } else {
        dummy.position.set(b.cx, b.deckLift * 0.55 + 0.45, b.cz + side * (b.roadHalfWidth - 0.35));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.halfSpan * 2, 1.05, 0.65);
      }
      dummy.updateMatrix();
      bridgeRailsInst.setMatrixAt(bRailIdx++, dummy.matrix);
    }
  });
  bridgeDecksInst.instanceMatrix.needsUpdate = true;
  bridgeRailsInst.instanceMatrix.needsUpdate = true;
  bridgeDecksInst.computeBoundingSphere();
  bridgeRailsInst.computeBoundingSphere();
  freezeObject(bridgeDecksInst);
  freezeObject(bridgeRailsInst);
  root.add(bridgeDecksInst, bridgeRailsInst);
  disposables.push(bridgeDecksInst, bridgeRailsInst);

  // 6. Elevated Ring A10 West Highway (x = -560m, underpasses left completely clear on E-W roads!)
  const hwyDeckGeo = new THREE.BoxGeometry(28, 1.35, 9200);
  const hwyDeck = new THREE.Mesh(hwyDeckGeo, highwayMat);
  hwyDeck.position.set(RING_A10_X, 8.2, 0);
  freezeObject(hwyDeck);
  root.add(hwyDeck);
  disposables.push(hwyDeckGeo);

  const a10Piers: Array<[number, number]> = [];
  for (let pz = -4500; pz <= 4500; pz += 56) {
    // Skip any pier that lands on or near an E-W avenue or canal
    const nearRoad = EW_AVENUES.some((rz) => Math.abs(pz - rz) < 18);
    if (nearRoad || isOverWaterWithoutBridge(RING_A10_X, pz)) continue;
    a10Piers.push([RING_A10_X - 10, pz], [RING_A10_X + 10, pz]);
  }
  const a10PiersInst = new THREE.InstancedMesh(
    boxGeo,
    concreteMat,
    a10Piers.length + RING_A10_PORTAL_ZS.length
  );
  let pIdx = 0;
  a10Piers.forEach(([px, pz]) => {
    dummy.position.set(px, 3.9, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(2.2, 7.8, 2.4);
    dummy.updateMatrix();
    a10PiersInst.setMatrixAt(pIdx++, dummy.matrix);
  });
  RING_A10_PORTAL_ZS.forEach((gz) => {
    dummy.position.set(RING_A10_X, 14.2, gz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(30, 1.1, 1.1);
    dummy.updateMatrix();
    a10PiersInst.setMatrixAt(pIdx++, dummy.matrix);
  });
  a10PiersInst.instanceMatrix.needsUpdate = true;
  a10PiersInst.computeBoundingSphere();
  freezeObject(a10PiersInst);
  root.add(a10PiersInst);
  disposables.push(a10PiersInst);

  // Moving Ring A10 West highway vehicles
  const hwyCarCount = 72;
  const hwyCarMeta = Array.from({ length: hwyCarCount }, (_, i) => {
    const northbound = i % 2 === 0;
    const laneOffset = northbound ? 4.2 + (i % 3) * 3.1 : -(4.2 + (i % 3) * 3.1);
    return {
      x: RING_A10_X + laneOffset,
      z0: -4500 + (i / hwyCarCount) * 9000,
      dir: northbound ? -1 : 1,
      speed: 24 + (i % 5) * 3.2,
    };
  });
  const hwyCarsInst = new THREE.InstancedMesh(boxGeo, concreteMat, hwyCarCount);
  const hwyHeadInst = new THREE.InstancedMesh(boxGeo, headlightMat, hwyCarCount);
  const hwyTailInst = new THREE.InstancedMesh(boxGeo, taillightMat, hwyCarCount);
  const carPalette = [0xd8dee9, 0x334155, 0x991b1b, 0x1e3a8a, 0x475569, 0xfacc15];
  const tmpColor = new THREE.Color();
  for (let i = 0; i < hwyCarCount; i++) {
    hwyCarsInst.setColorAt(i, tmpColor.setHex(carPalette[i % carPalette.length]));
  }
  if (hwyCarsInst.instanceColor) hwyCarsInst.instanceColor.needsUpdate = true;
  root.add(hwyCarsInst, hwyHeadInst, hwyTailInst);
  disposables.push(hwyCarsInst, hwyHeadInst, hwyTailInst);

  // 7. Recognizable 5 km Radius Amsterdam Landmarks + Colliders + Aviation Beacons
  const landmarkColliders: BuildingCollider[] = [];
  const beaconPositions: Array<[number, number, number]> = [];

  const addLandmarkMesh = (lm: LandmarkSpec) => {
    const parts: THREE.BufferGeometry[] = [];
    let mat: THREE.Material = glassTowerMat;

    if (lm.kind === 'gasholder') {
      parts.push(new THREE.CylinderGeometry(lm.width * 0.5, lm.width * 0.5, lm.height, 24).translate(0, lm.height * 0.5, 0));
      mat = brickMat;
    } else if (lm.kind === 'arch') {
      // Pontsteiger H-arch overlooking Het IJ
      parts.push(new THREE.BoxGeometry(24, lm.height, lm.depth).translate(-34, lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(24, lm.height, lm.depth).translate(34, lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(lm.width, 24, lm.depth).translate(0, lm.height - 14, 0));
      mat = concreteMat;
      beaconPositions.push([lm.x - 34, lm.height + 1.2, lm.z], [lm.x + 34, lm.height + 1.2, lm.z]);
    } else if (lm.kind === 'museum') {
      // Rijksmuseum with walkable central bicycle archway passage!
      const wingW = (lm.width - 14) * 0.5;
      parts.push(new THREE.BoxGeometry(wingW, lm.height, lm.depth).translate(-(wingW * 0.5 + 7), lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(wingW, lm.height, lm.depth).translate(wingW * 0.5 + 7, lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(16, lm.height - 8, lm.depth).translate(0, (lm.height - 8) * 0.5 + 8, 0));
      parts.push(new THREE.ConeGeometry(8, lm.spireHeight ?? 16, 4).rotateY(Math.PI / 4).translate(-18, lm.height + 8, 0));
      parts.push(new THREE.ConeGeometry(8, lm.spireHeight ?? 16, 4).rotateY(Math.PI / 4).translate(18, lm.height + 8, 0));
      mat = canalBrickMat;
      landmarkColliders.push(
        { minX: lm.x - lm.width * 0.5, maxX: lm.x - 7, minZ: lm.z - lm.depth * 0.5, maxZ: lm.z + lm.depth * 0.5, maxY: lm.height },
        { minX: lm.x + 7, maxX: lm.x + lm.width * 0.5, minZ: lm.z - lm.depth * 0.5, maxZ: lm.z + lm.depth * 0.5, maxY: lm.height }
      );
    } else if (lm.kind === 'station') {
      // Amsterdam Centraal with walkable central Cuyperspassage tunnel toward Het IJ bridge
      const wingW = (lm.width - 16) * 0.5;
      parts.push(new THREE.BoxGeometry(wingW, lm.height, lm.depth).translate(-(wingW * 0.5 + 8), lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(wingW, lm.height, lm.depth).translate(wingW * 0.5 + 8, lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(18, lm.height - 8, lm.depth).translate(0, (lm.height - 8) * 0.5 + 8, 0));
      if (lm.spireHeight) {
        parts.push(new THREE.ConeGeometry(7, lm.spireHeight, 4).rotateY(Math.PI / 4).translate(-24, lm.height + lm.spireHeight * 0.5, 0));
        parts.push(new THREE.ConeGeometry(7, lm.spireHeight, 4).rotateY(Math.PI / 4).translate(24, lm.height + lm.spireHeight * 0.5, 0));
      }
      mat = canalBrickMat;
      landmarkColliders.push(
        { minX: lm.x - lm.width * 0.5, maxX: lm.x - 8, minZ: lm.z - lm.depth * 0.5, maxZ: lm.z + lm.depth * 0.5, maxY: lm.height },
        { minX: lm.x + 8, maxX: lm.x + lm.width * 0.5, minZ: lm.z - lm.depth * 0.5, maxZ: lm.z + lm.depth * 0.5, maxY: lm.height }
      );
    } else if (lm.kind === 'mercator') {
      parts.push(new THREE.BoxGeometry(10, lm.height, 12).translate(-12, lm.height * 0.5, 0));
      parts.push(new THREE.BoxGeometry(10, lm.height, 12).translate(12, lm.height * 0.5, 0));
      parts.push(new THREE.ConeGeometry(6, lm.spireHeight ?? 10, 4).rotateY(Math.PI / 4).translate(-12, lm.height + 5, 0));
      parts.push(new THREE.ConeGeometry(6, lm.spireHeight ?? 10, 4).rotateY(Math.PI / 4).translate(12, lm.height + 5, 0));
      mat = brickMat;
    } else {
      parts.push(new THREE.BoxGeometry(lm.width, lm.height * 0.62, lm.depth).translate(0, lm.height * 0.31, 0));
      parts.push(new THREE.BoxGeometry(lm.width * 0.78, lm.height * 0.28, lm.depth * 0.78).translate(0, lm.height * 0.76, 0));
      parts.push(new THREE.BoxGeometry(lm.width * 0.54, lm.height * 0.1, lm.depth * 0.54).translate(0, lm.height * 0.95, 0));
      if (lm.spireHeight) {
        parts.push(
          new THREE.CylinderGeometry(0.45, 1.8, lm.spireHeight, 6).translate(0, lm.height + lm.spireHeight * 0.5, 0)
        );
      }
      mat = lm.copper ? copperMat : lm.kind === 'palace' ? concreteMat : glassTowerMat;
      if (lm.height >= 60) {
        beaconPositions.push([lm.x, lm.height + (lm.spireHeight ?? 0) + 1.2, lm.z]);
      }
    }

    const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    const merged = mergeGeometries(nonIndexed, false)!;
    parts.forEach((g) => g.dispose());
    nonIndexed.forEach((g) => g.dispose());
    merged.computeBoundingSphere();
    disposables.push(merged);

    const mesh = new THREE.Mesh(merged, mat);
    mesh.position.set(lm.x, 0, lm.z);
    freezeObject(mesh);
    root.add(mesh);

    if (lm.kind !== 'museum' && lm.kind !== 'station') {
      landmarkColliders.push({
        minX: lm.x - lm.width * 0.5,
        maxX: lm.x + lm.width * 0.5,
        minZ: lm.z - lm.depth * 0.5,
        maxZ: lm.z + lm.depth * 0.5,
        maxY: lm.height + (lm.spireHeight ?? 0),
      });
    }
  };

  AMSTERDAM_LANDMARKS.forEach(addLandmarkMesh);

  // Blinking aviation beacons
  const beaconGeo = new THREE.SphereGeometry(1.5, 8, 6);
  const beaconsInst = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.max(1, beaconPositions.length));
  beaconPositions.forEach(([bx, by, bz], i) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beaconsInst.setMatrixAt(i, dummy.matrix);
  });
  beaconsInst.instanceMatrix.needsUpdate = true;
  beaconsInst.computeBoundingSphere();
  freezeObject(beaconsInst);
  root.add(beaconsInst);
  disposables.push(beaconGeo, beaconsInst);

  // 8. Westpoort Harbor Wind Turbines
  const mastGeo = new THREE.CylinderGeometry(1.4, 2.8, 102, 10);
  const nacelleGeo = new THREE.BoxGeometry(3.8, 3.6, 8.2);
  const bladeBase = new THREE.BoxGeometry(1.9, 44, 0.55);
  const bladeParts = [
    bladeBase.clone().translate(0, 22, 0),
    bladeBase.clone().translate(0, 22, 0).rotateZ((Math.PI * 2) / 3),
    bladeBase.clone().translate(0, 22, 0).rotateZ((Math.PI * 4) / 3),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const rotorGeo = mergeGeometries(bladeParts, false)!;
  rotorGeo.computeBoundingSphere();
  bladeBase.dispose();
  bladeParts.forEach((g) => g.dispose());
  disposables.push(mastGeo, nacelleGeo, rotorGeo);

  const mastsInst = new THREE.InstancedMesh(mastGeo, turbineWhiteMat, WIND_TURBINE_COORDS.length);
  const nacellesInst = new THREE.InstancedMesh(nacelleGeo, turbineWhiteMat, WIND_TURBINE_COORDS.length);
  const rotorsInst = new THREE.InstancedMesh(rotorGeo, turbineWhiteMat, WIND_TURBINE_COORDS.length);
  WIND_TURBINE_COORDS.forEach(([tx, tz], i) => {
    dummy.position.set(tx, 51, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mastsInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 102, tz);
    dummy.rotation.set(0, 0.45, 0);
    dummy.updateMatrix();
    nacellesInst.setMatrixAt(i, dummy.matrix);
  });
  [mastsInst, nacellesInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    freezeObject(inst);
  });
  root.add(mastsInst, nacellesInst, rotorsInst);
  disposables.push(mastsInst, nacellesInst, rotorsInst);

  // 9. Deterministic 5 km Chunk Blueprint Index (10 km x 10 km grid -> < 15 ms build, ~1,400 chunks)
  const chunkMap = new Map<string, ChunkSpec>();
  const allChunks: ChunkSpec[] = [];
  const maxC = Math.ceil(EXPLORE_RADIUS_METERS / CHUNK_SIZE);
  for (let cx = -maxC; cx <= maxC; cx++) {
    for (let cz = -maxC; cz <= maxC; cz++) {
      if (Math.hypot(cx * CHUNK_SIZE, cz * CHUNK_SIZE) > EXPLORE_RADIUS_METERS + CHUNK_SIZE) continue;
      const spec = buildChunkSpec(cx, cz);
      chunkMap.set(spec.key, spec);
      allChunks.push(spec);
    }
  }

  // 10. Dynamic LOD0 Chunk Streamer (< 460m from player) + Pooled LOD1/LOD2 Instanced Rings (460m..5km)
  const LOD0_LOAD_RADIUS = 460;
  const LOD0_UNLOAD_RADIUS = 560;
  const LOD1_MAX_RADIUS = 1650;
  const MAX_BUILDS_PER_FRAME = 2;

  const activeLod0 = new Map<string, THREE.Group>();
  const loadedLod0Keys = new Set<string>();

  const MAX_LOD1_BUILDINGS = 3600;
  const MAX_LOD1_ROOFS = 2600;
  const MAX_LOD1_CANOPIES = 3000;
  const MAX_LOD2_BLOCKS = 18000;

  const lod1BrickInst = new THREE.InstancedMesh(boxGeo, brickMat, MAX_LOD1_BUILDINGS);
  const lod1RoofInst = new THREE.InstancedMesh(roofGeo, slateRoofMat, MAX_LOD1_ROOFS);
  const lod1CanopyInst = new THREE.InstancedMesh(canopyGeo, parkCanopyMat, MAX_LOD1_CANOPIES);
  const lod2BlockInst = new THREE.InstancedMesh(boxGeo, brickMat, MAX_LOD2_BLOCKS);
  [lod1BrickInst, lod1RoofInst, lod1CanopyInst, lod2BlockInst].forEach((inst) => {
    inst.frustumCulled = false;
    inst.count = 0;
  });
  root.add(lod1BrickInst, lod1RoofInst, lod1CanopyInst, lod2BlockInst);
  const disposeChunkGroup = (grp: THREE.Group) => {
    grp.traverse((child) => {
      if ((child as THREE.InstancedMesh).isInstancedMesh) {
        (child as THREE.InstancedMesh).dispose();
      }
    });
  };
  disposables.push(
    lod1BrickInst,
    lod1RoofInst,
    lod1CanopyInst,
    lod2BlockInst,
    {
      dispose: () => {
        activeLod0.forEach(disposeChunkGroup);
        activeLod0.clear();
      },
    }
  );

  const greenTint = new THREE.Color();

  const createLod0ChunkGroup = (spec: ChunkSpec): THREE.Group => {
    const g = new THREE.Group();
    g.name = `chunk-${spec.key}`;

    if (spec.localRoads.length > 0) {
      const roadInst = new THREE.InstancedMesh(boxGeo, avenueMat, spec.localRoads.length);
      spec.localRoads.forEach((r, i) => {
        dummy.position.set(r.x, 0.006, r.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(r.w, 0.03, r.d);
        dummy.updateMatrix();
        roadInst.setMatrixAt(i, dummy.matrix);
      });
      roadInst.instanceMatrix.needsUpdate = true;
      roadInst.computeBoundingSphere();
      freezeObject(roadInst);
      g.add(roadInst);
    }

    const bricks = spec.buildings.filter((b) => !b.isGlass && !b.isCanalStyle);
    const canals = spec.buildings.filter((b) => b.isCanalStyle);
    const glasses = spec.buildings.filter((b) => b.isGlass);
    const roofs = spec.buildings.filter((b) => b.pitchedRoof);

    const addBatch = (list: ChunkBuilding[], mat: THREE.Material) => {
      if (list.length === 0) return;
      const inst = new THREE.InstancedMesh(boxGeo, mat, list.length);
      list.forEach((b, i) => {
        dummy.position.set(b.x, b.h * 0.5, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        inst.setColorAt(i, tmpColor.setHex(b.colorHex));
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      freezeObject(inst);
      g.add(inst);
    };

    addBatch(bricks, brickMat);
    addBatch(canals, canalBrickMat);
    addBatch(glasses, glassTowerMat);

    if (roofs.length > 0) {
      const rInst = new THREE.InstancedMesh(roofGeo, slateRoofMat, roofs.length);
      roofs.forEach((b, i) => {
        const rh = b.isCanalStyle ? 3.4 : 2.6;
        dummy.position.set(b.x, b.h + rh * 0.5, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.w, rh, b.d);
        dummy.updateMatrix();
        rInst.setMatrixAt(i, dummy.matrix);
      });
      rInst.instanceMatrix.needsUpdate = true;
      rInst.computeBoundingSphere();
      freezeObject(rInst);
      g.add(rInst);
    }

    if (spec.trees.length > 0) {
      const tInst = new THREE.InstancedMesh(cylGeo, trunkMat, spec.trees.length);
      const cInst = new THREE.InstancedMesh(canopyGeo, parkCanopyMat, spec.trees.length);
      spec.trees.forEach((tr, i) => {
        dummy.position.set(tr.x, 1.8 * tr.s, tr.z);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.scale.set(0.42 * tr.s, 3.6 * tr.s, 0.42 * tr.s);
        dummy.updateMatrix();
        tInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tr.x, 4.9 * tr.s, tr.z);
        dummy.scale.set(1.0 * tr.s, 0.88 * tr.s, 1.0 * tr.s);
        dummy.updateMatrix();
        cInst.setMatrixAt(i, dummy.matrix);
        cInst.setColorAt(i, greenTint.setHSL(tr.hue, 0.34, 0.42));
      });
      tInst.instanceMatrix.needsUpdate = true;
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      tInst.computeBoundingSphere();
      cInst.computeBoundingSphere();
      freezeObject(tInst);
      freezeObject(cInst);
      g.add(tInst, cInst);
    }

    if (spec.lampCoords.length > 0) {
      const pInst = new THREE.InstancedMesh(cylGeo, poleMat, spec.lampCoords.length);
      const gInst = new THREE.InstancedMesh(lampGlobeGeo, lampGlowMat, spec.lampCoords.length);
      spec.lampCoords.forEach(([lx, lz], i) => {
        dummy.position.set(lx, 2.2, lz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.14, 4.4, 0.14);
        dummy.updateMatrix();
        pInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(lx, 4.5, lz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gInst.setMatrixAt(i, dummy.matrix);
      });
      pInst.instanceMatrix.needsUpdate = true;
      gInst.instanceMatrix.needsUpdate = true;
      pInst.computeBoundingSphere();
      gInst.computeBoundingSphere();
      freezeObject(pInst);
      freezeObject(gInst);
      g.add(pInst, gInst);
    }

    return g;
  };

  let lastSweepCx = Number.NaN;
  let lastSweepCz = Number.NaN;

  const rebuildLodRings = (px: number, pz: number) => {
    let b1Idx = 0;
    let r1Idx = 0;
    let c1Idx = 0;
    let b2Idx = 0;

    for (let i = 0; i < allChunks.length; i++) {
      const ch = allChunks[i];
      if (loadedLod0Keys.has(ch.key)) continue;
      const dist = Math.hypot(ch.centerX - px, ch.centerZ - pz);
      if (dist <= LOD1_MAX_RADIUS) {
        for (let j = 0; j < ch.buildings.length; j++) {
          const b = ch.buildings[j];
          if (b1Idx < MAX_LOD1_BUILDINGS) {
            dummy.position.set(b.x, b.h * 0.5, b.z);
            dummy.rotation.set(0, b.rotY, 0);
            dummy.scale.set(b.w, b.h, b.d);
            dummy.updateMatrix();
            lod1BrickInst.setMatrixAt(b1Idx, dummy.matrix);
            lod1BrickInst.setColorAt(b1Idx, tmpColor.setHex(b.colorHex));
            b1Idx++;
          }
          if (b.pitchedRoof && r1Idx < MAX_LOD1_ROOFS) {
            dummy.position.set(b.x, b.h + 1.4, b.z);
            dummy.rotation.set(0, b.rotY, 0);
            dummy.scale.set(b.w, 2.8, b.d);
            dummy.updateMatrix();
            lod1RoofInst.setMatrixAt(r1Idx++, dummy.matrix);
          }
        }
        for (let j = 0; j < ch.trees.length && c1Idx < MAX_LOD1_CANOPIES; j++) {
          const tr = ch.trees[j];
          dummy.position.set(tr.x, 4.9 * tr.s, tr.z);
          dummy.rotation.set(0, j, 0);
          dummy.scale.set(tr.s, 0.88 * tr.s, tr.s);
          dummy.updateMatrix();
          lod1CanopyInst.setMatrixAt(c1Idx, dummy.matrix);
          lod1CanopyInst.setColorAt(c1Idx, greenTint.setHSL(tr.hue, 0.34, 0.42));
          c1Idx++;
        }
      } else {
        for (let j = 0; j < ch.buildings.length && b2Idx < MAX_LOD2_BLOCKS; j++) {
          const b = ch.buildings[j];
          dummy.position.set(b.x, b.h * 0.5, b.z);
          dummy.rotation.set(0, b.rotY, 0);
          dummy.scale.set(b.w, b.h, b.d);
          dummy.updateMatrix();
          lod2BlockInst.setMatrixAt(b2Idx, dummy.matrix);
          lod2BlockInst.setColorAt(b2Idx, tmpColor.setHex(b.colorHex));
          b2Idx++;
        }
      }
    }

    lod1BrickInst.count = b1Idx;
    lod1RoofInst.count = r1Idx;
    lod1CanopyInst.count = c1Idx;
    lod2BlockInst.count = b2Idx;
    lod1BrickInst.instanceMatrix.needsUpdate = true;
    lod1RoofInst.instanceMatrix.needsUpdate = true;
    lod1CanopyInst.instanceMatrix.needsUpdate = true;
    lod2BlockInst.instanceMatrix.needsUpdate = true;
    if (lod1BrickInst.instanceColor) lod1BrickInst.instanceColor.needsUpdate = true;
    if (lod1CanopyInst.instanceColor) lod1CanopyInst.instanceColor.needsUpdate = true;
    if (lod2BlockInst.instanceColor) lod2BlockInst.instanceColor.needsUpdate = true;
  };

  const syncChunksAroundPlayer = (px: number, pz: number, maxBuilds: number) => {
    const curCx = Math.round(px / CHUNK_SIZE);
    const curCz = Math.round(pz / CHUNK_SIZE);
    let dirtyRings = curCx !== lastSweepCx || curCz !== lastSweepCz;

    // 1. Unload distant LOD0 chunks
    for (const [key, grp] of activeLod0.entries()) {
      const ch = chunkMap.get(key);
      if (!ch || Math.hypot(ch.centerX - px, ch.centerZ - pz) > LOD0_UNLOAD_RADIUS) {
        root.remove(grp);
        disposeChunkGroup(grp);
        activeLod0.delete(key);
        loadedLod0Keys.delete(key);
        dirtyRings = true;
      }
    }

    // 2. Load closest missing LOD0 chunks within budget
    const missing: Array<{ spec: ChunkSpec; dist: number }> = [];
    const span = Math.ceil(LOD0_LOAD_RADIUS / CHUNK_SIZE);
    for (let dx = -span; dx <= span; dx++) {
      for (let dz = -span; dz <= span; dz++) {
        const key = `${curCx + dx},${curCz + dz}`;
        if (loadedLod0Keys.has(key)) continue;
        const spec = chunkMap.get(key);
        if (!spec) continue;
        const dist = Math.hypot(spec.centerX - px, spec.centerZ - pz);
        if (dist <= LOD0_LOAD_RADIUS) missing.push({ spec, dist });
      }
    }
    if (missing.length > 0) {
      missing.sort((a, b) => a.dist - b.dist);
      const limit = Math.min(maxBuilds, missing.length);
      for (let i = 0; i < limit; i++) {
        const { spec } = missing[i];
        const grp = createLod0ChunkGroup(spec);
        root.add(grp);
        activeLod0.set(spec.key, grp);
        loadedLod0Keys.add(spec.key);
        dirtyRings = true;
      }
    }

    if (dirtyRings) {
      lastSweepCx = curCx;
      lastSweepCz = curCz;
      rebuildLodRings(px, pz);
    }
  };

  // Pre-seed initial LOD0 ring immediately around Lucellestraat on load
  syncChunksAroundPlayer(0, 0, 16);

  // Fast O(1) collision test across nearby chunks, landmarks, canal banks, bridge rails & piers
  const isBlocked = (x: number, z: number, radius: number, playerY: number): boolean => {
    // 1. Check canal/water banks & bridge side parapets
    const bridge = findBridgeAt(x, z);
    if (bridge) {
      const lateral = bridge.axis === 'ns' ? Math.abs(x - bridge.cx) : Math.abs(z - bridge.cz);
      if (lateral + radius > bridge.roadHalfWidth - 0.55) return true;
    } else if (
      isOverWaterWithoutBridge(x, z) ||
      isOverWaterWithoutBridge(x + radius, z) ||
      isOverWaterWithoutBridge(x - radius, z) ||
      isOverWaterWithoutBridge(x, z + radius) ||
      isOverWaterWithoutBridge(x, z - radius)
    ) {
      return true;
    }

    // 2. Check flanking neighbor row blocks along Lucellestraat (x=+-32.8, z=0 / 25.4) & opposite block 2-28
    if (Math.abs(x) < 44 && Math.abs(z) < 34) {
      const coreBoxes: BuildingCollider[] = [
        { minX: -39.6, maxX: -26.0, minZ: -5.8, maxZ: 5.8, maxY: 6.2 },
        { minX: 26.0, maxX: 39.6, minZ: -5.8, maxZ: 5.8, maxY: 6.2 },
        { minX: -39.6, maxX: -26.0, minZ: 21.8, maxZ: 29.1, maxY: 5.5 },
        { minX: -15.1, maxX: 15.1, minZ: 21.8, maxZ: 29.1, maxY: 5.5 },
        { minX: 26.0, maxX: 39.6, minZ: 21.8, maxZ: 29.1, maxY: 5.5 },
      ];
      for (let i = 0; i < coreBoxes.length; i++) {
        const b = coreBoxes[i];
        if (playerY < b.maxY - 0.3 && x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
          return true;
        }
      }
    }

    // 3. Check Ring A10 West highway support piers when nearby
    if (Math.abs(x - RING_A10_X) < 14 && playerY < 7.8) {
      for (let i = 0; i < a10Piers.length; i++) {
        const [px, pz] = a10Piers[i];
        if (Math.abs(x - px) < 1.2 + radius && Math.abs(z - pz) < 1.3 + radius) return true;
      }
    }

    // 4. Check landmarks
    for (let i = 0; i < landmarkColliders.length; i++) {
      const b = landmarkColliders[i];
      if (playerY < b.maxY && x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        return true;
      }
    }

    // 5. Check buildings inside the 3x3 chunk neighborhood around (x, z)
    const curCx = Math.round(x / CHUNK_SIZE);
    const curCz = Math.round(z / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const spec = chunkMap.get(`${curCx + dx},${curCz + dz}`);
        if (!spec) continue;
        const bList = spec.buildings;
        for (let i = 0; i < bList.length; i++) {
          const b = bList[i].collider;
          if (playerY < b.maxY && x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
            return true;
          }
        }
      }
    }

    return false;
  };

  // Raycast nearby streamed buildings & landmarks for camera collision
  const clipRay = (
    ax: number,
    ay: number,
    az: number,
    dx: number,
    dy: number,
    dz: number,
    initialBestT: number
  ): number => {
    let bestT = initialBestT;
    const curCx = Math.round(ax / CHUNK_SIZE);
    const curCz = Math.round(az / CHUNK_SIZE);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const spec = chunkMap.get(`${curCx + ox},${curCz + oz}`);
        if (!spec) continue;
        for (let i = 0; i < spec.buildings.length; i++) {
          const hit = rayAabbHitT(ax, ay, az, dx, dy, dz, spec.buildings[i].collider);
          if (hit !== null && hit < bestT) bestT = hit;
        }
      }
    }
    for (let i = 0; i < landmarkColliders.length; i++) {
      const lm = landmarkColliders[i];
      if (Math.abs(ax - lm.minX) > 250 && Math.abs(ax - lm.maxX) > 250) continue;
      const hit = rayAabbHitT(ax, ay, az, dx, dy, dz, lm);
      if (hit !== null && hit < bestT) bestT = hit;
    }
    return bestT;
  };

  // Zero-allocation animation loop
  const rotorDummy = new THREE.Object3D();
  const hwyDummy = new THREE.Object3D();
  const beaconColor = new THREE.Color();
  let curDusk = 0;
  let curRain = 0;

  const update = (
    elapsed: number,
    duskFactor: number,
    rainFactor: number,
    playerX: number,
    playerZ: number
  ) => {
    syncChunksAroundPlayer(playerX, playerZ, MAX_BUILDS_PER_FRAME);

    for (let i = 0; i < WIND_TURBINE_COORDS.length; i++) {
      const [tx, tz] = WIND_TURBINE_COORDS[i];
      rotorDummy.position.set(tx + Math.sin(0.45) * 4.4, 102, tz + Math.cos(0.45) * 4.4);
      rotorDummy.rotation.set(0, 0.45, elapsed * (0.72 + (i % 3) * 0.14) + i * 1.1);
      rotorDummy.scale.set(1, 1, 1);
      rotorDummy.updateMatrix();
      rotorsInst.setMatrixAt(i, rotorDummy.matrix);
    }
    rotorsInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < hwyCarCount; i++) {
      const meta = hwyCarMeta[i];
      const rawZ = meta.z0 + meta.dir * meta.speed * elapsed;
      const wrappedZ = (((rawZ + 4500) % 9000) + 9000) % 9000 - 4500;
      const yaw = meta.dir < 0 ? 0 : Math.PI;

      hwyDummy.position.set(meta.x, 9.55, wrappedZ);
      hwyDummy.rotation.set(0, yaw, 0);
      hwyDummy.scale.set(2.0, 1.45, 4.4);
      hwyDummy.updateMatrix();
      hwyCarsInst.setMatrixAt(i, hwyDummy.matrix);

      hwyDummy.position.set(meta.x, 9.45, wrappedZ + meta.dir * 2.25);
      hwyDummy.scale.set(1.6, 0.38, 0.35);
      hwyDummy.updateMatrix();
      hwyHeadInst.setMatrixAt(i, hwyDummy.matrix);

      hwyDummy.position.set(meta.x, 9.48, wrappedZ - meta.dir * 2.25);
      hwyDummy.updateMatrix();
      hwyTailInst.setMatrixAt(i, hwyDummy.matrix);
    }
    hwyCarsInst.instanceMatrix.needsUpdate = true;
    hwyHeadInst.instanceMatrix.needsUpdate = true;
    hwyTailInst.instanceMatrix.needsUpdate = true;

    curDusk = THREE.MathUtils.lerp(curDusk, duskFactor, 0.08);
    curRain = THREE.MathUtils.lerp(curRain, rainFactor, 0.08);
    const glow = Math.min(1, curDusk * 1.15 + curRain * 0.45);
    brickMat.emissiveIntensity = glow * 1.35;
    canalBrickMat.emissiveIntensity = glow * 1.35;
    glassTowerMat.emissiveIntensity = glow * 1.1;
    lampGlowMat.emissiveIntensity = 0.25 + glow * 2.2;
    waterBump.offset.set(elapsed * 0.014, elapsed * 0.009);
    waterMat.roughness = 0.1 - curRain * 0.045;
    waterMat.envMapIntensity = 1.45 + curRain * 0.45 + curDusk * 0.25;

    const beaconPulse = 0.35 + 0.65 * Math.max(0, Math.sin(elapsed * 2.8));
    beaconColor.setRGB(beaconPulse * (0.4 + glow * 0.8), 0.06, 0.04);
    beaconMat.color.copy(beaconColor);
  };

  update(0, 0, 0, 0, 0);
  rotorsInst.computeBoundingSphere();
  hwyCarsInst.computeBoundingSphere();
  hwyHeadInst.computeBoundingSphere();
  hwyTailInst.computeBoundingSphere();

  scene.add(root);

  return { update, isBlocked, clipRay };
}

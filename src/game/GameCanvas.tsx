import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createStreetGraphics } from './streetGraphics';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { gameAudio } from './audio';
import { JVB_EXCUSE_GENERATOR } from '../data/bingoData';
import { createFloatingPopups, createParticleSystem, createRainSystem } from './fx';
import {
  ALV_PODIUM_POS,
  BUILDING_BOUNDS,
  HOUSE_231_DOOR_POS,
  STAIR_RAMP,
  WORLD_LIMITS,
  WorldItemConfig,
} from './gameData';
import { LUCELLESTRAAT_PORTIEKEN, type BuildingEntranceId } from './buildingInteriors';
import { buildLucellestraatWorld, groundHeightAt } from './worldBuilder';
import type { CarActor } from './carFactory';
import type { CarMissionStateSnapshot } from './carMission';
import type { SurroundingWorldController } from './surroundingWorld';
import {
  AMSTERDAM_LANDMARKS,
  EXPLORE_RADIUS_METERS,
  getAmsterdamDistrictLabel,
  toWgs84,
} from './amsterdamGeo';
import {
  clearSavedGame,
  getCampaignProgress,
  loadSavedGame,
  saveSavedGame,
  type EndingId,
  type QualityMode,
  type RenderScale,
} from './campaign';

export type CameraPreset = 'chase' | 'roof' | 'home' | 'alv';
export type GamePhase = 'intro' | 'playing' | 'victory' | 'defeat';
export type GameMood = 'zon' | 'schemer' | 'regen';

const RECORDS_STORAGE_KEY = 'vve-game-records-v1';
const COMBO_DURATION = 15;
const DASH_COOLDOWN = 1.8;

interface GameRecords {
  bestScore: number;
  bestTimeSeconds: number | null;
}

function loadRecords(): GameRecords {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return { bestScore: 0, bestTimeSeconds: null };
    const p = JSON.parse(raw) as Partial<GameRecords>;
    return {
      bestScore:
        typeof p.bestScore === 'number' && Number.isFinite(p.bestScore) && p.bestScore >= 0
          ? Math.round(p.bestScore)
          : 0,
      bestTimeSeconds:
        typeof p.bestTimeSeconds === 'number' &&
        Number.isFinite(p.bestTimeSeconds) &&
        p.bestTimeSeconds >= 0
          ? p.bestTimeSeconds
          : null,
    };
  } catch (err) {
    console.warn('[records] Kon records niet laden uit localStorage:', err);
    return { bestScore: 0, bestTimeSeconds: null };
  }
}

function saveRecords(records: GameRecords): void {
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('[records] Kon records niet opslaan in localStorage:', err);
  }
}

const MOOD_PRESETS: Record<
  GameMood,
  {
    sky: number;
    fog: number;
    fogDensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    exposure: number;
  }
> = {
  zon: {
    sky: 0x7bb2e8,
    fog: 0xc4ddf4,
    fogDensity: 0.00028,
    hemiSky: 0xcce6ff,
    hemiGround: 0x8a7d6d,
    hemiIntensity: 0.68,
    keyColor: 0xfff6e3,
    keyIntensity: 2.45,
    rimColor: 0x93c5fd,
    rimIntensity: 0.32,
    exposure: 0.92,
  },
  schemer: {
    sky: 0x3b355c,
    fog: 0x8b6258,
    fogDensity: 0.00038,
    hemiSky: 0xfdba74,
    hemiGround: 0x312e47,
    hemiIntensity: 0.46,
    keyColor: 0xffa857,
    keyIntensity: 1.36,
    rimColor: 0x818cf8,
    rimIntensity: 0.45,
    exposure: 0.86,
  },
  regen: {
    sky: 0x4b5f73,
    fog: 0x6b7f91,
    fogDensity: 0.00075,
    hemiSky: 0xaec3d6,
    hemiGround: 0x475569,
    hemiIntensity: 0.74,
    keyColor: 0xdbeafe,
    keyIntensity: 0.76,
    rimColor: 0x94a3b8,
    rimIntensity: 0.36,
    exposure: 0.88,
  },
};

const CINEMATIC_SUN = {
  ...MOOD_PRESETS.zon,
  fog: 0xcdd8e4,
  fogDensity: 0.00024,
  hemiSky: 0xcbe4ff,
  hemiGround: 0x7d6d5a,
  hemiIntensity: 0.64,
  keyColor: 0xfff1d8,
  keyIntensity: 2.55,
  rimIntensity: 0.27,
  exposure: 0.93,
};

interface NearbyCarPrompt {
  name: string;
  actionLabel: string;
}

interface DrivingCarSnapshot {
  name: string;
  speedKph: number;
}

export interface GameHudSnapshot {
  health: number;
  score: number;
  collectedIds: string[];
  nearbyItem: WorldItemConfig | null;
  latestCollected: WorldItemConfig | null;
  nearAlvPodium: boolean;
  nextGoalLabel: string;
  nextGoalDist: number;
  lastEvent: string;
  phase: GamePhase;
  elapsedSeconds: number;
  contextLost: boolean;
  combo: number;
  comboRatio: number;
  maxCombo: number;
  dashReady: boolean;
  dashCooldownRatio: number;
  bestScore: number;
  bestTimeSeconds: number | null;
  isNewRecord: boolean;
  nearCar: NearbyCarPrompt | null;
  nearHouse231?: boolean;
  nearEntrance?: {
    id: BuildingEntranceId;
    shortLabel: string;
    title: string;
    accentHex: string;
  } | null;
  drivingCar: DrivingCarSnapshot | null;
  carMission: CarMissionStateSnapshot | null;
  carMissionWon: boolean;
  endingId: EndingId | null;
  playerPos?: { x: number; y: number; z: number; yaw: number; onRoof: boolean };
  nextGoalPos?: { x: number; z: number };
  activeStreetEvent?: {
    headline: string;
    label: string;
    timeLeft: number;
    tokenActive: boolean;
    tokenX: number;
    tokenZ: number;
  } | null;
  qualityLabel?: string;
  districtLabel?: string;
  distanceFromHome?: number;
  coordsLabel?: string;
}

export interface VirtualInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
}

export interface GameActionQueue {
  jump: boolean;
  interact: boolean;
  dashOrHorn: boolean;
  startCarMission?: boolean;
  focusGoal?: boolean;
  toggleGtaLock?: boolean;
  enterCar?: boolean;
  enterHouse231?: boolean;
  unstuck?: boolean;
}

const STUNT_ITEM_IDS = new Set([
  'actie-deurdranger',
  'actie-berging',
  'story-meeuwen-2022',
  'story-hageman-2019',
  'stunt-standleiding-baksteen',
  'stunt-gordijnrail-23-1',
  'stunt-pet-en-website',
  'stunt-quorum-volmacht',
  'stunt-dubbele-uitbetaling',
  'stunt-justen-handtekening',
  'stunt-hageman-scheuren',
  'stunt-race-geert-bolsenbroek',
]);

export interface CompleteStuntPayload {
  id: string;
  bonusPoints: number;
  token: number;
}

export interface BossResultPayload {
  outcome: 'victory' | 'defeat';
  endingId: EndingId;
  bonusPoints: number;
  practice: boolean;
  token: number;
}

interface GameCanvasProps {
  phase: GamePhase;
  cameraPreset: CameraPreset;
  mood?: GameMood;
  qualityMode?: QualityMode;
  renderScale?: RenderScale;
  cinematicMode: boolean;
  resetToken: number;
  summonNpcToken?: number;
  overlayActive?: boolean;
  paused?: boolean;
  completeStuntItem?: CompleteStuntPayload | null;
  bossResult?: BossResultPayload | null;
  bonusScorePulse?: { points: number; label: string; token: number } | null;
  onTriggerStunt?: (itemId: string) => void;
  onTriggerBoss?: (practice: boolean) => void;
  onEnterHouse231?: () => void;
  onEnterBuilding?: (entranceId: BuildingEntranceId) => void;
  onRestoreMood?: (mood: GameMood) => void;
  virtualInputRef: React.MutableRefObject<VirtualInputState>;
  actionQueueRef: React.MutableRefObject<GameActionQueue>;
  onSnapshot: (snapshot: GameHudSnapshot) => void;
  onGtaLockChange?: (locked: boolean) => void;
  onReady?: () => void;
}

// Pre-allocated zero-GC helpers outside loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camDesiredPos = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _npcHeadPos = new THREE.Vector3();
const _projPos = new THREE.Vector3();
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere();

function rayBoxHitT(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number
): number | null {
  const axes: Array<[number, number, number, number]> = [
    [ox, dx, minX, maxX],
    [oy, dy, minY, maxY],
    [oz, dz, minZ, maxZ],
  ];
  let tmin = 0;
  let tmax = 1;

  for (let i = 0; i < axes.length; i++) {
    const [o, d, bMin, bMax] = axes[i];
    if (Math.abs(d) < 1e-6) {
      if (o < bMin || o > bMax) return null;
      continue;
    }
    const inv = 1 / d;
    let t1 = (bMin - o) * inv;
    let t2 = (bMax - o) * inv;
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

function clipCameraAgainstBuildings(
  ax: number,
  ay: number,
  az: number,
  desired: THREE.Vector3,
  surrounding?: SurroundingWorldController
) {
  const dx = desired.x - ax;
  const dy = desired.y - ay;
  const dz = desired.z - az;
  let bestT = 1;

  // Main Lucellestraat 1-35 apartment building AABB
  const hitMain = rayBoxHitT(
    ax,
    ay,
    az,
    dx,
    dy,
    dz,
    BUILDING_BOUNDS.minX - 0.35,
    BUILDING_BOUNDS.maxX + 0.35,
    0,
    BUILDING_BOUNDS.roofY - 0.25,
    BUILDING_BOUNDS.minZ - 0.35,
    BUILDING_BOUNDS.maxZ + 0.35
  );
  if (hitMain !== null && hitMain < bestT) bestT = hitMain;

  // Opposite Lucellestraat 2-28 apartment block AABB
  const hitOpp = rayBoxHitT(
    ax,
    ay,
    az,
    dx,
    dy,
    dz,
    -15.2,
    15.2,
    0,
    5.45,
    21.65,
    29.15
  );
  if (hitOpp !== null && hitOpp < bestT) bestT = hitOpp;

  if (surrounding) {
    const hitWorld = surrounding.clipRay(ax, ay, az, dx, dy, dz, bestT);
    if (hitWorld < bestT) bestT = hitWorld;
  }

  if (bestT < 1) {
    const pulledT = Math.max(0.22, bestT * 0.88);
    desired.set(ax + dx * pulledT, ay + dy * pulledT, az + dz * pulledT);
    const minY = groundHeightAt(desired.x, desired.z) + 0.55;
    if (desired.y < minY) desired.y = minY;
  }
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  phase,
  cameraPreset,
  mood = 'zon',
  qualityMode = 'auto',
  renderScale = 1,
  cinematicMode,
  resetToken,
  summonNpcToken = 0,
  overlayActive = false,
  paused = false,
  completeStuntItem = null,
  bossResult = null,
  bonusScorePulse = null,
  onTriggerStunt,
  onTriggerBoss,
  onEnterHouse231,
  onEnterBuilding,
  onRestoreMood,
  virtualInputRef,
  actionQueueRef,
  onSnapshot,
  onGtaLockChange,
  onReady,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bubbleLayerRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef(phase);
  const cameraPresetRef = useRef(cameraPreset);
  const moodRef = useRef<GameMood>(mood);
  const qualityModeRef = useRef<QualityMode>(qualityMode);
  const renderScaleRef = useRef<number>(renderScale);
  const cinematicModeRef = useRef(cinematicMode);
  const overlayActiveRef = useRef(overlayActive);
  const pausedRef = useRef(paused);
  const onSnapshotRef = useRef(onSnapshot);
  const onGtaLockChangeRef = useRef(onGtaLockChange);
  const onTriggerStuntRef = useRef(onTriggerStunt);
  const onTriggerBossRef = useRef(onTriggerBoss);
  const onEnterHouse231Ref = useRef(onEnterHouse231);
  const onEnterBuildingRef = useRef(onEnterBuilding);
  const onRestoreMoodRef = useRef(onRestoreMood);
  const onReadyRef = useRef(onReady);
  const didSignalReadyRef = useRef(false);

  phaseRef.current = phase;
  cameraPresetRef.current = cameraPreset;
  moodRef.current = mood;
  qualityModeRef.current = qualityMode;
  renderScaleRef.current = renderScale;
  cinematicModeRef.current = cinematicMode;
  overlayActiveRef.current = overlayActive;
  pausedRef.current = paused;
  onSnapshotRef.current = onSnapshot;
  onGtaLockChangeRef.current = onGtaLockChange;
  onTriggerStuntRef.current = onTriggerStunt;
  onTriggerBossRef.current = onTriggerBoss;
  onEnterHouse231Ref.current = onEnterHouse231;
  onEnterBuildingRef.current = onEnterBuilding;
  onRestoreMoodRef.current = onRestoreMood;
  onReadyRef.current = onReady;

  const resetHandlerRef = useRef<(() => void) | null>(null);
  const summonHandlerRef = useRef<(() => void) | null>(null);
  const syncCanvasSizeRef = useRef<((force?: boolean) => void) | null>(null);
  const applyQualityRef = useRef<((force?: boolean) => void) | null>(null);
  const completeStuntHandlerRef = useRef<((id: string, bonus: number) => void) | null>(null);
  const bossResultHandlerRef = useRef<((res: BossResultPayload) => void) | null>(null);
  const bonusScoreHandlerRef = useRef<((points: number, label: string) => void) | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const lastStuntTokenRef = useRef(0);
  const lastBossTokenRef = useRef(0);
  const lastBonusTokenRef = useRef(0);

  useEffect(() => {
    if (!paused) {
      resumeLoopRef.current?.();
    }
  }, [paused]);

  useEffect(() => {
    if (resetToken > 0 && resetHandlerRef.current) {
      resetHandlerRef.current();
    }
  }, [resetToken]);

  useEffect(() => {
    syncCanvasSizeRef.current?.(true);
  }, [renderScale]);

  useEffect(() => {
    applyQualityRef.current?.(true);
  }, [qualityMode]);

  useEffect(() => {
    if (summonNpcToken > 0 && summonHandlerRef.current) {
      summonHandlerRef.current();
    }
  }, [summonNpcToken]);

  useEffect(() => {
    if (
      completeStuntItem &&
      completeStuntItem.token !== lastStuntTokenRef.current &&
      completeStuntHandlerRef.current
    ) {
      lastStuntTokenRef.current = completeStuntItem.token;
      completeStuntHandlerRef.current(completeStuntItem.id, completeStuntItem.bonusPoints);
    }
  }, [completeStuntItem]);

  useEffect(() => {
    if (bossResult && bossResult.token !== lastBossTokenRef.current && bossResultHandlerRef.current) {
      lastBossTokenRef.current = bossResult.token;
      bossResultHandlerRef.current(bossResult);
    }
  }, [bossResult]);

  useEffect(() => {
    if (
      bonusScorePulse &&
      bonusScorePulse.token !== lastBonusTokenRef.current &&
      bonusScoreHandlerRef.current
    ) {
      lastBonusTokenRef.current = bonusScorePulse.token;
      bonusScoreHandlerRef.current(bonusScorePulse.points, bonusScorePulse.label);
    }
  }, [bonusScorePulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let cachedViewportW = container.clientWidth || window.innerWidth;
    let cachedViewportH = container.clientHeight || window.innerHeight;
    let cachedDpr = 1;
    const initialLowSpec = isSoftwareGl || qualityModeRef.current === 'bespaar';

    // 2. Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !initialLowSpec,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const initialMood = cinematicModeRef.current && moodRef.current === 'zon'
      ? CINEMATIC_SUN
      : MOOD_PRESETS[moodRef.current];
    renderer.toneMappingExposure = initialMood.exposure;
    renderer.shadowMap.enabled = !initialLowSpec;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = !initialLowSpec;
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    // 3. Scene, sky and horizon haze
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(initialMood.sky);
    scene.fog = new THREE.FogExp2(initialMood.fog, initialMood.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      52,
      cachedViewportW / cachedViewportH,
      0.35,
      8500
    );
    camera.position.set(-16, 11.5, 20);

    // 4. Three-point lighting follows the weather and director mode.
    const hemiLight = new THREE.HemisphereLight(
      initialMood.hemiSky, initialMood.hemiGround, initialMood.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialMood.keyColor, initialMood.keyIntensity);
    keyLight.position.set(18, 28, 18);
    keyLight.castShadow = !initialLowSpec;
    const sunPosition = new THREE.Vector3();
    const sunOffset = new THREE.Vector3(18, 28, 18);
    const shadowTargetPos = new THREE.Vector3(0, 0, 0);
    const shadowFrustumHalf = 28;
    const initialShadowSize = qualityModeRef.current === 'hoog' ? 2048 : 1024;
    keyLight.shadow.mapSize.width = initialShadowSize;
    keyLight.shadow.mapSize.height = initialShadowSize;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 96;
    keyLight.shadow.camera.left = -shadowFrustumHalf;
    keyLight.shadow.camera.right = shadowFrustumHalf;
    keyLight.shadow.camera.top = shadowFrustumHalf;
    keyLight.shadow.camera.bottom = -shadowFrustumHalf;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.024;
    keyLight.shadow.radius = 2.2;
    scene.add(keyLight.target);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialMood.rimColor, initialMood.rimIntensity);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // 5. Build Lucellestraat World + FX Systems
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const world = buildLucellestraatWorld(scene, maxAniso);
    const fx = createParticleSystem(scene, 180);
    const rain = createRainSystem(scene, 400);

    const graphics = createStreetGraphics(scene, world, maxAniso);
    scene.environment = world.cinematicSky;
    scene.environmentIntensity = 0.58;

    // Composer targets are expensive on laptops. Only allocate them while Hoog
    // is active, including when switching quality without restarting the game.
    let composer: EffectComposer | undefined;
    let bloomPass: UnrealBloomPass | undefined;
    function setPostProcessing(enabled: boolean) {
      if (enabled && !composer) {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        const size = renderer.getDrawingBufferSize(new THREE.Vector2());
        bloomPass = new UnrealBloomPass(size, 0.1, 0.38, 1.15);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
        // FXAA expects display-referred color after tone mapping.
        composer.addPass(new FXAAPass());
      } else if (!enabled && composer) {
        composer.passes.forEach(pass => pass.dispose());
        composer.dispose();
        composer = undefined;
        bloomPass = undefined;
      }
    }

    // Pre-allocated mood lerp target colors (zero GC)
    const targetSkyColor = new THREE.Color(MOOD_PRESETS.zon.sky);
    const targetFogColor = new THREE.Color(MOOD_PRESETS.zon.fog);
    const targetHemiSky = new THREE.Color(MOOD_PRESETS.zon.hemiSky);
    const targetHemiGround = new THREE.Color(MOOD_PRESETS.zon.hemiGround);
    const targetKeyColor = new THREE.Color(MOOD_PRESETS.zon.keyColor);
    const targetRimColor = new THREE.Color(MOOD_PRESETS.zon.rimColor);
    const fogObj = scene.fog as THREE.FogExp2;

    // Build crisp 2D comic speech bubble DOM elements (zero React re-renders, zero backdrop-blur)
    const bubbleLayer = bubbleLayerRef.current;
    type BubbleEntry = {
      root: HTMLDivElement;
      text: HTMLSpanElement;
      tail: HTMLDivElement;
      shown: boolean;
      cachedHalfW: number;
      cachedH: number;
      lastText: string;
    };
    const bubbleEls = new Map<string, BubbleEntry>();
    if (bubbleLayer) {
      bubbleLayer.replaceChildren();
      const createSpeechBubbleEl = (opts: {
        id: string;
        maxWidth: string;
        borderColor: string;
        bgColor: string;
        textColor: string;
        label: string;
        badgeColor: string;
        initialHalfW: number;
      }) => {
        const el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.display = 'none';
        el.style.maxWidth = opts.maxWidth;
        el.style.border = `2.5px solid ${opts.borderColor}`;
        el.style.backgroundColor = opts.bgColor;
        el.style.color = opts.textColor;
        el.style.borderRadius = '10px';
        el.style.padding = '5px 8px';
        el.style.boxShadow = '3px 3px 0px #000000';
        el.style.pointerEvents = 'none';
        el.style.willChange = 'transform';

        const nameBadge = document.createElement('div');
        nameBadge.textContent = opts.label;
        nameBadge.style.fontSize = '9px';
        nameBadge.style.fontWeight = '800';
        nameBadge.style.textTransform = 'uppercase';
        nameBadge.style.letterSpacing = '0.04em';
        nameBadge.style.color = opts.badgeColor;
        nameBadge.style.marginBottom = '1px';

        const textSpan = document.createElement('span');
        textSpan.style.display = 'block';
        textSpan.style.fontSize = '11px';
        textSpan.style.fontWeight = '700';
        textSpan.style.lineHeight = '1.22';

        const tail = document.createElement('div');
        tail.style.position = 'absolute';
        tail.style.left = '50%';
        tail.style.bottom = '-7px';
        tail.style.width = '10px';
        tail.style.height = '10px';
        tail.style.backgroundColor = opts.bgColor;
        tail.style.borderRight = `2.5px solid ${opts.borderColor}`;
        tail.style.borderBottom = `2.5px solid ${opts.borderColor}`;
        tail.style.transform = 'translateX(-50%) rotate(45deg)';

        el.appendChild(nameBadge);
        el.appendChild(textSpan);
        el.appendChild(tail);
        bubbleLayer.appendChild(el);
        bubbleEls.set(opts.id, {
          root: el,
          text: textSpan,
          tail,
          shown: false,
          cachedHalfW: opts.initialHalfW,
          cachedH: 68,
          lastText: '',
        });
      };

      world.npcs.forEach((npc) => {
        createSpeechBubbleEl({
          id: npc.config.id,
          maxWidth: '230px',
          borderColor: npc.config.popup ? '#991b1b' : '#111827',
          bgColor:
            npc.config.kind === 'beheerder'
              ? '#fef2f2'
              : npc.config.kind === 'spook'
                ? '#f0fdfa'
                : '#fffdf5',
          textColor: '#111827',
          label: `${npc.config.name} · ${npc.config.role}`,
          badgeColor: npc.config.badgeColor,
          initialHalfW: 123,
        });
      });

      world.streetLife.windowResidents.forEach((res) => {
        createSpeechBubbleEl({
          id: res.id,
          maxWidth: '220px',
          borderColor: '#0f172a',
          bgColor: '#eff6ff',
          textColor: '#0f172a',
          label: `${res.name}`,
          badgeColor: res.badgeColor,
          initialHalfW: 118,
        });
      });
    }

    const popups = createFloatingPopups(bubbleLayer, 14);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. Mutable Game State inside loop (decoupled from React re-renders)
    const keys: Record<string, boolean> = {};
    let cameraYaw = 0.8 + Math.PI;
    let cameraPitch = 0.42;
    let cameraDist = 11.2;
    let manualCamTimer = 0;
    let isDragging = false;
    let dragMoved = false;
    let dragButton = 0;
    let isPointerLocked = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    let velocityY = 0;
    let knockbackVx = 0;
    let knockbackVz = 0;
    let isGrounded = true;
    let wasGrounded = true;
    let coyoteTimer = 0;
    let jumpBufferTimer = 0;
    let dashTimer = 0;
    let dashCooldown = 0;
    let dashDirX = 0;
    let dashDirZ = 0;
    let shakeTrauma = 0;
    let walkCycle = 0;
    let invulnerableTimer = 0;
    let stuntCooldown = 1.8;
    let prevOverlayActive = overlayActiveRef.current;
    let bounceCooldown = 0;
    let puddleSplashCooldown = 0;
    const hazardStunTimers = new Map<string, number>();
    const greetedResidents = new Set<string>();
    const suppressedStuntIds = new Set<string>();

    let combo = 0;
    let comboTimer = 0;
    let maxCombo = 0;
    const records = loadRecords();
    let bestScore = records.bestScore;
    let bestTimeSeconds = records.bestTimeSeconds;
    let isNewRecord = false;

    let health = 100;
    let score = 0;
    let elapsedSeconds = 0;
    let contextLost = false;
    let excuseIdx = 0;
    const collectedSet = new Set<string>();
    let latestCollected: WorldItemConfig | null = null;
    let lastEvent =
      'Welkom op het "uitstekende" dak van Lucellestraat 1–35. Volg de gouden pijl boven je hoofd!';
    let lastSnapshotTime = 0;
    let lastSaveTime = 0;
    let streetEventTimer = 14 + Math.random() * 8;
    let summonToggle = 0;
    let currentGoalLabel = 'Dakinspectie starten';
    let currentGoalDist = 0;
    let currentGoalX = -6;
    let currentGoalZ = 0;

    // Adaptive performance tracking for laptops
    let effectiveLowSpec = initialLowSpec;
    let autoLowSpec = false;
    let fpsAccum = 0;
    let fpsFrames = 0;
    let lastAppliedQualitySig = '';
    let lastShadowSize = initialShadowSize;
    let shadowRefreshTimer = 0;
    let shadowDirty = true;
    const syncCanvasSize = (force = false) => {
      const nextW = Math.max(1, container.clientWidth || window.innerWidth);
      const nextH = Math.max(1, container.clientHeight || window.innerHeight);
      const mode = qualityModeRef.current;
      const scale = Math.max(0.5, Math.min(1.25, renderScaleRef.current || 1));
      const desiredLow = isSoftwareGl || mode === 'bespaar' || (mode === 'auto' && autoLowSpec);
      const maxDpr = mode === 'hoog' ? 1.85 : 1.45;
      const baseDpr = desiredLow ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr);
      const nextDpr = isSoftwareGl
        ? Math.max(0.5, Math.min(1, scale))
        : Math.max(0.5, Math.min(2.0, Number((baseDpr * scale).toFixed(2))));
      if (!force && nextW === cachedViewportW && nextH === cachedViewportH && nextDpr === cachedDpr) {
        return;
      }
      cachedViewportW = nextW;
      cachedViewportH = nextH;
      cachedDpr = nextDpr;
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(nextW, nextH, false);
      composer?.setPixelRatio(nextDpr);
      composer?.setSize(nextW, nextH);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, nextW, nextH);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
    };
    syncCanvasSizeRef.current = syncCanvasSize;

    const applyQualityProfile = (force = false) => {
      const mode = qualityModeRef.current;
      const desiredLow = isSoftwareGl || mode === 'bespaar' || (mode === 'auto' && autoLowSpec);
      const high =
        !desiredLow &&
        (mode === 'hoog' || (mode === 'auto' && !autoLowSpec)) &&
        renderer.extensions.has('EXT_color_buffer_float');
      const desiredShadowSize = high ? 2048 : 1024;
      const sig = `${mode}:${desiredLow ? 1 : 0}:${desiredShadowSize}:${high ? 1 : 0}`;
      if (!force && sig === lastAppliedQualitySig) return;
      lastAppliedQualitySig = sig;
      effectiveLowSpec = desiredLow;
      graphics.enable(!desiredLow || mode === 'hoog', high);
      setPostProcessing(high);
      renderer.shadowMap.enabled = !desiredLow;
      keyLight.castShadow = !desiredLow;
      if (!desiredLow && desiredShadowSize !== lastShadowSize) {
        lastShadowSize = desiredShadowSize;
        keyLight.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }
      shadowDirty = !desiredLow;
      renderer.shadowMap.needsUpdate = !desiredLow;
      rain.setDensityRatio(desiredLow ? 0.42 : 1.0);
      syncCanvasSize(true);
    };
    applyQualityRef.current = applyQualityProfile;
    applyQualityProfile(true);

    const getQualityLabel = () => {
      const mode = qualityModeRef.current;
      if (mode === 'bespaar') return 'Bespaar';
      if (mode === 'hoog') return 'Hoog';
      return effectiveLowSpec ? 'Auto (Bespaar)' : 'Auto (Hoog)';
    };

    const heroCar = world.cars.find((car) => car.mode === 'hero') ?? null;
    const drivableCars = world.cars.filter((car) => car.mode !== 'traffic');
    const trafficCars = world.cars.filter((car) => car.mode === 'traffic');
    const drivableStarts = drivableCars.map((car) => ({
      car,
      x: car.group.position.x,
      z: car.group.position.z,
      yaw: car.group.rotation.y,
    }));
    let drivingCar: CarActor | null = null;
    let carSpeed = 0;
    let actualCarSpeed = 0;
    let carDistance = 0;
    let carBonusEarned = false;
    let carMissionWon = false;
    let endingId: EndingId | null = null;
    const HERO_CAR_REACH = 4.6;
    const discoveredLandmarks = new Set<string>();
    let edgeWarnCooldown = 0;

    const clampToExploreRadius = (x: number, z: number, margin: number): [number, number, boolean] => {
      const maxR = EXPLORE_RADIUS_METERS - margin;
      const r = Math.hypot(x, z);
      if (r > maxR && r > 1e-4) {
        const s = maxR / r;
        return [x * s, z * s, true];
      }
      return [x, z, false];
    };

    // Stair navigation hysteresis flags (prevents jitter around threshold boundaries)
    let roofNavLatched = true;
    let stairAscendLatched = false;
    let stairDescendLatched = false;

    // Hyperrealistic Locomotion & Body Kinematics
    world.player.root.rotation.order = 'YXZ';
    let playerVx = 0;
    let playerVz = 0;
    let playerLeanRoll = 0;
    let playerPitch = 0;
    let playerSquashY = 1.0;
    let playerSquashXz = 1.0;
    let prevWalkSin = 0;
    let lastStrideBob = 0;
    let idleBreathingTimer = 0;
    let carSteerVisual = 0;
    let carHeave = 0;

    // Restore savegame if available
    const savedRun = loadSavedGame();
    if (savedRun) {
      health = savedRun.health;
      score = savedRun.score;
      elapsedSeconds = savedRun.elapsedSeconds;
      maxCombo = savedRun.maxCombo;
      carMissionWon = savedRun.carMissionWon;
      carBonusEarned = savedRun.carBonusEarned;
      savedRun.greetedResidents.forEach((id) => greetedResidents.add(id));
      savedRun.collectedIds.forEach((id) => {
        const target = world.collectibles.find((c) => c.config.id === id);
        if (target) {
          collectedSet.add(id);
          target.collected = true;
          target.group.visible = false;
        }
      });
      if (collectedSet.has('actie-deurdranger')) {
        world.gateDoorCloser.visible = true;
      }
      if (collectedSet.has('actie-berging')) {
        world.bergingBoxes.visible = false;
        world.bergingLampBulbMat.color.setHex(0xfef08a);
        world.bergingLampBulbMat.emissiveIntensity = 2.4;
      }
      let [rx, rz] = clampToExploreRadius(savedRun.playerPos.x, savedRun.playerPos.z, 2);
      let ry = groundHeightAt(rx, rz);
      if (world.surrounding.isBlocked(rx, rz, 0.42, ry)) {
        rx = 3.0;
        rz = 8.2;
        ry = groundHeightAt(rx, rz);
      }
      world.player.root.position.set(rx, ry, rz);
      world.player.root.rotation.y = savedRun.playerPos.yaw;
      roofNavLatched = ry > 2.4;
      if (savedRun.mood !== moodRef.current) {
        onRestoreMoodRef.current?.(savedRun.mood);
      }
      lastEvent = `Opgeslagen voortgang geladen (${collectedSet.size}/${world.collectibles.length} stukken · ${score} ptn).`;
    }

    let storageSaveWarned = false;
    const persistSavegame = (force = false) => {
      if (phaseRef.current !== 'playing') return;
      const now = performance.now();
      if (!force && now - lastSaveTime < 3500) return;
      lastSaveTime = now;
      const ok = saveSavedGame({
        version: 1,
        collectedIds: Array.from(collectedSet),
        score,
        health,
        elapsedSeconds,
        maxCombo,
        carMissionWon,
        carBonusEarned,
        greetedResidents: Array.from(greetedResidents),
        mood: moodRef.current,
        playerPos: {
          x: Number(world.player.root.position.x.toFixed(2)),
          y: Number(world.player.root.position.y.toFixed(2)),
          z: Number(world.player.root.position.z.toFixed(2)),
          yaw: Number(world.player.root.rotation.y.toFixed(2)),
        },
        savedAt: new Date().toISOString(),
      });
      if (!ok && !storageSaveWarned) {
        storageSaveWarned = true;
        lastEvent = 'Let op: voortgang kon lokaal niet worden opgeslagen (opslag geblokkeerd of vol).';
      }
    };

    const computeNextGoal = (px: number, py: number, pz: number) => {
      // Vertical hysteresis band: latch to roof above 2.85m, latch to street below 1.95m
      if (roofNavLatched) {
        if (py < 1.95) roofNavLatched = false;
      } else {
        if (py > 2.85) roofNavLatched = true;
      }
      const onRoof = roofNavLatched;

      // Stair ramp corridor hysteresis (wider exit buffer prevents pointer flipping near ramp/bridge edge)
      if (!onRoof) {
        stairDescendLatched = false;
        const inAscendEntry =
          px >= STAIR_RAMP.minX - 0.35 &&
          px <= STAIR_RAMP.maxX + 0.5 &&
          pz <= STAIR_RAMP.startZ + 0.45 &&
          pz >= STAIR_RAMP.bridgeMinZ - 0.3;
        const farOutsideAscend =
          px < STAIR_RAMP.minX - 1.15 ||
          px > STAIR_RAMP.maxX + 1.15 ||
          pz > STAIR_RAMP.startZ + 1.35 ||
          pz < STAIR_RAMP.bridgeMinZ - 1.1;
        if (!stairAscendLatched && inAscendEntry) stairAscendLatched = true;
        else if (stairAscendLatched && farOutsideAscend) stairAscendLatched = false;
      } else {
        stairAscendLatched = false;
        const inDescendEntry =
          px >= STAIR_RAMP.bridgeMinX - 0.25 &&
          px <= STAIR_RAMP.maxX + 0.6 &&
          pz >= STAIR_RAMP.bridgeMinZ - 0.25 &&
          pz <= STAIR_RAMP.startZ + 0.5;
        const backOnRoof =
          px < STAIR_RAMP.bridgeMinX - 1.2 ||
          pz < STAIR_RAMP.bridgeMinZ - 1.2;
        if (!stairDescendLatched && inDescendEntry) stairDescendLatched = true;
        else if (stairDescendLatched && backOnRoof) stairDescendLatched = false;
      }

      const isRoofLevelItem = (c: (typeof world.collectibles)[number]) =>
        c.config.position[1] >= BUILDING_BOUNDS.roofY - 1.2;

      const findNearest = (
        predicate: (c: (typeof world.collectibles)[number]) => boolean
      ) => {
        let best: (typeof world.collectibles)[number] | null = null;
        let bestDist = Infinity;
        for (const c of world.collectibles) {
          if (c.collected || !predicate(c)) continue;
          const d = Math.hypot(c.group.position.x - px, c.group.position.z - pz);
          if (d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
        return best ? { item: best, dist: bestDist } : null;
      };

      const rampX = (STAIR_RAMP.minX + STAIR_RAMP.maxX) * 0.5;
      const bridgeMidZ = (STAIR_RAMP.bridgeMinZ + STAIR_RAMP.bridgeMaxZ) * 0.5;

      const guideToRampUp = () => {
        const rampZ = stairAscendLatched ? bridgeMidZ : STAIR_RAMP.startZ + 0.4;
        currentGoalX = rampX;
        currentGoalZ = rampZ;
        currentGoalLabel = stairAscendLatched ? 'Loop de oosttrap op' : 'Oosttrap naar het dak';
        currentGoalDist = Math.round(Math.hypot(rampX - px, rampZ - pz));
      };

      // 1. Nearest uncollected roof inspection defect
      const nextRoofDefect = findNearest((c) => c.config.category === 'dakinspectie');
      if (nextRoofDefect) {
        if (!onRoof) {
          guideToRampUp();
          return;
        }
        currentGoalX = nextRoofDefect.item.group.position.x;
        currentGoalZ = nextRoofDefect.item.group.position.z;
        currentGoalLabel = nextRoofDefect.item.config.title;
        currentGoalDist = Math.round(nextRoofDefect.dist);
        return;
      }

      // 2. Remaining 5:126 BW proof items located on the roof (never send player downstairs early!)
      const nextRoofProof = findNearest(
        (c) => c.config.category === 'bewijs' && isRoofLevelItem(c)
      );
      if (nextRoofProof) {
        if (!onRoof) {
          guideToRampUp();
          return;
        }
        currentGoalX = nextRoofProof.item.group.position.x;
        currentGoalZ = nextRoofProof.item.group.position.z;
        currentGoalLabel = nextRoofProof.item.config.title;
        currentGoalDist = Math.round(nextRoofProof.dist);
        return;
      }

      // 3. All roof items & roof-level proof collected -> guide to east stair ramp, then forward down to street
      if (onRoof) {
        const rampZ = stairDescendLatched ? STAIR_RAMP.startZ + 0.9 : bridgeMidZ;
        currentGoalX = rampX;
        currentGoalZ = rampZ;
        currentGoalLabel = stairDescendLatched ? 'Loop oosttrap af naar straat' : 'Oosttrap naar straat';
        currentGoalDist = Math.round(Math.hypot(rampX - px, rampZ - pz));
        return;
      }

      // 4. Nearest uncollected courtyard 5:126 BW proof item
      const nextGroundProof = findNearest(
        (c) => c.config.category === 'bewijs' && !isRoofLevelItem(c)
      );
      if (nextGroundProof) {
        currentGoalX = nextGroundProof.item.group.position.x;
        currentGoalZ = nextGroundProof.item.group.position.z;
        currentGoalLabel = nextGroundProof.item.config.title;
        currentGoalDist = Math.round(nextGroundProof.dist);
        return;
      }

      // 5. All core pieces collected -> ALV Boss Battle!
      currentGoalX = ALV_PODIUM_POS[0];
      currentGoalZ = ALV_PODIUM_POS[2];
      currentGoalLabel = 'ALV-Eindbaas!';
      currentGoalDist = Math.round(Math.hypot(currentGoalX - px, currentGoalZ - pz));
    };

    const triggerNpcQuote = (npc: (typeof world.npcs)[number], playSfx: boolean, duration = 5.4) => {
      const q = npc.config.quotes[npc.quoteIdx % npc.config.quotes.length];
      npc.quoteIdx += 1;
      npc.activeQuote = q;
      npc.quoteTimer = duration;
      const b = bubbleEls.get(npc.config.id);
      if (b) {
        const nextText = `“${q}”`;
        if (b.lastText !== nextText) {
          b.text.textContent = nextText;
          b.lastText = nextText;
          b.cachedHalfW = 0;
        }
      }
      if (playSfx && phaseRef.current === 'playing') {
        if (npc.config.kind === 'beheerder') {
          gameAudio.playRubberStamp();
        } else if (npc.config.kind === 'spook') {
          gameAudio.playBoing();
        } else {
          gameAudio.playWackyPop(true);
        }
      }
      if (npc.config.popup || playSfx) {
        lastEvent = `${npc.config.name}: “${q}”`;
        emitSnapshot(true);
      }
    };

    const summonPopupManager = (forcedNpcId?: string) => {
      if (overlayActiveRef.current) return;
      const popupNpcs = world.npcs.filter((n) => n.config.popup);
      if (popupNpcs.length === 0) return;
      const npc = forcedNpcId
        ? popupNpcs.find((n) => n.config.id === forcedNpcId) ?? popupNpcs[0]
        : popupNpcs[summonToggle % popupNpcs.length];
      summonToggle += 1;

      const px = world.player.root.position.x;
      const py = world.player.root.position.y;
      const pz = world.player.root.position.z;
      const onRoof = py >= BUILDING_BOUNDS.roofY - 1.2;

      // Smart spawn: never on the stair ramp or clipped inside building walls!
      let sx = px;
      let sz = pz;
      const nearHome = Math.hypot(px, pz) < 42;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const angle = world.player.root.rotation.y + (Math.random() - 0.5) * 1.1 + attempt * 0.5;
        const dist = 3.2 + (attempt % 2) * 0.7;
        let candX = px + Math.sin(angle) * dist;
        let candZ = pz + Math.cos(angle) * dist;

        if (onRoof) {
          candX = THREE.MathUtils.clamp(candX, BUILDING_BOUNDS.minX + 1.8, BUILDING_BOUNDS.maxX - 1.8);
          candZ = THREE.MathUtils.clamp(candZ, BUILDING_BOUNDS.minZ + 1.6, BUILDING_BOUNDS.maxZ - 1.6);
        } else if (nearHome) {
          candX = THREE.MathUtils.clamp(candX, WORLD_LIMITS.minX + 2.2, Math.min(WORLD_LIMITS.maxX - 2.2, STAIR_RAMP.minX - 1.1));
          candZ = THREE.MathUtils.clamp(candZ, BUILDING_BOUNDS.maxZ + 2.0, WORLD_LIMITS.maxZ - 2.0);
        }

        const nearRamp =
          nearHome &&
          candX >= STAIR_RAMP.minX - 0.8 &&
          candX <= STAIR_RAMP.maxX + 0.8 &&
          candZ >= STAIR_RAMP.endZ - 0.8 &&
          candZ <= STAIR_RAMP.startZ + 0.8;
        const blockedCity =
          !onRoof && world.surrounding.isBlocked(candX, candZ, 0.45, groundHeightAt(candX, candZ));
        if (!nearRamp && !blockedCity) {
          sx = candX;
          sz = candZ;
          break;
        }
      }
      const sy = groundHeightAt(sx, sz);

      npc.group.position.set(sx, sy, sz);
      npc.group.rotation.y = Math.atan2(px - sx, pz - sz);
      npc.group.visible = true;
      npc.popupScale = 0.05;
      npc.group.scale.setScalar(0.05);
      npc.popupState = 'popping_in';
      npc.popupTimer = 6.5;
      triggerNpcQuote(npc, true, 5.8);
    };

    summonHandlerRef.current = () => {
      summonPopupManager();
    };

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    // The prompt and E must agree when a stunt and the car are both within reach.
    const findNearbyItem = () => {
      let closest: WorldItemConfig | null = null;
      let bestDist = 2.7;
      for (const item of world.collectibles) {
        if (item.collected) continue;
        const distance = item.group.position.distanceTo(world.player.root.position);
        if (distance < bestDist) {
          bestDist = distance;
          closest = item.config;
        }
      }
      return closest;
    };

    const withinCarReach = (car: CarActor) =>
      car.group.position.distanceTo(world.player.root.position) < HERO_CAR_REACH;

    const findNearestDrivableCar = (requireReach: boolean): CarActor | null => {
      let best: CarActor | null = null;
      let bestDist = Infinity;
      for (const car of drivableCars) {
        const d = car.group.position.distanceTo(world.player.root.position);
        if (requireReach && d >= HERO_CAR_REACH) continue;
        if (d < bestDist) {
          bestDist = d;
          best = car;
        }
      }
      return best;
    };

    const findNearestEntrance = (px: number, py: number, pz: number) => {
      if (py > 2.2) return null;
      let best: (typeof LUCELLESTRAAT_PORTIEKEN)[number] | null = null;
      let bestDist = 2.4;
      for (const p of LUCELLESTRAAT_PORTIEKEN) {
        const d = Math.hypot(p.doorPos[0] - px, p.doorPos[1] - py, p.doorPos[2] - pz);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    };

    const isNearHouse231Door = (px: number, py: number, pz: number) =>
      Math.hypot(HOUSE_231_DOOR_POS[0] - px, HOUSE_231_DOOR_POS[1] - py, HOUSE_231_DOOR_POS[2] - pz) <
      3.1;

    const emitSnapshot = (force = false) => {
      const now = performance.now();
      if (!force && now - lastSnapshotTime < 120) return;
      lastSnapshotTime = now;

      const px = world.player.root.position.x;
      const py = world.player.root.position.y;
      const pz = world.player.root.position.z;
      const carMissionSnap = world.carMission.getSnapshot();

      if (drivingCar) {
        if (carMissionSnap.active) {
          currentGoalX = carMissionSnap.nextProxyX;
          currentGoalZ = carMissionSnap.nextProxyZ;
          currentGoalLabel = `Volmacht ${carMissionSnap.collectedCount}/3 (${carMissionSnap.timeLeft}s)`;
          currentGoalDist = Math.round(
            Math.hypot(carMissionSnap.nextProxyX - px, carMissionSnap.nextProxyZ - pz)
          );
        } else {
          currentGoalLabel = carMissionWon ? 'Operatie Spookvolmacht voltooid!' : 'Leasebak [M] Operatie Spookvolmacht';
          currentGoalDist = carMissionWon ? 0 : Math.max(0, Math.ceil(60 - carDistance));
        }
      } else {
        computeNextGoal(px, py, pz);
      }

      const nearbyItem = drivingCar ? null : findNearbyItem();
      const nearestCar = drivingCar ? null : findNearestDrivableCar(true);
      const nearCar = !drivingCar && !nearbyItem && nearestCar
        ? { name: nearestCar.name, actionLabel: 'Stap in & rij [E/V]' }
        : null;
      const nearestEntrance = drivingCar ? null : findNearestEntrance(px, py, pz);
      const nearHouse231 =
        !drivingCar && (nearestEntrance?.id === 'portiek-21-23' || isNearHouse231Door(px, py, pz));
      const nearEntrance = nearestEntrance
        ? {
            id: nearestEntrance.id,
            shortLabel: nearestEntrance.shortLabel,
            title: `Portiek ${nearestEntrance.number} (${nearestEntrance.label})`,
            accentHex: nearestEntrance.accentHex,
          }
        : null;

      const distPodium = Math.hypot(
        ALV_PODIUM_POS[0] - px,
        ALV_PODIUM_POS[1] - py,
        ALV_PODIUM_POS[2] + 1.4 - pz
      );

      const streetEvt = world.streetLife.getActiveEvent();
      persistSavegame(false);

      onSnapshotRef.current({
        health,
        score,
        collectedIds: Array.from(collectedSet),
        nearbyItem,
        latestCollected,
        nearAlvPodium: !drivingCar && distPodium < 3.1,
        nextGoalLabel: currentGoalLabel,
        nextGoalDist: currentGoalDist,
        lastEvent,
        phase: phaseRef.current,
        elapsedSeconds,
        contextLost,
        combo,
        comboRatio: combo > 0 ? Math.max(0, comboTimer / COMBO_DURATION) : 0,
        maxCombo,
        dashReady: dashCooldown <= 0,
        dashCooldownRatio: Math.max(0, Math.min(1, 1 - dashCooldown / DASH_COOLDOWN)),
        bestScore,
        bestTimeSeconds,
        isNewRecord,
        nearCar,
        nearHouse231,
        nearEntrance,
        drivingCar: drivingCar
          ? { name: drivingCar.name, speedKph: Math.round(actualCarSpeed * 3.6) }
          : null,
        carMission: drivingCar || carMissionSnap.active ? carMissionSnap : null,
        carMissionWon,
        endingId,
        playerPos: {
          x: px,
          y: py,
          z: pz,
          yaw: drivingCar ? drivingCar.group.rotation.y : world.player.root.rotation.y,
          onRoof: roofNavLatched,
        },
        nextGoalPos: {
          x: currentGoalX,
          z: currentGoalZ,
        },
        activeStreetEvent: streetEvt
          ? {
              headline: streetEvt.headline,
              label: streetEvt.label,
              timeLeft: Math.ceil(streetEvt.timeLeft),
              tokenActive: streetEvt.tokenActive,
              tokenX: streetEvt.tokenX,
              tokenZ: streetEvt.tokenZ,
            }
          : null,
        qualityLabel: getQualityLabel(),
        districtLabel: getAmsterdamDistrictLabel(px, pz),
        distanceFromHome: Math.round(Math.hypot(px, pz)),
        coordsLabel: (() => {
          const wgs = toWgs84(px, pz);
          return `${wgs.lat.toFixed(4)}° N, ${wgs.lon.toFixed(4)}° E`;
        })(),
      });
    };

    const recordHighScore = (isVictoryRun = false) => {
      if (score > bestScore) {
        bestScore = score;
        isNewRecord = true;
      }
      if (isVictoryRun && (bestTimeSeconds === null || elapsedSeconds < bestTimeSeconds)) {
        bestTimeSeconds = elapsedSeconds;
        isNewRecord = true;
      }
      saveRecords({ bestScore, bestTimeSeconds });
    };

    const triggerDashOrHorn = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current) return;
      if (drivingCar) {
        gameAudio.playCarHorn();
        const scattered = world.carMission.scatterNearby(
          drivingCar.group.position.x,
          drivingCar.group.position.z,
          8.5
        );
        if (scattered.count > 0) {
          const hornBonus = scattered.count * 25;
          score += hornBonus;
          recordHighScore(false);
          gameAudio.playSeagullSquawk();
          scattered.positions.forEach((p) => {
            fx.spawnBurst(p.x, p.y, p.z, 0xf8fafc, 12, 4.5, 4.0, 0.75);
            popups.spawn(p.x, p.y + 0.8, p.z, `WEGGEJAAGD +25!`, '#7dd3fc');
          });
          lastEvent = `TOET TOET! ${scattered.count} weggebruiker(s) / meeuw(en) verschrikt (+${hornBonus} ptn)!`;
        } else {
          lastEvent = 'TOET TOET! De leasebak heeft voorrang op de VvE-agenda.';
        }
        // Prompt nearby window resident to cheer/react when honking!
        world.streetLife.windowResidents.forEach((res) => {
          const d = Math.hypot(
            res.worldAnchor.x - drivingCar!.group.position.x,
            res.worldAnchor.z - drivingCar!.group.position.z
          );
          if (d < 13 && !res.activeQuote) {
            res.activeQuote = world.streetLife.pickQuote(res, {
              isRaining: moodRef.current === 'regen',
              progressCount: collectedSet.size,
              isDriving: true,
            });
            res.quoteTimer = 4.2;
          }
        });
        emitSnapshot(true);
        return;
      }
      if (dashCooldown > 0 || dashTimer > 0) return;
      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const inputFwd =
        (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
        (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
        virtualInputRef.current.moveY;
      const inputSide =
        (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
        (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
        virtualInputRef.current.moveX;
      let dx = forwardX * inputFwd + Math.cos(cameraYaw) * inputSide;
      let dz = forwardZ * inputFwd - Math.sin(cameraYaw) * inputSide;
      if (Math.hypot(dx, dz) < 0.05) {
        dx = Math.sin(world.player.root.rotation.y);
        dz = Math.cos(world.player.root.rotation.y);
      }
      const len = Math.hypot(dx, dz) || 1;
      dashDirX = dx / len;
      dashDirZ = dz / len;
      dashTimer = 0.22;
      dashCooldown = DASH_COOLDOWN;
      if (!isGrounded) {
        velocityY = Math.max(velocityY, 2.2);
      }
      shakeTrauma = Math.max(shakeTrauma, 0.14);
      gameAudio.playJump();
      fx.spawnBurst(
        world.player.root.position.x,
        world.player.root.position.y + 0.5,
        world.player.root.position.z,
        0xfef08a,
        10,
        3.2,
        1.8,
        0.75
      );
      popups.spawn(
        world.player.root.position.x,
        world.player.root.position.y + 2.1,
        world.player.root.position.z,
        'KOFFIE-DASH!',
        '#fde047'
      );
    };

    const updateCarEyes = (car: CarActor, elapsed: number, delta: number) => {
      if (!car.eyes) return;
      const blinkCycle = (elapsed + car.id.length * 0.41) % 4.7;
      const targetEyeHeight = blinkCycle > 4.54 ? 0.08 : 1;
      car.eyes.left.scale.y = THREE.MathUtils.damp(
        car.eyes.left.scale.y,
        targetEyeHeight,
        30,
        delta
      );
      car.eyes.right.scale.y = THREE.MathUtils.damp(
        car.eyes.right.scale.y,
        targetEyeHeight,
        30,
        delta
      );

      let targetX = 0;
      let targetY = 0;
      if (car !== drivingCar) {
        const dx = world.player.root.position.x - car.group.position.x;
        const dz = world.player.root.position.z - car.group.position.z;
        const yaw = car.group.rotation.y;
        const lateral = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        const forward = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const facing = forward > -0.5 ? 1 : 0.3;
        targetX = -THREE.MathUtils.clamp(lateral / 3.2, -1, 1) * 0.036 * facing;
        targetY = THREE.MathUtils.clamp(
          (world.player.root.position.y - car.group.position.y) / 6,
          -1,
          1
        ) * 0.022;
      } else {
        targetX = Math.sin(elapsed * 9) * 0.008;
        targetY = 0.018;
      }
      car.eyes.leftPupil.position.x = THREE.MathUtils.damp(
        car.eyes.leftPupil.position.x,
        targetX,
        10,
        delta
      );
      car.eyes.rightPupil.position.x = THREE.MathUtils.damp(
        car.eyes.rightPupil.position.x,
        targetX,
        10,
        delta
      );
      car.eyes.leftPupil.position.y = THREE.MathUtils.damp(
        car.eyes.leftPupil.position.y,
        targetY,
        10,
        delta
      );
      car.eyes.rightPupil.position.y = THREE.MathUtils.damp(
        car.eyes.rightPupil.position.y,
        targetY,
        10,
        delta
      );
    };

    const startDrivingCar = (car: CarActor) => {
      if (drivingCar || phaseRef.current !== 'playing' || overlayActiveRef.current) return;
      drivingCar = car;
      carSpeed = 0;
      actualCarSpeed = 0;
      invulnerableTimer = 0;
      knockbackVx = 0;
      knockbackVz = 0;
      velocityY = 0;
      dashTimer = 0;
      jumpBufferTimer = 0;
      wasGrounded = true;
      isGrounded = true;
      world.player.root.position.copy(car.group.position);
      world.player.root.visible = false;
      gameAudio.startEngine();
      gameAudio.updateEngine(0.12, 1);
      lastEvent = carMissionWon
        ? `Rijden in ${car.name}! [WASD] sturen · [Shift] Turbo · [F] claxon · [R] Race Geert · [E/V] uitstappen`
        : `Rijden in ${car.name}! [Shift] Turbo · [M] Spookvolmacht · [R] Race Geert · [E/V] uitstappen`;
      emitSnapshot(true);
    };

    const startCarMissionRun = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current || !drivingCar) return;
      if (carMissionWon) {
        lastEvent = 'Operatie Spookvolmacht is al voltooid!';
        emitSnapshot(true);
        return;
      }
      const cur = world.carMission.getSnapshot();
      if (cur.active) return;
      world.carMission.start();
      gameAudio.playVictory();
      lastEvent =
        'OPERATIE SPOOKVOLMACHT GESTART (90s)! Verzamel 3 volmachten en ontwijk bakfietsen & meeuwen!';
      emitSnapshot(true);
    };

    const stopDrivingCar = () => {
      if (!drivingCar) return;
      const car = drivingCar;
      car.group.position.y = groundHeightAt(car.group.position.x, car.group.position.z);
      car.group.rotation.x = 0;
      car.group.rotation.z = 0;
      car.wheels.forEach((wheel, wIdx) => {
        if (wIdx >= 2) wheel.rotation.y = 0;
      });
      carHeave = 0;
      carSteerVisual = 0;
      car.taillightMat.emissiveIntensity = 1.15;
      drivingCar = null;
      carSpeed = 0;
      actualCarSpeed = 0;
      gameAudio.stopEngine();
      const yaw = car.group.rotation.y;
      const forwardX = Math.cos(yaw);
      const forwardZ = -Math.sin(yaw);
      const rightX = Math.sin(yaw);
      const rightZ = Math.cos(yaw);
      const exitIsBlocked = (x: number, z: number) =>
        (x > BUILDING_BOUNDS.minX - 1 &&
          x < BUILDING_BOUNDS.maxX + 1 &&
          z > BUILDING_BOUNDS.minZ - 1 &&
          z < BUILDING_BOUNDS.maxZ + 1) ||
        (x > STAIR_RAMP.minX - 0.8 &&
          x < STAIR_RAMP.maxX + 0.8 &&
          z > STAIR_RAMP.bridgeMinZ - 0.8 &&
          z < STAIR_RAMP.startZ + 0.8) ||
        Math.hypot(x - ALV_PODIUM_POS[0], z - ALV_PODIUM_POS[2]) < 1.6 ||
        world.cars.some(
          (other) =>
            other !== car &&
            Math.abs(x - other.group.position.x) < 2.4 &&
            Math.abs(z - other.group.position.z) < 1.65
        ) ||
        Math.hypot(x, z) > EXPLORE_RADIUS_METERS - 2 ||
        world.surrounding.isBlocked(x, z, 0.42, groundHeightAt(x, z));
      const candidates: Array<[number, number]> = [
        [car.group.position.x + rightX * 2.1, car.group.position.z + rightZ * 2.1],
        [car.group.position.x - rightX * 2.1, car.group.position.z - rightZ * 2.1],
        [car.group.position.x - forwardX * 2.7, car.group.position.z - forwardZ * 2.7],
        [car.group.position.x + forwardX * 2.7, car.group.position.z + forwardZ * 2.7],
        [car.group.position.x + (rightX - forwardX) * 2.0, car.group.position.z + (rightZ - forwardZ) * 2.0],
        [car.group.position.x - (rightX + forwardX) * 2.0, car.group.position.z - (rightZ + forwardZ) * 2.0],
      ];
      const safeCandidate = candidates.find(([cx, cz]) => !exitIsBlocked(cx, cz));
      const [rawExitX, rawExitZ] = safeCandidate
        ? safeCandidate
        : !world.surrounding.isBlocked(car.group.position.x, car.group.position.z, 0.42, groundHeightAt(car.group.position.x, car.group.position.z))
        ? [car.group.position.x, car.group.position.z]
        : [3.0, 8.2];
      const [exitX, exitZ] = clampToExploreRadius(rawExitX, rawExitZ, 1.5);
      world.player.root.position.set(exitX, groundHeightAt(exitX, exitZ), exitZ);
      world.player.root.rotation.y = yaw;
      world.player.root.rotation.z = 0;
      world.player.root.visible = true;
      invulnerableTimer = 0.8;
      knockbackVx = 0;
      knockbackVz = 0;
      lastEvent =
        carBonusEarned
          ? 'Je parkeert de leasebak alsof je net een VvE-notulenvergadering hebt overleefd.'
          : 'Je stapt uit. De leasebak kijkt je verwijtend na.';
      emitSnapshot(true);
    };

    const unstuckToStreet = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current) return;
      if (drivingCar) stopDrivingCar();
      const safeX = 3.0;
      const safeZ = 8.2;
      const safeY = groundHeightAt(safeX, safeZ);
      world.player.root.position.set(safeX, safeY, safeZ);
      world.player.root.rotation.set(0, Math.PI, 0);
      world.player.root.visible = true;
      velocityY = 0;
      playerVx = 0;
      playerVz = 0;
      knockbackVx = 0;
      knockbackVz = 0;
      dashTimer = 0;
      isGrounded = true;
      wasGrounded = true;
      roofNavLatched = false;
      stairAscendLatched = false;
      stairDescendLatched = false;
      cameraYaw = 0;
      cameraPitch = 0.42;
      manualCamTimer = 1.6;
      fx.spawnBurst(safeX, safeY + 0.8, safeZ, 0x38bdf8, 14, 3.6, 3.2, 0.75);
      popups.spawn(safeX, safeY + 2.0, safeZ, 'TERUG OP STOEP', '#7dd3fc');
      gameAudio.playWackyPop(true);
      lastEvent = 'Teruggezet op de stoep voor Lucellestraat 23-1!';
      emitSnapshot(true);
    };

    const carHonkCooldowns = new Map<string, number>();

    const updateTrafficCars = (delta: number, elapsed: number) => {
      const playerY = world.player.root.position.y;
      const canHonkNow = phaseRef.current === 'playing' && !overlayActiveRef.current;
      for (const car of trafficCars) {
        const curCd = carHonkCooldowns.get(car.id) ?? 0;
        const nextCd = Math.max(0, curCd - delta);
        carHonkCooldowns.set(car.id, nextCd);

        const drivingY = drivingCar ? drivingCar.group.position.y : playerY;
        const heroBlocking =
          (drivingCar &&
            Math.abs(drivingCar.group.position.z - car.laneZ) < 1.8 &&
            Math.abs(drivingY - car.group.position.y) < 2.5 &&
            (drivingCar.group.position.x - car.group.position.x) * car.direction > 0 &&
            Math.abs(drivingCar.group.position.x - car.group.position.x) < 3.8) ||
          (Math.abs(playerY - car.group.position.y) < 2.5 &&
            Math.abs(world.player.root.position.z - car.laneZ) < 1.8 &&
            (world.player.root.position.x - car.group.position.x) * car.direction > 0 &&
            Math.abs(world.player.root.position.x - car.group.position.x) < 3.8);

        if (heroBlocking && canHonkNow && nextCd <= 0) {
          const randomCooldown = 3 + Math.random() * 5;
          carHonkCooldowns.set(car.id, randomCooldown);
          gameAudio.playCarHorn();
          popups.spawn(car.group.position.x, car.group.position.y + 1.2, car.group.position.z, 'TOET! DOORWERKEN!', '#f87171');
          lastEvent = `${car.name} claxonneert: “Hé, je blokkeert de straat!”`;
          emitSnapshot(true);
        }

        if (!heroBlocking) {
          car.group.position.x += car.direction * car.speed * delta;
          car.group.position.z = car.laneZ;
          if (car.group.position.x > WORLD_LIMITS.maxX + 9) {
            car.group.position.x = WORLD_LIMITS.minX - 9;
          } else if (car.group.position.x < WORLD_LIMITS.minX - 9) {
            car.group.position.x = WORLD_LIMITS.maxX + 9;
          }
          const wheelSpin = (car.speed * delta) / 0.33;
          car.wheels.forEach((wheel) => {
            wheel.rotation.z -= wheelSpin;
          });
        }
        updateCarEyes(car, elapsed, delta);
      }
    };

    const finishCollectItem = (itemId: string, bonusPoints = 0) => {
      const target = world.collectibles.find((c) => c.config.id === itemId && !c.collected);
      if (!target) return;

      target.collected = true;
      target.group.visible = false;
      collectedSet.add(target.config.id);
      latestCollected = target.config;

      // Combo chain multiplier (x1 -> x5)
      combo = comboTimer > 0 ? Math.min(5, combo + 1) : 1;
      comboTimer = COMBO_DURATION;
      if (combo > maxCombo) maxCombo = combo;
      const comboBonus = combo >= 2 ? (combo - 1) * 50 : 0;
      const gained = target.config.points + bonusPoints + comboBonus;
      score += gained;
      recordHighScore(false);

      const accentColor =
        target.config.category === 'dakinspectie'
          ? 0xfbbf24
          : target.config.category === 'bewijs'
          ? 0x38bdf8
          : target.config.category === 'verhaal'
          ? 0xc084fc
          : 0x34d399;
      const popColor =
        target.config.category === 'dakinspectie'
          ? '#fde047'
          : target.config.category === 'bewijs'
          ? '#7dd3fc'
          : target.config.category === 'verhaal'
          ? '#d8b4fe'
          : '#6ee7b7';
      fx.spawnBurst(
        target.group.position.x,
        target.group.position.y + 1.0,
        target.group.position.z,
        accentColor,
        combo >= 3 ? 28 : 18,
        6.2,
        5.0,
        1.0
      );
      popups.spawn(
        target.group.position.x,
        target.group.position.y + 1.9,
        target.group.position.z,
        combo >= 2 ? `+${gained}  x${combo}!` : `+${gained}`,
        popColor
      );
      if (combo >= 2) shakeTrauma = Math.max(shakeTrauma, 0.16);

      lastEvent =
        bonusPoints > 0
          ? `${target.config.title} gehaald! (+${gained} ptn incl. stunt${combo >= 2 ? ` & x${combo}` : ''})`
          : `${target.config.code}: ${target.config.title} (+${gained} ptn${combo >= 2 ? ` · Combo x${combo}!` : ''})`;
      if (bonusPoints > 0) {
        gameAudio.playVictory();
      } else {
        gameAudio.playCollect(target.config.category);
      }

      if (target.config.id === 'actie-deurdranger') {
        world.gateDoorCloser.visible = true;
      }
      if (target.config.id === 'actie-berging') {
        world.bergingBoxes.visible = false;
        world.bergingLampBulbMat.color.setHex(0xfef08a);
        world.bergingLampBulbMat.emissiveIntensity = 2.4;
        lastEvent =
          'Bergingslamp brandt op eigen AA-batterij! Voorzitter tevreden: precies 0 watt VvE-stroom verbruikt.';
      }

      // Milestone celebrations (25% / 50% / 75% / 100%)
      const totalItems = world.collectibles.length;
      const prevCount = collectedSet.size - 1;
      const prevPct = Math.floor((prevCount / totalItems) * 100);
      const nextPct = Math.floor((collectedSet.size / totalItems) * 100);
      const hitMilestone = [25, 50, 75, 100].find((m) => prevPct < m && nextPct >= m);
      if (hitMilestone) {
        const milestoneBonus = hitMilestone === 100 ? 300 : 100;
        score += milestoneBonus;
        recordHighScore(false);
        shakeTrauma = Math.max(shakeTrauma, 0.28);
        fx.spawnBurst(
          world.player.root.position.x,
          world.player.root.position.y + 1.5,
          world.player.root.position.z,
          hitMilestone === 100 ? 0xfbbf24 : 0x38bdf8,
          hitMilestone === 100 ? 36 : 24,
          7.0,
          5.8,
          1.15
        );
        popups.spawn(
          world.player.root.position.x,
          world.player.root.position.y + 2.75,
          world.player.root.position.z,
          hitMilestone === 100
            ? `DOSSIER 100%! +${milestoneBonus}`
            : `MIJLPAAL ${hitMilestone}%! +${milestoneBonus}`,
          '#fde047'
        );
        lastEvent =
          hitMilestone === 100
            ? `Compleet dossier (100%)! +${milestoneBonus} bonuspunten — klaar voor de ALV-confrontatie!`
            : `Dossier-mijlpaal ${hitMilestone}% bereikt! +${milestoneBonus} bonuspunten!`;
        if (bonusPoints <= 0) gameAudio.playVictory();
      }

      persistSavegame(true);
      emitSnapshot(true);
    };

    const collectItem = (itemId: string, allowStunt = true, manual = false) => {
      const target = world.collectibles.find((c) => c.config.id === itemId && !c.collected);
      if (!target) return;

      if (allowStunt && STUNT_ITEM_IDS.has(itemId) && onTriggerStuntRef.current) {
        if (!manual && suppressedStuntIds.has(itemId)) return;
        if ((manual || stuntCooldown <= 0) && !overlayActiveRef.current) {
          stuntCooldown = 5.5;
          suppressedStuntIds.add(itemId);
          onTriggerStuntRef.current(itemId);
        }
        return;
      }
      finishCollectItem(itemId, 0);
    };

    completeStuntHandlerRef.current = (id: string, bonus: number) => {
      suppressedStuntIds.delete(id);
      finishCollectItem(id, bonus);
    };

    bonusScoreHandlerRef.current = (points: number, label: string) => {
      score += points;
      lastEvent = `${label} (+${points} ptn)`;
      popups.spawn(
        world.player.root.position.x,
        world.player.root.position.y + 2.3,
        world.player.root.position.z,
        `+${points} ${label}`,
        '#34d399'
      );
      recordHighScore(false);
      emitSnapshot(true);
    };

    bossResultHandlerRef.current = (res: BossResultPayload) => {
      if (res.practice && res.outcome === 'defeat') {
        lastEvent = 'Bolsenbroek won het oefengevecht. Verzamel extra voordelen en probeer opnieuw!';
        emitSnapshot(true);
        return;
      }
      if (res.practice && res.outcome === 'victory') {
        lastEvent =
          'Oefengevecht gewonnen (0 ptn in oefenmodus)! Verzamel alle dak- & 5:126 BW-stukken voor de echte ALV!';
        emitSnapshot(true);
        return;
      }
      if (res.outcome === 'victory') {
        endingId = res.endingId;
        score += res.bonusPoints;
        recordHighScore(true);
        fx.spawnBurst(
          world.player.root.position.x,
          world.player.root.position.y + 1.5,
          world.player.root.position.z,
          0xfbbf24,
          40,
          7.5,
          6.8,
          1.25
        );
        lastEvent =
          res.endingId === 'geheim'
            ? 'GEHEIM EINDE! Jij bent nu zelf VvE-beheerder — "Staat op de website!"'
            : res.endingId === 'goed'
            ? 'GOED EINDE! Schadevergoeding € 4.906,36 vrijgegeven en Quorum-bluf ontmaskerd!'
            : 'Quorum-bluf ontmaskerd! Bolsenbroek & Soomers mogen een echte Tweede ALV uitschrijven.';
        clearSavedGame();
        onSnapshotRef.current({
          health,
          score,
          collectedIds: Array.from(collectedSet),
          nearbyItem: null,
          latestCollected: null,
          nearAlvPodium: true,
          nextGoalLabel: res.endingId === 'geheim' ? 'Nieuwe VvE-Beheerder!' : 'Tweede ALV afgedwongen!',
          nextGoalDist: 0,
          lastEvent,
          phase: 'victory',
          elapsedSeconds,
          contextLost,
          combo,
          comboRatio: 0,
          maxCombo,
          dashReady: true,
          dashCooldownRatio: 1,
          bestScore,
          bestTimeSeconds,
          isNewRecord,
          nearCar: null,
          drivingCar: null,
          carMission: null,
          carMissionWon,
          endingId,
          qualityLabel: getQualityLabel(),
        });
      } else {
        endingId = 'slecht';
        health = 0;
        recordHighScore(false);
        clearSavedGame();
        onSnapshotRef.current({
          health: 0,
          score,
          collectedIds: Array.from(collectedSet),
          nearbyItem: null,
          latestCollected: null,
          nearAlvPodium: true,
          nextGoalLabel: 'ALV-Eindbaas!',
          nextGoalDist: 0,
          lastEvent: 'Weggestempeld op de ALV! Verzoek doorgeschoven naar 2028.',
          phase: 'defeat',
          elapsedSeconds,
          contextLost,
          combo: 0,
          comboRatio: 0,
          maxCombo,
          dashReady: false,
          dashCooldownRatio: 0,
          bestScore,
          bestTimeSeconds,
          isNewRecord,
          nearCar: null,
          drivingCar: null,
          carMission: null,
          carMissionWon,
          endingId,
          qualityLabel: getQualityLabel(),
        });
      }
    };

    const tryInteract = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current) return;
      if (drivingCar) {
        stopDrivingCar();
        return;
      }
      const px = world.player.root.position.x;
      const py = world.player.root.position.y;
      const pz = world.player.root.position.z;

      const nearbyItem = findNearbyItem();
      if (nearbyItem) {
        collectItem(nearbyItem.id, true, true);
        return;
      }

      const nearestEnt = findNearestEntrance(px, py, pz);
      if (nearestEnt) {
        if (onEnterBuildingRef.current) {
          onEnterBuildingRef.current(nearestEnt.id);
        } else if (nearestEnt.id === 'portiek-21-23' && onEnterHouse231Ref.current) {
          onEnterHouse231Ref.current();
        }
        return;
      }

      if (isNearHouse231Door(px, py, pz) && onEnterHouse231Ref.current) {
        onEnterHouse231Ref.current();
        return;
      }

      const nearestCar = findNearestDrivableCar(true);
      if (nearestCar && withinCarReach(nearestCar)) {
        startDrivingCar(nearestCar);
        return;
      }

      // Check ALV podium confrontation
      const distPodium = Math.hypot(
        ALV_PODIUM_POS[0] - px,
        ALV_PODIUM_POS[1] - py,
        ALV_PODIUM_POS[2] + 1.4 - pz
      );
      if (distPodium < 3.3) {
        const progress = getCampaignProgress(Array.from(collectedSet));
        if (progress.readyForAlv) {
          if (onTriggerBossRef.current) {
            onTriggerBossRef.current(false);
          } else {
            endingId = 'normaal';
            score += 500;
            recordHighScore(true);
            gameAudio.playVictory();
            onSnapshotRef.current({
              health,
              score,
              collectedIds: Array.from(collectedSet),
              nearbyItem: null,
              latestCollected: null,
              nearAlvPodium: true,
              nextGoalLabel: 'Tweede ALV afgedwongen!',
              nextGoalDist: 0,
              lastEvent:
                'Quorum-bluf ontmaskerd! Bolsenbroek & Soomers mogen net als in 2019 een echte Tweede ALV uitschrijven.',
              phase: 'victory',
              elapsedSeconds,
              contextLost,
              combo,
              comboRatio: 0,
              maxCombo,
              dashReady: true,
              dashCooldownRatio: 1,
              bestScore,
              bestTimeSeconds,
              isNewRecord,
              nearCar: null,
              drivingCar: null,
              carMission: null,
              carMissionWon,
              endingId,
              qualityLabel: getQualityLabel(),
            });
          }
        } else {
          lastEvent = `Nog ${progress.roof.collected}/${progress.roof.total} dakgebreken en ${progress.proof.collected}/${progress.proof.total} 5:126 BW-stukken! (Of open Menu → Oefen ALV-Eindbaas.)`;
          gameAudio.playHit();
          emitSnapshot(true);
        }
      }
    };

    resetHandlerRef.current = () => {
      clearSavedGame();
      shadowDirty = true;
      if (drivingCar) {
        gameAudio.stopEngine();
        drivingCar = null;
      }
      world.carMission.reset();
      world.streetLife.clearActiveEvent();
      carSpeed = 0;
      actualCarSpeed = 0;
      carDistance = 0;
      carBonusEarned = false;
      carMissionWon = false;
      endingId = null;
      roofNavLatched = true;
      stairAscendLatched = false;
      stairDescendLatched = false;
      streetEventTimer = 14 + Math.random() * 8;
      drivableStarts.forEach((entry) => {
        entry.car.group.position.set(entry.x, 0, entry.z);
        entry.car.group.rotation.set(0, entry.yaw, 0);
      });
      health = 100;
      score = 0;
      elapsedSeconds = 0;
      invulnerableTimer = 0;
      stuntCooldown = 1.8;
      bounceCooldown = 0;
      puddleSplashCooldown = 0;
      hazardStunTimers.clear();
      carHonkCooldowns.clear();
      greetedResidents.clear();
      discoveredLandmarks.clear();
      edgeWarnCooldown = 0;
      world.hazards.forEach((h) => {
        h.group.visible = true;
      });
      world.streetLife.coffeePickups.forEach((cup) => {
        cup.cooldown = 0;
        cup.mesh.visible = true;
      });
      suppressedStuntIds.clear();
      velocityY = 0;
      knockbackVx = 0;
      knockbackVz = 0;
      playerVx = 0;
      playerVz = 0;
      playerLeanRoll = 0;
      playerPitch = 0;
      playerSquashY = 1.0;
      playerSquashXz = 1.0;
      prevWalkSin = 0;
      carSteerVisual = 0;
      carHeave = 0;
      world.player.root.scale.set(1, 1, 1);
      world.player.root.rotation.x = 0;
      world.player.root.rotation.z = 0;
      isGrounded = true;
      wasGrounded = true;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      dashTimer = 0;
      dashCooldown = 0;
      shakeTrauma = 0;
      combo = 0;
      comboTimer = 0;
      maxCombo = 0;
      isNewRecord = false;
      collectedSet.clear();
      latestCollected = null;
      world.collectibles.forEach((c) => {
        c.collected = false;
        c.group.visible = true;
      });
      world.gateDoorCloser.visible = false;
      world.bergingBoxes.visible = true;
      world.bergingLampBulbMat.color.setHex(0xd1d5db);
      world.bergingLampBulbMat.emissiveIntensity = 0.05;
      world.player.root.position.set(-12.2, BUILDING_BOUNDS.roofY, 4.2);
      world.player.root.rotation.y = 0.8;
      world.player.root.rotation.z = 0;
      world.player.root.visible = true;
      cameraYaw = world.player.root.rotation.y + Math.PI;
      cameraPitch = 0.42;
      manualCamTimer = 0;
      lastEvent =
        'Nieuwe ronde! Volg de gouden pijl boven je hoofd. Druk F voor Koffie-Dash!';
      emitSnapshot(true);
    };

    // 7. Input Listeners
    const toggleGtaPointerLock = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current) return;
      try {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        } else {
          const maybePromise = renderer.domElement.requestPointerLock?.() as unknown;
          if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
            (maybePromise as Promise<void>).catch(() => undefined);
          }
        }
      } catch {
        // Fallback smoothly to click-drag GTA orbit when iframe restricts Pointer Lock
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (overlayActiveRef.current) return;
      keys[e.code] = true;
      if (e.code === 'Space' && phaseRef.current === 'playing') {
        e.preventDefault();
        if (!drivingCar) jumpBufferTimer = 0.16;
      }
      if (e.code === 'KeyF' && phaseRef.current === 'playing') {
        e.preventDefault();
        if (!e.repeat) triggerDashOrHorn();
      }
      if (e.code === 'KeyM' && phaseRef.current === 'playing') {
        e.preventDefault();
        if (!e.repeat) startCarMissionRun();
      }
      if (e.code === 'KeyG' && phaseRef.current === 'playing') {
        e.preventDefault();
        if (!e.repeat) actionQueueRef.current.focusGoal = true;
      }
      if (e.code === 'KeyC' && phaseRef.current === 'playing') {
        e.preventDefault();
        if (!e.repeat) toggleGtaPointerLock();
      }
      if (e.code === 'KeyV' && phaseRef.current === 'playing' && !e.repeat) {
        e.preventDefault();
        if (drivingCar) {
          stopDrivingCar();
        } else {
          const targetCar = findNearestDrivableCar(false) ?? heroCar;
          if (targetCar) startDrivingCar(targetCar);
        }
      }
      if (e.code === 'KeyR' && phaseRef.current === 'playing' && drivingCar && !e.repeat) {
        e.preventDefault();
        onTriggerStuntRef.current?.('stunt-race-geert-bolsenbroek');
      }
      if (e.code === 'KeyB' && phaseRef.current === 'playing' && !drivingCar && !e.repeat) {
        e.preventDefault();
        const nearest = findNearestEntrance(
          world.player.root.position.x,
          world.player.root.position.y,
          world.player.root.position.z
        );
        const targetId: BuildingEntranceId = nearest ? nearest.id : 'portiek-1-3';
        if (onEnterBuildingRef.current) {
          onEnterBuildingRef.current(targetId);
        } else if (onEnterHouse231Ref.current) {
          onEnterHouse231Ref.current();
        }
      }
      if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) {
        tryInteract();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const activeTouchPointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist: number | null = null;

    const getPinchDist = () => {
      if (activeTouchPointers.size < 2) return null;
      const pts = Array.from(activeTouchPointers.values());
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 1) {
        e.preventDefault();
        toggleGtaPointerLock();
        return;
      }
      if (e.pointerType === 'touch') {
        activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchPointers.size === 2) {
          lastPinchDist = getPinchDist();
          isDragging = false;
          dragMoved = true;
          return;
        }
      }
      isDragging = true;
      dragMoved = false;
      dragButton = e.button;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (overlayActiveRef.current) return;
      if (e.pointerType === 'touch' && activeTouchPointers.has(e.pointerId)) {
        activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchPointers.size >= 2) {
          const dist = getPinchDist();
          if (dist !== null && lastPinchDist !== null && phaseRef.current === 'playing') {
            cameraDist = THREE.MathUtils.clamp(cameraDist + (lastPinchDist - dist) * 0.04, 5.5, 24);
          }
          lastPinchDist = dist;
          dragMoved = true;
          return;
        }
      }
      if (isPointerLocked) {
        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        if (dx !== 0 || dy !== 0) {
          cameraYaw -= dx * 0.0038;
          cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.0032, -0.24, 1.22);
          manualCamTimer = 2.6;
        }
        return;
      }
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        dragMoved = true;
      }
      manualCamTimer = 2.6;
      cameraYaw -= dx * 0.0065;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.0052, -0.24, 1.22);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        activeTouchPointers.delete(e.pointerId);
        if (activeTouchPointers.size < 2) {
          lastPinchDist = null;
        }
      }
      isDragging = false;
      dragMoved = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
        e.preventDefault();
      }
    };

    const onPointerLockChange = () => {
      isPointerLocked = document.pointerLockElement === renderer.domElement;
      if (isPointerLocked) {
        manualCamTimer = 2.6;
      }
      onGtaLockChangeRef.current?.(isPointerLocked);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        activeTouchPointers.delete(e.pointerId);
        if (activeTouchPointers.size < 2) {
          lastPinchDist = null;
        }
      }
      if (
        isDragging &&
        dragButton === 0 &&
        !dragMoved &&
        !drivingCar &&
        phaseRef.current === 'playing' &&
        !overlayActiveRef.current
      ) {
        // Click raycast to collect nearby item or poke NPC / window resident
        const rect = renderer.domElement.getBoundingClientRect();
        _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_mouseNdc, camera);
        const hits = raycaster.intersectObjects(world.clickables, false);
        if (hits.length > 0) {
          const winId = hits[0].object.userData.windowResidentId as string | undefined;
          if (winId) {
            const winRes = world.streetLife.windowResidents.find((r) => r.id === winId);
            if (winRes) {
              const q = world.streetLife.pickQuote(winRes, {
                isRaining: moodRef.current === 'regen',
                progressCount: collectedSet.size,
                isDriving: !!drivingCar,
              });
              winRes.activeQuote = q;
              winRes.quoteTimer = 5.4;
              if (!greetedResidents.has(winRes.id)) {
                greetedResidents.add(winRes.id);
                score += 15;
                recordHighScore(false);
                persistSavegame(true);
                fx.spawnBurst(
                  winRes.worldAnchor.x,
                  winRes.worldAnchor.y,
                  winRes.worldAnchor.z,
                  0x34d399,
                  10,
                  3.5,
                  3.2,
                  0.7
                );
                popups.spawn(
                  winRes.worldAnchor.x,
                  winRes.worldAnchor.y + 0.7,
                  winRes.worldAnchor.z,
                  'BUURTSTEUN +15!',
                  '#6ee7b7'
                );
              }
              gameAudio.playWackyPop(true);
              lastEvent = `${winRes.name}: “${q}”`;
              emitSnapshot(true);
              isDragging = false;
              return;
            }
          }
          const npcId = hits[0].object.userData.npcId as string | undefined;
          if (npcId) {
            const npc = world.npcs.find((n) => n.config.id === npcId);
            if (npc && npc.group.visible) {
              triggerNpcQuote(npc, true, 5.8);
              isDragging = false;
              return;
            }
          }
          const id = hits[0].object.userData.itemId as string | undefined;
          if (id) {
            const target = world.collectibles.find((c) => c.config.id === id);
            if (target) {
              const dist = target.group.position.distanceTo(world.player.root.position);
              if (dist < 4.5) {
                collectItem(id, true, true);
              } else {
                lastEvent = `Loop dichterbij "${target.config.title}" (druk [E] of klik binnen bereik).`;
                emitSnapshot(true);
              }
            }
          }
        }
      }
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
        e.preventDefault();
        cameraDist = THREE.MathUtils.clamp(cameraDist + e.deltaY * 0.008, 5.5, 24);
      }
    };

    const onResize = () => {
      syncCanvasSize(false);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncCanvasSize(false);
          })
        : null;
    resizeObserver?.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      emitSnapshot(true);
    };

    const onContextRestored = () => {
      contextLost = false;
      syncCanvasSize(true);
      emitSnapshot(true);
    };

    const clearAllHeldInputs = () => {
      Object.keys(keys).forEach((k) => {
        keys[k] = false;
      });
      isDragging = false;
      dragMoved = false;
      activeTouchPointers.clear();
      lastPinchDist = null;
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearAllHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllHeldInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // 8. Main Clock Loop with Software-WebGL afterDraw Pacing
    const clock = new THREE.Timer();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (
        !gl ||
        contextLost ||
        (typeof gl.isContextLost === 'function' && gl.isContextLost()) ||
        typeof gl.fenceSync !== 'function'
      ) {
        frameId = window.setTimeout(cb, 120);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let loopActive = false;

    function tick() {
      if (disposed) return;
      if (pausedRef.current && didSignalReadyRef.current) {
        loopActive = false;
        return;
      }
      loopActive = true;

      clock.update();
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsed();

      // Keep canvas buffer & viewport locked to actual container size (fixes iframe/DPR desync)
      syncCanvasSize(false);

      // Adaptive performance profiler for laptops
      applyQualityProfile(false);
      if (qualityModeRef.current === 'auto' && elapsed > 2.2 && !document.hidden) {
        fpsAccum += delta;
        fpsFrames += 1;
        if (fpsAccum >= 1.8 && fpsFrames >= 8) {
          const avgFps = fpsFrames / fpsAccum;
          if (!autoLowSpec && avgFps < 38) {
            autoLowSpec = true;
            applyQualityProfile(true);
          } else if (autoLowSpec && avgFps >= 54) {
            autoLowSpec = false;
            applyQualityProfile(true);
          }
          fpsAccum = 0;
          fpsFrames = 0;
        }
      }

      // Smooth Weather / Mood Lighting Transition (Zon / Schemer / Regen)
      const sunnyCinema = cinematicModeRef.current && moodRef.current === 'zon';
      const activeMood = sunnyCinema ? CINEMATIC_SUN : MOOD_PRESETS[moodRef.current];
      const lerpAmt = Math.min(1, delta * 3.2);
      targetSkyColor.setHex(activeMood.sky);
      targetFogColor.setHex(activeMood.fog);
      targetHemiSky.setHex(activeMood.hemiSky);
      targetHemiGround.setHex(activeMood.hemiGround);
      targetKeyColor.setHex(activeMood.keyColor);
      targetRimColor.setHex(activeMood.rimColor);
      skyColor.lerp(targetSkyColor, lerpAmt);
      graphics.update(moodRef.current, sunnyCinema, skyColor, lerpAmt, elapsed);
      fogObj.color.lerp(targetFogColor, lerpAmt);
      fogObj.density = THREE.MathUtils.lerp(fogObj.density, activeMood.fogDensity, lerpAmt);
      hemiLight.color.lerp(targetHemiSky, lerpAmt);
      hemiLight.groundColor.lerp(targetHemiGround, lerpAmt);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, activeMood.hemiIntensity, lerpAmt);
      // Lower the sun at dusk for long shadows along the street and follow the player
      // across the 5 km open world with texel-snapped target coordinates (zero shimmer).
      if (moodRef.current === 'schemer') sunPosition.set(32, 12, 18);
      else if (moodRef.current === 'regen') sunPosition.set(16, 26, 16);
      else sunPosition.set(20, 30, 20);
      sunOffset.lerp(sunPosition, lerpAmt);
      const texelSize = (shadowFrustumHalf * 2) / Math.max(1, lastShadowSize);
      const snapX = Math.round(world.player.root.position.x / texelSize) * texelSize;
      const snapZ = Math.round(world.player.root.position.z / texelSize) * texelSize;
      shadowTargetPos.set(snapX, 0, snapZ);
      keyLight.target.position.copy(shadowTargetPos);
      keyLight.target.updateMatrixWorld();
      keyLight.position.copy(shadowTargetPos).add(sunOffset);
      keyLight.shadow.radius = moodRef.current === 'regen' ? 4.0 : moodRef.current === 'schemer' ? 2.8 : 2.2;
      keyLight.color.lerp(targetKeyColor, lerpAmt);
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, activeMood.keyIntensity, lerpAmt);
      rimLight.color.lerp(targetRimColor, lerpAmt);
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, activeMood.rimIntensity, lerpAmt);
      if (bloomPass) {
        const targetStrength = moodRef.current === 'schemer' ? 0.24 : moodRef.current === 'regen' ? 0.18 : 0.1;
        const targetThreshold = moodRef.current === 'schemer' ? 0.92 : moodRef.current === 'regen' ? 0.98 : 1.15;
        bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, targetStrength, lerpAmt);
        bloomPass.threshold = THREE.MathUtils.lerp(bloomPass.threshold, targetThreshold, lerpAmt);
      }
      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        renderer.toneMappingExposure,
        activeMood.exposure,
        lerpAmt
      );
      rain.setVisible(moodRef.current === 'regen');
      rain.update(delta, world.player.root.position.x, world.player.root.position.z);
      world.surrounding.update(
        elapsed,
        moodRef.current === 'schemer' ? 1 : 0,
        moodRef.current === 'regen' ? 1 : 0,
        world.player.root.position.x,
        world.player.root.position.z
      );

      // Virtual touch triggers (ignore and discard while any modal/overlay is active)
      if (overlayActiveRef.current) {
        Object.keys(keys).forEach((k) => {
          keys[k] = false;
        });
        virtualInputRef.current.moveX = 0;
        virtualInputRef.current.moveY = 0;
        virtualInputRef.current.sprint = false;
        actionQueueRef.current.jump = false;
        actionQueueRef.current.dashOrHorn = false;
        actionQueueRef.current.interact = false;
        actionQueueRef.current.startCarMission = false;
        actionQueueRef.current.focusGoal = false;
        actionQueueRef.current.toggleGtaLock = false;
      } else {
        if (actionQueueRef.current.jump) {
          actionQueueRef.current.jump = false;
          if (!drivingCar) jumpBufferTimer = 0.14;
        }
        if (actionQueueRef.current.dashOrHorn) {
          actionQueueRef.current.dashOrHorn = false;
          triggerDashOrHorn();
        }
        if (actionQueueRef.current.interact) {
          actionQueueRef.current.interact = false;
          tryInteract();
        }
        if (actionQueueRef.current.startCarMission) {
          actionQueueRef.current.startCarMission = false;
          startCarMissionRun();
        }
        if (actionQueueRef.current.toggleGtaLock) {
          actionQueueRef.current.toggleGtaLock = false;
          toggleGtaPointerLock();
        }
        if (actionQueueRef.current.enterCar) {
          actionQueueRef.current.enterCar = false;
          if (drivingCar) {
            stopDrivingCar();
          } else {
            const targetCar = findNearestDrivableCar(false) ?? heroCar;
            if (targetCar) startDrivingCar(targetCar);
          }
        }
        if (actionQueueRef.current.enterHouse231) {
          actionQueueRef.current.enterHouse231 = false;
          onEnterHouse231Ref.current?.();
        }
        if (actionQueueRef.current.unstuck) {
          actionQueueRef.current.unstuck = false;
          unstuckToStreet();
        }
        if (actionQueueRef.current.focusGoal) {
          actionQueueRef.current.focusGoal = false;
          if (phaseRef.current === 'playing') {
            const px = world.player.root.position.x;
            const pz = world.player.root.position.z;
            const py = world.player.root.position.y;
            const missionSnap = world.carMission.getSnapshot();
            if (drivingCar && missionSnap.active) {
              currentGoalX = missionSnap.nextProxyX;
              currentGoalZ = missionSnap.nextProxyZ;
              currentGoalLabel = `Volmacht ${missionSnap.collectedCount}/${missionSnap.totalCount} (${missionSnap.timeLeft}s)`;
              currentGoalDist = Math.round(Math.hypot(currentGoalX - px, currentGoalZ - pz));
            } else {
              computeNextGoal(px, py, pz);
            }
            // Position camera behind the player/car looking straight at the next objective
            const dx = currentGoalX - px;
            const dz = currentGoalZ - pz;
            if (Math.hypot(dx, dz) > 0.6) {
              cameraYaw = Math.atan2(-dx, -dz);
              cameraPitch = 0.34;
              manualCamTimer = 2.4;
            }
            const beaconY = groundHeightAt(currentGoalX, currentGoalZ);
            fx.spawnBurst(currentGoalX, beaconY + 1.2, currentGoalZ, 0xfbbf24, 18, 4.5, 5.5, 0.9);
            popups.spawn(currentGoalX, beaconY + 2.4, currentGoalZ, 'VOLGENDE DOEL', '#fde047');
            gameAudio.playWackyPop(true);
            lastEvent = `Camera gericht op: ${currentGoalLabel} (${currentGoalDist}m)`;
            emitSnapshot(true);
          }
        }
      }

      // Animate collectibles & ALV podium pulse
      world.collectibles.forEach((c, i) => {
        if (c.collected) return;
        const holder = c.group.children[0];
        if (holder) {
          holder.rotation.y = elapsed * 1.4 + i;
          holder.position.y = 1.05 + Math.sin(elapsed * 2.5 + i) * 0.12;
        }
        const s = 1 + Math.sin(elapsed * 3.0 + i) * 0.08;
        c.ring.scale.set(s, s, 1);
      });

      const podScale = 1 + Math.sin(elapsed * 2.4) * 0.05;
      world.podiumRing.scale.set(podScale, podScale, 1);

      updateTrafficCars(delta, elapsed);
      if (heroCar) updateCarEyes(heroCar, elapsed, delta);

      // Update hazards patrol & stun recovery
      world.hazards.forEach((h) => {
        const stunRem = hazardStunTimers.get(h.config.id) ?? 0;
        if (stunRem > 0) {
          const nextStun = Math.max(0, stunRem - delta);
          hazardStunTimers.set(h.config.id, nextStun);
          h.group.visible = nextStun <= 0;
        } else {
          h.group.visible = true;
        }
        const angle = elapsed * h.config.speed + h.phase;
        h.group.position.x = h.basePos.x + Math.cos(angle) * h.config.patrolRadius;
        h.group.position.z = h.basePos.z + Math.sin(angle) * (h.config.patrolRadius * 0.65);
        h.group.position.y = groundHeightAt(h.group.position.x, h.group.position.z);
        if (h.config.type === 'belofte') {
          h.group.rotation.y = elapsed * 2.5;
        }
      });

      // Animate walking residents & sudden pop-up JVB property managers
      const plx = world.player.root.position.x;
      const plz = world.player.root.position.z;
      world.npcs.forEach((npc, idx) => {
        if (npc.config.popup) {
          if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
            if (npc.popupState === 'hidden') {
              npc.popupTimer -= delta;
              if (npc.popupTimer <= 0) {
                summonPopupManager(npc.config.id);
              }
            } else if (npc.popupState === 'popping_in') {
              npc.popupScale = THREE.MathUtils.damp(npc.popupScale, 1.0, 11, delta);
              npc.group.scale.setScalar(npc.popupScale);
              if (Math.abs(npc.popupScale - 1.0) < 0.03) {
                npc.popupScale = 1;
                npc.group.scale.setScalar(1);
                npc.popupState = 'visible';
              }
            } else if (npc.popupState === 'visible') {
              // Face the player dramatically while waving stamp/briefcase!
              const lookAngle = Math.atan2(plx - npc.group.position.x, plz - npc.group.position.z);
              npc.group.rotation.y = THREE.MathUtils.damp(npc.group.rotation.y, lookAngle, 6, delta);
              npc.rightArm.rotation.x = -0.9 + Math.sin(elapsed * 8.5 + idx) * 0.45;
              npc.headGroup.rotation.z = Math.sin(elapsed * 5 + idx) * 0.08;
              npc.popupTimer -= delta;
              if (npc.popupTimer <= 0) {
                npc.popupState = 'popping_out';
                npc.activeQuote = null;
              }
            } else if (npc.popupState === 'popping_out') {
              npc.popupScale = THREE.MathUtils.damp(npc.popupScale, 0.01, 10, delta);
              npc.group.scale.setScalar(npc.popupScale);
              if (npc.popupScale < 0.06) {
                npc.group.visible = false;
                npc.popupState = 'hidden';
                npc.popupTimer = 11 + Math.random() * 8;
              }
            }
          }
        } else {
          // Regular walking resident patrolling waypoints
          const wp = npc.config.waypoints[npc.waypointIdx];
          const dx = wp.x - npc.group.position.x;
          const dz = wp.z - npc.group.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.35) {
            npc.waypointIdx = (npc.waypointIdx + 1) % npc.config.waypoints.length;
          } else {
            const step = Math.min(dist, npc.config.speed * delta);
            npc.group.position.x += (dx / dist) * step;
            npc.group.position.z += (dz / dist) * step;
            npc.group.position.y = groundHeightAt(npc.group.position.x, npc.group.position.z);
            const targetAngle = Math.atan2(dx, dz);
            let diff = targetAngle - npc.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            npc.group.rotation.y += diff * Math.min(1, delta * 8);
          }
          // Only update limb swing animations when resident is on-screen or near player
          _cullSphere.set(npc.group.position, 2.2);
          const distSqToPlayer =
            (npc.group.position.x - plx) * (npc.group.position.x - plx) +
            (npc.group.position.z - plz) * (npc.group.position.z - plz);
          if (distSqToPlayer < 484 || _frustum.intersectsSphere(_cullSphere)) {
            npc.walkCycle += delta * 7.2;
            const swing = Math.sin(npc.walkCycle) * 0.55;
            npc.leftLeg.rotation.x = swing;
            npc.rightLeg.rotation.x = -swing;
            npc.leftArm.rotation.x = -swing * 0.45;
            npc.rightArm.rotation.x = swing * 0.45;
            npc.leftArm.rotation.z = -0.05;
            npc.rightArm.rotation.z = 0.05;
            npc.group.position.y =
              groundHeightAt(npc.group.position.x, npc.group.position.z) +
              Math.abs(Math.sin(npc.walkCycle)) * 0.026;
            const distToPl = Math.sqrt(distSqToPlayer);
            if (distToPl < 6.0 && npc.headGroup) {
              const lookDx = plx - npc.group.position.x;
              const lookDz = plz - npc.group.position.z;
              const relAngle = Math.atan2(lookDx, lookDz) - npc.group.rotation.y;
              const clamped = THREE.MathUtils.clamp(
                Math.atan2(Math.sin(relAngle), Math.cos(relAngle)),
                -0.68,
                0.68
              );
              npc.headGroup.rotation.y = THREE.MathUtils.damp(
                npc.headGroup.rotation.y,
                clamped,
                7,
                delta
              );
              npc.headGroup.rotation.x = THREE.MathUtils.damp(
                npc.headGroup.rotation.x,
                Math.sin(elapsed * 2.2 + idx) * 0.035,
                6,
                delta
              );
            } else if (npc.headGroup) {
              npc.headGroup.rotation.y = THREE.MathUtils.damp(npc.headGroup.rotation.y, 0, 5, delta);
              npc.headGroup.rotation.x = THREE.MathUtils.damp(npc.headGroup.rotation.x, 0, 5, delta);
            }
          }

          // Spontaneous funny chatter!
          npc.nextSpeakTimer -= delta;
          if (npc.nextSpeakTimer <= 0) {
            const distToPlayer = Math.hypot(
              npc.group.position.x - plx,
              npc.group.position.z - plz
            );
            triggerNpcQuote(npc, distToPlayer < 11.5 && phaseRef.current === 'playing', 5.0);
            npc.nextSpeakTimer = 8.5 + Math.random() * 6.5;
          }
        }

        if (npc.quoteTimer > 0) {
          npc.quoteTimer -= delta;
          if (npc.quoteTimer <= 0) {
            npc.activeQuote = null;
          }
        }
      });

      // Detect overlay closing so a fresh 5.5s breathing room applies before auto-triggering another mini-game
      if (prevOverlayActive && !overlayActiveRef.current) {
        stuntCooldown = Math.max(stuntCooldown, 5.5);
      }
      prevOverlayActive = overlayActiveRef.current;

      // Player Movement & Physics when playing (paused while a stunt/boss modal is open)
      if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
        elapsedSeconds += delta;
        if (invulnerableTimer > 0) invulnerableTimer = Math.max(0, invulnerableTimer - delta);
        if (stuntCooldown > 0) stuntCooldown = Math.max(0, stuntCooldown - delta);
        if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - delta);
        if (dashTimer > 0) dashTimer = Math.max(0, dashTimer - delta);
        if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - delta);
        if (edgeWarnCooldown > 0) edgeWarnCooldown = Math.max(0, edgeWarnCooldown - delta);
        if (comboTimer > 0) {
          comboTimer = Math.max(0, comboTimer - delta);
          if (comboTimer <= 0) combo = 0;
        }

        if (isGrounded) {
          coyoteTimer = 0.14;
        } else if (coyoteTimer > 0) {
          coyoteTimer = Math.max(0, coyoteTimer - delta);
        }

        if (jumpBufferTimer > 0 && coyoteTimer > 0) {
          velocityY = 9.6;
          isGrounded = false;
          coyoteTimer = 0;
          jumpBufferTimer = 0;
          playerSquashY = 1.14;
          playerSquashXz = 0.9;
          gameAudio.playJump();
          fx.spawnBurst(
            world.player.root.position.x,
            world.player.root.position.y + 0.08,
            world.player.root.position.z,
            moodRef.current === 'regen' ? 0xbae6fd : 0xe5e7eb,
            6,
            2.2,
            1.4,
            0.65
          );
        }

        if (drivingCar) {
          const car = drivingCar;
          const throttle = THREE.MathUtils.clamp(
            (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
              (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
              virtualInputRef.current.moveY,
            -1,
            1
          );
          const steer = THREE.MathUtils.clamp(
            (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
              (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
              virtualInputRef.current.moveX,
            -1,
            1
          );
          const braking =
            throttle !== 0 && carSpeed !== 0 && Math.sign(throttle) !== Math.sign(carSpeed);
          const boosting = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || virtualInputRef.current.sprint);
          const maxFwd = boosting ? 25.5 : 19.5;
          const accel = braking ? 20 : boosting ? 14.5 : 10.5;
          carSpeed = THREE.MathUtils.clamp(
            carSpeed + throttle * accel * delta,
            -6.5,
            maxFwd
          );
          if (throttle === 0) carSpeed = THREE.MathUtils.damp(carSpeed, 0, 1.05, delta);
          if (Math.abs(carSpeed) < 0.02) carSpeed = 0;

          const speedAmount = Math.abs(carSpeed);
          if (speedAmount > 0.15) {
            const speedSign = Math.sign(carSpeed);
            const steerAuthority = Math.min(1, speedAmount / 3.4);
            const steerRate = 1.15 + Math.min(1, speedAmount / 14) * 0.75;
            car.group.rotation.y -= steer * steerRate * steerAuthority * speedSign * delta;
          }

          const carYaw = car.group.rotation.y;
          const forwardX = Math.cos(carYaw);
          const forwardZ = -Math.sin(carYaw);
          const currentX = car.group.position.x;
          const currentZ = car.group.position.z;
          const [nextX, nextZ, hitCarEdge] = clampToExploreRadius(
            currentX + forwardX * carSpeed * delta,
            currentZ + forwardZ * carSpeed * delta,
            3
          );
          if (hitCarEdge && edgeWarnCooldown <= 0) {
            edgeWarnCooldown = 4.0;
            lastEvent = 'Stadsrand van Amsterdam bereikt (5 km radius rondom Lucellestraat)!';
            emitSnapshot(true);
          }
          const carBlocked = (x: number, z: number) =>
            (x > BUILDING_BOUNDS.minX - 2 &&
              x < BUILDING_BOUNDS.maxX + 2 &&
              z > BUILDING_BOUNDS.minZ - 1.4 &&
              z < BUILDING_BOUNDS.maxZ + 1.4) ||
            (x > STAIR_RAMP.minX - 1.5 &&
              x < STAIR_RAMP.maxX + 1.5 &&
              z > STAIR_RAMP.bridgeMinZ - 2 &&
              z < STAIR_RAMP.startZ + 2) ||
            Math.hypot(x - ALV_PODIUM_POS[0], z - ALV_PODIUM_POS[2]) < 1.35 ||
            world.cars.some(
              (other) =>
                other !== car &&
                Math.hypot(x - other.group.position.x, z - other.group.position.z) <
                  (other.mode === 'traffic' ? 2.3 : 2.5)
            ) ||
            world.surrounding.isBlocked(x, z, 1.3, groundHeightAt(x, z));
          if (!carBlocked(nextX, nextZ)) {
            car.group.position.x = nextX;
            car.group.position.z = nextZ;
          } else {
            const canKeepX = !carBlocked(nextX, currentZ);
            const canKeepZ = !carBlocked(car.group.position.x, nextZ);
            if (canKeepX) car.group.position.x = nextX;
            if (canKeepZ) car.group.position.z = nextZ;
            if (!canKeepX && !canKeepZ) carSpeed *= -0.18;
            shakeTrauma = Math.max(shakeTrauma, 0.32);
          }

          // Only count actual travel, even when the car is pinned against a wall or world boundary.
          const travelled = Math.hypot(car.group.position.x - currentX, car.group.position.z - currentZ);
          const realSpeed = delta > 0.0005 ? travelled / delta : 0;
          if (travelled < speedAmount * delta * 0.45) {
            carSpeed = Math.sign(carSpeed) * Math.min(speedAmount, realSpeed);
            if (realSpeed < 0.14) {
              carSpeed = 0;
            }
          }
          actualCarSpeed = THREE.MathUtils.damp(
            actualCarSpeed,
            realSpeed < 0.14 ? 0 : realSpeed,
            18,
            delta
          );
          if (actualCarSpeed < 0.08) actualCarSpeed = 0;

          // Suspension roll, braking pitch, reactive lights & gravel/tire dust bursts
          const targetRoll = THREE.MathUtils.clamp(
            -steer * Math.min(1, actualCarSpeed / 12) * 0.065,
            -0.07,
            0.07
          );
          const targetPitch = braking
            ? -0.045
            : throttle > 0.4 && actualCarSpeed < 12
            ? 0.028
            : 0;
          car.group.rotation.x = THREE.MathUtils.damp(car.group.rotation.x, targetRoll, 9, delta);
          car.group.rotation.z = THREE.MathUtils.damp(car.group.rotation.z, targetPitch, 9, delta);
          const roadVib =
            actualCarSpeed > 0.5
              ? Math.sin(elapsed * (18 + actualCarSpeed * 1.4)) *
                Math.min(0.014, actualCarSpeed * 0.0012)
              : 0;
          carHeave = THREE.MathUtils.damp(carHeave, roadVib, 16, delta);
          car.group.position.y = groundHeightAt(car.group.position.x, car.group.position.z) + carHeave;
          car.taillightMat.emissiveIntensity = braking ? 3.4 : 1.15;
          car.headlightMat.emissiveIntensity = moodRef.current === 'zon' ? 1.25 : 2.55;

          const tireRainSpray = moodRef.current === 'regen' && actualCarSpeed > 3.5;
          if (
            !effectiveLowSpec &&
            (tireRainSpray || braking || (Math.abs(steer) > 0.7 && actualCarSpeed > 9.5)) &&
            Math.random() < delta * (tireRainSpray ? 28 : 18)
          ) {
            fx.spawnBurst(
              car.group.position.x - forwardX * 1.45,
              0.16,
              car.group.position.z - forwardZ * 1.45,
              tireRainSpray ? 0xbae6fd : 0xd6d3d1,
              tireRainSpray ? 3 : 2,
              tireRainSpray ? 2.4 : 1.6,
              tireRainSpray ? 1.5 : 1.1,
              0.55
            );
          }

          world.player.root.position.copy(car.group.position);
          const wheelSpin = (Math.sign(carSpeed || throttle) * travelled) / 0.34;
          carSteerVisual = THREE.MathUtils.damp(carSteerVisual, -steer * 0.42, 12, delta);
          car.wheels.forEach((wheel, wIdx) => {
            wheel.rotation.z -= wheelSpin;
            if (wIdx >= 2) {
              wheel.rotation.y = carSteerVisual;
            }
          });
          if (car.underglowMat) {
            car.underglowMat.opacity = 0.28 + Math.min(1, actualCarSpeed / 15) * 0.32;
          }
          carDistance += travelled;
          if (!carBonusEarned && carDistance >= 60) {
            carBonusEarned = true;
            score += 250;
            recordHighScore();
            persistSavegame(true);
            lastEvent = 'AUTO-CINEMA! 60 meter leasebak-acteren voltooid. (+250 ptn)';
            gameAudio.playVictory();
            emitSnapshot(true);
          }
          gameAudio.updateEngine(Math.min(1, actualCarSpeed / 15.5), actualCarSpeed > 0.2 ? throttle : 0);

          world.carMission.update(
            delta,
            elapsed,
            car.group.position.x,
            car.group.position.z,
            true,
            {
              onCollectProxy: (label, doneCount, total, isAllDone) => {
                score += isAllDone ? 450 : 120;
                recordHighScore(false);
                gameAudio.playVictory();
                fx.spawnBurst(
                  car.group.position.x,
                  car.group.position.y + 1.2,
                  car.group.position.z,
                  0xfbbf24,
                  isAllDone ? 30 : 16,
                  6.2,
                  5.2,
                  1.0
                );
                popups.spawn(
                  car.group.position.x,
                  car.group.position.y + 2.4,
                  car.group.position.z,
                  isAllDone ? 'SPOOKVOLMACHT COMPLEET +450!' : `${doneCount}/${total} VOLMACHT!`,
                  '#fde047'
                );
                if (isAllDone) {
                  carMissionWon = true;
                  persistSavegame(true);
                  lastEvent =
                    'OPERATIE SPOOKVOLMACHT VOLTOOID (+450 ptn)! Quorum-bluf verzwakt bij de ALV!';
                } else {
                  lastEvent = `${label} onderschept (${doneCount}/${total})!`;
                }
                emitSnapshot(true);
              },
              onObstacleHit: (_kind, label, ox, oz) => {
                carSpeed *= -0.35;
                actualCarSpeed = 0;
                shakeTrauma = Math.max(shakeTrauma, 0.45);
                gameAudio.playHit();
                popups.spawn(ox, 2.0, oz, label.split('!')[0].toUpperCase(), '#f87171');
                lastEvent = `BOTSING: ${label}`;
                emitSnapshot(true);
              },
              onTimeout: () => {
                gameAudio.playRecordScratch();
                lastEvent =
                  'Tijd op! De ALV-voorzitter sloot de deuren. Druk [M] in de leasebak om opnieuw te proberen!';
                emitSnapshot(true);
              },
            }
          );
        } else if (world.carMission.getSnapshot().active) {
          world.carMission.update(
            delta,
            elapsed,
            world.player.root.position.x,
            world.player.root.position.z,
            false,
            {
              onCollectProxy: () => {},
              onObstacleHit: () => {},
              onTimeout: () => {
                gameAudio.playRecordScratch();
                lastEvent =
                  'Operatie Spookvolmacht verlopen! Stap in de leasebak en druk [M] voor een nieuwe poging.';
                emitSnapshot(true);
              },
            }
          );
        }

        const inputFwd = drivingCar
          ? 0
          : (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
            (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
            virtualInputRef.current.moveY;
        const inputSide = drivingCar
          ? 0
          : (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
            (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
            virtualInputRef.current.moveX;

        const isSprinting = keys['ShiftLeft'] || keys['ShiftRight'] || virtualInputRef.current.sprint;
        const speed = isSprinting ? 9.4 : 6.4;

        _forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
        _right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));

        _moveDir.set(0, 0, 0);
        _moveDir.addScaledVector(_forward, inputFwd);
        _moveDir.addScaledVector(_right, inputSide);

        // Combine voluntary momentum (crisp pivot braking, analog magnitude, inertia) + knockback + Coffee Dash burst
        const rawMoveMag = _moveDir.length();
        const isMoving = rawMoveMag > 0.08;
        let desiredVx = 0;
        let desiredVz = 0;
        if (dashTimer > 0) {
          desiredVx = dashDirX * 16.5;
          desiredVz = dashDirZ * 16.5;
        } else if (isMoving) {
          const analogScale = Math.min(1, rawMoveMag);
          _moveDir.multiplyScalar(1 / rawMoveMag);
          desiredVx = _moveDir.x * speed * analogScale;
          desiredVz = _moveDir.z * speed * analogScale;
        }
        const reversing =
          isMoving &&
          Math.hypot(playerVx, playerVz) > 1.2 &&
          playerVx * desiredVx + playerVz * desiredVz < -0.1;
        const accelLambda =
          dashTimer > 0
            ? 30
            : !isGrounded
            ? isMoving
              ? 6.5
              : 2.8
            : reversing
            ? 24
            : isMoving
            ? 17.5
            : 13.5;
        playerVx = THREE.MathUtils.damp(playerVx, desiredVx, accelLambda, delta);
        playerVz = THREE.MathUtils.damp(playerVz, desiredVz, accelLambda, delta);
        if (!isMoving && dashTimer <= 0 && Math.hypot(playerVx, playerVz) < 0.05) {
          playerVx = 0;
          playerVz = 0;
        }

        const vx = playerVx + knockbackVx;
        const vz = playerVz + knockbackVz;

        // Strip previous visual stride bob before physics so ground clamping & step-down stay exact
        const physY = world.player.root.position.y - lastStrideBob;
        world.player.root.position.y = physY;
        lastStrideBob = 0;

        if (Math.abs(vx) > 0.01 || Math.abs(vz) > 0.01) {
          const prevX = world.player.root.position.x;
          const prevZ = world.player.root.position.z;
          const currentY = physY;

          const [nextX, nextZ, hitEdge] = clampToExploreRadius(
            prevX + vx * delta,
            prevZ + vz * delta,
            1.5
          );
          if (hitEdge && edgeWarnCooldown <= 0) {
            edgeWarnCooldown = 4.0;
            lastEvent = 'Stadsrand van Amsterdam bereikt (5 km radius rondom Lucellestraat)!';
            emitSnapshot(true);
          }

          // Prevent player from walking into building walls, canals without bridges, landmarks, or streamed blocks, with smooth wall-sliding
          const canPlayerStepTo = (tx: number, tz: number) => {
            const insideFootprint =
              tx > BUILDING_BOUNDS.minX - 0.45 &&
              tx < BUILDING_BOUNDS.maxX + 0.45 &&
              tz > BUILDING_BOUNDS.minZ - 0.45 &&
              tz < BUILDING_BOUNDS.maxZ + 0.45;
            const targetGround = groundHeightAt(tx, tz);
            if (
              insideFootprint &&
              currentY < BUILDING_BOUNDS.roofY - 0.7 &&
              targetGround >= BUILDING_BOUNDS.roofY
            ) {
              return false;
            }
            // Keep player in front of rooftop & street photo boards so character never hides behind them
            if (
              currentY >= BUILDING_BOUNDS.roofY - 0.5 &&
              tx > -13.2 &&
              tx < -9.6 &&
              tz < -5.1
            ) {
              return false;
            }
            if (
              currentY < 3.0 &&
              tx > 1.1 &&
              tx < 4.5 &&
              tz > 6.65 &&
              tz < 7.35
            ) {
              return false;
            }
            if (world.surrounding.isBlocked(tx, tz, 0.42, Math.max(currentY, targetGround))) {
              return false;
            }
            return targetGround - currentY <= 1.2;
          };

          if (canPlayerStepTo(nextX, nextZ)) {
            world.player.root.position.x = nextX;
            world.player.root.position.z = nextZ;
          } else {
            const canSlideX = canPlayerStepTo(nextX, prevZ);
            if (canSlideX) {
              world.player.root.position.x = nextX;
            }
            const canSlideZ = canPlayerStepTo(world.player.root.position.x, nextZ);
            if (canSlideZ) {
              world.player.root.position.z = nextZ;
            }
            if (!canSlideX) playerVx = 0;
            if (!canSlideZ) playerVz = 0;
          }
        }

        // Damp knockback smoothly
        knockbackVx = THREE.MathUtils.damp(knockbackVx, 0, 7.5, delta);
        knockbackVz = THREE.MathUtils.damp(knockbackVz, 0, 7.5, delta);

        const moveSpeed = Math.hypot(playerVx, playerVz);
        const speedRatio = Math.min(1.35, moveSpeed / 6.4);
        let turnLeanTarget = 0;

        if (moveSpeed > 0.2 || dashTimer > 0) {
          // Smooth character facing with proportional turn lean/bank
          const faceX = dashTimer > 0 ? dashDirX : playerVx;
          const faceZ = dashTimer > 0 ? dashDirZ : playerVz;
          const targetAngle = Math.atan2(faceX, faceZ);
          let diff = targetAngle - world.player.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          world.player.root.rotation.y += diff * Math.min(1, delta * (dashTimer > 0 ? 22 : 16));
          turnLeanTarget = THREE.MathUtils.clamp(-diff * speedRatio * 0.24, -0.2, 0.2);
        }

        // Athletic variable jump height, apex hang-time, snappy fall gravity & stair/ramp step-down snapping
        const floorY = groundHeightAt(world.player.root.position.x, world.player.root.position.z);
        const nearApex = !isGrounded && Math.abs(velocityY) < 1.8;
        const jumpReleasedEarly = velocityY > 3.0 && !keys['Space'];
        const gravity =
          velocityY > 0
            ? jumpReleasedEarly
              ? 36
              : nearApex
              ? 18
              : 23
            : nearApex
            ? 20
            : 30;
        if (wasGrounded && velocityY <= 0 && physY - floorY >= -0.02 && physY - floorY <= 0.42) {
          world.player.root.position.y = floorY;
          velocityY = 0;
          isGrounded = true;
        } else {
          velocityY -= gravity * delta;
          world.player.root.position.y = physY + velocityY * delta;
          if (world.player.root.position.y < -1.5) {
            unstuckToStreet();
          } else if (world.player.root.position.y <= floorY) {
            const impactVy = Math.abs(velocityY);
            world.player.root.position.y = floorY;
            velocityY = 0;
            isGrounded = true;
            if (!wasGrounded && impactVy > 4.5) {
              playerSquashY = impactVy > 11 ? 0.78 : 0.87;
              playerSquashXz = impactVy > 11 ? 1.15 : 1.07;
              fx.spawnBurst(
                world.player.root.position.x,
                floorY + 0.08,
                world.player.root.position.z,
                moodRef.current === 'regen' ? 0xbae6fd : 0xd6d3d1,
                impactVy > 9 ? 12 : 6,
                3.0,
                1.6,
                0.7
              );
              if (impactVy > 11.5) {
                shakeTrauma = Math.max(shakeTrauma, 0.2);
              }
            }
          } else {
            isGrounded = false;
          }
        }
        wasGrounded = isGrounded;

        // Physically grounded body posture, gait, idle breathing & footstep particles
        playerSquashY = THREE.MathUtils.damp(playerSquashY, 1.0, 13, delta);
        playerSquashXz = THREE.MathUtils.damp(playerSquashXz, 1.0, 13, delta);
        world.player.root.scale.set(playerSquashXz, playerSquashY, playerSquashXz);

        const targetPitch = !isGrounded
          ? THREE.MathUtils.clamp(-velocityY * 0.015, -0.14, 0.12)
          : dashTimer > 0
          ? 0.28
          : moveSpeed > 0.4
          ? 0.045 + Math.min(0.12, (moveSpeed / 9.4) * 0.12)
          : 0;
        playerPitch = THREE.MathUtils.damp(playerPitch, targetPitch, 12, delta);
        playerLeanRoll = THREE.MathUtils.damp(playerLeanRoll, turnLeanTarget, 12, delta);
        world.player.root.rotation.x = playerPitch;

        if (!isGrounded) {
          // Natural mid-air stride tuck & counter-arms
          const jumpPose = THREE.MathUtils.clamp(velocityY / 10, -1, 1);
          world.player.leftLeg.rotation.x = THREE.MathUtils.damp(world.player.leftLeg.rotation.x, -0.35 * jumpPose + 0.18, 11, delta);
          world.player.rightLeg.rotation.x = THREE.MathUtils.damp(world.player.rightLeg.rotation.x, 0.32 * jumpPose - 0.18, 11, delta);
          world.player.leftArm.rotation.x = THREE.MathUtils.damp(world.player.leftArm.rotation.x, -0.45, 11, delta);
          world.player.rightArm.rotation.x = THREE.MathUtils.damp(world.player.rightArm.rotation.x, -0.65, 11, delta);
          world.player.leftArm.rotation.z = THREE.MathUtils.damp(world.player.leftArm.rotation.z, -0.18, 11, delta);
          world.player.rightArm.rotation.z = THREE.MathUtils.damp(world.player.rightArm.rotation.z, 0.24, 11, delta);
          world.player.headGroup.rotation.x = THREE.MathUtils.damp(world.player.headGroup.rotation.x, -jumpPose * 0.08, 9, delta);
        } else if (moveSpeed > 0.3 || dashTimer > 0) {
          const cycleSpeed = dashTimer > 0 ? 19.5 : 5.4 + speedRatio * 5.8;
          walkCycle += delta * cycleSpeed;
          const sinW = Math.sin(walkCycle);
          const swingAmp = Math.min(0.8, 0.26 + speedRatio * 0.44);
          const swing = sinW * swingAmp;
          world.player.leftLeg.rotation.x = THREE.MathUtils.damp(world.player.leftLeg.rotation.x, swing, 18, delta);
          world.player.rightLeg.rotation.x = THREE.MathUtils.damp(world.player.rightLeg.rotation.x, -swing, 18, delta);
          world.player.leftArm.rotation.x = THREE.MathUtils.damp(world.player.leftArm.rotation.x, -swing * 0.45 - 0.12, 16, delta);
          world.player.rightArm.rotation.x = THREE.MathUtils.damp(world.player.rightArm.rotation.x, swing * 0.72, 16, delta);
          world.player.leftArm.rotation.z = -0.08;
          world.player.rightArm.rotation.z = 0.09 + Math.abs(sinW) * 0.04;
          world.player.headGroup.rotation.x = THREE.MathUtils.damp(
            world.player.headGroup.rotation.x,
            -playerPitch * 0.55 + Math.abs(sinW) * 0.025,
            10,
            delta
          );
          world.player.headGroup.rotation.y = THREE.MathUtils.damp(
            world.player.headGroup.rotation.y,
            turnLeanTarget * 1.4,
            10,
            delta
          );
          // Visual stride bounce tracked separately so physics height never flickers
          lastStrideBob = Math.abs(sinW) * Math.min(0.055, speedRatio * 0.04);
          world.player.root.position.y = floorY + lastStrideBob;

          // Footstep dust/water splash puff on each plant zero-crossing
          if (
            !effectiveLowSpec &&
            prevWalkSin * sinW <= 0 &&
            Math.abs(sinW) > 0.02 &&
            speedRatio > 0.35
          ) {
            fx.spawnBurst(
              world.player.root.position.x,
              floorY + 0.06,
              world.player.root.position.z,
              moodRef.current === 'regen' ? 0xbae6fd : 0xd6d3d1,
              moodRef.current === 'regen' ? 3 : 2,
              1.4,
              0.9,
              0.45
            );
          }
          prevWalkSin = sinW;
        } else {
          // Relax limbs & gentle calm idle breathing
          idleBreathingTimer += delta;
          const breath = Math.sin(idleBreathingTimer * 2.1);
          world.player.leftLeg.rotation.x = THREE.MathUtils.damp(world.player.leftLeg.rotation.x, 0, 10, delta);
          world.player.rightLeg.rotation.x = THREE.MathUtils.damp(world.player.rightLeg.rotation.x, 0, 10, delta);
          world.player.leftArm.rotation.x = THREE.MathUtils.damp(world.player.leftArm.rotation.x, -0.06 + breath * 0.025, 8, delta);
          world.player.rightArm.rotation.x = THREE.MathUtils.damp(world.player.rightArm.rotation.x, breath * 0.028, 8, delta);
          world.player.leftArm.rotation.z = THREE.MathUtils.damp(world.player.leftArm.rotation.z, -0.05 - breath * 0.015, 8, delta);
          world.player.rightArm.rotation.z = THREE.MathUtils.damp(world.player.rightArm.rotation.z, 0.05 + breath * 0.015, 8, delta);
          world.player.headGroup.rotation.x = THREE.MathUtils.damp(world.player.headGroup.rotation.x, breath * 0.025, 6, delta);
          world.player.headGroup.rotation.y = THREE.MathUtils.damp(
            world.player.headGroup.rotation.y,
            Math.sin(idleBreathingTimer * 0.72) * 0.14,
            4,
            delta
          );
          prevWalkSin = 0;
        }

        // Dramatic wobble while recovering from a hazard bump, otherwise banking lean
        if (invulnerableTimer > 0.7) {
          world.player.root.rotation.z = Math.sin(elapsed * 38) * 0.22;
        } else {
          world.player.root.rotation.z = THREE.MathUtils.damp(
            world.player.root.rotation.z,
            playerLeanRoll,
            10,
            delta
          );
        }

        if (bounceCooldown > 0) bounceCooldown = Math.max(0, bounceCooldown - delta);
        if (puddleSplashCooldown > 0) puddleSplashCooldown = Math.max(0, puddleSplashCooldown - delta);

        // Courtyard Bounce Pad ("Noodreparatie-Veer") -> launch straight onto the roof!
        if (!drivingCar && bounceCooldown <= 0) {
          const pad = world.streetLife.bouncePad;
          const bDist = Math.hypot(world.player.root.position.x - pad.x, world.player.root.position.z - pad.z);
          if (bDist < pad.radius && world.player.root.position.y < 1.2) {
            bounceCooldown = 0.9;
            velocityY = 19.6;
            knockbackVz = Math.min(knockbackVz, -2.6);
            isGrounded = false;
            coyoteTimer = 0;
            pad.pulse();
            gameAudio.playBoing();
            shakeTrauma = Math.max(shakeTrauma, 0.2);
            fx.spawnBurst(pad.x, 0.35, pad.z, 0xfbbf24, 16, 4.8, 5.2, 0.85);
            popups.spawn(pad.x, 1.8, pad.z, 'BOING! NAAR HET DAK!', '#fde047');
            lastEvent = 'Noodreparatie-veer gelanceerd! Direct door naar het dak van Lucellestraat 1–35.';
            emitSnapshot(true);
          }
        }

        // Respawning Espresso Boosts ("Bakkie Troost") -> +15% Geduld, +50 ptn & instant Dash!
        if (!drivingCar) {
          for (const cup of world.streetLife.coffeePickups) {
            if (cup.cooldown > 0) continue;
            const cDist = Math.hypot(
              world.player.root.position.x - cup.x,
              world.player.root.position.z - cup.z
            );
            const yDiff = Math.abs(world.player.root.position.y + 0.6 - cup.y);
            if (cDist < 1.35 && yDiff < 1.6) {
              cup.cooldown = 28;
              cup.mesh.visible = false;
              health = Math.min(100, health + 15);
              dashCooldown = 0;
              score += 50;
              recordHighScore(false);
              persistSavegame(true);
              gameAudio.playCoffeeSip();
              fx.spawnBurst(cup.x, cup.y + 0.3, cup.z, 0xfbbf24, 14, 4.2, 4.0, 0.75);
              popups.spawn(cup.x, cup.y + 1.2, cup.z, 'BAKKIE TROOST +15% · +50!', '#fde047');
              lastEvent = 'Bakkie Troost gepakt! +15% Geduld, +50 ptn en Koffie-Dash direct weer vol!';
              emitSnapshot(true);
              break;
            }
          }
        }

        // Randomized Street Events Scheduler & Bonus Token Collection
        streetEventTimer -= delta;
        if (streetEventTimer <= 0 && !world.streetLife.getActiveEvent()) {
          const evt = world.streetLife.triggerRandomEvent({
            isRaining: moodRef.current === 'regen',
            progressCount: collectedSet.size,
            isDriving: !!drivingCar,
            playerX: world.player.root.position.x,
            playerZ: world.player.root.position.z,
          });
          streetEventTimer = 25 + Math.random() * 10;
          lastEvent = evt.detail;
          gameAudio.playWackyPop(true);
          popups.spawn(
            world.player.root.position.x,
            world.player.root.position.y + 2.3,
            world.player.root.position.z,
            evt.headline,
            '#fde047'
          );
          emitSnapshot(true);
        }

        const pickedEvt = world.streetLife.collectEventToken(
          world.player.root.position.x,
          world.player.root.position.y,
          world.player.root.position.z
        );
        if (pickedEvt) {
          score += pickedEvt.points;
          if (pickedEvt.heal > 0) {
            health = Math.min(100, health + pickedEvt.heal);
            dashCooldown = 0;
          }
          recordHighScore(false);
          persistSavegame(true);
          gameAudio.playVictory();
          fx.spawnBurst(pickedEvt.x, pickedEvt.y, pickedEvt.z, pickedEvt.colorHex, 20, 5.4, 4.8, 0.9);
          popups.spawn(
            pickedEvt.x,
            pickedEvt.y + 1.2,
            pickedEvt.z,
            `${pickedEvt.kind.toUpperCase()} +${pickedEvt.points}!`,
            '#fde047'
          );
          lastEvent = `Straatevent voltooid: ${pickedEvt.label}!`;
          emitSnapshot(true);
        }

        // Rain Leak Puddle Splashes when mood === 'regen'
        if (!drivingCar && moodRef.current === 'regen' && puddleSplashCooldown <= 0 && isGrounded) {
          for (const leak of world.streetLife.leakCoords) {
            const pDist = Math.hypot(
              world.player.root.position.x - leak.x,
              world.player.root.position.z - leak.z
            );
            const yMatch = Math.abs(world.player.root.position.y - leak.baseY) < 0.75;
            if (pDist < 1.15 && yMatch) {
              puddleSplashCooldown = 1.6;
              gameAudio.playSplash();
              fx.spawnBurst(leak.x, leak.baseY + 0.15, leak.z, 0x38bdf8, 12, 3.6, 3.8, 0.7);
              popups.spawn(leak.x, leak.baseY + 1.4, leak.z, 'PLONS! DAKLEKKAGE!', '#7dd3fc');
              break;
            }
          }
        }

        // Amsterdam 5 km Landmark Discovery Bonus
        const curPx = world.player.root.position.x;
        const curPz = world.player.root.position.z;
        if (Math.hypot(curPx, curPz) > 120) {
          for (let i = 0; i < AMSTERDAM_LANDMARKS.length; i++) {
            const lm = AMSTERDAM_LANDMARKS[i];
            if (discoveredLandmarks.has(lm.id)) continue;
            const discoverReach = Math.max(55, Math.max(lm.width, lm.depth) * 0.75 + 22);
            if (Math.hypot(curPx - lm.x, curPz - lm.z) < discoverReach) {
              discoveredLandmarks.add(lm.id);
              score += 25;
              recordHighScore(false);
              persistSavegame(true);
              gameAudio.playWackyPop(true);
              fx.spawnBurst(curPx, world.player.root.position.y + 1.4, curPz, 0x38bdf8, 20, 5.2, 4.6, 0.9);
              popups.spawn(
                curPx,
                world.player.root.position.y + 2.3,
                curPz,
                `ONTDEKT: ${lm.name.toUpperCase()} +25!`,
                '#7dd3fc'
              );
              lastEvent = `Ontdekt in ${lm.district}: ${lm.name} (+25 ptn)!`;
              emitSnapshot(true);
              break;
            }
          }
        }

        // Auto-collect on close touch (stunt items won't auto-reopen until player steps > 2.3m away!)
        if (!drivingCar) {
          for (const c of world.collectibles) {
            if (c.collected) continue;
            const dist = c.group.position.distanceTo(world.player.root.position);
            if (dist > 2.3 && suppressedStuntIds.has(c.config.id)) {
              suppressedStuntIds.delete(c.config.id);
            } else if (dist < 1.35) {
              collectItem(c.config.id, true, false);
            }
          }
        }

        if (!drivingCar) {
          for (const h of world.hazards) {
            if ((hazardStunTimers.get(h.config.id) ?? 0) > 0) continue;
            const dx = h.group.position.x - world.player.root.position.x;
            const dy = h.group.position.y - world.player.root.position.y;
            const dz = h.group.position.z - world.player.root.position.z;
            if (Math.hypot(dx, dy, dz) < 1.25) {
              // Koffie-Dash Counter: smash through Loze Beloftes / Lekkages while dashing!
              if (dashTimer > 0) {
                hazardStunTimers.set(h.config.id, 4.5);
                h.group.visible = false;
                score += 50;
                recordHighScore(false);
                persistSavegame(true);
                shakeTrauma = Math.max(shakeTrauma, 0.25);
                gameAudio.playBossHit();
                fx.spawnBurst(h.group.position.x, h.group.position.y + 1.0, h.group.position.z, 0xfbbf24, 22, 6.4, 5.2, 0.95);
                popups.spawn(h.group.position.x, h.group.position.y + 2.0, h.group.position.z, 'ONTKRACHT +50!', '#fde047');
                lastEvent = `Koffie-Dash counter! "${h.config.label}" 4,5s uitgeschakeld (+50 ptn)!`;
                emitSnapshot(true);
                break;
              }
              if (invulnerableTimer > 0) continue;
              health = Math.max(0, health - h.config.damage);
              invulnerableTimer = 1.4;
              combo = 0;
              comboTimer = 0;
              shakeTrauma = Math.max(shakeTrauma, 0.45);
              // Physical knockback bounce away from hazard!
              const len = Math.hypot(dx, dz) || 1;
              knockbackVx = (-dx / len) * 10.5;
              knockbackVz = (-dz / len) * 10.5;
              velocityY = Math.max(velocityY, 5.2);
              isGrounded = false;
              fx.spawnBurst(
                world.player.root.position.x,
                world.player.root.position.y + 1.0,
                world.player.root.position.z,
                0xef4444,
                20,
                6.0,
                4.2,
                0.95
              );
              popups.spawn(
                world.player.root.position.x,
                world.player.root.position.y + 2.1,
                world.player.root.position.z,
                `-${h.config.damage}% GEDULD!`,
                '#f87171'
              );
              const quip = JVB_EXCUSE_GENERATOR[excuseIdx % JVB_EXCUSE_GENERATOR.length];
              excuseIdx += 1;
              lastEvent = `${h.config.label} (-${h.config.damage}% Geduld) — JVB: ${quip}`;
              gameAudio.playHit();
              if (health <= 0) {
                recordHighScore(false);
                clearSavedGame();
                onSnapshotRef.current({
                  health: 0,
                  score,
                  collectedIds: Array.from(collectedSet),
                  nearbyItem: null,
                  latestCollected: null,
                  nearAlvPodium: false,
                  nextGoalLabel: currentGoalLabel,
                  nextGoalDist: currentGoalDist,
                  lastEvent:
                    'Uw geduld met de VvE-beheerder is officieel op! Even diep ademhalen en opnieuw.',
                  phase: 'defeat',
                  elapsedSeconds,
                  contextLost,
                  combo: 0,
                  comboRatio: 0,
                  maxCombo,
                  dashReady: false,
                  dashCooldownRatio: 0,
                  bestScore,
                  bestTimeSeconds,
                  isNewRecord,
                  nearCar: null,
                  drivingCar: null,
                  carMission: null,
                  carMissionWon,
                  endingId: 'slecht',
                  qualityLabel: getQualityLabel(),
                });
              } else {
                persistSavegame(true);
                emitSnapshot(true);
              }
              break;
            }
          }
        }

        // Subtle blink feedback while invulnerable
        world.player.root.visible =
          !drivingCar &&
          (invulnerableTimer <= 0 || Math.floor(invulnerableTimer * 12) % 2 === 0);
      } else {
        if (drivingCar && phaseRef.current !== 'playing') {
          const terminalEvent = lastEvent;
          stopDrivingCar();
          lastEvent = terminalEvent;
          emitSnapshot(true);
        }
        if (drivingCar) gameAudio.updateEngine(0, 0);
        world.player.root.visible = !drivingCar;
      }

      // Street Life: rain puddles/leaks, dynamic scaffolding stages, streetlamps & window-leaning residents
      world.streetLife.update(delta, elapsed, {
        isRaining: moodRef.current === 'regen',
        isEveningOrRain: moodRef.current === 'regen' || moodRef.current === 'schemer',
        progressCount: collectedSet.size,
        isDriving: !!drivingCar,
        playerX: world.player.root.position.x,
        playerZ: world.player.root.position.z,
      });

      // Floating 3D Golden Compass Arrow above player or car when Spookvolmacht mission active
      const activeCarMission = world.carMission.getSnapshot().active;
      const showArrow =
        phaseRef.current === 'playing' &&
        !overlayActiveRef.current &&
        (!drivingCar || activeCarMission);
      world.compassArrow.visible = showArrow;
      if (showArrow) {
        const px = world.player.root.position.x;
        const py = world.player.root.position.y;
        const pz = world.player.root.position.z;
        if (drivingCar && activeCarMission) {
          const ms = world.carMission.getSnapshot();
          currentGoalX = ms.nextProxyX;
          currentGoalZ = ms.nextProxyZ;
        } else {
          computeNextGoal(px, py, pz);
        }
        world.compassArrow.position.set(
          px,
          py + (drivingCar ? 2.4 : 2.65) + Math.sin(elapsed * 4.2) * 0.1,
          pz
        );
        const targetYaw = Math.atan2(currentGoalX - px, currentGoalZ - pz);
        let arrowDiff = targetYaw - world.compassArrow.rotation.y;
        while (arrowDiff > Math.PI) arrowDiff -= Math.PI * 2;
        while (arrowDiff < -Math.PI) arrowDiff += Math.PI * 2;
        world.compassArrow.rotation.y += arrowDiff * Math.min(1, delta * 11);
      }

      if (overlayActiveRef.current && isPointerLocked) {
        document.exitPointerLock?.();
      }

      // Smooth GTA-Style Camera Choreography (Free 360° Mouse Look + Auto-Behind Recovery)
      const preset = cameraPresetRef.current;
      if (drivingCar) {
        const carYaw = drivingCar.group.rotation.y;
        const forwardX = Math.cos(carYaw);
        const forwardZ = -Math.sin(carYaw);
        const speedFactor = Math.min(1, Math.abs(carSpeed) / 15);
        const carCamDist = Math.max(7.2, Math.min(16, cameraDist * 0.85)) + speedFactor * 0.9;

        if (!isPointerLocked && !isDragging) {
          if (manualCamTimer > 0) {
            manualCamTimer = Math.max(0, manualCamTimer - delta);
          } else if (carSpeed >= -0.2) {
            const targetBehindYaw = Math.atan2(-forwardX, -forwardZ);
            let yawDiff = targetBehindYaw - cameraYaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            cameraYaw += yawDiff * Math.min(1, delta * (Math.abs(carSpeed) > 0.5 ? 3.8 : 2.0));
            cameraPitch = THREE.MathUtils.damp(cameraPitch, 0.3, 2.4, delta);
          }
        }

        const horiz = Math.cos(cameraPitch) * carCamDist;
        const vert = Math.sin(cameraPitch) * carCamDist;
        const cx = drivingCar.group.position.x + Math.sin(cameraYaw) * horiz;
        const cz = drivingCar.group.position.z + Math.cos(cameraYaw) * horiz;
        const minCamY = groundHeightAt(cx, cz) + 0.55;
        _camDesiredPos.set(
          cx,
          Math.max(minCamY, drivingCar.group.position.y + 1.35 + vert + speedFactor * 0.25),
          cz
        );
        clipCameraAgainstBuildings(
          drivingCar.group.position.x,
          drivingCar.group.position.y + 1.25,
          drivingCar.group.position.z,
          _camDesiredPos,
          world.surrounding
        );
        _camLookTarget.set(
          drivingCar.group.position.x - Math.sin(cameraYaw) * 2.4,
          drivingCar.group.position.y + 1.25,
          drivingCar.group.position.z - Math.cos(cameraYaw) * 2.4
        );
      } else if (phaseRef.current === 'intro') {
        const orbitAngle = elapsed * 0.16;
        _camDesiredPos.set(Math.sin(orbitAngle) * 23, 12.5, 8 + Math.cos(orbitAngle) * 14);
        _camLookTarget.set(0, 3.6, 3.5);
      } else if (preset === 'roof') {
        _camDesiredPos.set(-16, 19, 14);
        _camLookTarget.set(0, BUILDING_BOUNDS.roofY, 0);
      } else if (preset === 'home') {
        _camDesiredPos.set(-0.5, 4.4, 15.2);
        _camLookTarget.set(0.3, 2.1, 6.4);
      } else if (preset === 'alv') {
        _camDesiredPos.set(ALV_PODIUM_POS[0] + 4.5, 4.5, ALV_PODIUM_POS[2] + 6.5);
        _camLookTarget.set(ALV_PODIUM_POS[0], 1.4, ALV_PODIUM_POS[2]);
      } else {
        const px = world.player.root.position.x;
        const py = world.player.root.position.y;
        const pz = world.player.root.position.z;
        const playerYaw = world.player.root.rotation.y;

        // Free 360° GTA mouse look (drag or pointer lock), smoothly re-centering behind player after idle timeout
        if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
          if (!isPointerLocked && !isDragging) {
            if (manualCamTimer > 0) {
              manualCamTimer = Math.max(0, manualCamTimer - delta);
            } else {
              const fwdInput =
                (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
                (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
                virtualInputRef.current.moveY;
              const sideInput =
                (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
                (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
                virtualInputRef.current.moveX;
              const backingUpOnly = fwdInput < -0.25 && Math.abs(sideInput) < 0.25 && dashTimer <= 0;
              const pureStrafing = Math.abs(sideInput) > 0.25 && fwdInput < 0.25 && dashTimer <= 0;
              if (!backingUpOnly && !pureStrafing) {
                const targetBehindYaw = playerYaw + Math.PI;
                let yawDiff = targetBehindYaw - cameraYaw;
                while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
                while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
                const isActivelyMoving = dashTimer > 0 || Math.hypot(sideInput, fwdInput) > 0.15;
                const alignSpeed = dashTimer > 0 ? 5.2 : isActivelyMoving ? 2.4 : 1.6;
                cameraYaw += yawDiff * Math.min(1, delta * alignSpeed);
                cameraPitch = THREE.MathUtils.damp(cameraPitch, 0.42, 2.2, delta);
              }
            }
          }
        }

        const horiz = Math.cos(cameraPitch) * cameraDist;
        const vert = Math.sin(cameraPitch) * cameraDist;
        const cx = px + Math.sin(cameraYaw) * horiz;
        const cz = pz + Math.cos(cameraYaw) * horiz;
        const minCamY = groundHeightAt(cx, cz) + 0.55;
        _camDesiredPos.set(
          cx,
          Math.max(minCamY, py + 1.85 + vert),
          cz
        );
        clipCameraAgainstBuildings(px, py + 1.45, pz, _camDesiredPos, world.surrounding);
        // Look ahead along camera direction so tilting up/around shows the street, balconies & roof cleanly
        const pitchLookBoost = cameraPitch < 0 ? -cameraPitch * 3.8 : 0;
        _camLookTarget.set(
          px - Math.sin(cameraYaw) * 1.4,
          py + 1.55 + pitchLookBoost,
          pz - Math.cos(cameraYaw) * 1.4
        );
      }

      const camMoveRatio = drivingCar
        ? Math.min(1, actualCarSpeed / 14)
        : Math.min(1.2, Math.hypot(playerVx, playerVz) / 6.4);
      const camDamp = drivingCar ? 6.5 : 7.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesiredPos.x, camDamp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesiredPos.y, camDamp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesiredPos.z, camDamp, delta);
      world.sunSprite.position.set(camera.position.x + 2100, 3000, camera.position.z - 4500);

      // Subtle grounded handheld breathing & stride micro-sway during active play
      if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
        const swayAmp = drivingCar ? 0.014 * camMoveRatio : 0.008 + 0.016 * camMoveRatio;
        camera.position.y += Math.sin(elapsed * (drivingCar ? 9.5 : 2.1 + camMoveRatio * 5.2)) * swayAmp;
      }

      const sprintFovBoost =
        !drivingCar &&
        (keys['ShiftLeft'] || keys['ShiftRight'] || virtualInputRef.current.sprint) &&
        Math.hypot(playerVx, playerVz) > 7.2
          ? 3
          : 0;
      const baseFov = drivingCar
        ? 58 + Math.min(1, actualCarSpeed / 15) * 5
        : dashTimer > 0
        ? 60
        : cinematicModeRef.current && phaseRef.current === 'playing'
        ? 46 + sprintFovBoost
        : 52 + sprintFovBoost;
      const portraitBoost =
        camera.aspect < 1 ? Math.min(18, (1 - camera.aspect) * 28) : 0;
      const targetFov = baseFov + portraitBoost;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, drivingCar ? 4 : 10, delta);
        camera.updateProjectionMatrix();
      }
      if (shakeTrauma > 0.005) {
        const mag = shakeTrauma * shakeTrauma * 0.42;
        camera.position.x += (Math.random() - 0.5) * 2 * mag;
        camera.position.y += (Math.random() - 0.5) * 2 * mag;
        shakeTrauma = Math.max(0, shakeTrauma - delta * 1.9);
      } else {
        shakeTrauma = 0;
      }

      camera.lookAt(_camLookTarget);
      camera.updateMatrixWorld();
      _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
      fx.update(delta);

      // Throttled shadow map updates (~15 Hz during active play, ~4 Hz in intro orbit)
      if (renderer.shadowMap.enabled) {
        shadowRefreshTimer += delta;
        const interval = phaseRef.current === 'playing' && !overlayActiveRef.current ? 0.066 : 0.25;
        if (shadowDirty || shadowRefreshTimer >= interval) {
          renderer.shadowMap.needsUpdate = true;
          shadowRefreshTimer = 0;
          shadowDirty = false;
        }
      }

      if (composer) composer.render(delta);
      else renderer.render(scene, camera);
      if (!didSignalReadyRef.current) {
        didSignalReadyRef.current = true;
        onReadyRef.current?.();
      }

      // Update projected crisp 2D comic speech bubbles & floating score popups (zero GC!)
      const vw = cachedViewportW;
      const vh = cachedViewportH;
      popups.update(delta, camera, vw, vh);
      // Project player torso once per frame so speech bubbles can dodge the player too
      _npcHeadPos.set(
        world.player.root.position.x,
        world.player.root.position.y + 1.35,
        world.player.root.position.z
      );
      _projPos.copy(_npcHeadPos).project(camera);
      const playerOnScreen = _projPos.z >= -1 && _projPos.z <= 1;
      const playerSx = (_projPos.x * 0.5 + 0.5) * vw;
      const playerSy = (-_projPos.y * 0.5 + 0.5) * vh;

      const placeSpeechBubble = (
        b: {
          root: HTMLDivElement;
          tail: HTMLDivElement;
          cachedHalfW: number;
          cachedH: number;
        },
        headSx: number,
        headSy: number,
        avoidPlayer: boolean
      ) => {
        const halfBubbleW = Math.min(vw * 0.48, b.cachedHalfW || 120);
        const bubbleH = b.cachedH || 74;
        const hudTop = vh < 500 ? 78 : 114;
        const topSafe = hudTop + bubbleH;
        const bottomSafe = vh - 96;
        const rawTargetY = headSy - 16;

        let tx = THREE.MathUtils.clamp(
          headSx,
          halfBubbleW,
          Math.max(halfBubbleW, vw - halfBubbleW)
        );
        let ty = Math.min(rawTargetY, Math.max(topSafe, bottomSafe));
        let offsetSide = rawTargetY < topSafe;

        // If centered above the speaker still sits over the player character, move sideways
        if (!offsetSide && avoidPlayer && playerOnScreen) {
          const bTop = ty - bubbleH;
          const bBot = ty;
          const overlapsPlayerX = Math.abs(tx - playerSx) < halfBubbleW + 26;
          const overlapsPlayerY = bBot > playerSy - 52 && bTop < playerSy + 48;
          if (overlapsPlayerX && overlapsPlayerY) {
            offsetSide = true;
          }
        }

        if (offsetSide) {
          const clearX = vh < 500 ? 34 : 46;
          const minX = halfBubbleW + 6;
          const maxX = Math.max(minX, vw - halfBubbleW - 6);
          const rightCenter = headSx + clearX + halfBubbleW;
          const leftCenter = headSx - clearX - halfBubbleW;
          const canRight = rightCenter <= maxX;
          const canLeft = leftCenter >= minX;

          if (canRight && canLeft) {
            // Prefer the side opposite the player avatar (or side with more room)
            const preferRight =
              avoidPlayer && playerOnScreen ? playerSx < headSx : headSx <= vw * 0.5;
            tx = preferRight ? rightCenter : leftCenter;
          } else if (canRight) {
            tx = rightCenter;
          } else if (canLeft) {
            tx = leftCenter;
          } else {
            tx = headSx <= vw * 0.5 ? maxX : minX;
          }

          ty = THREE.MathUtils.clamp(
            headSy + bubbleH * 0.65,
            topSafe,
            Math.max(topSafe, bottomSafe)
          );
          if (b.tail.style.display !== 'none') b.tail.style.display = 'none';
        } else if (b.tail.style.display !== 'block') {
          b.tail.style.display = 'block';
        }

        b.root.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) translate(-50%, -100%)`;
      };

      const hideBubble = (b: BubbleEntry) => {
        if (b.shown) {
          b.root.style.display = 'none';
          b.shown = false;
        }
      };

      const projectBubbleAt = (
        b: BubbleEntry,
        anchor: THREE.Vector3,
        fallbackWidth: number,
        quote?: string
      ) => {
        _cullSphere.set(anchor, 1.5);
        if (!_frustum.intersectsSphere(_cullSphere)) {
          hideBubble(b);
          return;
        }
        if (quote !== undefined) {
          const nextText = `“${quote}”`;
          if (b.lastText !== nextText) {
            b.text.textContent = nextText;
            b.lastText = nextText;
            b.cachedHalfW = 0;
          }
        }
        _projPos.copy(anchor).project(camera);
        if (_projPos.z > 1 || _projPos.z < -1) {
          hideBubble(b);
          return;
        }
        const headSx = (_projPos.x * 0.5 + 0.5) * vw;
        const headSy = (-_projPos.y * 0.5 + 0.5) * vh;
        if (headSy < -80 || headSy > vh + 80) {
          hideBubble(b);
          return;
        }
        if (!b.shown) {
          b.root.style.display = 'block';
          b.shown = true;
        }
        if (b.cachedHalfW === 0) {
          b.cachedHalfW = (b.root.offsetWidth || fallbackWidth) * 0.5 + 8;
          b.cachedH = (b.root.offsetHeight || 68) + 8;
        }
        placeSpeechBubble(b, headSx, headSy, true);
      };

      world.npcs.forEach((npc) => {
        const b = bubbleEls.get(npc.config.id);
        if (!b) return;
        if (!npc.group.visible || !npc.activeQuote) {
          hideBubble(b);
          return;
        }
        _npcHeadPos.set(
          npc.group.position.x,
          npc.group.position.y + npc.config.headHeight * npc.popupScale,
          npc.group.position.z
        );
        projectBubbleAt(b, _npcHeadPos, 230);
      });

      world.streetLife.windowResidents.forEach((res) => {
        const b = bubbleEls.get(res.id);
        if (!b) return;
        if (!res.activeQuote) {
          hideBubble(b);
          return;
        }
        projectBubbleAt(b, res.worldAnchor, 220, res.activeQuote);
      });

      emitSnapshot(false);

      if (pausedRef.current && didSignalReadyRef.current) {
        loopActive = false;
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    resumeLoopRef.current = () => {
      if (disposed || pausedRef.current || loopActive) return;
      clock.reset();
      loopActive = true;
      frameId = requestAnimationFrame(tick);
    };

    emitSnapshot(true);
    tick();

    return () => {
      disposed = true;
      clock.dispose();
      resumeLoopRef.current = null;
      gameAudio.stopEngine();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllHeldInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      onGtaLockChangeRef.current?.(false);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      popups.dispose();
      fx.dispose();
      rain.dispose();
      if (bubbleLayer) {
        bubbleLayer.replaceChildren();
      }
      syncCanvasSizeRef.current = null;
      applyQualityRef.current = null;
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
      setPostProcessing(false);
      graphics.dispose();
      world.disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [actionQueueRef, virtualInputRef]);

  return (
    <div className="absolute inset-0 h-full w-full overflow-hidden">
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
      />
      <div ref={bubbleLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  );
};

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gameAudio } from './audio';
import { JVB_EXCUSE_GENERATOR } from '../data/bingoData';
import { createFloatingPopups, createParticleSystem, createRainSystem } from './fx';
import {
  ALV_PODIUM_POS,
  BUILDING_BOUNDS,
  STAIR_RAMP,
  WORLD_LIMITS,
  WorldItemConfig,
} from './gameData';
import { buildLucellestraatWorld, groundHeightAt } from './worldBuilder';

export type CameraPreset = 'chase' | 'roof' | 'home' | 'alv';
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
      bestScore: typeof p.bestScore === 'number' && Number.isFinite(p.bestScore) ? p.bestScore : 0,
      bestTimeSeconds:
        typeof p.bestTimeSeconds === 'number' && Number.isFinite(p.bestTimeSeconds)
          ? p.bestTimeSeconds
          : null,
    };
  } catch {
    return { bestScore: 0, bestTimeSeconds: null };
  }
}

function saveRecords(records: GameRecords): void {
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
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
    fogDensity: 0.0085,
    hemiSky: 0xcce6ff,
    hemiGround: 0x8a7d6d,
    hemiIntensity: 1.15,
    keyColor: 0xfff6e3,
    keyIntensity: 2.45,
    rimColor: 0x93c5fd,
    rimIntensity: 0.75,
    exposure: 1.08,
  },
  schemer: {
    sky: 0x3b355c,
    fog: 0x8b6258,
    fogDensity: 0.0115,
    hemiSky: 0xfdba74,
    hemiGround: 0x312e47,
    hemiIntensity: 0.85,
    keyColor: 0xffa857,
    keyIntensity: 2.15,
    rimColor: 0x818cf8,
    rimIntensity: 1.05,
    exposure: 1.02,
  },
  regen: {
    sky: 0x4b5f73,
    fog: 0x6b7f91,
    fogDensity: 0.0155,
    hemiSky: 0xaec3d6,
    hemiGround: 0x475569,
    hemiIntensity: 0.92,
    keyColor: 0xdbeafe,
    keyIntensity: 1.35,
    rimColor: 0x94a3b8,
    rimIntensity: 0.85,
    exposure: 0.98,
  },
};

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
  phase: 'intro' | 'playing' | 'victory' | 'defeat';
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
}

export interface VirtualInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
}

export const STUNT_ITEM_IDS = new Set([
  'actie-deurdranger',
  'actie-berging',
  'story-meeuwen-2022',
  'story-hageman-2019',
  'stunt-standleiding-baksteen',
  'stunt-gordijnrail-23-1',
  'stunt-pet-en-website',
]);

export interface CompleteStuntPayload {
  id: string;
  bonusPoints: number;
  token: number;
}

export interface BossResultPayload {
  outcome: 'victory' | 'defeat';
  bonusPoints: number;
  practice: boolean;
  token: number;
}

interface GameCanvasProps {
  phase: 'intro' | 'playing' | 'victory' | 'defeat';
  cameraPreset: CameraPreset;
  mood?: GameMood;
  resetToken: number;
  summonNpcToken?: number;
  overlayActive?: boolean;
  completeStuntItem?: CompleteStuntPayload | null;
  bossResult?: BossResultPayload | null;
  onTriggerStunt?: (itemId: string) => void;
  onTriggerBoss?: (practice: boolean) => void;
  virtualInputRef: React.MutableRefObject<VirtualInputState>;
  actionQueueRef: React.MutableRefObject<{ jump: boolean; interact: boolean; dash?: boolean }>;
  onSnapshot: (snapshot: GameHudSnapshot) => void;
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

export const GameCanvas: React.FC<GameCanvasProps> = ({
  phase,
  cameraPreset,
  mood = 'zon',
  resetToken,
  summonNpcToken = 0,
  overlayActive = false,
  completeStuntItem = null,
  bossResult = null,
  onTriggerStunt,
  onTriggerBoss,
  virtualInputRef,
  actionQueueRef,
  onSnapshot,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bubbleLayerRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef(phase);
  const cameraPresetRef = useRef(cameraPreset);
  const moodRef = useRef<GameMood>(mood);
  const overlayActiveRef = useRef(overlayActive);
  const onSnapshotRef = useRef(onSnapshot);
  const onTriggerStuntRef = useRef(onTriggerStunt);
  const onTriggerBossRef = useRef(onTriggerBoss);

  phaseRef.current = phase;
  cameraPresetRef.current = cameraPreset;
  moodRef.current = mood;
  overlayActiveRef.current = overlayActive;
  onSnapshotRef.current = onSnapshot;
  onTriggerStuntRef.current = onTriggerStunt;
  onTriggerBossRef.current = onTriggerBoss;

  const resetHandlerRef = useRef<(() => void) | null>(null);
  const summonHandlerRef = useRef<(() => void) | null>(null);
  const completeStuntHandlerRef = useRef<((id: string, bonus: number) => void) | null>(null);
  const bossResultHandlerRef = useRef<((res: BossResultPayload) => void) | null>(null);
  const lastStuntTokenRef = useRef(0);
  const lastBossTokenRef = useRef(0);

  useEffect(() => {
    if (resetToken > 0 && resetHandlerRef.current) {
      resetHandlerRef.current();
    }
  }, [resetToken]);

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

    // 2. Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(renderer.domElement);

    // 3. Scene, sunny Amsterdam blue sky horizon fog, and studio PMREM environment
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x7bb2e8);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0xc4ddf4, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      52,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      140
    );
    camera.position.set(-16, 11.5, 20);

    // 4. Sunny Amsterdam Daylight 3-Point Rig
    const hemiLight = new THREE.HemisphereLight(0xcce6ff, 0x8a7d6d, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e3, 2.45);
    keyLight.position.set(18, 28, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // 5. Build Lucellestraat World + FX Systems
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const world = buildLucellestraatWorld(scene, maxAniso);
    const fx = createParticleSystem(scene, 180);
    const rain = createRainSystem(scene, 400);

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
    const popups = createFloatingPopups(bubbleLayer, 14);
    const bubbleEls = new Map<string, { root: HTMLDivElement; text: HTMLSpanElement }>();
    if (bubbleLayer) {
      bubbleLayer.innerHTML = '';
      world.npcs.forEach((npc) => {
        const el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.display = 'none';
        el.style.maxWidth = '230px';
        el.style.border = `2.5px solid ${npc.config.popup ? '#991b1b' : '#111827'}`;
        el.style.backgroundColor = npc.config.kind === 'beheerder' ? '#fef2f2' : npc.config.kind === 'spook' ? '#f0fdfa' : '#fffdf5';
        el.style.color = '#111827';
        el.style.borderRadius = '10px';
        el.style.padding = '5px 8px';
        el.style.boxShadow = '3px 3px 0px #000000';
        el.style.pointerEvents = 'none';
        el.style.willChange = 'transform';

        const nameBadge = document.createElement('div');
        nameBadge.textContent = `${npc.config.name} · ${npc.config.role}`;
        nameBadge.style.fontSize = '9px';
        nameBadge.style.fontWeight = '800';
        nameBadge.style.textTransform = 'uppercase';
        nameBadge.style.letterSpacing = '0.04em';
        nameBadge.style.color = npc.config.badgeColor;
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
        tail.style.backgroundColor = el.style.backgroundColor;
        tail.style.borderRight = `2.5px solid ${npc.config.popup ? '#991b1b' : '#111827'}`;
        tail.style.borderBottom = `2.5px solid ${npc.config.popup ? '#991b1b' : '#111827'}`;
        tail.style.transform = 'translateX(-50%) rotate(45deg)';

        el.appendChild(nameBadge);
        el.appendChild(textSpan);
        el.appendChild(tail);
        bubbleLayer.appendChild(el);
        bubbleEls.set(npc.config.id, { root: el, text: textSpan });
      });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. Mutable Game State inside loop (decoupled from React re-renders)
    const keys: Record<string, boolean> = {};
    let cameraYaw = 0.35;
    let cameraPitch = 0.42;
    let cameraDist = 10.5;
    let isDragging = false;
    let dragMoved = false;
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
    let stuntCooldown = 0;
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
    let summonToggle = 0;
    let currentGoalLabel = 'Dakinspectie starten';
    let currentGoalDist = 0;
    let currentGoalX = -6;
    let currentGoalZ = 0;

    const computeNextGoal = (px: number, py: number, pz: number) => {
      // 1. Nearest uncollected roof inspection defect
      let bestRoof: (typeof world.collectibles)[number] | null = null;
      let bestRoofDist = Infinity;
      for (const c of world.collectibles) {
        if (c.collected || c.config.category !== 'dakinspectie') continue;
        const d = Math.hypot(c.group.position.x - px, c.group.position.z - pz);
        if (d < bestRoofDist) {
          bestRoofDist = d;
          bestRoof = c;
        }
      }
      if (bestRoof) {
        currentGoalX = bestRoof.group.position.x;
        currentGoalZ = bestRoof.group.position.z;
        currentGoalLabel = bestRoof.config.title;
        currentGoalDist = Math.round(bestRoofDist);
        return;
      }

      // 2. If all roof items done and player is still on roof, guide to east stair ramp!
      if (py > 2.4) {
        const rampX = (STAIR_RAMP.minX + STAIR_RAMP.maxX) * 0.5;
        const rampZ = STAIR_RAMP.endZ + 0.6;
        currentGoalX = rampX;
        currentGoalZ = rampZ;
        currentGoalLabel = 'Oosttrap naar straat';
        currentGoalDist = Math.round(Math.hypot(rampX - px, rampZ - pz));
        return;
      }

      // 3. Nearest uncollected 5:126 BW proof item
      let bestProof: (typeof world.collectibles)[number] | null = null;
      let bestProofDist = Infinity;
      for (const c of world.collectibles) {
        if (c.collected || c.config.category !== 'bewijs') continue;
        const d = Math.hypot(c.group.position.x - px, c.group.position.z - pz);
        if (d < bestProofDist) {
          bestProofDist = d;
          bestProof = c;
        }
      }
      if (bestProof) {
        currentGoalX = bestProof.group.position.x;
        currentGoalZ = bestProof.group.position.z;
        currentGoalLabel = bestProof.config.title;
        currentGoalDist = Math.round(bestProofDist);
        return;
      }

      // 4. All core pieces collected -> ALV Boss Battle!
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
        b.text.textContent = `“${q}”`;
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
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const angle = world.player.root.rotation.y + (Math.random() - 0.5) * 1.1 + attempt * 0.5;
        const dist = 3.2 + (attempt % 2) * 0.7;
        let candX = px + Math.sin(angle) * dist;
        let candZ = pz + Math.cos(angle) * dist;

        if (onRoof) {
          candX = THREE.MathUtils.clamp(candX, BUILDING_BOUNDS.minX + 1.8, BUILDING_BOUNDS.maxX - 1.8);
          candZ = THREE.MathUtils.clamp(candZ, BUILDING_BOUNDS.minZ + 1.6, BUILDING_BOUNDS.maxZ - 1.6);
        } else {
          candX = THREE.MathUtils.clamp(candX, WORLD_LIMITS.minX + 2.2, Math.min(WORLD_LIMITS.maxX - 2.2, STAIR_RAMP.minX - 1.1));
          candZ = THREE.MathUtils.clamp(candZ, BUILDING_BOUNDS.maxZ + 2.0, WORLD_LIMITS.maxZ - 2.0);
        }

        const nearRamp =
          candX >= STAIR_RAMP.minX - 0.8 &&
          candX <= STAIR_RAMP.maxX + 0.8 &&
          candZ >= STAIR_RAMP.endZ - 0.8 &&
          candZ <= STAIR_RAMP.startZ + 0.8;
        if (!nearRamp) {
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

    const emitSnapshot = (force = false) => {
      const now = performance.now();
      if (!force && now - lastSnapshotTime < 120) return;
      lastSnapshotTime = now;

      const px = world.player.root.position.x;
      const py = world.player.root.position.y;
      const pz = world.player.root.position.z;

      computeNextGoal(px, py, pz);

      let nearbyItem: WorldItemConfig | null = null;
      let bestDist = 2.65;
      for (const c of world.collectibles) {
        if (c.collected) continue;
        const dx = c.group.position.x - px;
        const dy = c.group.position.y - py;
        const dz = c.group.position.z - pz;
        const d = Math.hypot(dx, dy, dz);
        if (d < bestDist) {
          bestDist = d;
          nearbyItem = c.config;
        }
      }

      const distPodium = Math.hypot(
        ALV_PODIUM_POS[0] - px,
        ALV_PODIUM_POS[1] - py,
        ALV_PODIUM_POS[2] + 1.4 - pz
      );

      onSnapshotRef.current({
        health,
        score,
        collectedIds: Array.from(collectedSet),
        nearbyItem,
        latestCollected,
        nearAlvPodium: distPodium < 3.1,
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

    const triggerDash = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current) return;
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

      emitSnapshot(true);
    };

    const collectItem = (itemId: string, allowStunt = true, manual = false) => {
      const target = world.collectibles.find((c) => c.config.id === itemId && !c.collected);
      if (!target) return;

      if (allowStunt && STUNT_ITEM_IDS.has(itemId) && onTriggerStuntRef.current) {
        if (!manual && suppressedStuntIds.has(itemId)) return;
        if ((manual || stuntCooldown <= 0) && !overlayActiveRef.current) {
          stuntCooldown = 0.8;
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

    bossResultHandlerRef.current = (res: BossResultPayload) => {
      if (res.practice) {
        score += res.bonusPoints;
        lastEvent =
          res.outcome === 'victory'
            ? `Oefengevecht gewonnen! (+${res.bonusPoints} ptn) Verzamel nu alle stukken voor de echte ALV!`
            : 'Bolsenbroek won het oefengevecht. Probeer het later nog eens!';
        emitSnapshot(true);
        return;
      }
      if (res.outcome === 'victory') {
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
          'Quorum-bluff ontmaskerd! Bolsenbroek & Soomers mogen net als in 2019 een echte Tweede ALV uitschrijven.';
        onSnapshotRef.current({
          health,
          score,
          collectedIds: Array.from(collectedSet),
          nearbyItem: null,
          latestCollected: null,
          nearAlvPodium: true,
          nextGoalLabel: 'Tweede ALV afgedwongen!',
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
        });
      } else {
        health = 0;
        recordHighScore(false);
        onSnapshotRef.current({
          health: 0,
          score,
          collectedIds: Array.from(collectedSet),
          nearbyItem: null,
          latestCollected: null,
          nearAlvPodium: true,
          nextGoalLabel: 'ALV-Eindbaas!',
          nextGoalDist: 0,
          lastEvent: 'Weggestempeld op de ALV! Even opnieuw moed verzamelen.',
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
        });
      }
    };

    const tryInteract = () => {
      if (phaseRef.current !== 'playing' || overlayActiveRef.current) return;
      const px = world.player.root.position.x;
      const py = world.player.root.position.y;
      const pz = world.player.root.position.z;

      let closestId: string | null = null;
      let closestDist = 2.7;
      for (const c of world.collectibles) {
        if (c.collected) continue;
        const d = Math.hypot(
          c.group.position.x - px,
          c.group.position.y - py,
          c.group.position.z - pz
        );
        if (d < closestDist) {
          closestDist = d;
          closestId = c.config.id;
        }
      }

      if (closestId) {
        collectItem(closestId, true, true);
        return;
      }

      // Check ALV podium confrontation
      const distPodium = Math.hypot(
        ALV_PODIUM_POS[0] - px,
        ALV_PODIUM_POS[1] - py,
        ALV_PODIUM_POS[2] + 1.4 - pz
      );
      if (distPodium < 3.3) {
        const proofCount = world.collectibles.filter(
          (c) => c.config.category === 'bewijs' && c.collected
        ).length;
        const roofCount = world.collectibles.filter(
          (c) => c.config.category === 'dakinspectie' && c.collected
        ).length;

        if (proofCount >= 4 && roofCount >= 5) {
          if (onTriggerBossRef.current) {
            onTriggerBossRef.current(false);
          } else {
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
                'Quorum-bluff ontmaskerd! Bolsenbroek & Soomers mogen net als in 2019 een echte Tweede ALV uitschrijven.',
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
            });
          }
        } else {
          lastEvent = `Nog ${roofCount}/5 dakgebreken en ${proofCount}/4 5:126 BW-stukken! (Of klik "Oefen ALV-Baas" voor een directe confrontatie!)`;
          gameAudio.playHit();
          emitSnapshot(true);
        }
      }
    };

    resetHandlerRef.current = () => {
      health = 100;
      score = 0;
      elapsedSeconds = 0;
      invulnerableTimer = 0;
      stuntCooldown = 0;
      suppressedStuntIds.clear();
      velocityY = 0;
      knockbackVx = 0;
      knockbackVz = 0;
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
      lastEvent =
        'Nieuwe ronde! Volg de gouden pijl boven je hoofd. Druk F voor Koffie-Dash!';
      emitSnapshot(true);
    };

    // 7. Input Listeners
    const onKeyDown = (e: KeyboardEvent) => {
      if (overlayActiveRef.current) return;
      keys[e.code] = true;
      if (e.code === 'Space' && phaseRef.current === 'playing') {
        e.preventDefault();
        jumpBufferTimer = 0.14;
      }
      if (e.code === 'KeyF' && phaseRef.current === 'playing') {
        e.preventDefault();
        triggerDash();
      }
      if ((e.code === 'KeyE' || e.code === 'Enter') && phaseRef.current === 'playing') {
        tryInteract();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragMoved = false;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        dragMoved = true;
      }
      cameraYaw -= dx * 0.0065;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.005, 0.14, 1.15);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragMoved && phaseRef.current === 'playing' && !overlayActiveRef.current) {
        // Click raycast to collect nearby item or poke NPC
        const rect = renderer.domElement.getBoundingClientRect();
        _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_mouseNdc, camera);
        const hits = raycaster.intersectObjects(world.clickables, false);
        if (hits.length > 0) {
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
      cameraDist = THREE.MathUtils.clamp(cameraDist + e.deltaY * 0.008, 6, 22);
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      emitSnapshot(true);
    };

    const onContextRestored = () => {
      contextLost = false;
      emitSnapshot(true);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // 8. Main Clock Loop with Software-WebGL afterDraw Pacing
    const clock = new THREE.Clock();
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

    function tick() {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Smooth Weather / Mood Lighting Transition (Zon / Schemer / Regen)
      const activeMood = MOOD_PRESETS[moodRef.current];
      const lerpAmt = Math.min(1, delta * 3.2);
      targetSkyColor.setHex(activeMood.sky);
      targetFogColor.setHex(activeMood.fog);
      targetHemiSky.setHex(activeMood.hemiSky);
      targetHemiGround.setHex(activeMood.hemiGround);
      targetKeyColor.setHex(activeMood.keyColor);
      targetRimColor.setHex(activeMood.rimColor);
      skyColor.lerp(targetSkyColor, lerpAmt);
      fogObj.color.lerp(targetFogColor, lerpAmt);
      fogObj.density = THREE.MathUtils.lerp(fogObj.density, activeMood.fogDensity, lerpAmt);
      hemiLight.color.lerp(targetHemiSky, lerpAmt);
      hemiLight.groundColor.lerp(targetHemiGround, lerpAmt);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, activeMood.hemiIntensity, lerpAmt);
      keyLight.color.lerp(targetKeyColor, lerpAmt);
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, activeMood.keyIntensity, lerpAmt);
      rimLight.color.lerp(targetRimColor, lerpAmt);
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, activeMood.rimIntensity, lerpAmt);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        renderer.toneMappingExposure,
        activeMood.exposure,
        lerpAmt
      );
      rain.setVisible(moodRef.current === 'regen');
      rain.update(delta, world.player.root.position.x, world.player.root.position.z);

      // Virtual touch triggers
      if (actionQueueRef.current.jump) {
        actionQueueRef.current.jump = false;
        jumpBufferTimer = 0.14;
      }
      if (actionQueueRef.current.dash) {
        actionQueueRef.current.dash = false;
        triggerDash();
      }
      if (actionQueueRef.current.interact) {
        actionQueueRef.current.interact = false;
        tryInteract();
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

      // Update hazards patrol & player collision
      world.hazards.forEach((h) => {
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
          npc.walkCycle += delta * 7.2;
          const swing = Math.sin(npc.walkCycle) * 0.55;
          npc.leftLeg.rotation.x = swing;
          npc.rightLeg.rotation.x = -swing;
          npc.leftArm.rotation.x = -swing * 0.45;
          npc.rightArm.rotation.x = swing * 0.45;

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

      // Player Movement & Physics when playing (paused while a stunt/boss modal is open)
      if (phaseRef.current === 'playing' && !overlayActiveRef.current) {
        elapsedSeconds += delta;
        if (invulnerableTimer > 0) invulnerableTimer = Math.max(0, invulnerableTimer - delta);
        if (stuntCooldown > 0) stuntCooldown = Math.max(0, stuntCooldown - delta);
        if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - delta);
        if (dashTimer > 0) dashTimer = Math.max(0, dashTimer - delta);
        if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - delta);
        if (comboTimer > 0) {
          comboTimer = Math.max(0, comboTimer - delta);
          if (comboTimer <= 0) combo = 0;
        }

        if (isGrounded) {
          coyoteTimer = 0.13;
        } else if (coyoteTimer > 0) {
          coyoteTimer = Math.max(0, coyoteTimer - delta);
        }

        if (jumpBufferTimer > 0 && coyoteTimer > 0) {
          velocityY = 9.6;
          isGrounded = false;
          coyoteTimer = 0;
          jumpBufferTimer = 0;
          gameAudio.playJump();
          fx.spawnBurst(
            world.player.root.position.x,
            world.player.root.position.y + 0.08,
            world.player.root.position.z,
            0xe5e7eb,
            6,
            2.2,
            1.4,
            0.65
          );
        }

        const inputFwd =
          (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
          (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
          virtualInputRef.current.moveY;
        const inputSide =
          (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
          (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
          virtualInputRef.current.moveX;

        const isSprinting = keys['ShiftLeft'] || keys['ShiftRight'] || virtualInputRef.current.sprint;
        const speed = isSprinting ? 9.4 : 6.4;

        _forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
        _right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));

        _moveDir.set(0, 0, 0);
        _moveDir.addScaledVector(_forward, inputFwd);
        _moveDir.addScaledVector(_right, inputSide);

        // Combine voluntary movement + hazard knockback + Coffee Dash burst
        let vx = knockbackVx;
        let vz = knockbackVz;
        const isMoving = _moveDir.lengthSq() > 0.01;
        if (dashTimer > 0) {
          vx += dashDirX * 16.2;
          vz += dashDirZ * 16.2;
        } else if (isMoving) {
          _moveDir.normalize();
          vx += _moveDir.x * speed;
          vz += _moveDir.z * speed;
        }

        if (Math.abs(vx) > 0.01 || Math.abs(vz) > 0.01) {
          const prevX = world.player.root.position.x;
          const prevZ = world.player.root.position.z;
          const currentY = world.player.root.position.y;

          const nextX = THREE.MathUtils.clamp(
            prevX + vx * delta,
            WORLD_LIMITS.minX,
            WORLD_LIMITS.maxX
          );
          const nextZ = THREE.MathUtils.clamp(
            prevZ + vz * delta,
            WORLD_LIMITS.minZ,
            WORLD_LIMITS.maxZ
          );

          // Prevent courtyard player from walking into solid building walls (if below roof height)
          const insideFootprint =
            nextX > BUILDING_BOUNDS.minX - 0.45 &&
            nextX < BUILDING_BOUNDS.maxX + 0.45 &&
            nextZ > BUILDING_BOUNDS.minZ - 0.45 &&
            nextZ < BUILDING_BOUNDS.maxZ + 0.45;

          const targetGround = groundHeightAt(nextX, nextZ);

          if (!(insideFootprint && currentY < BUILDING_BOUNDS.roofY - 0.7 && targetGround >= BUILDING_BOUNDS.roofY)) {
            // Also disallow walking into high ramp drop from courtyard side
            if (targetGround - currentY <= 1.2) {
              world.player.root.position.x = nextX;
              world.player.root.position.z = nextZ;
            }
          }
        }

        // Damp knockback smoothly
        knockbackVx = THREE.MathUtils.damp(knockbackVx, 0, 7.5, delta);
        knockbackVz = THREE.MathUtils.damp(knockbackVz, 0, 7.5, delta);

        if (isMoving || dashTimer > 0) {
          // Smooth character facing
          const faceX = dashTimer > 0 ? dashDirX : _moveDir.x;
          const faceZ = dashTimer > 0 ? dashDirZ : _moveDir.z;
          const targetAngle = Math.atan2(faceX, faceZ);
          let diff = targetAngle - world.player.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          world.player.root.rotation.y += diff * Math.min(1, delta * 12);

          // Limb gait animation
          walkCycle += delta * (dashTimer > 0 ? 18 : isSprinting ? 13 : 9.5);
          const swing = Math.sin(walkCycle) * 0.65;
          world.player.leftLeg.rotation.x = swing;
          world.player.rightLeg.rotation.x = -swing;
          world.player.leftArm.rotation.x = -swing * 0.5;
          world.player.rightArm.rotation.x = swing * 0.65;
        } else {
          // Relax limbs smoothly
          world.player.leftLeg.rotation.x = THREE.MathUtils.damp(world.player.leftLeg.rotation.x, 0, 10, delta);
          world.player.rightLeg.rotation.x = THREE.MathUtils.damp(world.player.rightLeg.rotation.x, 0, 10, delta);
          world.player.leftArm.rotation.x = THREE.MathUtils.damp(world.player.leftArm.rotation.x, 0, 10, delta);
          world.player.rightArm.rotation.x = THREE.MathUtils.damp(world.player.rightArm.rotation.x, 0, 10, delta);
        }

        // Dramatic wobble while recovering from a hazard bump
        if (invulnerableTimer > 0.7) {
          world.player.root.rotation.z = Math.sin(elapsed * 38) * 0.22;
        } else {
          world.player.root.rotation.z = THREE.MathUtils.damp(world.player.root.rotation.z, 0, 10, delta);
        }

        // Vertical gravity & groundHeightAt clamping + landing juice
        const floorY = groundHeightAt(world.player.root.position.x, world.player.root.position.z);
        velocityY -= 24 * delta;
        world.player.root.position.y += velocityY * delta;
        if (world.player.root.position.y <= floorY) {
          const impactVy = Math.abs(velocityY);
          world.player.root.position.y = floorY;
          velocityY = 0;
          isGrounded = true;
          if (!wasGrounded && impactVy > 4.5) {
            fx.spawnBurst(
              world.player.root.position.x,
              floorY + 0.08,
              world.player.root.position.z,
              0xd6d3d1,
              impactVy > 9 ? 12 : 6,
              3.0,
              1.6,
              0.7
            );
            if (impactVy > 11) {
              shakeTrauma = Math.max(shakeTrauma, 0.22);
            }
          }
        } else {
          isGrounded = false;
        }
        wasGrounded = isGrounded;

        // Auto-collect on close touch (stunt items won't auto-reopen until player steps > 2.3m away!)
        for (const c of world.collectibles) {
          if (c.collected) continue;
          const dist = c.group.position.distanceTo(world.player.root.position);
          if (dist > 2.3 && suppressedStuntIds.has(c.config.id)) {
            suppressedStuntIds.delete(c.config.id);
          } else if (dist < 1.35) {
            collectItem(c.config.id, true, false);
          }
        }

        if (invulnerableTimer <= 0) {
          for (const h of world.hazards) {
            const dx = h.group.position.x - world.player.root.position.x;
            const dy = h.group.position.y - world.player.root.position.y;
            const dz = h.group.position.z - world.player.root.position.z;
            if (Math.hypot(dx, dy, dz) < 1.15) {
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
                });
              } else {
                emitSnapshot(true);
              }
              break;
            }
          }
        }

        // Subtle blink feedback while invulnerable
        world.player.root.visible =
          invulnerableTimer <= 0 || Math.floor(invulnerableTimer * 12) % 2 === 0;
      } else {
        world.player.root.visible = true;
      }

      // Floating 3D Golden Compass Arrow above player pointing at next goal
      const showArrow = phaseRef.current === 'playing' && !overlayActiveRef.current;
      world.compassArrow.visible = showArrow;
      if (showArrow) {
        const px = world.player.root.position.x;
        const py = world.player.root.position.y;
        const pz = world.player.root.position.z;
        computeNextGoal(px, py, pz);
        world.compassArrow.position.set(
          px,
          py + 2.65 + Math.sin(elapsed * 4.2) * 0.1,
          pz
        );
        const targetYaw = Math.atan2(currentGoalX - px, currentGoalZ - pz);
        world.compassArrow.rotation.y = targetYaw;
      }

      // Smooth Camera Choreography (Damped Chase / Roof / ALV)
      const preset = cameraPresetRef.current;
      if (phaseRef.current === 'intro') {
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
        const horiz = Math.cos(cameraPitch) * cameraDist;
        const vert = Math.sin(cameraPitch) * cameraDist;
        _camDesiredPos.set(
          px + Math.sin(cameraYaw) * horiz,
          py + 1.8 + vert,
          pz + Math.cos(cameraYaw) * horiz
        );
        _camLookTarget.set(px, py + 1.4, pz);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesiredPos.x, 7, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesiredPos.y, 7, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesiredPos.z, 7, delta);

      // Dynamic FOV kick during Coffee Dash + damped camera trauma shake
      const targetFov = dashTimer > 0 ? 60 : 52;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, delta);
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
      fx.update(delta);

      renderer.render(scene, camera);

      // Update projected crisp 2D comic speech bubbles & floating score popups (zero GC!)
      const vw = renderer.domElement.clientWidth || window.innerWidth;
      const vh = renderer.domElement.clientHeight || window.innerHeight;
      popups.update(delta, camera, vw, vh);
      world.npcs.forEach((npc) => {
        const b = bubbleEls.get(npc.config.id);
        if (!b) return;
        if (!npc.group.visible || !npc.activeQuote) {
          b.root.style.display = 'none';
          return;
        }
        _npcHeadPos.set(
          npc.group.position.x,
          npc.group.position.y + npc.config.headHeight * npc.popupScale,
          npc.group.position.z
        );
        _projPos.copy(_npcHeadPos).project(camera);
        if (_projPos.z > 1 || _projPos.z < -1) {
          b.root.style.display = 'none';
          return;
        }
        const sx = (_projPos.x * 0.5 + 0.5) * vw;
        const sy = (-_projPos.y * 0.5 + 0.5) * vh;
        if (sx < -120 || sx > vw + 120 || sy < -80 || sy > vh + 80) {
          b.root.style.display = 'none';
          return;
        }
        b.root.style.display = 'block';
        b.root.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
      });

      emitSnapshot(false);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    emitSnapshot(true);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      popups.dispose();
      fx.dispose();
      rain.dispose();
      if (bubbleLayer) {
        bubbleLayer.innerHTML = '';
      }
      world.disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [actionQueueRef, virtualInputRef]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div ref={bubbleLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  );
};

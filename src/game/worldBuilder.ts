import * as THREE from 'three';
import {
  ALV_PODIUM_POS,
  BUILDING_BOUNDS,
  HazardConfig,
  STAIR_RAMP,
  WORLD_HAZARDS,
  WORLD_ITEMS,
  WorldItemConfig,
} from './gameData';
import { createNpcRig, NpcActor } from './npcBuilder';
import { WORLD_NPCS } from './npcData';
import {
  createAmsterdamBrickTexture,
  createBitumenRoofTexture,
  createCinematicSkyTexture,
  createContactShadowTexture,
  createPavingTexture,
  createRoadKlinkerTexture,
  createSignTexture,
  createSouterrainBrickTexture,
  createSunGlowTexture,
} from './textures';
import { createCinematicCar } from './carFactory';
import type { CarActor } from './carFactory';
import { buildCarMission, CarMissionController } from './carMission';
import { buildStreetLife, StreetLifeController } from './streetLife';
import { assetUrl } from '../utils/assetUrl';

export interface PlayerRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
}

export interface CollectibleActor {
  config: WorldItemConfig;
  group: THREE.Group;
  ring: THREE.Mesh;
  hitProxy: THREE.Mesh;
  collected: boolean;
}

export interface HazardActor {
  config: HazardConfig;
  group: THREE.Group;
  basePos: THREE.Vector3;
  phase: number;
}

export interface WorldContext {
  player: PlayerRig;
  compassArrow: THREE.Group;
  collectibles: CollectibleActor[];
  hazards: HazardActor[];
  npcs: NpcActor[];
  cars: CarActor[];
  cinematicSky: THREE.CanvasTexture;
  sunSprite: THREE.Sprite;
  podiumRing: THREE.Mesh;
  quorumBeam: THREE.Mesh;
  gateDoorCloser: THREE.Group;
  bergingBoxes: THREE.Group;
  bergingLampBulbMat: THREE.MeshStandardMaterial;
  streetLife: StreetLifeController;
  carMission: CarMissionController;
  clickables: THREE.Object3D[];
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Exact surface height function so every character/prop sits flush on courtyard, ramp, or roof.
 */
export function groundHeightAt(x: number, z: number): number {
  // On main roof deck
  if (
    x >= BUILDING_BOUNDS.minX - 0.15 &&
    x <= BUILDING_BOUNDS.maxX + 0.15 &&
    z >= BUILDING_BOUNDS.minZ - 0.15 &&
    z <= BUILDING_BOUNDS.maxZ + 0.15
  ) {
    return BUILDING_BOUNDS.roofY;
  }

  // On top landing bridge connecting ramp to roof
  if (
    x >= STAIR_RAMP.bridgeMinX &&
    x <= STAIR_RAMP.bridgeMaxX &&
    z >= STAIR_RAMP.bridgeMinZ &&
    z <= STAIR_RAMP.bridgeMaxZ
  ) {
    return BUILDING_BOUNDS.roofY;
  }

  // On access ramp along east side
  if (
    x >= STAIR_RAMP.minX &&
    x <= STAIR_RAMP.maxX &&
    z <= STAIR_RAMP.startZ &&
    z >= STAIR_RAMP.endZ
  ) {
    const t = (STAIR_RAMP.startZ - z) / (STAIR_RAMP.startZ - STAIR_RAMP.endZ);
    return THREE.MathUtils.clamp(t, 0, 1) * BUILDING_BOUNDS.roofY;
  }

  return 0;
}

function createPlayerRig(shadowTex: THREE.CanvasTexture, disposables: Array<{ dispose: () => void }>): PlayerRig {
  const root = new THREE.Group();

  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.05 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.08 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.7,
    emissive: 0x334155,
    emissiveIntensity: 0.25,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8be9e, roughness: 0.65, metalness: 0.0 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8, metalness: 0.1 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const clipboardMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65, metalness: 0.1 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  disposables.push(navyMat, vestMat, stripeMat, skinMat, bootMat, helmetMat, lampMat, clipboardMat, paperMat);

  // Contact shadow disc
  const shadowGeo = new THREE.PlaneGeometry(1.1, 1.1);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  disposables.push(shadowGeo, shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  // Legs (bottom-center pivot at hip y=0.78)
  const legGeo = new THREE.BoxGeometry(0.22, 0.64, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.24, 0.16, 0.34);
  disposables.push(legGeo, bootGeo);

  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.78, 0);
    const leg = new THREE.Mesh(legGeo, navyMat);
    leg.position.y = -0.32;
    leg.castShadow = true;
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.7, 0.05);
    boot.castShadow = true;
    legPivot.add(leg, boot);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  root.add(leftLeg, rightLeg);

  // Torso + Safety Vest + Reflective Stripes
  const torsoGeo = new THREE.BoxGeometry(0.56, 0.66, 0.32);
  const stripeGeo = new THREE.BoxGeometry(0.58, 0.08, 0.34);
  disposables.push(torsoGeo, stripeGeo);

  const torso = new THREE.Mesh(torsoGeo, vestMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  root.add(torso);

  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.y = 1.02;
  root.add(stripe);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.17, 0.56, 0.19);
  disposables.push(armGeo);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 1.38, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, navyMat);
  leftArmMesh.position.y = -0.24;
  leftArmMesh.castShadow = true;
  // Clipboard in left hand
  const boardGeo = new THREE.BoxGeometry(0.28, 0.04, 0.36);
  const sheetGeo = new THREE.BoxGeometry(0.22, 0.02, 0.3);
  disposables.push(boardGeo, sheetGeo);
  const board = new THREE.Mesh(boardGeo, clipboardMat);
  board.position.set(0, -0.52, 0.16);
  const sheet = new THREE.Mesh(sheetGeo, paperMat);
  sheet.position.set(0, -0.495, 0.16);
  leftArm.add(leftArmMesh, board, sheet);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 1.38, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, navyMat);
  rightArmMesh.position.y = -0.24;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  root.add(leftArm, rightArm);

  // Head + Hard Hat + Headlamp
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  const headGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  const hatDomeGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.18, 16);
  const hatBrimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.03, 16);
  const lampGeo = new THREE.BoxGeometry(0.12, 0.08, 0.08);
  disposables.push(headGeo, hatDomeGeo, hatBrimGeo, lampGeo);

  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  const hatDome = new THREE.Mesh(hatDomeGeo, helmetMat);
  hatDome.position.y = 0.21;
  hatDome.castShadow = true;
  const hatBrim = new THREE.Mesh(hatBrimGeo, helmetMat);
  hatBrim.position.y = 0.13;
  const headlamp = new THREE.Mesh(lampGeo, lampMat);
  headlamp.position.set(0, 0.22, 0.23);

  headGroup.add(head, hatDome, hatBrim, headlamp);
  root.add(headGroup);

  return { root, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

function createChimneyGroup(
  brickMat: THREE.Material,
  capMat: THREE.Material,
  flueMat: THREE.Material,
  leadMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  const baseGeo = new THREE.BoxGeometry(1.3, 1.45, 0.9);
  const flashingGeo = new THREE.BoxGeometry(1.55, 0.14, 1.15);
  const capGeo = new THREE.BoxGeometry(1.42, 0.14, 1.02);
  const flueGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.35, 12);
  disposables.push(baseGeo, flashingGeo, capGeo, flueGeo);

  const flashing = new THREE.Mesh(flashingGeo, leadMat);
  flashing.position.y = 0.07;
  flashing.receiveShadow = true;

  const base = new THREE.Mesh(baseGeo, brickMat);
  base.position.y = 0.725;
  base.castShadow = true;
  base.receiveShadow = true;

  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 1.5;
  cap.castShadow = true;

  group.add(flashing, base, cap);

  [-0.36, 0, 0.36].forEach((offsetX) => {
    const flue = new THREE.Mesh(flueGeo, flueMat);
    flue.position.set(offsetX, 1.72, 0);
    flue.castShadow = true;
    group.add(flue);
  });

  return group;
}

function createVentStackGroup(
  metalMat: THREE.Material,
  darkMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const collarGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.08, 12);
  const pipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.65, 12);
  const cowlGeo = new THREE.ConeGeometry(0.18, 0.16, 12);
  disposables.push(collarGeo, pipeGeo, cowlGeo);

  const collar = new THREE.Mesh(collarGeo, darkMat);
  collar.position.y = 0.04;
  const pipe = new THREE.Mesh(pipeGeo, metalMat);
  pipe.position.y = 0.36;
  pipe.castShadow = true;
  const cowl = new THREE.Mesh(cowlGeo, metalMat);
  cowl.position.y = 0.72;
  cowl.castShadow = true;

  group.add(collar, pipe, cowl);
  return group;
}

function createSafetyAnchorGroup(
  plateMat: THREE.Material,
  steelMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const plateGeo = new THREE.BoxGeometry(0.45, 0.03, 0.45);
  const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.34, 14);
  const capGeo = new THREE.SphereGeometry(0.08, 12, 8);
  const eyeGeo = new THREE.TorusGeometry(0.05, 0.015, 8, 14);
  disposables.push(plateGeo, postGeo, capGeo, eyeGeo);

  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.y = 0.015;
  const post = new THREE.Mesh(postGeo, steelMat);
  post.position.y = 0.19;
  post.castShadow = true;
  const cap = new THREE.Mesh(capGeo, steelMat);
  cap.position.y = 0.36;
  const eye = new THREE.Mesh(eyeGeo, steelMat);
  eye.position.y = 0.44;

  group.add(plate, post, cap, eye);
  return group;
}

function createAlvPodium(
  signTex: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; ring: THREE.Mesh; beam: THREE.Mesh } {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.75 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bc9a, roughness: 0.65 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22, metalness: 0.85 });
  const bannerMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  disposables.push(woodMat, clothMat, suitMat, skinMat, brassMat, bannerMat, ringMat, beamMat);

  // Table
  const topGeo = new THREE.BoxGeometry(3.8, 0.12, 1.4);
  const legGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
  const clothGeo = new THREE.BoxGeometry(3.9, 0.55, 1.46);
  const bannerGeo = new THREE.PlaneGeometry(3.2, 1.0);
  disposables.push(topGeo, legGeo, clothGeo, bannerGeo);

  const tableTop = new THREE.Mesh(topGeo, woodMat);
  tableTop.position.y = 0.88;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.position.y = 0.6;
  group.add(cloth);

  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 2.25, -0.5);
  group.add(banner);

  [
    [-1.7, -0.55],
    [1.7, -0.55],
    [-1.7, 0.55],
    [1.7, 0.55],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.425, lz);
    group.add(leg);
  });

  // Two multi-part officials behind the table: Geert Bolsenbroek & T. Soomers
  const torsoGeo = new THREE.BoxGeometry(0.55, 0.72, 0.32);
  const headGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const hairGeo = new THREE.BoxGeometry(0.34, 0.1, 0.34);
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.75 });
  const namePlateGeo = new THREE.BoxGeometry(1.18, 0.28, 0.06);
  const blankStackGeo = new THREE.BoxGeometry(0.38, 0.12, 0.28);
  const stampGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10);
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const stampMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const nameLTex = createSignTexture('G. BOLSENBROEK', '"STEL MIJ BESCHIKBAAR"', '#1e3a8a');
  const nameRTex = createSignTexture('T. SOOMERS', 'NOTULIST (BLZ. 4 IS LEEG!)', '#334155');
  const nameLMat = new THREE.MeshStandardMaterial({ map: nameLTex, roughness: 0.45 });
  const nameRMat = new THREE.MeshStandardMaterial({ map: nameRTex, roughness: 0.45 });
  disposables.push(
    torsoGeo,
    headGeo,
    hairGeo,
    hairMat,
    namePlateGeo,
    blankStackGeo,
    stampGeo,
    paperMat,
    stampMat,
    nameLTex,
    nameRTex,
    nameLMat,
    nameRMat
  );

  [-0.9, 0.9].forEach((ox, i) => {
    const body = new THREE.Mesh(torsoGeo, suitMat);
    body.position.set(ox, 1.24, -0.45);
    body.castShadow = true;
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(ox, 1.78, -0.45);
    head.castShadow = true;
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(ox, 1.96, -0.45);
    const nameplate = new THREE.Mesh(namePlateGeo, i === 0 ? nameLMat : nameRMat);
    nameplate.position.set(ox, 0.72, 0.76);
    group.add(body, head, hair, nameplate);
  });

  // Red "VERWORPEN" stamp in front of Bolsenbroek + blank page 4 stack in front of Soomers
  const stamp = new THREE.Mesh(stampGeo, stampMat);
  stamp.position.set(-0.9, 1.05, 0.15);
  stamp.castShadow = true;
  const blankStack = new THREE.Mesh(blankStackGeo, paperMat);
  blankStack.position.set(0.95, 1.0, 0.12);
  blankStack.rotation.y = 0.18;
  group.add(stamp, blankStack);

  // Brass Quorum Scale on table (permanently tilted in JVB's favor)
  const postGeo = new THREE.CylinderGeometry(0.04, 0.09, 0.5, 12);
  const armGeo = new THREE.BoxGeometry(0.7, 0.04, 0.04);
  const panGeo = new THREE.CylinderGeometry(0.14, 0.1, 0.04, 12);
  disposables.push(postGeo, armGeo, panGeo);

  const scalePost = new THREE.Mesh(postGeo, brassMat);
  scalePost.position.set(0, 1.19, 0.1);
  const scaleArm = new THREE.Mesh(armGeo, brassMat);
  scaleArm.position.set(0, 1.42, 0.1);
  scaleArm.rotation.z = 0.24;
  const panL = new THREE.Mesh(panGeo, brassMat);
  panL.position.set(-0.32, 1.24, 0.1);
  const panR = new THREE.Mesh(panGeo, brassMat);
  panR.position.set(0.32, 1.4, 0.1);
  group.add(scalePost, scaleArm, panL, panR);

  // Interaction ring on ground in front of table
  const ringGeo = new THREE.RingGeometry(1.7, 2.05, 32);
  const beamGeo = new THREE.CylinderGeometry(1.7, 1.7, 3.2, 24, 1, true);
  disposables.push(ringGeo, beamGeo);

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.04, 1.4);

  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 1.6, 1.4);

  group.add(ring, beam);
  return { group, ring, beam };
}

function createDutchBike(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
  disposables.push(frameMat, tireMat, saddleMat);

  const wheelGeo = new THREE.TorusGeometry(0.33, 0.045, 8, 20);
  const barGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8);
  const seatGeo = new THREE.BoxGeometry(0.18, 0.06, 0.24);
  disposables.push(wheelGeo, barGeo, seatGeo);

  const frontW = new THREE.Mesh(wheelGeo, tireMat);
  frontW.position.set(0.55, 0.36, 0);
  frontW.castShadow = true;
  const backW = new THREE.Mesh(wheelGeo, tireMat);
  backW.position.set(-0.55, 0.36, 0);
  backW.castShadow = true;

  const crossbar = new THREE.Mesh(barGeo, frameMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.68, 0);

  const fork = new THREE.Mesh(barGeo, frameMat);
  fork.position.set(0.42, 0.66, 0);
  fork.rotation.z = 0.22;

  const seatPost = new THREE.Mesh(barGeo, frameMat);
  seatPost.position.set(-0.28, 0.66, 0);
  seatPost.rotation.z = -0.2;

  const saddle = new THREE.Mesh(seatGeo, saddleMat);
  saddle.position.set(-0.34, 0.98, 0);

  bike.add(frontW, backW, crossbar, fork, seatPost, saddle);
  return bike;
}

function createCollectibleMesh(
  item: WorldItemConfig,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; ring: THREE.Mesh; hitProxy: THREE.Mesh } {
  const group = new THREE.Group();

  const accentHex =
    item.category === 'dakinspectie'
      ? 0xf59e0b
      : item.category === 'bewijs'
      ? 0x38bdf8
      : item.category === 'verhaal'
      ? 0xa855f7
      : 0x10b981;

  const coreMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.25,
    metalness: 0.45,
    emissive: accentHex,
    emissiveIntensity: 0.38,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.7,
    emissive: 0xd97706,
    emissiveIntensity: 0.2,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
  });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(coreMat, trimMat, goldMat, ringMat, proxyMat);

  const holder = new THREE.Group();
  holder.position.y = 1.05;

  if (item.category === 'dakinspectie') {
    // Camera / Beacon marker
    const bodyGeo = new THREE.BoxGeometry(0.62, 0.42, 0.26);
    const lensGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16);
    const flashGeo = new THREE.BoxGeometry(0.18, 0.1, 0.14);
    disposables.push(bodyGeo, lensGeo, flashGeo);
    const body = new THREE.Mesh(bodyGeo, coreMat);
    body.castShadow = true;
    const lens = new THREE.Mesh(lensGeo, trimMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.16;
    const flash = new THREE.Mesh(flashGeo, trimMat);
    flash.position.set(0.18, 0.24, 0);
    holder.add(body, lens, flash);
  } else if (item.category === 'bewijs') {
    // Sealed Legal Folder + Wax Seal
    const folderGeo = new THREE.BoxGeometry(0.58, 0.74, 0.14);
    const sheetGeo = new THREE.BoxGeometry(0.52, 0.68, 0.18);
    const sealGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.2, 16);
    const sealMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    disposables.push(folderGeo, sheetGeo, sealGeo, sealMat);
    const folder = new THREE.Mesh(folderGeo, coreMat);
    folder.castShadow = true;
    const sheet = new THREE.Mesh(sheetGeo, trimMat);
    const seal = new THREE.Mesh(sealGeo, sealMat);
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0.12, -0.15, 0.04);
    holder.add(folder, sheet, seal);
  } else if (item.id === 'story-hageman-2019') {
    // Steel I-beam + bolted zinc cathodic protection (KB) patch + blueprint roll
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.78,
    });
    const rustMat = new THREE.MeshStandardMaterial({
      color: 0x9a3412,
      roughness: 0.85,
      metalness: 0.25,
    });
    const zincMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
    });
    const flangeGeo = new THREE.BoxGeometry(0.92, 0.1, 0.34);
    const webGeo = new THREE.BoxGeometry(0.92, 0.42, 0.09);
    const rustGeo = new THREE.BoxGeometry(0.28, 0.44, 0.12);
    const zincGeo = new THREE.BoxGeometry(0.28, 0.2, 0.16);
    const rollGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 16);
    disposables.push(steelMat, rustMat, zincMat, flangeGeo, webGeo, rustGeo, zincGeo, rollGeo);

    const topFlange = new THREE.Mesh(flangeGeo, steelMat);
    topFlange.position.y = 0.22;
    topFlange.castShadow = true;
    const botFlange = new THREE.Mesh(flangeGeo, steelMat);
    botFlange.position.y = -0.22;
    botFlange.castShadow = true;
    const web = new THREE.Mesh(webGeo, steelMat);
    web.castShadow = true;
    const rustPatch = new THREE.Mesh(rustGeo, rustMat);
    rustPatch.position.set(-0.22, 0, 0.01);
    const zincPatch = new THREE.Mesh(zincGeo, zincMat);
    zincPatch.position.set(0.2, 0, 0.04);
    const blueprintRoll = new THREE.Mesh(rollGeo, trimMat);
    blueprintRoll.rotation.z = Math.PI / 2.2;
    blueprintRoll.position.set(0, 0.46, 0.05);
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.08, 12),
      goldMat
    );
    disposables.push(ribbon.geometry);
    ribbon.rotation.z = Math.PI / 2.2;
    ribbon.position.set(0, 0.46, 0.05);
    holder.add(topFlange, botFlange, web, rustPatch, zincPatch, blueprintRoll, ribbon);
  } else if (item.id === 'stunt-standleiding-baksteen') {
    // Open wall cutaway with cast-iron riser pipe, cinder backing, green foam & ONE heroic red brick
    const blockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.72 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.4, metalness: 0.8 });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.8,
      emissive: 0x9a3412,
      emissiveIntensity: 0.25,
    });
    const foamMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 });
    const wallGeo = new THREE.BoxGeometry(0.86, 0.88, 0.14);
    const riserGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.98, 12);
    const collarGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.1, 12);
    const thinPipeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.92, 8);
    const brickGeo = new THREE.BoxGeometry(0.24, 0.13, 0.22);
    const foamGeo = new THREE.SphereGeometry(0.085, 8, 8);
    disposables.push(
      blockMat,
      pipeMat,
      copperMat,
      brickMat,
      foamMat,
      wallGeo,
      riserGeo,
      collarGeo,
      thinPipeGeo,
      brickGeo,
      foamGeo
    );

    const wall = new THREE.Mesh(wallGeo, blockMat);
    wall.castShadow = true;
    const riser = new THREE.Mesh(riserGeo, pipeMat);
    riser.position.set(-0.24, 0.02, 0.08);
    riser.castShadow = true;
    const collar = new THREE.Mesh(collarGeo, pipeMat);
    collar.position.set(-0.24, 0.05, 0.08);
    const thinPipe = new THREE.Mesh(thinPipeGeo, copperMat);
    thinPipe.position.set(0.08, 0.0, 0.1);
    const redBrick = new THREE.Mesh(brickGeo, brickMat);
    redBrick.position.set(0.27, -0.08, 0.12);
    redBrick.rotation.set(0.08, -0.14, 0.12);
    redBrick.castShadow = true;
    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.set(-0.1, -0.26, 0.12);
    holder.add(wall, riser, collar, thinPipe, redBrick, foam);
  } else if (item.id === 'stunt-gordijnrail-23-1') {
    // Window frame top with exposed orange lintel & crooked black curtain rod hanging on one bracket
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.94 });
    const lintelMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.65,
      emissive: 0xc2410c,
      emissiveIntensity: 0.18,
    });
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.78 });
    const topGeo = new THREE.BoxGeometry(1.06, 0.32, 0.14);
    const lintelGeo = new THREE.BoxGeometry(1.08, 0.09, 0.17);
    const sashGeo = new THREE.BoxGeometry(1.06, 0.18, 0.16);
    const rodGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.24, 10);
    const bracketGeo = new THREE.BoxGeometry(0.05, 0.18, 0.18);
    const wedgeGeo = new THREE.BoxGeometry(0.08, 0.1, 0.1);
    disposables.push(
      frameMat,
      concreteMat,
      lintelMat,
      rodMat,
      topGeo,
      lintelGeo,
      sashGeo,
      rodGeo,
      bracketGeo,
      wedgeGeo
    );

    const concrete = new THREE.Mesh(topGeo, concreteMat);
    concrete.position.y = 0.14;
    concrete.castShadow = true;
    const lintel = new THREE.Mesh(lintelGeo, lintelMat);
    lintel.position.set(0, -0.04, 0.01);
    const sash = new THREE.Mesh(sashGeo, frameMat);
    sash.position.set(0, -0.18, 0.01);
    const wedgeL = new THREE.Mesh(wedgeGeo, trimMat);
    wedgeL.position.set(-0.28, 0.02, 0.09);
    const wedgeR = new THREE.Mesh(wedgeGeo, trimMat);
    wedgeR.position.set(0.32, 0.02, 0.09);
    const bracket = new THREE.Mesh(bracketGeo, rodMat);
    bracket.position.set(0, 0.16, 0.14);
    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.set(0, 0.22, 0.22);
    rod.rotation.z = Math.PI / 2 - 0.18;
    rod.castShadow = true;
    holder.add(concrete, lintel, sash, wedgeL, wedgeR, bracket, rod);
  } else if (item.id === 'stunt-pet-en-website') {
    // 3x3 ALV Bingo Board topped with a crooked "PET" baseball cap
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 });
    const hitMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
    const frameGeo = new THREE.BoxGeometry(0.84, 0.84, 0.1);
    const faceGeo = new THREE.BoxGeometry(0.74, 0.74, 0.12);
    const cellGeo = new THREE.BoxGeometry(0.18, 0.18, 0.14);
    const capCrownGeo = new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const capBrimGeo = new THREE.BoxGeometry(0.28, 0.04, 0.26);
    disposables.push(
      boardMat,
      frameMat,
      hitMat,
      capMat,
      frameGeo,
      faceGeo,
      cellGeo,
      capCrownGeo,
      capBrimGeo
    );

    const boardFrame = new THREE.Mesh(frameGeo, frameMat);
    boardFrame.castShadow = true;
    const face = new THREE.Mesh(faceGeo, boardMat);
    holder.add(boardFrame, face);
    [-0.22, 0, 0.22].forEach((cx, xi) => {
      [-0.22, 0, 0.22].forEach((cy, yi) => {
        const isDiag = xi === yi;
        const cell = new THREE.Mesh(cellGeo, isDiag ? hitMat : coreMat);
        cell.position.set(cx, cy, 0.015);
        holder.add(cell);
      });
    });
    const capCrown = new THREE.Mesh(capCrownGeo, capMat);
    capCrown.position.set(0.05, 0.42, 0);
    capCrown.rotation.z = -0.22;
    const capBrim = new THREE.Mesh(capBrimGeo, capMat);
    capBrim.position.set(0.16, 0.42, 0.12);
    capBrim.rotation.z = -0.22;
    holder.add(capCrown, capBrim);
  } else if (item.id === 'stunt-quorum-volmacht') {
    // Ballot box / stembus with red & green stamp slot
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.45 });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const okMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.3 });
    const noMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.3 });
    const boxGeo = new THREE.BoxGeometry(0.68, 0.56, 0.54);
    const lidGeo = new THREE.BoxGeometry(0.74, 0.08, 0.6);
    const paperGeo = new THREE.BoxGeometry(0.32, 0.3, 0.04);
    const stampGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.14, 10);
    disposables.push(boxMat, lidMat, slotMat, okMat, noMat, boxGeo, lidGeo, paperGeo, stampGeo);

    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.y = -0.05;
    box.castShadow = true;
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = 0.26;
    const paper = new THREE.Mesh(paperGeo, slotMat);
    paper.position.set(0, 0.42, 0);
    paper.rotation.z = -0.14;
    const okStamp = new THREE.Mesh(stampGeo, okMat);
    okStamp.position.set(-0.22, 0.37, 0.14);
    const noStamp = new THREE.Mesh(stampGeo, noMat);
    noStamp.position.set(0.22, 0.37, 0.14);
    holder.add(box, lid, paper, okStamp, noStamp);
  } else if (item.id === 'stunt-dubbele-uitbetaling') {
    // Double ledger receipts (€ 392,48 × 2) with magnifying glass
    const slipMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.55 });
    const alertMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xf97316,
      emissiveIntensity: 0.25,
    });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.3 });
    const slipGeo = new THREE.BoxGeometry(0.46, 0.68, 0.05);
    const stripeGeo = new THREE.BoxGeometry(0.34, 0.09, 0.06);
    const rimGeo = new THREE.TorusGeometry(0.18, 0.035, 8, 16);
    const handleGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.28, 8);
    disposables.push(slipMat, alertMat, lensMat, slipGeo, stripeGeo, rimGeo, handleGeo);

    const slipA = new THREE.Mesh(slipGeo, slipMat);
    slipA.position.set(-0.16, 0, -0.04);
    slipA.rotation.z = 0.09;
    slipA.castShadow = true;
    const slipB = new THREE.Mesh(slipGeo, slipMat);
    slipB.position.set(0.14, 0.04, 0.04);
    slipB.rotation.z = -0.08;
    slipB.castShadow = true;
    const alertA = new THREE.Mesh(stripeGeo, alertMat);
    alertA.position.set(0.14, 0.12, 0.06);
    const alertB = new THREE.Mesh(stripeGeo, alertMat);
    alertB.position.set(0.14, -0.05, 0.06);
    const rim = new THREE.Mesh(rimGeo, lensMat);
    rim.position.set(0.05, 0.12, 0.19);
    const handle = new THREE.Mesh(handleGeo, goldMat);
    handle.position.set(0.22, -0.08, 0.19);
    handle.rotation.z = -0.7;
    holder.add(slipA, slipB, alertA, alertB, rim, handle);
  } else if (item.id === 'stunt-justen-handtekening') {
    // Double-sided signature clipboard with golden pen
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.48 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ff, roughness: 0.5 });
    const inkMat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: 0xc026d3,
      emissiveIntensity: 0.35,
    });
    const boardGeo = new THREE.BoxGeometry(0.62, 0.78, 0.08);
    const pageGeo = new THREE.BoxGeometry(0.52, 0.62, 0.09);
    const clipGeo = new THREE.BoxGeometry(0.28, 0.11, 0.13);
    const penGeo = new THREE.CylinderGeometry(0.03, 0.015, 0.58, 8);
    const sigGeo = new THREE.BoxGeometry(0.36, 0.06, 0.11);
    disposables.push(boardMat, pageMat, inkMat, boardGeo, pageGeo, clipGeo, penGeo, sigGeo);

    const board = new THREE.Mesh(boardGeo, boardMat);
    board.castShadow = true;
    const page = new THREE.Mesh(pageGeo, pageMat);
    page.position.y = -0.03;
    const clip = new THREE.Mesh(clipGeo, goldMat);
    clip.position.y = 0.36;
    const sig = new THREE.Mesh(sigGeo, inkMat);
    sig.position.set(0, -0.18, 0.02);
    const pen = new THREE.Mesh(penGeo, goldMat);
    pen.position.set(0.26, 0.06, 0.14);
    pen.rotation.z = -0.42;
    holder.add(board, page, clip, sig, pen);
  } else if (item.category === 'verhaal') {
    // Archival Open Chronicle Book + Gold Spine + Halo
    const coverGeo = new THREE.BoxGeometry(0.7, 0.56, 0.12);
    const pageGeo = new THREE.BoxGeometry(0.3, 0.48, 0.15);
    const bookmarkGeo = new THREE.BoxGeometry(0.08, 0.64, 0.16);
    disposables.push(coverGeo, pageGeo, bookmarkGeo);
    const cover = new THREE.Mesh(coverGeo, coreMat);
    cover.castShadow = true;
    const pageL = new THREE.Mesh(pageGeo, trimMat);
    pageL.position.set(-0.16, 0.02, 0.01);
    const pageR = new THREE.Mesh(pageGeo, trimMat);
    pageR.position.set(0.16, 0.02, 0.01);
    const bookmark = new THREE.Mesh(bookmarkGeo, goldMat);
    bookmark.position.set(0, -0.02, 0.02);
    holder.add(cover, pageL, pageR, bookmark);
  } else {
    // Action Crate / Hardware
    const boxGeo = new THREE.OctahedronGeometry(0.42, 0);
    const bandGeo = new THREE.TorusGeometry(0.52, 0.05, 8, 20);
    disposables.push(boxGeo, bandGeo);
    const box = new THREE.Mesh(boxGeo, coreMat);
    box.castShadow = true;
    const band = new THREE.Mesh(bandGeo, trimMat);
    band.rotation.x = Math.PI / 2;
    holder.add(box, band);
  }

  group.add(holder);

  // Ground beacon ring
  const ringGeo = new THREE.RingGeometry(0.62, 0.78, 28);
  disposables.push(ringGeo);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  // Raycast proxy box (layer 1)
  const proxyGeo = new THREE.BoxGeometry(1.5, 2.2, 1.5);
  disposables.push(proxyGeo);
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.y = 1.1;
  hitProxy.layers.set(1);
  hitProxy.userData.itemId = item.id;
  group.add(hitProxy);

  group.position.set(item.position[0], item.position[1], item.position[2]);
  return { group, ring, hitProxy };
}

function createStorySceneryProps(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
) {
  const darkEbikeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.32, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.4,
  });
  const policeBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.82 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide });
  const gullWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const gullWingMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const bucketBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 });
  const spillMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.12, metalness: 0.55 });
  const waspNestMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
  const waspStripeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.6 });
  const cedarTrunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 });
  const cedarLeafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 });
  const copperPipeMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.35, metalness: 0.7 });
  const redValveMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.3 });

  disposables.push(
    darkEbikeMat,
    tireMat,
    ledWhiteMat,
    policeBlueMat,
    woodMat,
    stoneMat,
    brassMat,
    dishMat,
    gullWhiteMat,
    gullWingMat,
    beakMat,
    bucketBlueMat,
    spillMat,
    waspNestMat,
    waspStripeMat,
    cedarTrunkMat,
    cedarLeafMat,
    copperPipeMat,
    redValveMat
  );

  // 1. VanMoof Souterrain Stash (2025): 3 matte-black thick-tube e-bikes + police cordon post
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.05, 8, 20);
  const topTubeGeo = new THREE.BoxGeometry(1.12, 0.09, 0.09);
  const downTubeGeo = new THREE.BoxGeometry(0.95, 0.08, 0.08);
  const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.0, 10);
  const tapeGeo = new THREE.BoxGeometry(2.6, 0.08, 0.02);
  const ebikeLampGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8);
  disposables.push(wheelGeo, topTubeGeo, downTubeGeo, postGeo, tapeGeo, ebikeLampGeo);

  const vanMoofGroup = new THREE.Group();
  [-0.95, 0, 0.95].forEach((offsetX, idx) => {
    const ebike = new THREE.Group();
    const wF = new THREE.Mesh(wheelGeo, tireMat);
    wF.position.set(0.48, 0.37, 0);
    wF.castShadow = true;
    const wB = new THREE.Mesh(wheelGeo, tireMat);
    wB.position.set(-0.48, 0.37, 0);
    wB.castShadow = true;
    const topTube = new THREE.Mesh(topTubeGeo, darkEbikeMat);
    topTube.position.set(0, 0.78, 0);
    topTube.castShadow = true;
    const downTube = new THREE.Mesh(downTubeGeo, darkEbikeMat);
    downTube.position.set(0.08, 0.52, 0);
    downTube.rotation.z = 0.62;
    const lamp = new THREE.Mesh(ebikeLampGeo, ledWhiteMat);
    lamp.rotation.z = Math.PI / 2;
    lamp.position.set(0.56, 0.78, 0);
    ebike.add(wF, wB, topTube, downTube, lamp);
    ebike.position.set(offsetX, 0, idx * 0.18);
    ebike.rotation.y = Math.PI / 2 + (idx - 1) * 0.12;
    vanMoofGroup.add(ebike);
  });
  [-1.3, 1.3].forEach((px) => {
    const post = new THREE.Mesh(postGeo, policeBlueMat);
    post.position.set(px, 0.5, 0.65);
    post.castShadow = true;
    vanMoofGroup.add(post);
  });
  const cordon = new THREE.Mesh(tapeGeo, policeBlueMat);
  cordon.position.set(0, 0.85, 0.65);
  vanMoofGroup.add(cordon);
  vanMoofGroup.position.set(-7.3, 0, 7.0);
  scene.add(vanMoofGroup);

  // 2. Rooftop Van Leeuwen Dakrapport Stand (2024 vs 2026)
  const standTex = createSignTexture('2024: DAK OK → 2026: € 75K', 'VAN LEEUWEN NIET MEER BIJ JVB', '#451a03');
  const standBoardMat = new THREE.MeshStandardMaterial({ map: standTex, roughness: 0.5 });
  const standLegGeo = new THREE.BoxGeometry(0.1, 1.05, 0.1);
  const standBoardGeo = new THREE.BoxGeometry(1.7, 0.65, 0.08);
  disposables.push(standTex, standBoardMat, standLegGeo, standBoardGeo);

  const standGroup = new THREE.Group();
  [-0.55, 0.55].forEach((lx) => {
    const leg = new THREE.Mesh(standLegGeo, woodMat);
    leg.position.set(lx, 0.525, 0);
    leg.castShadow = true;
    standGroup.add(leg);
  });
  const board = new THREE.Mesh(standBoardGeo, standBoardMat);
  board.position.set(0, 1.15, 0);
  board.castShadow = true;
  standGroup.add(board);
  standGroup.position.set(-1.5, BUILDING_BOUNDS.roofY, -1.7);
  scene.add(standGroup);

  // 3. Parapet Satellite Dish + Perched Seagull (2022 Meeuwen & Schotel)
  const dishGeo = new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, 0.95);
  const lnbArmGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8);
  const gullBodyGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const gullHeadGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const gullWingGeo = new THREE.BoxGeometry(0.55, 0.04, 0.18);
  const gullBeakGeo = new THREE.ConeGeometry(0.04, 0.14, 8);
  const dishMountGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8);
  disposables.push(dishGeo, lnbArmGeo, gullBodyGeo, gullHeadGeo, gullWingGeo, gullBeakGeo, dishMountGeo);

  const meeuwGroup = new THREE.Group();
  const dishMount = new THREE.Mesh(dishMountGeo, stoneMat);
  dishMount.position.y = 0.35;
  const dish = new THREE.Mesh(dishGeo, dishMat);
  dish.position.set(0, 0.85, 0.15);
  dish.rotation.x = Math.PI * 0.68;
  dish.castShadow = true;
  const arm = new THREE.Mesh(lnbArmGeo, stoneMat);
  arm.position.set(0, 0.75, 0.35);
  arm.rotation.x = Math.PI * 0.35;

  const gull = new THREE.Group();
  const gBody = new THREE.Mesh(gullBodyGeo, gullWhiteMat);
  gBody.scale.set(0.8, 0.7, 1.35);
  const gHead = new THREE.Mesh(gullHeadGeo, gullWhiteMat);
  gHead.position.set(0, 0.16, 0.22);
  const gWing = new THREE.Mesh(gullWingGeo, gullWingMat);
  gWing.position.set(0, 0.08, -0.02);
  const gBeak = new THREE.Mesh(gullBeakGeo, beakMat);
  gBeak.rotation.x = Math.PI / 2;
  gBeak.position.set(0, 0.15, 0.36);
  gull.add(gBody, gHead, gWing, gBeak);
  gull.position.set(0, 1.32, 0.08);
  gull.rotation.y = -0.45;

  meeuwGroup.add(dishMount, dish, arm, gull);
  meeuwGroup.position.set(3.8, BUILDING_BOUNDS.roofY, 5.75);
  scene.add(meeuwGroup);

  // 4. Portiek 5/7 "Vuil-Water-Gevecht" Bucket & Puddle (2021)
  const portiekFrameGeo = new THREE.BoxGeometry(1.75, 2.35, 0.22);
  const bucketGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12);
  const puddleGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.03, 18);
  disposables.push(portiekFrameGeo, bucketGeo, puddleGeo);

  const vuilGroup = new THREE.Group();
  const pFrame = new THREE.Mesh(portiekFrameGeo, woodMat);
  pFrame.position.set(0, 1.18, -0.55);
  const bucket = new THREE.Mesh(bucketGeo, bucketBlueMat);
  bucket.position.set(-0.45, 0.22, 0.15);
  bucket.rotation.z = 1.25;
  bucket.castShadow = true;
  const spill = new THREE.Mesh(puddleGeo, spillMat);
  spill.position.set(0.15, 0.02, 0.18);
  vuilGroup.add(pFrame, bucket, spill);
  vuilGroup.position.set(-4.5, 0, 6.22);
  scene.add(vuilGroup);

  // 5. Wespennest hanging cleanly under Portiek 15/17 curved luifel (2018)
  const nestRing1 = new THREE.SphereGeometry(0.24, 12, 10);
  const nestRing2 = new THREE.TorusGeometry(0.2, 0.06, 8, 16);
  const nestRing3 = new THREE.TorusGeometry(0.15, 0.05, 8, 16);
  disposables.push(nestRing1, nestRing2, nestRing3);

  const wespGroup = new THREE.Group();
  const nestCore = new THREE.Mesh(nestRing1, waspNestMat);
  nestCore.scale.set(1, 1.35, 1);
  nestCore.position.set(0.55, 2.02, 0.25);
  const bandA = new THREE.Mesh(nestRing2, waspStripeMat);
  bandA.rotation.x = Math.PI / 2;
  bandA.position.set(0.55, 2.07, 0.25);
  const bandB = new THREE.Mesh(nestRing3, waspStripeMat);
  bandB.rotation.x = Math.PI / 2;
  bandB.position.set(0.55, 1.9, 0.25);
  wespGroup.add(nestCore, bandA, bandB);
  wespGroup.position.set(6.8, 0, 6.18);
  scene.add(wespGroup);

  // 6. Granidastraat Ceder Tree & Piggelmee Post (2017)
  const cTrunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 4.4, 10);
  const boughGeo = new THREE.ConeGeometry(2.3, 1.15, 10);
  const logGeo = new THREE.CylinderGeometry(0.12, 0.14, 1.3, 8);
  disposables.push(cTrunkGeo, boughGeo, logGeo);

  const cedarGroup = new THREE.Group();
  const cTrunk = new THREE.Mesh(cTrunkGeo, cedarTrunkMat);
  cTrunk.position.y = 2.2;
  cTrunk.castShadow = true;
  cedarGroup.add(cTrunk);
  [2.7, 3.6, 4.45].forEach((by, i) => {
    const bough = new THREE.Mesh(boughGeo, cedarLeafMat);
    bough.scale.setScalar(1 - i * 0.22);
    bough.position.y = by;
    bough.castShadow = true;
    cedarGroup.add(bough);
  });
  const fallenBranch = new THREE.Mesh(logGeo, cedarTrunkMat);
  fallenBranch.rotation.z = Math.PI / 2;
  fallenBranch.rotation.y = 0.6;
  fallenBranch.position.set(1.25, 0.13, 0.75);
  cedarGroup.add(fallenBranch);
  cedarGroup.position.set(-20.4, 0, 3.8);
  scene.add(cedarGroup);

  // 7. Standleiding "Grijs Gebied" Exterior Pipe Rig (2019–2026)
  const vPipeGeo = new THREE.CylinderGeometry(0.13, 0.13, 5.4, 12);
  const hPipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 12);
  const flangeGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.16, 14);
  const wheelValveGeo = new THREE.TorusGeometry(0.18, 0.035, 8, 16);
  disposables.push(vPipeGeo, hPipeGeo, flangeGeo, wheelValveGeo);

  const pipeGroup = new THREE.Group();
  const vPipe = new THREE.Mesh(vPipeGeo, copperPipeMat);
  vPipe.position.set(0, 2.7, 0);
  vPipe.castShadow = true;
  const hPipe = new THREE.Mesh(hPipeGeo, stoneMat);
  hPipe.rotation.z = Math.PI / 2;
  hPipe.position.set(-0.75, 1.6, 0);
  const flange = new THREE.Mesh(flangeGeo, brassMat);
  flange.position.set(0, 1.6, 0);
  const valve = new THREE.Mesh(wheelValveGeo, redValveMat);
  valve.position.set(0, 1.6, 0.22);
  pipeGroup.add(vPipe, hPipe, flange, valve);
  pipeGroup.position.set(13.5, 0, 6.22);
  scene.add(pipeGroup);

  // 8. Tweede ALV Archival Lectern (2018–2019 Precedent)
  const pedGeo = new THREE.CylinderGeometry(0.28, 0.42, 1.05, 8);
  const deskGeo = new THREE.BoxGeometry(0.95, 0.1, 0.65);
  const openPageGeo = new THREE.BoxGeometry(0.76, 0.06, 0.48);
  disposables.push(pedGeo, deskGeo, openPageGeo);

  const lecternGroup = new THREE.Group();
  const ped = new THREE.Mesh(pedGeo, stoneMat);
  ped.position.y = 0.525;
  ped.castShadow = true;
  const desk = new THREE.Mesh(deskGeo, woodMat);
  desk.position.set(0, 1.08, 0);
  desk.rotation.x = 0.25;
  desk.castShadow = true;
  const pages = new THREE.Mesh(openPageGeo, gullWhiteMat);
  pages.position.set(0, 1.13, 0);
  pages.rotation.x = 0.25;
  lecternGroup.add(ped, desk, pages);
  lecternGroup.position.set(-5.5, 0, 12.9);
  scene.add(lecternGroup);

  // 9. Lucellestraat 23-1 Real Damage Photos Board + CV-Ketel & Rietplafond-gat Diorama
  const texLoader = new THREE.TextureLoader();
  const damagePhotoPaths = [
    assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
    assetUrl('/assets/aistudio/IMG_0274_991e35ab.JPG'),
    assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
    assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
    assetUrl('/assets/aistudio/IMG_6834_4deccd60.JPG'),
    assetUrl('/assets/aistudio/IMG_0284_2938464f.JPG'),
    assetUrl('/assets/aistudio/IMG_6831_cc59f23c.JPG'),
  ];
  const photoMats = damagePhotoPaths.map((path) => {
    const tex = texLoader.load(path);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.05 });
    disposables.push(tex, mat);
    return mat;
  });

  const boardBackGeo = new THREE.BoxGeometry(3.85, 2.05, 0.1);
  const photoPlaneGeo = new THREE.PlaneGeometry(0.68, 0.84);
  const headerBoardGeo = new THREE.BoxGeometry(3.85, 0.34, 0.12);
  const legPostGeo = new THREE.BoxGeometry(0.1, 1.45, 0.1);
  const headerTex = createSignTexture(
    '23-1: "GEEN GEBREKEN OP DIT MOMENT"',
    'NOTULEN 9 DEC 2026 VS. 7 FOTO’S (18 DEC)',
    '#7f1d1d'
  );
  const headerMat = new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.48 });
  disposables.push(boardBackGeo, photoPlaneGeo, headerBoardGeo, legPostGeo, headerTex, headerMat);

  const createPhotoBoard = () => {
    const grp = new THREE.Group();
    [-1.65, 1.65].forEach((lx) => {
      const leg = new THREE.Mesh(legPostGeo, stoneMat);
      leg.position.set(lx, 0.72, 0);
      leg.castShadow = true;
      grp.add(leg);
    });
    const back = new THREE.Mesh(boardBackGeo, woodMat);
    back.position.set(0, 1.72, 0);
    back.castShadow = true;
    grp.add(back);

    const header = new THREE.Mesh(headerBoardGeo, headerMat);
    header.position.set(0, 2.9, 0.01);
    grp.add(header);

    const photoLayout: [number, number][] = [
      [-1.32, 2.22],
      [-0.44, 2.22],
      [0.44, 2.22],
      [1.32, 2.22],
      [-0.88, 1.24],
      [0, 1.24],
      [0.88, 1.24],
    ];
    photoLayout.forEach(([px, py], i) => {
      const p = new THREE.Mesh(photoPlaneGeo, photoMats[i]);
      p.position.set(px, py, 0.06);
      grp.add(p);
    });
    return grp;
  };

  // 9a. Rooftop evidence board right beside dak-gevolgschade (23-1) and player spawn
  const roofPhotoBoard = createPhotoBoard();
  roofPhotoBoard.position.set(-12.3, BUILDING_BOUNDS.roofY, 1.4);
  roofPhotoBoard.rotation.y = 0.55;
  scene.add(roofPhotoBoard);

  // 9b. Street-side CV-ketel + yellow/green tape + twin ducts + loose plank + exposed reed ceiling slab
  const boilerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.12 });
  const tapeYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 });
  const tapeGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
  const metalDuctMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.8 });
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.85 });
  const holeDarkMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x855834, roughness: 0.95 });
  const plasterGreyMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 });
  disposables.push(
    boilerWhiteMat,
    tapeYellowMat,
    tapeGreenMat,
    metalDuctMat,
    plankMat,
    holeDarkMat,
    reedMat,
    plasterGreyMat
  );

  const boilerGeo = new THREE.BoxGeometry(0.72, 1.15, 0.52);
  const tapeBandGeo = new THREE.BoxGeometry(0.74, 0.06, 0.54);
  const ductVertGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.48, 12);
  const plankGeo = new THREE.BoxGeometry(0.98, 0.05, 0.68);
  const ceilingSlabGeo = new THREE.BoxGeometry(1.5, 0.14, 1.0);
  const ceilingHoleGeo = new THREE.BoxGeometry(0.78, 0.18, 0.58);
  const reedStripGeo = new THREE.BoxGeometry(0.68, 0.03, 0.05);
  const crackWallGeo = new THREE.BoxGeometry(0.18, 2.35, 1.05);
  const crackScarGeo = new THREE.BoxGeometry(0.2, 1.65, 0.28);
  disposables.push(
    boilerGeo,
    tapeBandGeo,
    ductVertGeo,
    plankGeo,
    ceilingSlabGeo,
    ceilingHoleGeo,
    reedStripGeo,
    crackWallGeo,
    crackScarGeo
  );

  const diorama = new THREE.Group();
  // Cracked plaster wall pillar
  const wall = new THREE.Mesh(crackWallGeo, boilerWhiteMat);
  wall.position.set(-0.75, 1.18, -0.2);
  wall.castShadow = true;
  const scar = new THREE.Mesh(crackScarGeo, plasterGreyMat);
  scar.position.set(-0.74, 1.18, 0.04);
  const crackLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 1.48, 0.06),
    holeDarkMat
  );
  disposables.push(crackLine.geometry);
  crackLine.position.set(-0.73, 1.18, 0.15);
  diorama.add(wall, scar, crackLine);

  // White CV-ketel with yellow/green painter's tape
  const boiler = new THREE.Mesh(boilerGeo, boilerWhiteMat);
  boiler.position.set(0.0, 0.58, 0);
  boiler.castShadow = true;
  const tapeY = new THREE.Mesh(tapeBandGeo, tapeYellowMat);
  tapeY.position.set(0.0, 0.92, 0);
  const tapeG = new THREE.Mesh(tapeBandGeo, tapeGreenMat);
  tapeG.position.set(0.0, 0.68, 0);
  diorama.add(boiler, tapeY, tapeG);

  // Loose wooden plank balanced on boiler
  const plank = new THREE.Mesh(plankGeo, plankMat);
  plank.position.set(0.02, 1.19, 0.05);
  plank.rotation.z = -0.06;
  plank.castShadow = true;
  diorama.add(plank);

  // Twin curved metal exhaust ducts
  [-0.14, 0.14].forEach((dx) => {
    const duct = new THREE.Mesh(ductVertGeo, metalDuctMat);
    duct.position.set(dx, 1.44, -0.05);
    duct.rotation.x = 0.25;
    diorama.add(duct);
  });

  // Floating cut-away damaged reed ceiling ("rietplafond") above boiler
  const ceilSlab = new THREE.Mesh(ceilingSlabGeo, boilerWhiteMat);
  ceilSlab.position.set(0.0, 2.28, -0.05);
  ceilSlab.castShadow = true;
  const ceilHole = new THREE.Mesh(ceilingHoleGeo, holeDarkMat);
  ceilHole.position.set(0.02, 2.27, 0.04);
  diorama.add(ceilSlab, ceilHole);

  for (let r = 0; r < 5; r++) {
    const reed = new THREE.Mesh(reedStripGeo, reedMat);
    reed.position.set(0.02, 2.21, -0.14 + r * 0.08);
    reed.rotation.y = (r % 2 === 0 ? 1 : -1) * 0.09;
    diorama.add(reed);
  }

  // Mini photo strip beside the CV-ketel diorama
  const streetPhotoBoard = createPhotoBoard();
  streetPhotoBoard.scale.setScalar(0.86);
  streetPhotoBoard.position.set(2.25, 0, -0.2);
  diorama.add(streetPhotoBoard);

  diorama.position.set(0.55, 0, 7.25);
  scene.add(diorama);

  // 10. July-September 2022 Email Thread Mailbox & "Zie de Website / Verdwenen Maart-ALV" Sign
  const mailSignTex = createSignTexture(
    'JUL 2022: "ZIE DE WEBSITE"',
    'MAART-ALV: NOOIT GEHOUDEN · TC 23-1 & 35-3',
    '#1e3a8a'
  );
  const mailSignMat = new THREE.MeshStandardMaterial({ map: mailSignTex, roughness: 0.45 });
  const mailboxBlueMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35, metalness: 0.25 });
  const paperStackMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const mailPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.35, 10);
  const mailBoxGeo = new THREE.BoxGeometry(0.56, 0.42, 0.36);
  const mailSlotGeo = new THREE.BoxGeometry(0.38, 0.05, 0.38);
  const mailBoardGeo = new THREE.BoxGeometry(2.15, 0.68, 0.08);
  const envelopeGeo = new THREE.BoxGeometry(0.34, 0.03, 0.24);
  disposables.push(
    mailSignTex,
    mailSignMat,
    mailboxBlueMat,
    paperStackMat,
    mailPostGeo,
    mailBoxGeo,
    mailSlotGeo,
    mailBoardGeo,
    envelopeGeo
  );

  const mailGroup = new THREE.Group();
  const mPost = new THREE.Mesh(mailPostGeo, stoneMat);
  mPost.position.set(-0.7, 0.675, 0);
  mPost.castShadow = true;
  const mBox = new THREE.Mesh(mailBoxGeo, mailboxBlueMat);
  mBox.position.set(-0.7, 1.25, 0);
  mBox.castShadow = true;
  const mSlot = new THREE.Mesh(mailSlotGeo, holeDarkMat);
  mSlot.position.set(-0.7, 1.32, 0.01);
  // Overflowing unanswered emails around the base
  [
    [-0.95, 0.04, 0.25, 0.3],
    [-0.45, 0.04, 0.35, -0.45],
    [-0.72, 0.07, 0.28, 0.8],
  ].forEach(([ex, ey, ez, ry]) => {
    const env = new THREE.Mesh(envelopeGeo, paperStackMat);
    env.position.set(ex, ey, ez);
    env.rotation.y = ry;
    mailGroup.add(env);
  });

  const sLegL = new THREE.Mesh(legPostGeo, woodMat);
  sLegL.position.set(0.35, 0.72, 0);
  sLegL.castShadow = true;
  const sLegR = new THREE.Mesh(legPostGeo, woodMat);
  sLegR.position.set(1.35, 0.72, 0);
  sLegR.castShadow = true;
  const mailBoard = new THREE.Mesh(mailBoardGeo, mailSignMat);
  mailBoard.position.set(0.85, 1.48, 0.02);
  mailBoard.castShadow = true;

  mailGroup.add(mPost, mBox, mSlot, sLegL, sLegR, mailBoard);
  mailGroup.position.set(6.5, 0, 10.25);
  scene.add(mailGroup);

  // 11. "Duurzaamheidscommissie" Deflection Sign & "pet 1 jan 2027" Plaque beside ALV Podium
  const alvMetaTex = createSignTexture(
    'VRAGEN? → DUURZAAMHEIDSCOMMISSIE',
    'NOTULEN: "PET" [sic] 1 JAN 2027 · 31-1: OK!',
    '#3f6212'
  );
  const alvMetaMat = new THREE.MeshStandardMaterial({ map: alvMetaTex, roughness: 0.45 });
  const alvMetaBoardGeo = new THREE.BoxGeometry(2.3, 0.72, 0.08);
  disposables.push(alvMetaTex, alvMetaMat, alvMetaBoardGeo);

  const metaSign = new THREE.Group();
  const mlL = new THREE.Mesh(legPostGeo, woodMat);
  mlL.position.set(-0.85, 0.72, 0);
  mlL.castShadow = true;
  const mlR = new THREE.Mesh(legPostGeo, woodMat);
  mlR.position.set(0.85, 0.72, 0);
  mlR.castShadow = true;
  const metaBoard = new THREE.Mesh(alvMetaBoardGeo, alvMetaMat);
  metaBoard.position.set(0, 1.48, 0.02);
  metaBoard.castShadow = true;
  metaSign.add(mlL, mlR, metaBoard);
  metaSign.position.set(2.95, 0, 13.95);
  metaSign.rotation.y = -0.22;
  scene.add(metaSign);

  // 12. Highlight Marker on the 23-1 Dossier Apartment Window (Lucellestraat 23-1, 1st floor)
  const homeFrameMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const homeSignTex = createSignTexture('DOSSIERPAND: NR. 23-1', '1E VERDIEPING · SCHADE € 4.906,36', '#b45309');
  const homeSignMat = new THREE.MeshStandardMaterial({ map: homeSignTex, roughness: 0.4 });
  const homeBorderGeo = new THREE.BoxGeometry(1.62, 1.12, 0.06);
  const homeSignGeo = new THREE.BoxGeometry(1.9, 0.48, 0.06);
  const homePinGeo = new THREE.ConeGeometry(0.18, 0.45, 4);
  disposables.push(homeFrameMat, homeSignTex, homeSignMat, homeBorderGeo, homeSignGeo, homePinGeo);

  const homeGroup = new THREE.Group();
  const hBorder = new THREE.Mesh(homeBorderGeo, homeFrameMat);
  hBorder.position.set(-0.5, 2.6, 6.01);
  const hSign = new THREE.Mesh(homeSignGeo, homeSignMat);
  hSign.position.set(-0.5, 1.88, 6.14);
  const hPin = new THREE.Mesh(homePinGeo, homeFrameMat);
  hPin.rotation.x = Math.PI;
  hPin.position.set(-0.5, 3.45, 6.2);
  homeGroup.add(hBorder, hSign, hPin);
  scene.add(homeGroup);
}

function createHazardMesh(
  hazard: HazardConfig,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  if (hazard.type === 'belofte') {
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.4,
    });
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      roughness: 0.2,
      metalness: 0.6,
    });
    disposables.push(coreMat, haloMat);

    const coreGeo = new THREE.IcosahedronGeometry(0.45, 0);
    const haloGeo = new THREE.TorusGeometry(0.68, 0.05, 8, 24);
    disposables.push(coreGeo, haloGeo);

    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 0.85;
    core.castShadow = true;

    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = 0.85;
    halo.rotation.x = Math.PI / 2.6;

    group.add(core, halo);
  } else {
    // Frost / Roof leak hazard puddle
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.7,
    });
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.5,
      roughness: 0.15,
    });
    disposables.push(puddleMat, dropMat);

    const puddleGeo = new THREE.CylinderGeometry(0.95, 1.0, 0.06, 20);
    const dropGeo = new THREE.OctahedronGeometry(0.24, 0);
    disposables.push(puddleGeo, dropGeo);

    const puddle = new THREE.Mesh(puddleGeo, puddleMat);
    puddle.position.y = 0.04;
    const drop = new THREE.Mesh(dropGeo, dropMat);
    drop.position.y = 0.7;

    group.add(puddle, drop);
  }

  group.position.set(hazard.position[0], hazard.position[1], hazard.position[2]);
  return group;
}

export function buildLucellestraatWorld(
  scene: THREE.Scene,
  maxAniso: number
): WorldContext {
  const disposables: Array<{ dispose: () => void }> = [];

  const bitumenTex = createBitumenRoofTexture(maxAniso);
  const brickTex = createAmsterdamBrickTexture(maxAniso);
  const souterrainTex = createSouterrainBrickTexture(maxAniso);
  const pavingTex = createPavingTexture(maxAniso);
  const roadTex = createRoadKlinkerTexture(maxAniso);
  const shadowTex = createContactShadowTexture();
  const buildingSignTex = createSignTexture(
    'LUCELLESTRAAT 1 – 35',
    'VvE AMSTERDAM WEST · 1939'
  );
  const alvSignTex = createSignTexture(
    'ALV 9 DEC 2026 · "ALLES GOED!"',
    '391 / 721 STEMMEN · EXCUUS: JUSTEN',
    '#0f172a'
  );
  const skyTex = createCinematicSkyTexture();
  const sunGlowTex = createSunGlowTexture();
  const sunMat = new THREE.SpriteMaterial({
    map: sunGlowTex,
    color: 0xffe2b0,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunSprite = new THREE.Sprite(sunMat);
  sunSprite.position.set(20, 30, -45);
  sunSprite.scale.set(48, 48, 1);
  scene.add(sunSprite);
  disposables.push(
    bitumenTex,
    brickTex,
    souterrainTex,
    pavingTex,
    roadTex,
    shadowTex,
    buildingSignTex,
    alvSignTex,
    skyTex,
    sunGlowTex,
    sunMat
  );

  // Shared Architectural Materials
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.84, metalness: 0.02 });
  const souterrainBrickMat = new THREE.MeshStandardMaterial({ map: souterrainTex, roughness: 0.86, metalness: 0.03 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.82 });
  const overstekMat = new THREE.MeshStandardMaterial({ color: 0xede6cf, roughness: 0.58 });
  const roofMat = new THREE.MeshStandardMaterial({ map: bitumenTex, roughness: 0.78, metalness: 0.08 });
  const pavingMat = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.88, metalness: 0.02 });
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, metalness: 0.04 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82, metalness: 0.05 });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x2c4257,
    roughness: 0.14,
    metalness: 0.65,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
  const sillMat = new THREE.MeshStandardMaterial({ color: 0x4b3d33, roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88 });
  const paintWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.35 });
  disposables.push(
    brickMat,
    souterrainBrickMat,
    plinthMat,
    overstekMat,
    roofMat,
    pavingMat,
    roadMat,
    aluminumMat,
    darkMetalMat,
    concreteMat,
    windowGlassMat,
    frameMat,
    sillMat,
    hedgeMat,
    paintWhiteMat,
    rampMat
  );

  // 1. Extended Ground Terrain: Concrete Stoeptegels + Red-Brown Klinker Lucellestraat Roadway
  const groundGeo = new THREE.PlaneGeometry(160, 160);
  const roadGeo = new THREE.PlaneGeometry(76, 5.8);
  const curbGeo = new THREE.BoxGeometry(76, 0.07, 0.22);
  const dashGeo = new THREE.BoxGeometry(0.45, 0.02, 0.9);
  disposables.push(groundGeo, roadGeo, curbGeo, dashGeo);

  const ground = new THREE.Mesh(groundGeo, pavingMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const road = new THREE.Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.015, 12.1);
  road.receiveShadow = true;
  scene.add(road);

  const curbNear = new THREE.Mesh(curbGeo, concreteMat);
  curbNear.position.set(0, 0.035, 9.15);
  const curbFar = new THREE.Mesh(curbGeo, concreteMat);
  curbFar.position.set(0, 0.035, 15.05);
  scene.add(curbNear, curbFar);

  // White dashed speed-bump / lane ticks on the klinker street (matching photo)
  [-13.5, 13.5].forEach((bumpX) => {
    [-1.6, -0.5, 0.6, 1.7].forEach((dz) => {
      const dash = new THREE.Mesh(dashGeo, paintWhiteMat);
      dash.position.set(bumpX, 0.022, 12.1 + dz);
      scene.add(dash);
    });
  });

  // 2. Lucellestraat 1-35 Apartment Block (28m x 6.4m x 12m, authentic ochre brick + cream overstek)
  const buildingGroup = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(28, BUILDING_BOUNDS.roofY, 12);
  const roofDeckGeo = new THREE.BoxGeometry(28.05, 0.18, 12.05);
  const overstekGeo = new THREE.BoxGeometry(28.75, 0.28, 12.85);
  const plinthGeo = new THREE.BoxGeometry(28.12, 0.26, 12.12);
  const souterrainStripGeo = new THREE.BoxGeometry(28.08, 0.56, 12.06);
  const souterrainGlassGeo = new THREE.BoxGeometry(27.2, 0.28, 12.1);
  const pierGeo = new THREE.BoxGeometry(0.32, 0.54, 12.16);
  disposables.push(bodyGeo, roofDeckGeo, overstekGeo, plinthGeo, souterrainStripGeo, souterrainGlassGeo, pierGeo);

  const buildingBody = new THREE.Mesh(bodyGeo, brickMat);
  buildingBody.position.y = BUILDING_BOUNDS.roofY / 2;
  buildingBody.castShadow = true;
  buildingBody.receiveShadow = true;
  buildingGroup.add(buildingBody);

  // White concrete base plinth & dark souterrain pier band (visible at street level in photo)
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = 0.13;
  plinth.receiveShadow = true;
  const souterrainGlass = new THREE.Mesh(souterrainGlassGeo, windowGlassMat);
  souterrainGlass.position.y = 0.54;
  buildingGroup.add(plinth, souterrainGlass);

  // Alternating dark souterrain brick piers along front & back
  for (let px = -13.2; px <= 13.2; px += 1.45) {
    const pier = new THREE.Mesh(pierGeo, souterrainBrickMat);
    pier.position.set(px, 0.54, 0);
    buildingGroup.add(pier);
  }

  // Prominent Cream Wooden Overhang ("Overstek / Boeiboorden") along roof perimeter
  const overstek = new THREE.Mesh(overstekGeo, overstekMat);
  overstek.position.y = BUILDING_BOUNDS.roofY - 0.16;
  overstek.castShadow = true;
  overstek.receiveShadow = true;
  buildingGroup.add(overstek);

  const roofDeck = new THREE.Mesh(roofDeckGeo, roofMat);
  roofDeck.position.y = BUILDING_BOUNDS.roofY - 0.08;
  roofDeck.receiveShadow = true;
  buildingGroup.add(roofDeck);

  // 2b. Authentic White Kunststof Kozijnen Windows (4 residential storeys above souterrain)
  const portiekXs = [-10.5, -4.5, 1.5, 6.8];
  const windowCols = [-12.6, -7.8, -6.2, -2.4, -0.5, 3.6, 5.1, 9.2, 11.4];
  const floorYs = [1.42, 2.6, 3.78, 4.96];

  const winFrameGeo = new THREE.BoxGeometry(1.44, 0.94, 0.1);
  const winPaneGeo = new THREE.BoxGeometry(1.3, 0.8, 0.12);
  const winMullionGeo = new THREE.BoxGeometry(0.08, 0.84, 0.14);
  const winSillGeo = new THREE.BoxGeometry(1.5, 0.06, 0.18);
  disposables.push(winFrameGeo, winPaneGeo, winMullionGeo, winSillGeo);

  const totalWin = windowCols.length * floorYs.length * 2;
  const frameInst = new THREE.InstancedMesh(winFrameGeo, frameMat, totalWin);
  const paneInst = new THREE.InstancedMesh(winPaneGeo, windowGlassMat, totalWin);
  const mullionInst = new THREE.InstancedMesh(winMullionGeo, frameMat, totalWin);
  const sillInst = new THREE.InstancedMesh(winSillGeo, sillMat, totalWin);

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const side of [1, -1]) {
    for (const fy of floorYs) {
      for (const wx of windowCols) {
        dummy.position.set(wx, fy, side * 6.02);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        frameInst.setMatrixAt(idx, dummy.matrix);
        paneInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(wx - 0.18, fy, side * 6.03);
        dummy.updateMatrix();
        mullionInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(wx, fy - 0.49, side * 6.06);
        dummy.updateMatrix();
        sillInst.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
  }
  [frameInst, paneInst, mullionInst, sillInst].forEach((inst) => {
    inst.computeBoundingSphere();
    buildingGroup.add(inst);
  });

  // 2c. Four Vertical Trappenhuis Stairwell Shafts & Curved Portiek Canopies ("Luifels")
  const shaftFrameGeo = new THREE.BoxGeometry(0.95, 4.75, 0.14);
  const shaftGlassGeo = new THREE.BoxGeometry(0.76, 4.58, 0.16);
  const doorGeo = new THREE.BoxGeometry(0.9, 1.85, 0.14);
  const canopyGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.55, 14, 1, false, 0, Math.PI);
  disposables.push(shaftFrameGeo, shaftGlassGeo, doorGeo, canopyGeo);

  portiekXs.forEach((px) => {
    // Vertical stairwell glass shaft on front facade
    const shaftF = new THREE.Mesh(shaftFrameGeo, frameMat);
    shaftF.position.set(px, 3.65, 6.04);
    const shaftG = new THREE.Mesh(shaftGlassGeo, windowGlassMat);
    shaftG.position.set(px, 3.65, 6.05);
    buildingGroup.add(shaftF, shaftG);

    // Entrance door + curved half-cylinder luifel canopy (matching photo!)
    const door = new THREE.Mesh(doorGeo, darkMetalMat);
    door.position.set(px, 0.95, 6.04);
    const canopy = new THREE.Mesh(canopyGeo, aluminumMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(px, 2.02, 6.28);
    canopy.castShadow = true;
    buildingGroup.add(door, canopy);
  });

  // 2d. Low Green Facade Hedge Strips ("Gevelgroen / Struiken" along sidewalk)
  const hedgeSegments: [number, number][] = [
    [-12.4, 2.4],
    [-7.5, 4.2],
    [-1.5, 4.2],
    [4.15, 3.6],
    [10.5, 5.6],
  ];
  hedgeSegments.forEach(([hx, hw]) => {
    const hGeo = new THREE.BoxGeometry(hw, 0.56, 0.58);
    disposables.push(hGeo);
    const hedge = new THREE.Mesh(hGeo, hedgeMat);
    hedge.position.set(hx, 0.28, 6.45);
    hedge.castShadow = true;
    hedge.receiveShadow = true;
    scene.add(hedge);
  });

  // Street Sign Plaque mounted cleanly on front fascia
  const signGeo = new THREE.PlaneGeometry(3.8, 1.15);
  const signMat = new THREE.MeshStandardMaterial({ map: buildingSignTex, roughness: 0.45 });
  disposables.push(signGeo, signMat);
  const facadeSign = new THREE.Mesh(signGeo, signMat);
  facadeSign.position.set(-1.5, 5.75, 6.45);
  buildingGroup.add(facadeSign);

  // Roof Parapet & Aluminium Daktrim (with north/south/west edges + opening on east bridge)
  const trimNSGeo = new THREE.BoxGeometry(28.3, 0.34, 0.24);
  const trimWGeo = new THREE.BoxGeometry(0.24, 0.34, 12.2);
  const trimE1Geo = new THREE.BoxGeometry(0.24, 0.34, 3.5);
  const trimE2Geo = new THREE.BoxGeometry(0.24, 0.34, 5.5);
  disposables.push(trimNSGeo, trimWGeo, trimE1Geo, trimE2Geo);

  const parapetN = new THREE.Mesh(trimNSGeo, aluminumMat);
  parapetN.position.set(0, BUILDING_BOUNDS.roofY + 0.16, -6.02);
  parapetN.castShadow = true;

  const parapetS = new THREE.Mesh(trimNSGeo, aluminumMat);
  parapetS.position.set(0, BUILDING_BOUNDS.roofY + 0.16, 6.02);
  parapetS.castShadow = true;

  const parapetW = new THREE.Mesh(trimWGeo, aluminumMat);
  parapetW.position.set(-14.02, BUILDING_BOUNDS.roofY + 0.16, 0);
  parapetW.castShadow = true;

  const parapetEN = new THREE.Mesh(trimE1Geo, aluminumMat);
  parapetEN.position.set(14.02, BUILDING_BOUNDS.roofY + 0.16, -4.25);

  const parapetES = new THREE.Mesh(trimE2Geo, aluminumMat);
  parapetES.position.set(14.02, BUILDING_BOUNDS.roofY + 0.16, 3.25);

  buildingGroup.add(parapetN, parapetS, parapetW, parapetEN, parapetES);
  scene.add(buildingGroup);

  // 3. Rooftop Architectural Features (matching 2022 & 2026 Total Top Care PDFs)
  // 3a. Brick Chimneys ("Schoorstenen")
  const chimneyPositions: [number, number][] = [
    [-9.2, -3.4],
    [5.5, -3.6],
    [0.8, -3.8],
  ];
  chimneyPositions.forEach(([cx, cz]) => {
    const ch = createChimneyGroup(brickMat, concreteMat, darkMetalMat, aluminumMat, disposables);
    ch.position.set(cx, BUILDING_BOUNDS.roofY, cz);
    scene.add(ch);
  });

  // 3b. Ventilation Stacks ("Ontluchtingen")
  const ventPositions: [number, number][] = [
    [-11.5, -1.2],
    [-6.2, -1.8],
    [-1.2, 0.8],
    [3.8, -1.5],
    [8.2, -1.2],
    [11.0, -3.5],
  ];
  ventPositions.forEach(([vx, vz]) => {
    const vent = createVentStackGroup(aluminumMat, darkMetalMat, disposables);
    vent.position.set(vx, BUILDING_BOUNDS.roofY, vz);
    scene.add(vent);
  });

  // 3c. Valbeveiliging Anchor Posts & Steel Lifeline Cable (2022 Photo 2)
  const anchorPoints: THREE.Vector3[] = [];
  [-11, -5.5, 0, 5.5, 11].forEach((ax) => {
    const post = createSafetyAnchorGroup(aluminumMat, aluminumMat, disposables);
    post.position.set(ax, BUILDING_BOUNDS.roofY, 0.4);
    scene.add(post);
    anchorPoints.push(new THREE.Vector3(ax, BUILDING_BOUNDS.roofY + 0.44, 0.4));
  });
  const cableCurve = new THREE.CatmullRomCurve3(anchorPoints);
  const cableGeo = new THREE.TubeGeometry(cableCurve, 32, 0.025, 6, false);
  disposables.push(cableGeo);
  const cableMesh = new THREE.Mesh(cableGeo, darkMetalMat);
  scene.add(cableMesh);

  // 3d. Plooivorming raised blisters on bitumen (2026 PDF defect)
  const blisterGeo = new THREE.SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45);
  disposables.push(blisterGeo);
  [
    [-8.5, -1.5],
    [-4.2, 1.4],
    [7.2, 1.5],
  ].forEach(([bx, bz]) => {
    const blister = new THREE.Mesh(blisterGeo, roofMat);
    blister.scale.set(1.4, 0.22, 0.7);
    blister.position.set(bx, BUILDING_BOUNDS.roofY - 0.02, bz);
    scene.add(blister);
  });

  // 4. Exterior Staircase Ramp (connects Courtyard to Roof smoothly)
  const rampLen = Math.hypot(STAIR_RAMP.startZ - STAIR_RAMP.endZ, BUILDING_BOUNDS.roofY);
  const rampSlopeAngle = Math.atan2(BUILDING_BOUNDS.roofY, STAIR_RAMP.startZ - STAIR_RAMP.endZ);
  const rampGeo = new THREE.BoxGeometry(STAIR_RAMP.maxX - STAIR_RAMP.minX, 0.35, rampLen);
  const bridgeGeo = new THREE.BoxGeometry(
    STAIR_RAMP.bridgeMaxX - STAIR_RAMP.bridgeMinX,
    0.35,
    STAIR_RAMP.bridgeMaxZ - STAIR_RAMP.bridgeMinZ
  );
  disposables.push(rampGeo, bridgeGeo);

  const rampMesh = new THREE.Mesh(rampGeo, rampMat);
  rampMesh.position.set(
    (STAIR_RAMP.minX + STAIR_RAMP.maxX) / 2,
    BUILDING_BOUNDS.roofY / 2 - 0.14,
    (STAIR_RAMP.startZ + STAIR_RAMP.endZ) / 2
  );
  rampMesh.rotation.x = rampSlopeAngle;
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  scene.add(rampMesh);

  // Subtle step risers along the ramp for visual readability
  const stepGeo = new THREE.BoxGeometry(STAIR_RAMP.maxX - STAIR_RAMP.minX - 0.1, 0.12, 0.35);
  disposables.push(stepGeo);
  const stepCount = 16;
  const stepsInst = new THREE.InstancedMesh(stepGeo, aluminumMat, stepCount);
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    dummy.position.set(
      (STAIR_RAMP.minX + STAIR_RAMP.maxX) / 2,
      t * BUILDING_BOUNDS.roofY + 0.04,
      STAIR_RAMP.startZ - t * (STAIR_RAMP.startZ - STAIR_RAMP.endZ)
    );
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    stepsInst.setMatrixAt(i, dummy.matrix);
  }
  stepsInst.computeBoundingSphere();
  scene.add(stepsInst);

  const bridgeMesh = new THREE.Mesh(bridgeGeo, rampMat);
  bridgeMesh.position.set(
    (STAIR_RAMP.bridgeMinX + STAIR_RAMP.bridgeMaxX) / 2,
    BUILDING_BOUNDS.roofY - 0.18,
    (STAIR_RAMP.bridgeMinZ + STAIR_RAMP.bridgeMaxZ) / 2
  );
  bridgeMesh.receiveShadow = true;
  scene.add(bridgeMesh);

  // 5. Courtyard Features: Hek bij Nr. 1 + Bergingengang + ALV Podium + Dutch Bikes
  // 5a. Hek bij Nr. 1 (Actiepunt Deurdranger)
  const gateGroup = new THREE.Group();
  const gatePostGeo = new THREE.BoxGeometry(0.22, 1.8, 0.22);
  const gatePanelGeo = new THREE.BoxGeometry(1.8, 1.5, 0.08);
  disposables.push(gatePostGeo, gatePanelGeo);

  const postL = new THREE.Mesh(gatePostGeo, darkMetalMat);
  postL.position.set(-16.8, 0.9, 12.2);
  postL.castShadow = true;
  const postR = new THREE.Mesh(gatePostGeo, darkMetalMat);
  postR.position.set(-14.6, 0.9, 12.2);
  postR.castShadow = true;
  const gateDoor = new THREE.Mesh(gatePanelGeo, darkMetalMat);
  gateDoor.position.set(-15.7, 0.85, 12.4);
  gateDoor.rotation.y = 0.35; // propped open because deurdranger is missing!
  gateGroup.add(postL, postR, gateDoor);

  const gateDoorCloser = new THREE.Group();
  const closerGeo = new THREE.BoxGeometry(0.45, 0.14, 0.14);
  disposables.push(closerGeo);
  const closerMesh = new THREE.Mesh(closerGeo, aluminumMat);
  closerMesh.position.set(-15.7, 1.55, 12.22);
  gateDoorCloser.add(closerMesh);
  gateDoorCloser.visible = false; // Becomes visible once player installs it!
  gateGroup.add(gateDoorCloser);
  scene.add(gateGroup);

  // 5b. Bergingengang clutter boxes (Notulen punt 5 & 8)
  const bergingBoxes = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const crateGeo = new THREE.BoxGeometry(0.75, 0.65, 0.75);
  disposables.push(crateMat, crateGeo);
  [
    [2.8, 0.33, 11.2],
    [3.6, 0.33, 11.5],
    [3.1, 0.95, 11.3],
  ].forEach(([cx, cy, cz]) => {
    const c = new THREE.Mesh(crateGeo, crateMat);
    c.position.set(cx, cy, cz);
    c.castShadow = true;
    bergingBoxes.add(c);
  });
  scene.add(bergingBoxes);

  // 5b-2. Bergingslamp zonder VvE-stroom (ALV 9 dec 2026, punt 8 Rondvraag)
  const lampPostGeo = new THREE.BoxGeometry(0.12, 2.35, 0.12);
  const lampArmGeo = new THREE.BoxGeometry(1.15, 0.12, 0.12);
  const cordGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8);
  const socketGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10);
  const bulbGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const plugGeo = new THREE.BoxGeometry(0.12, 0.16, 0.08);
  const prongGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.08, 6);
  const lampSignGeo = new THREE.BoxGeometry(2.05, 0.58, 0.08);
  const batteryBoxGeo = new THREE.BoxGeometry(0.28, 0.16, 0.18);
  const lampSignTex = createSignTexture(
    'LAMP MAG IN BERGING!',
    'GEEN VvE-ELEKTRICITEIT TOEGESTAAN (0 W)',
    '#854d0e'
  );
  const lampSignMat = new THREE.MeshStandardMaterial({ map: lampSignTex, roughness: 0.45 });
  const bergingLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    emissive: 0xfde047,
    emissiveIntensity: 0.05,
    roughness: 0.18,
  });
  const batteryMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 });
  const lampWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
  disposables.push(
    lampPostGeo,
    lampArmGeo,
    cordGeo,
    socketGeo,
    bulbGeo,
    plugGeo,
    prongGeo,
    lampSignGeo,
    batteryBoxGeo,
    lampSignTex,
    lampSignMat,
    bergingLampBulbMat,
    batteryMat,
    lampWoodMat
  );

  const lampRig = new THREE.Group();
  const lPost = new THREE.Mesh(lampPostGeo, lampWoodMat);
  lPost.position.set(-0.6, 1.175, 0);
  lPost.castShadow = true;
  const lArm = new THREE.Mesh(lampArmGeo, lampWoodMat);
  lArm.position.set(-0.08, 2.3, 0);
  lArm.castShadow = true;
  const lCord = new THREE.Mesh(cordGeo, darkMetalMat);
  lCord.position.set(0.32, 2.02, 0);
  const lSocket = new THREE.Mesh(socketGeo, darkMetalMat);
  lSocket.position.set(0.32, 1.72, 0);
  const lBulb = new THREE.Mesh(bulbGeo, bergingLampBulbMat);
  lBulb.position.set(0.32, 1.54, 0);

  // Unplugged power cord dangling into thin air (0 Watt VvE-stroom!)
  const danglingCord = new THREE.Mesh(cordGeo, darkMetalMat);
  danglingCord.position.set(-0.35, 1.45, 0.18);
  danglingCord.rotation.z = 0.18;
  const plugBody = new THREE.Mesh(plugGeo, aluminumMat);
  plugBody.position.set(-0.28, 1.14, 0.18);
  const prong1 = new THREE.Mesh(prongGeo, darkMetalMat);
  prong1.position.set(-0.31, 1.03, 0.18);
  const prong2 = new THREE.Mesh(prongGeo, darkMetalMat);
  prong2.position.set(-0.25, 1.03, 0.18);

  // Tiny AA battery box sitting next to the unplugged post
  const battery = new THREE.Mesh(batteryBoxGeo, batteryMat);
  battery.position.set(-0.2, 0.08, 0.2);
  battery.castShadow = true;

  // Cheeky sign mounted on top of the lamp post
  const lampSign = new THREE.Mesh(lampSignGeo, lampSignMat);
  lampSign.position.set(-0.05, 2.68, 0.04);
  lampSign.castShadow = true;

  lampRig.add(lPost, lArm, lCord, lSocket, lBulb, danglingCord, plugBody, prong1, prong2, battery, lampSign);
  lampRig.position.set(3.2, 0, 10.45);
  scene.add(lampRig);

  // 5c. ALV Podium (Bolsenbroek & Soomers)
  const { group: podiumGroup, ring: podiumRing, beam: quorumBeam } = createAlvPodium(
    alvSignTex,
    disposables
  );
  podiumGroup.position.set(ALV_PODIUM_POS[0], ALV_PODIUM_POS[1], ALV_PODIUM_POS[2]);
  scene.add(podiumGroup);

  // 5d. Parked Dutch Bicycles along the sidewalk
  [
    [-8.0, 7.6, 0.2],
    [-6.6, 7.7, -0.15],
    [7.5, 7.6, 0.3],
  ].forEach(([bx, bz, rot]) => {
    const bike = createDutchBike(disposables);
    bike.position.set(bx, 0, bz);
    bike.rotation.y = rot;
    scene.add(bike);
  });

  // 5e. Street cars: parked, two moving traffic cars, and the drivable hero lease car.
  const cars: CarActor[] = [];
  const addCar = (
    options: Parameters<typeof createCinematicCar>[0],
    x: number,
    z: number,
    yaw: number
  ): CarActor => {
    const car = createCinematicCar(options, disposables);
    car.group.position.set(x, 0, z);
    car.group.rotation.y = yaw;
    scene.add(car.group);
    cars.push(car);
    return car;
  };

  [
    { id: 'car-parked-31-1', name: 'Geparkeerde auto 31-1', color: 0x1e293b, plate: 'VVE-31-1', x: -11.5 },
    { id: 'car-parked-13-1', name: 'Geparkeerde auto 13-1', color: 0x991b1b, plate: 'VVE-13-1', x: -5.8 },
    { id: 'car-parked-35-3', name: 'Geparkeerde auto 35-3', color: 0x64748b, plate: 'VVE-35-3', x: -18.0 },
  ].forEach((def) => {
    addCar(
      {
        id: def.id,
        name: def.name,
        color: def.color,
        mode: 'parked',
        plate: def.plate,
        scale: 0.96,
      },
      def.x,
      16.0,
      0
    );
  });

  addCar(
    {
      id: 'car-traffic-taxi',
      name: 'Gele Taxi (met mening)',
      color: 0xfacc15,
      mode: 'traffic',
      plate: 'TAX-2016',
      character: true,
      laneZ: 10.8,
      direction: -1,
      speed: 4.6,
      scale: 0.9,
    },
    17,
    10.8,
    Math.PI
  );
  addCar(
    {
      id: 'car-traffic-pool',
      name: 'Blauwe Poolauto',
      color: 0x2563eb,
      mode: 'traffic',
      plate: 'VVE-2019',
      character: true,
      laneZ: 13.5,
      direction: 1,
      speed: 5.2,
      scale: 0.92,
    },
    -16,
    13.5,
    0
  );

  addCar(
    {
      id: 'leasebak-23-1',
      name: 'De Rode Leasebak',
      color: 0xdc2626,
      mode: 'hero',
      plate: 'VVE-23-1',
      character: true,
      laneZ: 15.65,
      direction: 1,
      speed: 0,
      scale: 1.02,
      spoiler: true,
      stripes: true,
      underglow: true,
    },
    9.8,
    15.65,
    -0.2
  );

  // 6. Natural Amsterdam Street Perimeter: Instanced Trees & Streetlamps (no boxed void wall!)
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 3.2, 8);
  const crownGeo = new THREE.DodecahedronGeometry(1.9, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
  disposables.push(trunkGeo, crownGeo, trunkMat, crownMat);

  const treeCoords: [number, number][] = [];
  for (let x = -32; x <= 32; x += 9) {
    treeCoords.push([x, -16]);
    treeCoords.push([x, 20]);
  }
  for (let z = -10; z <= 14; z += 8) {
    treeCoords.push([-24, z]);
    treeCoords.push([24, z]);
  }

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  const tint = new THREE.Color();

  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.85 + ((i * 37) % 30) / 100; // ±15% natural scale variation
    dummy.position.set(tx, 1.6 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.8 * s, tz);
    dummy.updateMatrix();
    crownsInst.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.24 + ((i % 4) - 1.5) * 0.02, 0.45, 0.25 + (i % 3) * 0.04);
    crownsInst.setColorAt(i, tint);
  });
  trunksInst.computeBoundingSphere();
  crownsInst.computeBoundingSphere();
  if (crownsInst.instanceColor) crownsInst.instanceColor.needsUpdate = true;
  scene.add(trunksInst, crownsInst);

  // Streetlamps (emissive globes + pole)
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.4, 8);
  const globeGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
  });
  disposables.push(poleGeo, globeGeo, globeMat);

  [
    [-12, 16.5],
    [12, 16.5],
    [-16, -9.5],
    [16, -9.5],
  ].forEach(([lx, lz]) => {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, darkMetalMat);
    pole.position.y = 2.2;
    const globe = new THREE.Mesh(globeGeo, globeMat);
    globe.position.y = 4.45;
    lamp.add(pole, globe);
    lamp.position.set(lx, 0, lz);
    scene.add(lamp);
  });

  // 7. Player Character (Renger Vegting)
  const player = createPlayerRig(shadowTex, disposables);
  player.root.position.set(-12.2, BUILDING_BOUNDS.roofY, 4.2); // Starts on the roof overlooking Lucellestraat!
  scene.add(player.root);

  // 8. Interactive Collectibles & Roof Inspection Beacons
  const collectibles: CollectibleActor[] = [];
  const clickables: THREE.Object3D[] = [];

  WORLD_ITEMS.forEach((item) => {
    const { group, ring, hitProxy } = createCollectibleMesh(item, disposables);
    scene.add(group);
    clickables.push(hitProxy);
    collectibles.push({
      config: item,
      group,
      ring,
      hitProxy,
      collected: false,
    });
  });

  // 8b. Interactive 2016–2026 Chronicle Story Scenery Props
  createStorySceneryProps(scene, disposables);

  // 9. Moving Hazards ("Loze Beloftes" & "Lekkage")
  const hazards: HazardActor[] = WORLD_HAZARDS.map((h, i) => {
    const group = createHazardMesh(h, disposables);
    scene.add(group);
    return {
      config: h,
      group,
      basePos: new THREE.Vector3(h.position[0], h.position[1], h.position[2]),
      phase: i * 1.7,
    };
  });

  // 10. Walking Residents & Sudden Pop-Up JVB Property Managers
  const npcs: NpcActor[] = WORLD_NPCS.map((def, i) => {
    const rig = createNpcRig(def, shadowTex, groundHeightAt, disposables);
    scene.add(rig.group);
    clickables.push(rig.hitProxy);
    return {
      ...rig,
      waypointIdx: 1 % def.waypoints.length,
      walkCycle: i * 1.4,
      quoteIdx: i % def.quotes.length,
      activeQuote: null,
      quoteTimer: 0,
      nextSpeakTimer: def.popup ? 4 + i * 2.5 : 1.8 + i * 1.9,
      popupState: def.popup ? 'hidden' : 'visible',
      popupTimer: def.popup ? (i === 4 ? 4.8 : 11.5) : 0,
      popupScale: def.popup ? 0.01 : 1,
    };
  });

  npcs.forEach((npc) => {
    if (npc.config.popup) {
      npc.group.visible = false;
      npc.group.scale.setScalar(0.01);
    }
  });

  const streetLife = buildStreetLife(
    scene,
    {
      brickMat,
      souterrainBrickMat,
      plinthMat,
      overstekMat,
      roofMat,
      frameMat,
      windowGlassMat,
      sillMat,
      aluminumMat,
      darkMetalMat,
      concreteMat,
      hedgeMat,
    },
    disposables
  );
  clickables.push(...streetLife.clickables);

  const carMission = buildCarMission(scene, disposables);

  // 11. Floating 3D Golden Compass Arrow above player pointing toward next key goal!
  const compassArrow = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.45,
  });
  const arrowShaftGeo = new THREE.BoxGeometry(0.18, 0.14, 0.65);
  const arrowHeadGeo = new THREE.ConeGeometry(0.28, 0.48, 4);
  disposables.push(arrowMat, arrowShaftGeo, arrowHeadGeo);
  const arrowShaft = new THREE.Mesh(arrowShaftGeo, arrowMat);
  arrowShaft.position.set(0, 0, -0.1);
  const arrowHead = new THREE.Mesh(arrowHeadGeo, arrowMat);
  arrowHead.rotation.x = Math.PI / 2;
  arrowHead.position.set(0, 0, 0.42);
  compassArrow.add(arrowShaft, arrowHead);
  compassArrow.position.set(player.root.position.x, player.root.position.y + 2.65, player.root.position.z);
  scene.add(compassArrow);

  return {
    player,
    compassArrow,
    collectibles,
    hazards,
    npcs,
    cars,
    cinematicSky: skyTex,
    sunSprite,
    podiumRing,
    quorumBeam,
    gateDoorCloser,
    bergingBoxes,
    bergingLampBulbMat,
    streetLife,
    carMission,
    clickables,
    disposables,
  };
}

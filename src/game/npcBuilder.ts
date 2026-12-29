import * as THREE from 'three';
import { clothing, faceGeometry } from './characterGeometry';
import { NpcDefinition } from './npcData';

export interface NpcActor {
  config: NpcDefinition;
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  waypointIdx: number;
  walkCycle: number;
  quoteIdx: number;
  activeQuote: string | null;
  quoteTimer: number;
  nextSpeakTimer: number;
  popupState: 'visible' | 'hidden' | 'popping_in' | 'popping_out';
  popupTimer: number;
  popupScale: number;
}

export interface NpcSharedAssets {
  shoeMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  proxyMat: THREE.MeshBasicMaterial;
  shadowGeo: THREE.PlaneGeometry;
  ringGeo: THREE.RingGeometry;
  legGeo: THREE.BufferGeometry;
  shoeGeo: THREE.BufferGeometry;
  torsoGeo: THREE.BufferGeometry;
  tieGeo: THREE.BoxGeometry;
  scarfGeo: THREE.BufferGeometry;
  armGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  hairGeo: THREE.BufferGeometry;
  features: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  glassGeo: THREE.BoxGeometry;
  capDomeGeo: THREE.BufferGeometry;
  brimGeo: THREE.BoxGeometry;
  beretGeo: THREE.CylinderGeometry;
  proxyGeo: THREE.BoxGeometry;
  stampMat: THREE.MeshStandardMaterial;
  stampHandleGeo: THREE.CylinderGeometry;
  stampBaseGeo: THREE.BoxGeometry;
  bulbMat: THREE.MeshStandardMaterial;
  packMat: THREE.MeshStandardMaterial;
  bulbGeo: THREE.SphereGeometry;
  packGeo: THREE.BoxGeometry;
  breadMat: THREE.MeshStandardMaterial;
  breadGeo: THREE.CylinderGeometry;
  boilerMat: THREE.MeshStandardMaterial;
  boilerGeo: THREE.BoxGeometry;
  caseMat: THREE.MeshStandardMaterial;
  caseGeo: THREE.BoxGeometry;
  boardMat: THREE.MeshStandardMaterial;
  boardGeo: THREE.BoxGeometry;
}

export function createNpcSharedAssets(
  shadowTex: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>
): NpcSharedAssets {
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const shadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
  const ringGeo = new THREE.RingGeometry(0.45, 0.56, 20);
  const legGeo = clothing.trousers().scale(1, 0.94, 1);
  const shoeGeo = clothing.shoe();
  const torsoGeo = clothing.jacket();
  const tieGeo = new THREE.BoxGeometry(0.076, 0.42, 0.035);
  const scarfGeo = clothing.collar();
  const armGeo = clothing.sleeve();
  const hand = clothing.hand();
  const { head: headGeo, hair: hairGeo, features } = faceGeometry();
  const glassGeo = new THREE.BoxGeometry(0.252, 0.054, 0.054);
  const capDomeGeo = clothing.hardHat().scale(0.87, 0.8, 0.87);
  const brimGeo = new THREE.BoxGeometry(0.36, 0.04, 0.18);
  const beretGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.09, 14);
  const proxyGeo = new THREE.BoxGeometry(1.1, 2.3, 1.1);

  const stampMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    emissive: 0x991b1b,
    emissiveIntensity: 0.25,
  });
  const stampHandleGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.24, 10);
  const stampBaseGeo = new THREE.BoxGeometry(0.26, 0.1, 0.2);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 });
  const bulbGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const packGeo = new THREE.BoxGeometry(0.16, 0.1, 0.12);

  const breadMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
  const breadGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.56, 8);

  const boilerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.15 });
  const boilerGeo = new THREE.BoxGeometry(0.32, 0.4, 0.22);

  const caseMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55, metalness: 0.2 });
  const caseGeo = new THREE.BoxGeometry(0.12, 0.3, 0.42);

  const boardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const boardGeo = new THREE.BoxGeometry(0.26, 0.04, 0.34);

  disposables.push(
    shoeMat,
    shadowMat,
    proxyMat,
    shadowGeo,
    ringGeo,
    legGeo,
    shoeGeo,
    torsoGeo,
    tieGeo,
    scarfGeo,
    armGeo,
    headGeo,
    hairGeo,
    features,
    hand,
    glassGeo,
    capDomeGeo,
    brimGeo,
    beretGeo,
    proxyGeo,
    stampMat,
    stampHandleGeo,
    stampBaseGeo,
    bulbMat,
    packMat,
    bulbGeo,
    packGeo,
    breadMat,
    breadGeo,
    boilerMat,
    boilerGeo,
    caseMat,
    caseGeo,
    boardMat,
    boardGeo
  );

  return {
    shoeMat,
    shadowMat,
    proxyMat,
    shadowGeo,
    ringGeo,
    legGeo,
    shoeGeo,
    torsoGeo,
    tieGeo,
    scarfGeo,
    armGeo,
    headGeo,
    hairGeo,
    features,
    hand,
    glassGeo,
    capDomeGeo,
    brimGeo,
    beretGeo,
    proxyGeo,
    stampMat,
    stampHandleGeo,
    stampBaseGeo,
    bulbMat,
    packMat,
    bulbGeo,
    packGeo,
    breadMat,
    breadGeo,
    boilerMat,
    boilerGeo,
    caseMat,
    caseGeo,
    boardMat,
    boardGeo,
  };
}

export function createNpcRig(
  def: NpcDefinition,
  shadowTex: THREE.CanvasTexture,
  groundHeightAtFn: (x: number, z: number) => number,
  disposables: Array<{ dispose: () => void }>,
  shared?: NpcSharedAssets
): Omit<
  NpcActor,
  | 'waypointIdx'
  | 'walkCycle'
  | 'quoteIdx'
  | 'activeQuote'
  | 'quoteTimer'
  | 'nextSpeakTimer'
  | 'popupState'
  | 'popupTimer'
  | 'popupScale'
> {
  const assets = shared ?? createNpcSharedAssets(shadowTex, disposables);
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({ color: def.coatColor, roughness: 0.62, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: def.pantsColor, roughness: 0.78, metalness: 0.04 });
  const accentMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.45, metalness: 0.12 });
  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairColor, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: def.skinColor, roughness: 0.65 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: def.kind === 'bewoner' ? def.coatColor : def.accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: def.popup ? 0.8 : 0.48,
  });
  disposables.push(coatMat, pantsMat, accentMat, hairMat, skinMat, ringMat);

  // Contact shadow + subtle feet ring
  const shadowPlane = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  const footRing = new THREE.Mesh(assets.ringGeo, ringMat);
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.032;
  group.add(shadowPlane, footRing);

  // Legs
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.74, 0);
    const leg = new THREE.Mesh(assets.legGeo, pantsMat);
    leg.position.y = -0.3;
    const shoe = new THREE.Mesh(assets.shoeGeo, assets.shoeMat);
    shoe.position.set(0, -0.67, 0.04);
    leg.castShadow = true;
    pivot.add(leg, shoe);
    return pivot;
  };
  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);
  group.add(leftLeg, rightLeg);

  // Torso + scarf/tie accent
  const torso = new THREE.Mesh(assets.torsoGeo, coatMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  const isManagerAccent = def.kind === 'beheerder' || def.kind === 'spook';
  const accent = new THREE.Mesh(isManagerAccent ? assets.tieGeo : assets.scarfGeo, accentMat);
  if (isManagerAccent) {
    accent.position.set(0, 1.15, 0.136);
  } else {
    accent.position.set(0, 1.38, 0);
  }
  group.add(accent);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.3, 0);
  const lMesh = new THREE.Mesh(assets.armGeo, coatMat);
  lMesh.position.y = -0.23;
  leftArm.add(lMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.3, 0);
  const rMesh = new THREE.Mesh(assets.armGeo, coatMat);
  rMesh.position.y = -0.23;
  rightArm.add(rMesh);

  for (const arm of [leftArm, rightArm]) {
    const hand = new THREE.Mesh(assets.hand, skinMat);
    hand.position.set(0, -0.512, 0.048);
    arm.add(hand);
  }

  // Signature handheld comedy prop
  if (def.prop === 'stamp') {
    const handle = new THREE.Mesh(assets.stampHandleGeo, assets.stampMat);
    handle.position.set(0, -0.5, 0.2);
    const base = new THREE.Mesh(assets.stampBaseGeo, assets.stampMat);
    base.position.set(0, -0.62, 0.2);
    rightArm.add(handle, base);
  } else if (def.prop === 'lamp') {
    const bulb = new THREE.Mesh(assets.bulbGeo, assets.bulbMat);
    bulb.position.set(0, -0.52, 0.22);
    const pack = new THREE.Mesh(assets.packGeo, assets.packMat);
    pack.position.set(0, -0.64, 0.22);
    rightArm.add(bulb, pack);
  } else if (def.prop === 'bread') {
    const baguette = new THREE.Mesh(assets.breadGeo, assets.breadMat);
    baguette.rotation.x = Math.PI / 2.2;
    baguette.position.set(0, -0.45, 0.22);
    rightArm.add(baguette);
  } else if (def.prop === 'boiler') {
    const box = new THREE.Mesh(assets.boilerGeo, assets.boilerMat);
    box.position.set(0, -0.48, 0.22);
    leftArm.add(box);
  } else if (def.prop === 'briefcase') {
    const bcase = new THREE.Mesh(assets.caseGeo, assets.caseMat);
    bcase.position.set(0.06, -0.54, 0.08);
    rightArm.add(bcase);
  } else if (def.prop === 'clipboard') {
    const board = new THREE.Mesh(assets.boardGeo, assets.boardMat);
    board.position.set(0, -0.5, 0.16);
    leftArm.add(board);
  }

  group.add(leftArm, rightArm);

  // Head + Hair + Optional Hat / Sunglasses
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);

  const head = new THREE.Mesh(assets.headGeo, skinMat);
  head.castShadow = true;
  const hair = new THREE.Mesh(assets.hairGeo, hairMat);
  headGroup.add(head, hair, new THREE.Mesh(assets.features, assets.shoeMat));

  if (def.hat === 'glasses') {
    const glasses = new THREE.Mesh(assets.glassGeo, assets.shoeMat);
    glasses.position.set(0, 0.02, 0.132);
    headGroup.add(glasses);
  }

  if (def.hat === 'cap') {
    const cap = new THREE.Mesh(assets.capDomeGeo, accentMat);
    cap.position.y = 0.16;
    const brim = new THREE.Mesh(assets.brimGeo, accentMat);
    brim.position.set(0, 0.111, 0.153);
    headGroup.add(cap, brim);
  } else if (def.hat === 'beret') {
    const beret = new THREE.Mesh(assets.beretGeo, coatMat);
    beret.position.set(0.025, 0.173, 0);
    beret.rotation.z = -0.18;
    headGroup.add(beret);
  }

  group.add(headGroup);

  // Invisible raycast proxy box (layer 1)
  const hitProxy = new THREE.Mesh(assets.proxyGeo, assets.proxyMat);
  hitProxy.position.y = 1.1;
  hitProxy.layers.set(1);
  hitProxy.userData.npcId = def.id;
  group.add(hitProxy);

  const startWp = def.waypoints[0];
  const startY = groundHeightAtFn(startWp.x, startWp.z);
  group.position.set(startWp.x, startY, startWp.z);

  return { config: def, group, leftLeg, rightLeg, leftArm, rightArm, headGroup, hitProxy };
}

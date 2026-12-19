import * as THREE from 'three';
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

export function createNpcRig(
  def: NpcDefinition,
  shadowTex: THREE.CanvasTexture,
  groundHeightAtFn: (x: number, z: number) => number,
  disposables: Array<{ dispose: () => void }>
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
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({ color: def.coatColor, roughness: 0.62, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: def.pantsColor, roughness: 0.78, metalness: 0.04 });
  const accentMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.45, metalness: 0.12 });
  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairColor, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: def.skinColor, roughness: 0.65 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: def.kind === 'bewoner' ? def.coatColor : def.accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: def.popup ? 0.8 : 0.48,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(coatMat, pantsMat, accentMat, hairMat, skinMat, shoeMat, ringMat, shadowMat, proxyMat);

  // Contact shadow + subtle feet ring
  const shadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
  const ringGeo = new THREE.RingGeometry(0.45, 0.56, 20);
  disposables.push(shadowGeo, ringGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  const footRing = new THREE.Mesh(ringGeo, ringMat);
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.032;
  group.add(shadowPlane, footRing);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.2, 0.6, 0.22);
  const shoeGeo = new THREE.BoxGeometry(0.22, 0.14, 0.3);
  disposables.push(legGeo, shoeGeo);
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.74, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.y = -0.3;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.67, 0.04);
    shoe.castShadow = true;
    pivot.add(leg, shoe);
    return pivot;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  group.add(leftLeg, rightLeg);

  // Torso + scarf/tie accent
  const torsoGeo = new THREE.BoxGeometry(0.52, 0.66, 0.3);
  const accentGeo =
    def.kind === 'beheerder' || def.kind === 'spook'
      ? new THREE.BoxGeometry(0.1, 0.42, 0.06)
      : new THREE.BoxGeometry(0.54, 0.12, 0.33);
  disposables.push(torsoGeo, accentGeo);

  const torso = new THREE.Mesh(torsoGeo, coatMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  const accent = new THREE.Mesh(accentGeo, accentMat);
  if (def.kind === 'beheerder' || def.kind === 'spook') {
    accent.position.set(0, 1.15, 0.17);
  } else {
    accent.position.set(0, 1.38, 0);
  }
  group.add(accent);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.16, 0.54, 0.18);
  disposables.push(armGeo);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 1.34, 0);
  const lMesh = new THREE.Mesh(armGeo, coatMat);
  lMesh.position.y = -0.23;
  lMesh.castShadow = true;
  leftArm.add(lMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 1.34, 0);
  const rMesh = new THREE.Mesh(armGeo, coatMat);
  rMesh.position.y = -0.23;
  rMesh.castShadow = true;
  rightArm.add(rMesh);

  // Signature handheld comedy prop
  if (def.prop === 'stamp') {
    const sHandleGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.24, 10);
    const sBaseGeo = new THREE.BoxGeometry(0.26, 0.1, 0.2);
    const sMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.35,
      emissive: 0x991b1b,
      emissiveIntensity: 0.25,
    });
    disposables.push(sHandleGeo, sBaseGeo, sMat);
    const handle = new THREE.Mesh(sHandleGeo, sMat);
    handle.position.set(0, -0.5, 0.2);
    const base = new THREE.Mesh(sBaseGeo, sMat);
    base.position.set(0, -0.62, 0.2);
    rightArm.add(handle, base);
  } else if (def.prop === 'lamp') {
    const bulbGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const packGeo = new THREE.BoxGeometry(0.16, 0.1, 0.12);
    const packMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 });
    disposables.push(bulbGeo, bulbMat, packGeo, packMat);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(0, -0.52, 0.22);
    const pack = new THREE.Mesh(packGeo, packMat);
    pack.position.set(0, -0.64, 0.22);
    rightArm.add(bulb, pack);
  } else if (def.prop === 'bread') {
    const breadGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.56, 8);
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
    disposables.push(breadGeo, breadMat);
    const baguette = new THREE.Mesh(breadGeo, breadMat);
    baguette.rotation.x = Math.PI / 2.2;
    baguette.position.set(0, -0.45, 0.22);
    rightArm.add(baguette);
  } else if (def.prop === 'boiler') {
    const boxGeo = new THREE.BoxGeometry(0.32, 0.4, 0.22);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.15 });
    disposables.push(boxGeo, boxMat);
    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.set(0, -0.48, 0.22);
    leftArm.add(box);
  } else if (def.prop === 'briefcase') {
    const caseGeo = new THREE.BoxGeometry(0.12, 0.3, 0.42);
    const caseMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55, metalness: 0.2 });
    disposables.push(caseGeo, caseMat);
    const bcase = new THREE.Mesh(caseGeo, caseMat);
    bcase.position.set(0.06, -0.54, 0.08);
    rightArm.add(bcase);
  } else if (def.prop === 'clipboard') {
    const boardGeo = new THREE.BoxGeometry(0.26, 0.04, 0.34);
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    disposables.push(boardGeo, boardMat);
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, -0.5, 0.16);
    leftArm.add(board);
  }

  group.add(leftArm, rightArm);

  // Head + Hair + Optional Hat / Sunglasses
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);
  const headGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  const hairGeo = new THREE.BoxGeometry(0.36, 0.1, 0.36);
  const eyeGeo = new THREE.BoxGeometry(0.06, 0.05, 0.04);
  disposables.push(headGeo, hairGeo, eyeGeo);

  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 0.19;
  headGroup.add(head, hair);

  if (def.hat === 'glasses') {
    const glassGeo = new THREE.BoxGeometry(0.3, 0.08, 0.05);
    disposables.push(glassGeo);
    const glasses = new THREE.Mesh(glassGeo, shoeMat);
    glasses.position.set(0, 0.03, 0.175);
    headGroup.add(glasses);
  } else {
    [-0.08, 0.08].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, shoeMat);
      eye.position.set(ex, 0.03, 0.17);
      headGroup.add(eye);
    });
  }

  if (def.hat === 'cap') {
    const capDomeGeo = new THREE.BoxGeometry(0.37, 0.11, 0.37);
    const brimGeo = new THREE.BoxGeometry(0.36, 0.04, 0.18);
    disposables.push(capDomeGeo, brimGeo);
    const cap = new THREE.Mesh(capDomeGeo, accentMat);
    cap.position.y = 0.22;
    const brim = new THREE.Mesh(brimGeo, accentMat);
    brim.position.set(0, 0.17, 0.22);
    headGroup.add(cap, brim);
  } else if (def.hat === 'beret') {
    const beretGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.09, 14);
    disposables.push(beretGeo);
    const beret = new THREE.Mesh(beretGeo, coatMat);
    beret.position.set(0.03, 0.23, 0);
    beret.rotation.z = -0.18;
    headGroup.add(beret);
  }

  group.add(headGroup);

  // Invisible raycast proxy box (layer 1)
  const proxyGeo = new THREE.BoxGeometry(1.1, 2.3, 1.1);
  disposables.push(proxyGeo);
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.y = 1.1;
  hitProxy.layers.set(1);
  hitProxy.userData.npcId = def.id;
  group.add(hitProxy);

  const startWp = def.waypoints[0];
  const startY = groundHeightAtFn(startWp.x, startWp.z);
  group.position.set(startWp.x, startY, startWp.z);

  return { config: def, group, leftLeg, rightLeg, leftArm, rightArm, headGroup, hitProxy };
}

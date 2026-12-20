import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type CarMode = 'parked' | 'traffic' | 'hero';

export interface CarEyes {
  left: THREE.Group;
  right: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
}

export interface CarActor {
  id: string;
  name: string;
  mode: CarMode;
  group: THREE.Group;
  wheels: THREE.Group[];
  eyes: CarEyes | null;
  laneZ: number;
  direction: 1 | -1;
  speed: number;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  underglowMat: THREE.MeshBasicMaterial | null;
}

export interface CarOptions {
  id: string;
  name: string;
  color: number;
  mode: CarMode;
  plate: string;
  character?: boolean;
  laneZ?: number;
  direction?: 1 | -1;
  speed?: number;
  scale?: number;
  spoiler?: boolean;
  stripes?: boolean;
  underglow?: boolean;
}

type Disposables = Array<{ dispose: () => void }>;

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')!];
}

function createPlateTexture(text: string, disposables: Disposables): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 26, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('NL', 3, 42);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 38px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, 141, 44);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 61);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createHeadlightGlowTexture(disposables: Disposables): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255, 244, 214, 0.9)');
  gradient.addColorStop(0.35, 'rgba(255, 214, 140, 0.45)');
  gradient.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createUnderglowTexture(disposables: Disposables): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  gradient.addColorStop(0.45, 'rgba(255, 255, 255, 0.4)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createCarEyes(disposables: Disposables): CarEyes {
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x05070b, side: THREE.DoubleSide });
  const browMat = new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide });
  const whiteGeo = new THREE.CircleGeometry(0.145, 28);
  const pupilGeo = new THREE.CircleGeometry(0.062, 20);
  const browGeo = new THREE.BoxGeometry(0.27, 0.035, 0.025);
  disposables.push(whiteMat, pupilMat, browMat, whiteGeo, pupilGeo, browGeo);

  const buildEye = (side: 1 | -1): { eye: THREE.Group; pupil: THREE.Mesh } => {
    const eye = new THREE.Group();
    eye.position.set(0.795, 1.2, side * 0.34);
    eye.rotation.y = Math.PI / 2;

    const white = new THREE.Mesh(whiteGeo, whiteMat);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.z = 0.012;
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(0, 0.205, 0.02);
    brow.rotation.z = side * 0.17;

    eye.add(white, pupil, brow);
    return { eye, pupil };
  };

  const left = buildEye(-1);
  const right = buildEye(1);
  return {
    left: left.eye,
    right: right.eye,
    leftPupil: left.pupil,
    rightPupil: right.pupil,
  };
}

/**
 * Builds a detailed, toy-like street car with a rounded body, glass cabin, chrome, lights and wheels.
 * Character cars also get expressive windshield eyes so the street has opinions.
 */
export function createCinematicCar(options: CarOptions, disposables: Disposables): CarActor {
  const group = new THREE.Group();
  group.name = options.name;
  group.rotation.order = 'YXZ';

  const paintMat = new THREE.MeshStandardMaterial({
    color: options.color,
    roughness: 0.24,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162231,
    roughness: 0.08,
    metalness: 0.82,
    transparent: true,
    opacity: 0.93,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.62, metalness: 0.32 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd7dee8, roughness: 0.18, metalness: 0.95 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffd58f,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xff2a2a,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  disposables.push(
    paintMat,
    glassMat,
    darkMat,
    chromeMat,
    tireMat,
    rimMat,
    stripeMat,
    headlightMat,
    taillightMat
  );

  const bodyGeo = new RoundedBoxGeometry(3.3, 0.62, 1.58, 4, 0.16);
  const skirtGeo = new RoundedBoxGeometry(3.04, 0.22, 1.5, 2, 0.08);
  const cabinGeo = new RoundedBoxGeometry(1.86, 0.58, 1.34, 3, 0.12);
  const roofGeo = new RoundedBoxGeometry(1.14, 0.075, 1.22, 2, 0.03);
  const bumperGeo = new RoundedBoxGeometry(0.14, 0.17, 1.44, 2, 0.06);
  const headlightGeo = new RoundedBoxGeometry(0.12, 0.18, 0.34, 2, 0.055);
  const grilleGeo = new THREE.BoxGeometry(0.06, 0.2, 0.72);
  const mirrorGeo = new RoundedBoxGeometry(0.22, 0.12, 0.15, 2, 0.045);
  const plateGeo = new THREE.PlaneGeometry(0.52, 0.14);
  const stripeGeo = new THREE.BoxGeometry(0.72, 0.012, 0.16);
  const spoilPostGeo = new THREE.BoxGeometry(0.07, 0.22, 0.07);
  const spoilWingGeo = new RoundedBoxGeometry(0.36, 0.07, 1.36, 2, 0.025);
  const tireGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20);
  const rimGeo = new THREE.CylinderGeometry(0.185, 0.185, 0.25, 14);
  const hubGeo = new THREE.BoxGeometry(0.08, 0.27, 0.27);
  disposables.push(
    bodyGeo,
    skirtGeo,
    cabinGeo,
    roofGeo,
    bumperGeo,
    headlightGeo,
    grilleGeo,
    mirrorGeo,
    plateGeo,
    stripeGeo,
    spoilPostGeo,
    spoilWingGeo,
    tireGeo,
    rimGeo,
    hubGeo
  );

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  addMesh(bodyGeo, paintMat, 0, 0.67, 0);
  addMesh(skirtGeo, darkMat, 0, 0.38, 0);
  addMesh(cabinGeo, glassMat, -0.15, 1.14, 0);
  addMesh(roofGeo, paintMat, -0.22, 1.46, 0);

  // Front + rear trim, lights and a surprisingly self-important grille.
  addMesh(bumperGeo, chromeMat, 1.68, 0.37, 0);
  addMesh(bumperGeo, chromeMat, -1.68, 0.37, 0);
  addMesh(grilleGeo, darkMat, 1.64, 0.53, 0);
  for (const side of [-1, 1]) {
    addMesh(headlightGeo, headlightMat, 1.63, 0.78, side * 0.5);
    addMesh(headlightGeo, taillightMat, -1.63, 0.81, side * 0.5);
    addMesh(mirrorGeo, paintMat, 0.6, 1.02, side * 0.86);
  }

  // Side windows read as a dark band between the painted roof and shoulder.
  const sideWindowGeo = new RoundedBoxGeometry(1.3, 0.33, 0.035, 2, 0.015);
  disposables.push(sideWindowGeo);
  for (const side of [-1, 1]) {
    addMesh(sideWindowGeo, glassMat, -0.18, 1.2, side * 0.675);
  }

  if (options.stripes) {
    for (const side of [-1, 1]) {
      addMesh(stripeGeo, stripeMat, 1.17, 0.992, side * 0.23);
    }
  }

  if (options.spoiler) {
    for (const side of [-1, 1]) {
      addMesh(spoilPostGeo, darkMat, -1.52, 1.04, side * 0.46);
    }
    addMesh(spoilWingGeo, darkMat, -1.52, 1.17, 0);
  }

  const plateTex = createPlateTexture(options.plate, disposables);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.55 });
  disposables.push(plateMat);
  const frontPlate = addMesh(plateGeo, plateMat, 1.755, 0.47, 0);
  frontPlate.rotation.y = Math.PI / 2;
  const rearPlate = addMesh(plateGeo, plateMat, -1.755, 0.47, 0);
  rearPlate.rotation.y = -Math.PI / 2;

  // Wheels roll around the car's local Z axis.
  const wheels: THREE.Group[] = [];
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.79, 0.79]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.34, z);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      const hub = new THREE.Mesh(hubGeo, rimMat);
      wheel.add(tire, rim, hub);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  let underglowMat: THREE.MeshBasicMaterial | null = null;
  if (options.underglow) {
    const glowTexture = createUnderglowTexture(disposables);
    underglowMat = new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const underglowGeo = new THREE.PlaneGeometry(4.4, 2.9);
    disposables.push(underglowMat, underglowGeo);
    const underglow = new THREE.Mesh(underglowGeo, underglowMat);
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.035;
    underglow.renderOrder = 2;
    group.add(underglow);
  }

  const eyes = options.character ? createCarEyes(disposables) : null;
  if (eyes) {
    group.add(eyes.left, eyes.right);
  }

  // Warm headlight bloom sprites make the cars pop against the brick street.
  const glowTex = createHeadlightGlowTexture(disposables);
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe2a8,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(glowMat);
  for (const side of [-1, 1]) {
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(1.72, 0.76, side * 0.52);
    glow.scale.set(0.95, 0.95, 1);
    group.add(glow);
  }

  group.scale.setScalar(options.scale ?? 1);

  return {
    id: options.id,
    name: options.name,
    mode: options.mode,
    group,
    wheels,
    eyes,
    laneZ: options.laneZ ?? 0,
    direction: options.direction ?? 1,
    speed: options.speed ?? 0,
    headlightMat,
    taillightMat,
    underglowMat,
  };
}

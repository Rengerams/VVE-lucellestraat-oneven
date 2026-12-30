import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type CarMode = 'parked' | 'traffic' | 'hero';

interface CarEyes {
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

export interface CarPalette {
  glassMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  eyeWhiteMat: THREE.MeshBasicMaterial;
  eyePupilMat: THREE.MeshBasicMaterial;
  eyeBrowMat: THREE.MeshBasicMaterial;
  headlightGlowMat: THREE.SpriteMaterial;
  underglowTex: THREE.CanvasTexture;
  mergedPaintBodyGeo: THREE.BufferGeometry;
  mergedGlassGeo: THREE.BufferGeometry;
  mergedChromeBumpersGeo: THREE.BufferGeometry;
  mergedDarkTrimGeo: THREE.BufferGeometry;
  mergedHeadlightPairGeo: THREE.BufferGeometry;
  mergedTaillightPairGeo: THREE.BufferGeometry;
  mergedPlatesGeo: THREE.BufferGeometry;
  mergedStripesGeo: THREE.BufferGeometry;
  mergedSpoilerGeo: THREE.BufferGeometry;
  wheelTireGeo: THREE.BufferGeometry;
  wheelAlloyGeo: THREE.BufferGeometry;
  underglowGeo: THREE.PlaneGeometry;
  eyeWhiteGeo: THREE.CircleGeometry;
  eyePupilGeo: THREE.CircleGeometry;
  eyeBrowGeo: THREE.BoxGeometry;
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
  palette?: CarPalette;
}

type Disposables = Array<{ dispose: () => void }>;

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeCarParts(parts: THREE.BufferGeometry[], disposables: Disposables): THREE.BufferGeometry {
  const prepped = parts.map(normalizeForMerge);
  const merged = mergeGeometries(prepped, false);
  prepped.forEach((g) => g.dispose());
  parts.forEach((g) => g.dispose());
  if (!merged) {
    const fallback = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    disposables.push(fallback);
    return fallback;
  }
  merged.computeBoundingSphere();
  disposables.push(merged);
  return merged;
}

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

export function createCarPalette(disposables: Disposables): CarPalette {
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101c2b,
    roughness: 0.05,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    ior: 1.52,
    transparent: true,
    opacity: 0.82,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.58, metalness: 0.38 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.98 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.18, metalness: 0.94 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.3 });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x05070b, side: THREE.DoubleSide });
  const eyeBrowMat = new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide });

  const glowTex = createHeadlightGlowTexture(disposables);
  const headlightGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe2a8,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowTex = createUnderglowTexture(disposables);

  const bodyGeo = new RoundedBoxGeometry(3.3, 0.62, 1.58, 4, 0.16);
  const skirtGeo = new RoundedBoxGeometry(3.04, 0.22, 1.5, 2, 0.08);
  const cabinGeo = new RoundedBoxGeometry(1.86, 0.58, 1.34, 3, 0.12);
  const roofGeo = new RoundedBoxGeometry(1.14, 0.075, 1.22, 2, 0.03);
  const bumperGeo = new RoundedBoxGeometry(0.14, 0.17, 1.44, 2, 0.06);
  const headlightGeo = new RoundedBoxGeometry(0.12, 0.18, 0.34, 2, 0.055);
  const grilleGeo = new THREE.BoxGeometry(0.06, 0.2, 0.72);
  const mirrorGeo = new RoundedBoxGeometry(0.22, 0.12, 0.15, 2, 0.045);
  const sideWindowGeo = new RoundedBoxGeometry(1.3, 0.33, 0.035, 2, 0.015);
  const plateGeo = new THREE.PlaneGeometry(0.52, 0.14);
  const stripeGeo = new THREE.BoxGeometry(0.72, 0.012, 0.16);
  const spoilPostGeo = new THREE.BoxGeometry(0.07, 0.22, 0.07);
  const spoilWingGeo = new RoundedBoxGeometry(0.36, 0.07, 1.36, 2, 0.025);
  const tireGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20);
  const rimGeo = new THREE.CylinderGeometry(0.185, 0.185, 0.25, 14);
  const hubGeo = new THREE.BoxGeometry(0.08, 0.27, 0.27);
  const underglowGeo = new THREE.PlaneGeometry(4.4, 2.9);
  const eyeWhiteGeo = new THREE.CircleGeometry(0.145, 28);
  const eyePupilGeo = new THREE.CircleGeometry(0.062, 20);
  const eyeBrowGeo = new THREE.BoxGeometry(0.27, 0.035, 0.025);

  const mergedPaintBodyGeo = mergeCarParts(
    [
      bodyGeo.clone().translate(0, 0.67, 0),
      roofGeo.clone().translate(-0.22, 1.46, 0),
      mirrorGeo.clone().translate(0.6, 1.02, -0.86),
      mirrorGeo.clone().translate(0.6, 1.02, 0.86),
    ],
    disposables
  );
  const mergedGlassGeo = mergeCarParts(
    [
      cabinGeo.clone().translate(-0.15, 1.14, 0),
      sideWindowGeo.clone().translate(-0.18, 1.2, -0.675),
      sideWindowGeo.clone().translate(-0.18, 1.2, 0.675),
    ],
    disposables
  );
  const mergedChromeBumpersGeo = mergeCarParts(
    [
      bumperGeo.clone().translate(1.68, 0.37, 0),
      bumperGeo.clone().translate(-1.68, 0.37, 0),
    ],
    disposables
  );
  const mergedDarkTrimGeo = mergeCarParts(
    [
      skirtGeo.clone().translate(0, 0.38, 0),
      grilleGeo.clone().translate(1.64, 0.53, 0),
    ],
    disposables
  );
  const mergedHeadlightPairGeo = mergeCarParts(
    [
      headlightGeo.clone().translate(1.63, 0.78, -0.5),
      headlightGeo.clone().translate(1.63, 0.78, 0.5),
    ],
    disposables
  );
  const mergedTaillightPairGeo = mergeCarParts(
    [
      headlightGeo.clone().translate(-1.63, 0.81, -0.5),
      headlightGeo.clone().translate(-1.63, 0.81, 0.5),
    ],
    disposables
  );
  const mergedPlatesGeo = mergeCarParts(
    [
      plateGeo.clone().rotateY(Math.PI / 2).translate(1.755, 0.47, 0),
      plateGeo.clone().rotateY(-Math.PI / 2).translate(-1.755, 0.47, 0),
    ],
    disposables
  );
  const mergedStripesGeo = mergeCarParts(
    [
      stripeGeo.clone().translate(1.17, 0.992, -0.23),
      stripeGeo.clone().translate(1.17, 0.992, 0.23),
    ],
    disposables
  );
  const mergedSpoilerGeo = mergeCarParts(
    [
      spoilPostGeo.clone().translate(-1.52, 1.04, -0.46),
      spoilPostGeo.clone().translate(-1.52, 1.04, 0.46),
      spoilWingGeo.clone().translate(-1.52, 1.17, 0),
    ],
    disposables
  );
  const wheelTireGeo = tireGeo.rotateX(Math.PI / 2);
  wheelTireGeo.computeBoundingSphere();
  const wheelAlloyGeo = mergeCarParts(
    [rimGeo.clone().rotateX(Math.PI / 2), hubGeo.clone()],
    disposables
  );

  [
    bodyGeo,
    skirtGeo,
    cabinGeo,
    roofGeo,
    bumperGeo,
    headlightGeo,
    grilleGeo,
    mirrorGeo,
    sideWindowGeo,
    plateGeo,
    stripeGeo,
    spoilPostGeo,
    spoilWingGeo,
    rimGeo,
    hubGeo,
  ].forEach((g) => g.dispose());

  disposables.push(
    glassMat,
    darkMat,
    chromeMat,
    tireMat,
    rimMat,
    stripeMat,
    eyeWhiteMat,
    eyePupilMat,
    eyeBrowMat,
    headlightGlowMat,
    wheelTireGeo,
    underglowGeo,
    eyeWhiteGeo,
    eyePupilGeo,
    eyeBrowGeo
  );

  return {
    glassMat,
    darkMat,
    chromeMat,
    tireMat,
    rimMat,
    stripeMat,
    eyeWhiteMat,
    eyePupilMat,
    eyeBrowMat,
    headlightGlowMat,
    underglowTex,
    mergedPaintBodyGeo,
    mergedGlassGeo,
    mergedChromeBumpersGeo,
    mergedDarkTrimGeo,
    mergedHeadlightPairGeo,
    mergedTaillightPairGeo,
    mergedPlatesGeo,
    mergedStripesGeo,
    mergedSpoilerGeo,
    wheelTireGeo,
    wheelAlloyGeo,
    underglowGeo,
    eyeWhiteGeo,
    eyePupilGeo,
    eyeBrowGeo,
  };
}

function createCarEyes(palette: CarPalette): CarEyes {
  const buildEye = (side: 1 | -1): { eye: THREE.Group; pupil: THREE.Mesh } => {
    const eye = new THREE.Group();
    eye.position.set(0.795, 1.2, side * 0.34);
    eye.rotation.y = Math.PI / 2;

    const white = new THREE.Mesh(palette.eyeWhiteGeo, palette.eyeWhiteMat);
    const pupil = new THREE.Mesh(palette.eyePupilGeo, palette.eyePupilMat);
    pupil.position.z = 0.012;
    const brow = new THREE.Mesh(palette.eyeBrowGeo, palette.eyeBrowMat);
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
 * Builds a detailed, toy-like street car with batched sub-meshes, glass cabin, chrome, lights and wheels.
 * Character cars also get expressive windshield eyes so the street has opinions.
 */
export function createCinematicCar(options: CarOptions, disposables: Disposables): CarActor {
  const palette = options.palette ?? createCarPalette(disposables);
  const group = new THREE.Group();
  group.name = options.name;
  group.rotation.order = 'YXZ';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: options.color,
    roughness: 0.22,
    metalness: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    reflectivity: 0.95,
  });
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
  disposables.push(paintMat, headlightMat, taillightMat);

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  addMesh(palette.mergedPaintBodyGeo, paintMat, true);
  addMesh(palette.mergedGlassGeo, palette.glassMat, true);
  addMesh(palette.mergedDarkTrimGeo, palette.darkMat);
  addMesh(palette.mergedChromeBumpersGeo, palette.chromeMat);
  addMesh(palette.mergedHeadlightPairGeo, headlightMat);
  addMesh(palette.mergedTaillightPairGeo, taillightMat);

  if (options.stripes) {
    addMesh(palette.mergedStripesGeo, palette.stripeMat);
  }
  if (options.spoiler) {
    addMesh(palette.mergedSpoilerGeo, palette.darkMat);
  }

  const plateTex = createPlateTexture(options.plate, disposables);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.55 });
  disposables.push(plateMat);
  addMesh(palette.mergedPlatesGeo, plateMat);

  // Wheels steer around local Y (outer) and roll around local Z (inner) via YXZ order.
  const wheels: THREE.Group[] = [];
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.79, 0.79]) {
      const wheel = new THREE.Group();
      wheel.rotation.order = 'YXZ';
      wheel.position.set(x, 0.34, z);
      const tire = new THREE.Mesh(palette.wheelTireGeo, palette.tireMat);
      const alloy = new THREE.Mesh(palette.wheelAlloyGeo, palette.rimMat);
      wheel.add(tire, alloy);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  let underglowMat: THREE.MeshBasicMaterial | null = null;
  if (options.underglow) {
    underglowMat = new THREE.MeshBasicMaterial({
      map: palette.underglowTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(underglowMat);
    const underglow = new THREE.Mesh(palette.underglowGeo, underglowMat);
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.035;
    underglow.renderOrder = 2;
    group.add(underglow);
  }

  const eyes = options.character ? createCarEyes(palette) : null;
  if (eyes) {
    group.add(eyes.left, eyes.right);
  }

  // Warm headlight bloom sprites make the cars pop against the brick street.
  for (const side of [-1, 1]) {
    const glow = new THREE.Sprite(palette.headlightGlowMat);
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

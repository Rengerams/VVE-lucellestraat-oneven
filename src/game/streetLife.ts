import * as THREE from 'three';
import { clothing, faceGeometry } from './characterGeometry';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDING_BOUNDS } from './gameData';
import { buildingBox } from './architecture';
import { createSignTexture } from './textures';

interface WindowResidentActor {
  id: string;
  name: string;
  role: string;
  badgeColor: string;
  group: THREE.Group;
  headGroup: THREE.Group;
  waveArm: THREE.Group;
  hitProxy: THREE.Mesh;
  worldAnchor: THREE.Vector3;
  quotes: string[];
  rainQuotes: string[];
  carQuotes: string[];
  scaffoldQuotes: string[];
  quoteIdx: number;
  activeQuote: string | null;
  quoteTimer: number;
  nextSpeakTimer: number;
}

interface CoffeePickupActor {
  id: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  cooldown: number;
}

type StreetEventKind = 'blz4' | 'vanmoof' | 'meeuwen' | 'koffiebus' | 'copypaste' | 'kantoor';

interface ActiveStreetEventState {
  kind: StreetEventKind;
  headline: string;
  label: string;
  timeLeft: number;
  tokenActive: boolean;
  tokenX: number;
  tokenZ: number;
  points: number;
  heal: number;
  colorHex: number;
}

interface StreetEventCollectResult {
  kind: StreetEventKind;
  label: string;
  points: number;
  heal: number;
  x: number;
  y: number;
  z: number;
  colorHex: number;
}

export interface StreetLifeController {
  windowResidents: WindowResidentActor[];
  clickables: THREE.Object3D[];
  bouncePad: { x: number; z: number; radius: number; pulse: () => void };
  coffeePickups: CoffeePickupActor[];
  leakCoords: ReadonlyArray<{ x: number; baseY: number; z: number }>;
  getActiveEvent: () => ActiveStreetEventState | null;
  triggerRandomEvent: (state: {
    isRaining: boolean;
    progressCount: number;
    isDriving: boolean;
    playerX: number;
    playerZ: number;
  }) => { headline: string; detail: string; colorHex: number };
  collectEventToken: (px: number, py: number, pz: number) => StreetEventCollectResult | null;
  clearActiveEvent: () => void;
  update: (
    delta: number,
    elapsed: number,
    state: {
      isRaining: boolean;
      isEveningOrRain: boolean;
      progressCount: number;
      isDriving: boolean;
      playerX: number;
      playerZ: number;
    }
  ) => void;
  pickQuote: (
    resident: WindowResidentActor,
    state: { isRaining: boolean; progressCount: number; isDriving: boolean }
  ) => string;
}

interface LeakCluster {
  puddle: THREE.Mesh;
  drops: THREE.Mesh[];
  topY: number;
  baseY: number;
}

export function buildStreetLife(
  scene: THREE.Scene,
  shared: {
    brickMat: THREE.MeshStandardMaterial;
    souterrainBrickMat: THREE.MeshStandardMaterial;
    plinthMat: THREE.MeshStandardMaterial;
    overstekMat: THREE.MeshStandardMaterial;
    roofMat: THREE.MeshStandardMaterial;
    frameMat: THREE.MeshStandardMaterial;
    windowGlassMat: THREE.MeshStandardMaterial;
    sillMat: THREE.MeshStandardMaterial;
    aluminumMat: THREE.MeshStandardMaterial;
    darkMetalMat: THREE.MeshStandardMaterial;
    concreteMat: THREE.MeshStandardMaterial;
    hedgeMat: THREE.MeshStandardMaterial;
  },
  disposables: Array<{ dispose: () => void }>
): StreetLifeController {
  const clickables: THREE.Object3D[] = [];

  // 1. Opposite Amsterdam-West Housing Block (south side z = 21.8..28.8, Label A!)
  const oppGroup = new THREE.Group();
  const oppBodyGeo = buildingBox(30, 5.4, 7.2);
  const oppPlinthGeo = new THREE.BoxGeometry(30.12, 0.28, 7.3);
  const oppOverstekGeo = new THREE.BoxGeometry(30.7, 0.24, 7.9);
  const oppRoofGeo = buildingBox(30.05, 0.16, 7.25, true);
  const oppBrickGeo = new THREE.BoxGeometry(0.32, 0.52, 7.34);
  const oppSignTex = createSignTexture(
    'LUCELLESTRAAT OVERKANT (2–28)',
    'VERDUURZAAMD: VAN LABEL F NAAR A!',
    '#065f46'
  );
  const oppSignMat = new THREE.MeshStandardMaterial({ map: oppSignTex, roughness: 0.45 });
  const oppSignGeo = new THREE.PlaneGeometry(3.8, 0.98);
  disposables.push(
    oppBodyGeo,
    oppPlinthGeo,
    oppOverstekGeo,
    oppRoofGeo,
    oppBrickGeo,
    oppSignTex,
    oppSignMat,
    oppSignGeo
  );

  const oppBody = new THREE.Mesh(oppBodyGeo, shared.brickMat);
  oppBody.position.set(0, 2.7, 25.4);
  oppBody.castShadow = true;
  oppBody.receiveShadow = true;

  const oppPlinth = new THREE.Mesh(oppPlinthGeo, shared.plinthMat);
  oppPlinth.position.set(0, 0.14, 25.4);

  const oppOverstek = new THREE.Mesh(oppOverstekGeo, shared.overstekMat);
  oppOverstek.position.set(0, 5.26, 25.4);

  const oppRoof = new THREE.Mesh(oppRoofGeo, shared.roofMat);
  oppRoof.position.set(0, 5.36, 25.4);

  const oppSign = new THREE.Mesh(oppSignGeo, oppSignMat);
  oppSign.position.set(-2.5, 4.55, 21.76);
  oppSign.rotation.y = Math.PI;

  oppGroup.add(oppBody, oppPlinth, oppOverstek, oppRoof, oppSign);

  // Opposite souterrain piers & windows (Instanced)
  const dummy = new THREE.Object3D();
  const oppPierXs: number[] = [];
  for (let px = -14; px <= 14; px += 1.65) {
    oppPierXs.push(px);
  }
  const oppPiersInst = new THREE.InstancedMesh(oppBrickGeo, shared.souterrainBrickMat, oppPierXs.length);
  oppPierXs.forEach((px, i) => {
    dummy.position.set(px, 0.52, 25.4);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    oppPiersInst.setMatrixAt(i, dummy.matrix);
  });
  oppPiersInst.instanceMatrix.needsUpdate = true;
  oppPiersInst.computeBoundingSphere();
  oppGroup.add(oppPiersInst);

  const oppWinCols = [-12.2, -9.2, -4.6, -0.5, 3.2, 7.6, 11.4];
  const oppFloorYs = [1.45, 2.75, 4.05];
  const winFrameGeo = new THREE.BoxGeometry(1.4, 0.92, 0.1);
  const winPaneGeo = new THREE.BoxGeometry(1.26, 0.78, 0.12);
  const winMullionGeo = new THREE.BoxGeometry(0.07, 0.82, 0.13);
  const winTransomGeo = new THREE.BoxGeometry(1.3, 0.06, 0.13);
  const winSillGeo = new THREE.BoxGeometry(1.48, 0.06, 0.16);
  disposables.push(winFrameGeo, winPaneGeo, winMullionGeo, winTransomGeo, winSillGeo);

  const oppWinCount = oppWinCols.length * oppFloorYs.length;
  const oppFrameInst = new THREE.InstancedMesh(winFrameGeo, shared.frameMat, oppWinCount);
  const oppPaneInst = new THREE.InstancedMesh(winPaneGeo, shared.windowGlassMat, oppWinCount);
  const oppMullionInst = new THREE.InstancedMesh(winMullionGeo, shared.frameMat, oppWinCount);
  const oppTransomInst = new THREE.InstancedMesh(winTransomGeo, shared.frameMat, oppWinCount);
  const oppSillInst = new THREE.InstancedMesh(winSillGeo, shared.sillMat, oppWinCount);
  let wIdx = 0;
  for (const fy of oppFloorYs) {
    for (const wx of oppWinCols) {
      dummy.position.set(wx, fy, 21.78);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      oppFrameInst.setMatrixAt(wIdx, dummy.matrix);
      oppPaneInst.setMatrixAt(wIdx, dummy.matrix);
      dummy.position.set(wx - 0.16, fy, 21.77);
      dummy.updateMatrix();
      oppMullionInst.setMatrixAt(wIdx, dummy.matrix);
      dummy.position.set(wx, fy + 0.15, 21.77);
      dummy.updateMatrix();
      oppTransomInst.setMatrixAt(wIdx, dummy.matrix);
      dummy.position.set(wx, fy - 0.48, 21.74);
      dummy.updateMatrix();
      oppSillInst.setMatrixAt(wIdx, dummy.matrix);
      wIdx += 1;
    }
  }
  oppSillInst.castShadow = true;
  [oppFrameInst, oppPaneInst, oppMullionInst, oppTransomInst, oppSillInst].forEach((inst) => {
    inst.receiveShadow = true;
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    oppGroup.add(inst);
  });

  // Opposite portiek entrances, stairwell shafts & hedges (Instanced)
  const oppDoorGeo = new THREE.BoxGeometry(0.92, 1.85, 0.14);
  const oppCanopyGeo = new THREE.CylinderGeometry(0.66, 0.66, 1.5, 12, 1, false, 0, Math.PI);
  const oppShaftFrameGeo = new THREE.BoxGeometry(0.92, 3.35, 0.14);
  const oppShaftGlassGeo = new THREE.BoxGeometry(0.74, 3.18, 0.16);
  const oppShaftBarGeo = new THREE.BoxGeometry(0.88, 0.09, 0.18);
  const oppHedgeGeo = new THREE.BoxGeometry(4.6, 0.52, 0.55);
  const oppHedgeCurbGeo = new THREE.BoxGeometry(4.75, 0.12, 0.68);
  disposables.push(
    oppDoorGeo,
    oppCanopyGeo,
    oppShaftFrameGeo,
    oppShaftGlassGeo,
    oppShaftBarGeo,
    oppHedgeGeo,
    oppHedgeCurbGeo
  );
  const oppPortiekXs = [-7.2, 1.2, 9.6];
  const oppDoorsInst = new THREE.InstancedMesh(oppDoorGeo, shared.darkMetalMat, oppPortiekXs.length);
  const oppCanopiesInst = new THREE.InstancedMesh(oppCanopyGeo, shared.aluminumMat, oppPortiekXs.length);
  const oppShaftFramesInst = new THREE.InstancedMesh(oppShaftFrameGeo, shared.frameMat, oppPortiekXs.length);
  const oppShaftGlassInst = new THREE.InstancedMesh(oppShaftGlassGeo, shared.windowGlassMat, oppPortiekXs.length);
  const oppShaftBarsInst = new THREE.InstancedMesh(oppShaftBarGeo, shared.frameMat, oppPortiekXs.length * 2);
  let oppBarIdx = 0;
  oppPortiekXs.forEach((px, i) => {
    dummy.position.set(px, 0.95, 21.76);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    oppDoorsInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 3.55, 21.77);
    dummy.updateMatrix();
    oppShaftFramesInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 3.55, 21.76);
    dummy.updateMatrix();
    oppShaftGlassInst.setMatrixAt(i, dummy.matrix);

    [2.95, 4.15].forEach((by) => {
      dummy.position.set(px, by, 21.74);
      dummy.updateMatrix();
      oppShaftBarsInst.setMatrixAt(oppBarIdx++, dummy.matrix);
    });

    dummy.position.set(px, 2.0, 21.52);
    dummy.rotation.set(0, Math.PI / 2, Math.PI / 2);
    dummy.updateMatrix();
    oppCanopiesInst.setMatrixAt(i, dummy.matrix);
  });
  [oppDoorsInst, oppCanopiesInst, oppShaftFramesInst, oppShaftGlassInst, oppShaftBarsInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    oppGroup.add(inst);
  });

  const oppHedgeXs = [-11.5, -3.0, 5.4, 12.6];
  const oppHedgesInst = new THREE.InstancedMesh(oppHedgeGeo, shared.hedgeMat, oppHedgeXs.length);
  const oppHedgeCurbsInst = new THREE.InstancedMesh(oppHedgeCurbGeo, shared.souterrainBrickMat, oppHedgeXs.length);
  oppHedgeXs.forEach((hx, i) => {
    dummy.position.set(hx, 0.32, 21.35);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    oppHedgesInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(hx, 0.06, 21.35);
    dummy.updateMatrix();
    oppHedgeCurbsInst.setMatrixAt(i, dummy.matrix);
  });
  [oppHedgesInst, oppHedgeCurbsInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    oppGroup.add(inst);
  });

  oppGroup.traverse((child) => {
    child.matrixAutoUpdate = false;
    child.updateMatrix();
  });
  scene.add(oppGroup);

  // 2. Street Furniture: Underground Waste Containers, Benches, Bike Racks & Amsterdammertjes
  const binBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.25 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const bollardRedMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.55, metalness: 0.35 });
  const crossWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  disposables.push(binBodyMat, benchWoodMat, bollardRedMat, crossWhiteMat);

  const staticDummy = new THREE.Object3D();
  const binTint = new THREE.Color();

  // Underground Amsterdam waste containers (instanced: 15 -> 3 draw calls)
  const basePlateGeo = new THREE.BoxGeometry(1.15, 0.06, 1.15);
  const binColumnGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.92, 12);
  const binHoodGeo = new THREE.BoxGeometry(0.56, 0.34, 0.48);
  disposables.push(basePlateGeo, binColumnGeo, binHoodGeo);
  const binDefs = [
    { x: -17.6, z: 16.4, color: 0x475569 },
    { x: -16.1, z: 16.4, color: 0x1d4ed8 },
    { x: -14.6, z: 16.4, color: 0xd97706 },
    { x: 16.8, z: 16.4, color: 0x15803d },
    { x: 18.2, z: 16.4, color: 0x475569 },
  ];
  const binPlatesInst = new THREE.InstancedMesh(basePlateGeo, shared.concreteMat, binDefs.length);
  const binColsInst = new THREE.InstancedMesh(binColumnGeo, binBodyMat, binDefs.length);
  binColsInst.castShadow = true;
  const binHoodsInst = new THREE.InstancedMesh(binHoodGeo, binBodyMat, binDefs.length);
  binDefs.forEach((b, i) => {
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(1, 1, 1);

    staticDummy.position.set(b.x, 0.03, b.z);
    staticDummy.updateMatrix();
    binPlatesInst.setMatrixAt(i, staticDummy.matrix);

    staticDummy.position.set(b.x, 0.48, b.z);
    staticDummy.updateMatrix();
    binColsInst.setMatrixAt(i, staticDummy.matrix);

    staticDummy.position.set(b.x, 0.98, b.z);
    staticDummy.updateMatrix();
    binHoodsInst.setMatrixAt(i, staticDummy.matrix);

    binTint.setHex(b.color);
    binColsInst.setColorAt(i, binTint);
    binHoodsInst.setColorAt(i, binTint);
  });
  if (binColsInst.instanceColor) binColsInst.instanceColor.needsUpdate = true;
  if (binHoodsInst.instanceColor) binHoodsInst.instanceColor.needsUpdate = true;
  [binPlatesInst, binColsInst, binHoodsInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    scene.add(inst);
  });

  // Two street benches along the opposite sidewalk (instanced: 8 -> 3 draw calls)
  const seatGeo = new THREE.BoxGeometry(1.75, 0.08, 0.52);
  const backGeo = new THREE.BoxGeometry(1.75, 0.38, 0.08);
  const benchLegGeo = new THREE.BoxGeometry(0.1, 0.44, 0.46);
  disposables.push(seatGeo, backGeo, benchLegGeo);
  const benchXs = [-3.8, 5.2];
  const benchSeatsInst = new THREE.InstancedMesh(seatGeo, benchWoodMat, benchXs.length);
  benchSeatsInst.castShadow = true;
  const benchBacksInst = new THREE.InstancedMesh(backGeo, benchWoodMat, benchXs.length);
  const benchLegsInst = new THREE.InstancedMesh(benchLegGeo, shared.darkMetalMat, benchXs.length * 2);
  let legIdx = 0;
  benchXs.forEach((bx, i) => {
    staticDummy.scale.set(1, 1, 1);

    staticDummy.position.set(bx, 0.46, 16.55);
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.updateMatrix();
    benchSeatsInst.setMatrixAt(i, staticDummy.matrix);

    staticDummy.position.set(bx, 0.72, 16.55 + 0.22);
    staticDummy.rotation.set(0.14, 0, 0);
    staticDummy.updateMatrix();
    benchBacksInst.setMatrixAt(i, staticDummy.matrix);

    staticDummy.rotation.set(0, 0, 0);
    for (const lx of [-0.7, 0.7]) {
      staticDummy.position.set(bx + lx, 0.22, 16.55);
      staticDummy.updateMatrix();
      benchLegsInst.setMatrixAt(legIdx++, staticDummy.matrix);
    }
  });
  [benchSeatsInst, benchBacksInst, benchLegsInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    scene.add(inst);
  });

  // Amsterdammertjes bollards along the sidewalk curbs (domed cap + triple white bands, 2 draw calls)
  const bollardShaftGeo = new THREE.CylinderGeometry(0.085, 0.115, 0.78, 10);
  const bollardDomeGeo = new THREE.SphereGeometry(0.086, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const bollardParts = [
    bollardShaftGeo.clone().translate(0, 0.39, 0),
    bollardDomeGeo.clone().translate(0, 0.78, 0),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const bollardGeo = mergeGeometries(bollardParts, false) ?? bollardShaftGeo.clone();
  bollardGeo.computeBoundingSphere();
  bollardParts.forEach((g) => g.dispose());
  bollardShaftGeo.dispose();
  bollardDomeGeo.dispose();

  const bRingUnitGeo = new THREE.CylinderGeometry(0.095, 0.096, 0.038, 10);
  const bRingParts = [0.46, 0.56, 0.66].map((ry) => {
    const g = bRingUnitGeo.clone().translate(0, ry, 0);
    return g.index ? g.toNonIndexed() : g;
  });
  const bollardRingGeo = mergeGeometries(bRingParts, false) ?? bRingUnitGeo.clone();
  bollardRingGeo.computeBoundingSphere();
  bRingParts.forEach((g) => g.dispose());
  bRingUnitGeo.dispose();
  disposables.push(bollardGeo, bollardRingGeo);

  const bollardCoords: [number, number][] = [
    [-19.5, 9.05],
    [-14.2, 9.05],
    [13.4, 9.05],
    [18.8, 9.05],
    [-19.5, 15.15],
    [18.8, 15.15],
  ];
  const bollardPostsInst = new THREE.InstancedMesh(bollardGeo, bollardRedMat, bollardCoords.length);
  bollardPostsInst.castShadow = true;
  const bollardStripesInst = new THREE.InstancedMesh(bollardRingGeo, crossWhiteMat, bollardCoords.length);
  bollardCoords.forEach(([ax, az], i) => {
    staticDummy.position.set(ax, 0, az);
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(1, 1, 1);
    staticDummy.updateMatrix();
    bollardPostsInst.setMatrixAt(i, staticDummy.matrix);
    bollardStripesInst.setMatrixAt(i, staticDummy.matrix);
  });
  [bollardPostsInst, bollardStripesInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    scene.add(inst);
  });

  // Metal bike racks ("Nietjes", instanced)
  const rackGeo = new THREE.TorusGeometry(0.36, 0.032, 8, 14, Math.PI);
  disposables.push(rackGeo);
  const rackXs = [-11.8, -10.8, 8.6, 9.6];
  const racksInst = new THREE.InstancedMesh(rackGeo, shared.aluminumMat, rackXs.length);
  rackXs.forEach((rx, i) => {
    staticDummy.position.set(rx, 0.35, 7.6);
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(1, 1, 1);
    staticDummy.updateMatrix();
    racksInst.setMatrixAt(i, staticDummy.matrix);
  });
  racksInst.instanceMatrix.needsUpdate = true;
  racksInst.computeBoundingSphere();
  racksInst.matrixAutoUpdate = false;
  racksInst.updateMatrix();
  scene.add(racksInst);

  // Classic Amsterdam streetlamps along the curb with reactive evening/rain glow (instanced)
  const lampPostGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.6, 10);
  const lampCapGeo = new THREE.ConeGeometry(0.26, 0.22, 8);
  const lampBulbGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.28, 8);
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.2,
    roughness: 0.25,
  });
  const lampPoolGeo = new THREE.CircleGeometry(2.2, 20);
  const lampPoolMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.04,
    depthWrite: false,
  });
  disposables.push(lampPostGeo, lampCapGeo, lampBulbGeo, lampBulbMat, lampPoolGeo, lampPoolMat);

  const lampXs = [-13.5, 0.5, 13.8];
  const lampPolesInst = new THREE.InstancedMesh(lampPostGeo, shared.darkMetalMat, lampXs.length);
  lampPolesInst.castShadow = true;
  const lampBulbsInst = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampXs.length);
  const lampCapsInst = new THREE.InstancedMesh(lampCapGeo, shared.darkMetalMat, lampXs.length);
  const lampPoolsInst = new THREE.InstancedMesh(lampPoolGeo, lampPoolMat, lampXs.length);
  lampXs.forEach((lx, i) => {
    staticDummy.position.set(lx, 1.8, 15.15);
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(1, 1, 1);
    staticDummy.updateMatrix();
    lampPolesInst.setMatrixAt(i, staticDummy.matrix);
    staticDummy.position.set(lx, 3.72, 15.15);
    staticDummy.updateMatrix();
    lampBulbsInst.setMatrixAt(i, staticDummy.matrix);
    staticDummy.position.set(lx, 3.96, 15.15);
    staticDummy.updateMatrix();
    lampCapsInst.setMatrixAt(i, staticDummy.matrix);
    staticDummy.position.set(lx, 0.03, 15.15);
    staticDummy.rotation.set(-Math.PI / 2, 0, 0);
    staticDummy.updateMatrix();
    lampPoolsInst.setMatrixAt(i, staticDummy.matrix);
  });
  [lampPolesInst, lampBulbsInst, lampCapsInst, lampPoolsInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    scene.add(inst);
  });

  // 3. Rain-Triggered Dynamic Leaks & Puddles (visible & dripping when mood === 'regen')
  const leakMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.28,
    roughness: 0.06,
    metalness: 0.72,
    transparent: true,
    opacity: 0.85,
  });
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    roughness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  const puddleGeo = new THREE.CylinderGeometry(1.05, 1.15, 0.035, 18);
  const dropGeo = new THREE.SphereGeometry(0.065, 8, 6);
  disposables.push(leakMat, dropMat, puddleGeo, dropGeo);

  const leakCoords: Array<{ x: number; baseY: number; topY: number; z: number }> = [
    { x: 5.5, baseY: BUILDING_BOUNDS.roofY + 0.02, topY: BUILDING_BOUNDS.roofY + 1.45, z: -2.2 }, // Chimney leak
    { x: -8.5, baseY: BUILDING_BOUNDS.roofY + 0.02, topY: BUILDING_BOUNDS.roofY + 1.15, z: -1.5 }, // Bitumen blister pool
    { x: 9.8, baseY: BUILDING_BOUNDS.roofY + 0.02, topY: BUILDING_BOUNDS.roofY + 1.1, z: 3.6 }, // HWA overflow
    { x: -0.5, baseY: 0.025, topY: 3.8, z: 6.75 }, // Lucellestraat 23-1 facade leak!
    { x: -4.5, baseY: 0.025, topY: 2.1, z: 7.1 }, // Portiek 5/7 rain puddle
  ];

  const leakClusters: LeakCluster[] = leakCoords.map((cfg) => {
    const puddle = new THREE.Mesh(puddleGeo, leakMat);
    puddle.position.set(cfg.x, cfg.baseY, cfg.z);
    puddle.scale.set(0.01, 1, 0.01);
    puddle.visible = false;
    scene.add(puddle);

    const drops: THREE.Mesh[] = [];
    for (let d = 0; d < 3; d += 1) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.position.set(
        cfg.x + (d - 1) * 0.22,
        cfg.baseY + (d / 3) * (cfg.topY - cfg.baseY),
        cfg.z + ((d % 2) - 0.5) * 0.16
      );
      drop.visible = false;
      scene.add(drop);
      drops.push(drop);
    }

    return { puddle, drops, topY: cfg.topY, baseY: cfg.baseY };
  });

  // 4. Progressive Construction Scaffolding ("Bouwsteigers") that unfolds with investigation progress
  const scaffoldMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 });
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 });
  const scaffoldBannerTex = createSignTexture(
    'BOUWSTEIGERS LUCELLESTRAAT',
    'GEVELHERSTEL · BEGROOT OP € 75.000',
    '#b45309'
  );
  const scaffoldBannerMat = new THREE.MeshStandardMaterial({ map: scaffoldBannerTex, roughness: 0.5 });
  const poleGeo = new THREE.CylinderGeometry(0.045, 0.045, 6.2, 8);
  const deckGeo = new THREE.BoxGeometry(5.2, 0.1, 0.95);
  const railGeo = new THREE.BoxGeometry(5.2, 0.06, 0.06);
  const bannerGeo = new THREE.PlaneGeometry(3.8, 0.85);
  disposables.push(
    scaffoldMat,
    plankMat,
    scaffoldBannerTex,
    scaffoldBannerMat,
    poleGeo,
    deckGeo,
    railGeo,
    bannerGeo
  );

  const buildScaffoldBay = (centerX: number, withBanner: boolean): THREE.Group => {
    const bay = new THREE.Group();
    const polesInst = new THREE.InstancedMesh(poleGeo, scaffoldMat, 6);
    let poleIdx = 0;
    [-2.5, 0, 2.5].forEach((ox) => {
      [6.25, 7.1].forEach((pz) => {
        staticDummy.position.set(ox, 3.1, pz);
        staticDummy.rotation.set(0, 0, 0);
        staticDummy.scale.set(1, 1, 1);
        staticDummy.updateMatrix();
        polesInst.setMatrixAt(poleIdx++, staticDummy.matrix);
      });
    });
    polesInst.instanceMatrix.needsUpdate = true;
    polesInst.computeBoundingSphere();

    const decksInst = new THREE.InstancedMesh(deckGeo, plankMat, 3);
    decksInst.castShadow = true;
    const railsInst = new THREE.InstancedMesh(railGeo, scaffoldMat, 3);
    [2.1, 4.2, 6.1].forEach((py, i) => {
      staticDummy.rotation.set(0, 0, 0);
      staticDummy.scale.set(1, 1, 1);

      staticDummy.position.set(0, py, 6.68);
      staticDummy.updateMatrix();
      decksInst.setMatrixAt(i, staticDummy.matrix);

      staticDummy.position.set(0, py + 0.85, 7.1);
      staticDummy.updateMatrix();
      railsInst.setMatrixAt(i, staticDummy.matrix);
    });
    decksInst.instanceMatrix.needsUpdate = true;
    decksInst.computeBoundingSphere();
    railsInst.instanceMatrix.needsUpdate = true;
    railsInst.computeBoundingSphere();

    bay.add(polesInst, decksInst, railsInst);
    if (withBanner) {
      const banner = new THREE.Mesh(bannerGeo, scaffoldBannerMat);
      banner.position.set(0, 4.75, 7.16);
      bay.add(banner);
    }
    bay.position.set(centerX, 0, 0);
    bay.scale.set(1, 0.01, 1);
    bay.visible = false;
    scene.add(bay);
    return bay;
  };

  const scaffoldStages: Array<{ group: THREE.Group; threshold: number; scaleY: number }> = [
    { group: buildScaffoldBay(9.6, false), threshold: 2, scaleY: 0.01 }, // East facade bay
    { group: buildScaffoldBay(-0.5, true), threshold: 5, scaleY: 0.01 }, // Center 23-1 bay + sign
    { group: buildScaffoldBay(-9.8, false), threshold: 8, scaleY: 0.01 }, // West facade bay
  ];

  // 5. Interactive Window-Leaning Residents
  const skinTones = [0xf1c27d, 0xe0ac69, 0xc68642, 0xe8be9e];
  const shirtColors = [0x0284c7, 0xd97706, 0x7c3aed, 0x059669, 0xbe123c];
  const hairColors = [0x374151, 0x78350f, 0xd1d5db, 0x111827];

  const sillOpenMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const torsoGeo = clothing.jacket().scale(0.92, 0.8, 0.94);
  const { head: headGeo, hair: hairGeo, features } = faceGeometry();
  const armGeo = clothing.sleeve().scale(0.88, 0.76, 0.88);
  const handGeo = clothing.hand();
  disposables.push(features, handGeo);
  const sashGeo = new THREE.BoxGeometry(1.36, 0.12, 0.22);
  const proxyGeo = new THREE.BoxGeometry(1.4, 1.3, 1.2);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(sillOpenMat, torsoGeo, headGeo, hairGeo, armGeo, sashGeo, proxyGeo, proxyMat);

  const windowDefs = [
    {
      id: 'win-23-2',
      name: 'Bovenbuurman Henk (23-2)',
      role: 'Raam 23-2',
      badgeColor: '#0369a1',
      pos: [-0.5, 3.55, 6.1] as [number, number, number],
      rotY: 0,
      quotes: [
        'Hoor ik onder mij weer foto’s maken van het rietplafond?',
        'Volgens de notulen hebben we nul gebreken — knap hé!',
        'Laat Geert eerst die ontbrekende volmacht maar tonen!',
      ],
      rainQuotes: [
        'Kijk die gevel bij 23-1 eens lekken in de regen!',
        'Zelfs mijn raamkozijn trilt als die regenbui valt!',
      ],
      carQuotes: [
        'Mooie rode leasebak, Renger! Past die op de begroting?',
        'Geef plankgas langs portiek 13/15!',
      ],
      scaffoldQuotes: [
        'Kijk nou! De bouwsteigers verschijnen — dat wordt € 75.000!',
        'Eindelijk steigers voor onze gevel! Hopelijk zónder spooknota.',
      ],
    },
    {
      id: 'win-15-2',
      name: 'Buurvrouw Joke (15-2)',
      role: 'Raam 15-2',
      badgeColor: '#b45309',
      pos: [-6.2, 2.38, 6.1] as [number, number, number],
      rotY: 0,
      quotes: [
        'Mijn schoorsteen lekt al sinds 2021 — pak ’m op de foto!',
        'Pas op voor dat wespennest bij portiek 15/17!',
        'In 2019 hadden we ook gewoon een Tweede ALV hoor!',
      ],
      rainQuotes: [
        'Ik zet vast weer een emmertje onder de schoorsteen!',
        '“In goede staat” zei Van Leeuwen nog in 2024...',
      ],
      carQuotes: [
        'Toet nog eens met die leasebak, Joke geniet mee!',
        'Pas op voor de bakfietsen op de klinkers!',
      ],
      scaffoldQuotes: [
        'Als die steigers er staan kunnen ze meteen die daktrim meenemen!',
      ],
    },
    {
      id: 'win-3h',
      name: 'Luke & Hidde (3H)',
      role: 'Raam 3H',
      badgeColor: '#059669',
      pos: [-12.6, 2.38, 6.1] as [number, number, number],
      rotY: 0,
      quotes: [
        'Wij vroegen keurig HR++ glas en vloerisolatie aan op eigen kosten!',
        'Hopelijk schuiven ze ons stuk niet weer door naar de commissie!',
        'Vergeet het hek bij nr. 1 niet — daar zaten 125 VanMoofs!',
      ],
      rainQuotes: [
        'Met HR++ glas blijft het binnen gelukkig wel droog!',
      ],
      carQuotes: [
        'Lekker bezig in de VVE-23-1 bolide! Haal die volmachten!',
      ],
      scaffoldQuotes: [
        'Mooie steigers voor het complex — nu ons verduurzamingsakkoord nog!',
      ],
    },
    {
      id: 'win-13-1',
      name: 'Niko & Vilma (13-1)',
      role: 'Raam 13-1',
      badgeColor: '#7c3aed',
      pos: [5.1, 2.38, 6.1] as [number, number, number],
      rotY: 0,
      quotes: [
        'Onze RVS gevelkap Ø150mm kreeg wél unaniem akkoord!',
        'Succes bij Bolsenbroek straks op de ALV, Renger!',
        'Kijk goed uit naar die ene losse rode baksteen in de schacht!',
      ],
      rainQuotes: [
        'Goed dat we onze ventilatiekap al geregeld hebben voor deze bui!',
      ],
      carQuotes: [
        'Pas op voor de meeuwen op de rijbaan!',
      ],
      scaffoldQuotes: [
        'De halve straat staat al in de steigers — de Tweede ALV nadert!',
      ],
    },
    {
      id: 'win-24-overkant',
      name: 'Overbuurman Karel (Label A)',
      role: 'Overkant 24-1',
      badgeColor: '#065f46',
      pos: [-0.5, 2.52, 21.7] as [number, number, number],
      rotY: Math.PI,
      quotes: [
        'Wij aan de overkant hebben allang energielabel A — kom op JVB!',
        'Mooi uitzicht zo op jullie dakdrama vanaf de overkant!',
        'Haal alle 5:126 BW-stukken binnen voordat Geert z’n stempel pakt!',
      ],
      rainQuotes: [
        'Ik zie het water vanaf hier langs jullie overstek stromen!',
      ],
      carQuotes: [
        'Wat een prachtige rode leasebak! Scheur ze, buurman!',
      ],
      scaffoldQuotes: [
        'Kijk nou, aan de overkant komt er eindelijk beweging in de steigers!',
      ],
    },
  ];

  const windowResidents: WindowResidentActor[] = windowDefs.map((def, i) => {
    const group = new THREE.Group();
    group.position.set(def.pos[0], def.pos[1], def.pos[2]);
    group.rotation.y = def.rotY;

    const skinMat = new THREE.MeshStandardMaterial({
      color: skinTones[i % skinTones.length],
      roughness: 0.65,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: shirtColors[i % shirtColors.length],
      roughness: 0.55,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: hairColors[i % hairColors.length],
      roughness: 0.8,
    });
    disposables.push(skinMat, shirtMat, hairMat);

    // Protruding open window sill ledge
    const ledge = new THREE.Mesh(sashGeo, sillOpenMat);
    ledge.position.set(0, -0.26, 0.1);
    group.add(ledge);

    // Leaning torso slightly outward
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 0.02, 0.14);
    torso.rotation.x = 0.22;
    torso.castShadow = true;
    group.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.44, 0.22);
    const head = new THREE.Mesh(headGeo, skinMat);
    const hair = new THREE.Mesh(hairGeo, hairMat);
    headGroup.add(head, hair, new THREE.Mesh(features, shared.darkMetalMat));
    group.add(headGroup);

    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.248, 0.05, 0.24);
    leftArm.rotation.x = -0.55;
    group.add(leftArm);

    const waveArm = new THREE.Group();
    waveArm.position.set(0.251, 0.22, 0.2);
    const waveMesh = new THREE.Mesh(armGeo, shirtMat);
    waveMesh.position.y = 0.18;
    const wavingHand = new THREE.Mesh(handGeo, skinMat);
    wavingHand.position.y = 0.42;
    waveArm.add(waveMesh, wavingHand);
    group.add(waveArm);

    const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
    hitProxy.position.set(0, 0.2, 0.35);
    hitProxy.layers.set(1);
    hitProxy.userData.windowResidentId = def.id;
    group.add(hitProxy);
    clickables.push(hitProxy);

    scene.add(group);

    return {
      id: def.id,
      name: def.name,
      role: def.role,
      badgeColor: def.badgeColor,
      group,
      headGroup,
      waveArm,
      hitProxy,
      worldAnchor: new THREE.Vector3(def.pos[0], def.pos[1] + 0.9, def.pos[2] + (def.rotY === 0 ? 0.35 : -0.35)),
      quotes: def.quotes,
      rainQuotes: def.rainQuotes,
      carQuotes: def.carQuotes,
      scaffoldQuotes: def.scaffoldQuotes,
      quoteIdx: i,
      activeQuote: null,
      quoteTimer: 0,
      nextSpeakTimer: 4.5 + i * 2.3,
    };
  });

  // 6. Courtyard Roof-Bounce Pad ("Noodreparatie-Veer") & 3 Respawning Espresso Boosts
  const padGroup = new THREE.Group();
  const padBaseGeo = new THREE.CylinderGeometry(1.1, 1.25, 0.16, 18);
  const padTopGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.1, 18);
  const padRingGeo = new THREE.RingGeometry(1.15, 1.38, 24);
  const padBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
  const padTopMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const padRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  disposables.push(padBaseGeo, padTopGeo, padRingGeo, padBaseMat, padTopMat, padRingMat);

  const padBase = new THREE.Mesh(padBaseGeo, padBaseMat);
  padBase.position.y = 0.08;
  const padTop = new THREE.Mesh(padTopGeo, padTopMat);
  padTop.position.y = 0.2;
  const padRing = new THREE.Mesh(padRingGeo, padRingMat);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.03;
  padGroup.add(padBase, padTop, padRing);
  const PAD_X = -13.0;
  const PAD_Z = 8.4;
  padGroup.position.set(PAD_X, 0, PAD_Z);
  scene.add(padGroup);

  let padSquash = 0;
  const bouncePad = {
    x: PAD_X,
    z: PAD_Z,
    radius: 1.25,
    pulse: () => {
      padSquash = 1.0;
    },
  };

  // 3 Respawning Espresso Boosts ("Bakkie Troost")
  const mugBodyGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.34, 12);
  const mugRimGeo = new THREE.TorusGeometry(0.2, 0.03, 6, 12);
  const mugHaloGeo = new THREE.RingGeometry(0.35, 0.48, 18);
  const mugMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const coffeeTopMat = new THREE.MeshStandardMaterial({
    color: 0x3b1e0a,
    roughness: 0.2,
  });
  const mugHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  disposables.push(mugBodyGeo, mugRimGeo, mugHaloGeo, mugMat, coffeeTopMat, mugHaloMat);

  const coffeeSpots = [
    { id: 'coffee-roof', x: 0.2, y: BUILDING_BOUNDS.roofY + 0.55, z: -0.4 },
    { id: 'coffee-west', x: -6.8, y: 0.55, z: 9.6 },
    { id: 'coffee-east', x: 7.4, y: 0.55, z: 13.4 },
  ];

  const coffeePickups: CoffeePickupActor[] = coffeeSpots.map((spot) => {
    const group = new THREE.Group();
    const mug = new THREE.Mesh(mugBodyGeo, mugMat);
    mug.castShadow = true;
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 10), coffeeTopMat);
    coffee.position.y = 0.16;
    disposables.push(coffee.geometry);
    const handle = new THREE.Mesh(mugRimGeo, mugMat);
    handle.scale.set(0.55, 0.65, 1);
    handle.position.set(0.22, 0.02, 0);
    const halo = new THREE.Mesh(mugHaloGeo, mugHaloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.38;
    group.add(mug, coffee, handle, halo);
    group.position.set(spot.x, spot.y, spot.z);
    scene.add(group);
    return {
      id: spot.id,
      x: spot.x,
      y: spot.y,
      z: spot.z,
      mesh: group,
      cooldown: 0,
    };
  });

  // 7. Random Street Event Floating Bonus Token
  const eventTokenGroup = new THREE.Group();
  const eventCoreGeo = new THREE.OctahedronGeometry(0.42, 0);
  const eventRingGeo = new THREE.RingGeometry(0.55, 0.72, 20);
  const eventCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.35,
  });
  const eventRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(eventCoreGeo, eventRingGeo, eventCoreMat, eventRingMat);
  const eventCoreMesh = new THREE.Mesh(eventCoreGeo, eventCoreMat);
  eventCoreMesh.castShadow = true;
  const eventRingMesh = new THREE.Mesh(eventRingGeo, eventRingMat);
  eventRingMesh.rotation.x = -Math.PI / 2;
  eventRingMesh.position.y = -0.58;
  eventTokenGroup.add(eventCoreMesh, eventRingMesh);
  eventTokenGroup.visible = false;
  scene.add(eventTokenGroup);

  const EVENT_SPOTS: Array<{ x: number; z: number }> = [
    { x: -10.2, z: 14.0 },
    { x: -14.2, z: 14.6 },
    { x: 5.4, z: 14.2 },
    { x: 10.6, z: 9.2 },
    { x: -15.4, z: 11.4 },
    { x: 2.2, z: 8.6 },
  ];

  let activeEvent: ActiveStreetEventState | null = null;
  let lastEventKind: StreetEventKind | null = null;

  const pickFarSpot = (playerX: number, playerZ: number) => {
    const candidates = EVENT_SPOTS.filter(
      (s) => Math.hypot(s.x - playerX, s.z - playerZ) > 3.5
    );
    const list = candidates.length > 0 ? candidates : EVENT_SPOTS;
    return list[Math.floor(Math.random() * list.length)];
  };

  const triggerRandomEvent: StreetLifeController['triggerRandomEvent'] = (state) => {
    const pool: StreetEventKind[] = (
      ['blz4', 'vanmoof', 'meeuwen', 'koffiebus', 'copypaste', 'kantoor'] as StreetEventKind[]
    ).filter((k) => k !== lastEventKind);
    const kind = pool[Math.floor(Math.random() * pool.length)];
    lastEventKind = kind;

    if (kind === 'vanmoof') {
      coffeePickups.forEach((cup) => {
        cup.cooldown = 0;
        cup.mesh.visible = true;
      });
      activeEvent = {
        kind: 'vanmoof',
        headline: 'VANMOOF-ACTIE',
        label: 'Politie ruimt portiek 1 · Alle Bakkies Troost direct bijgevuld!',
        timeLeft: 10,
        tokenActive: false,
        tokenX: -12,
        tokenZ: 9,
        points: 0,
        heal: 0,
        colorHex: 0x38bdf8,
      };
      eventTokenGroup.visible = false;
      windowResidents.slice(0, 3).forEach((res) => {
        if (!res.activeQuote) {
          res.activeQuote = 'Politie staat weer bij hek nr. 1 voor de VanMoofs!';
          res.quoteTimer = 4.5;
        }
      });
      return {
        headline: 'VANMOOF-OPHAALACTIE!',
        detail: 'Straatactie: Politie voert fietsen af bij nr. 1 — alle Bakkies Troost zijn direct opnieuw verschenen!',
        colorHex: 0x38bdf8,
      };
    }

    const spot = pickFarSpot(state.playerX, state.playerZ);

    if (kind === 'blz4') {
      eventCoreMat.color.setHex(0xfde047);
      eventCoreMat.emissive.setHex(0xd97706);
      eventRingMat.color.setHex(0xfef08a);
      eventTokenGroup.position.set(spot.x, 0.72, spot.z);
      eventTokenGroup.visible = true;
      activeEvent = {
        kind: 'blz4',
        headline: 'BLZ. 4 OP STRAAT!',
        label: 'Gevonden notulenpagina blz. 4 (+75 ptn)',
        timeLeft: 20,
        tokenActive: true,
        tokenX: spot.x,
        tokenZ: spot.z,
        points: 75,
        heal: 0,
        colorHex: 0xfde047,
      };
      return {
        headline: 'BLZ. 4 WAAIT OVER DE STRAAT!',
        detail: 'Willekeurig straatevent: Gouden pagina 4 dwarrelt op de stoep — pak ’m binnen 20s (+75 ptn)!',
        colorHex: 0xfde047,
      };
    }

    if (kind === 'meeuwen') {
      eventCoreMat.color.setHex(0xf87171);
      eventCoreMat.emissive.setHex(0xb91c1c);
      eventRingMat.color.setHex(0xfca5a5);
      eventTokenGroup.position.set(spot.x, 0.72, spot.z);
      eventTokenGroup.visible = true;
      activeEvent = {
        kind: 'meeuwen',
        headline: 'MEEUWEN-ALARM!',
        label: 'Ruim slachtafval op (+65 ptn)',
        timeLeft: 18,
        tokenActive: true,
        tokenX: spot.x,
        tokenZ: spot.z,
        points: 65,
        heal: 5,
        colorHex: 0xf87171,
      };
      windowResidents.forEach((res, i) => {
        if (i % 2 === 1 && !res.activeQuote) {
          res.activeQuote = 'Wie gooit er nou weer slachtafval voor de meeuwen op straat?!';
          res.quoteTimer = 4.6;
        }
      });
      return {
        headline: 'MEEUWEN-SLACHTAFVAL ALARM!',
        detail: 'Willekeurig straatevent: Ruim het meeuwenvoer op de stoep op binnen 18s (+65 ptn)!',
        colorHex: 0xf87171,
      };
    }

    if (kind === 'copypaste') {
      eventCoreMat.color.setHex(0xc084fc);
      eventCoreMat.emissive.setHex(0x7e22ce);
      eventRingMat.color.setHex(0xe9d5ff);
      eventTokenGroup.position.set(spot.x, 0.72, spot.z);
      eventTokenGroup.visible = true;
      activeEvent = {
        kind: 'copypaste',
        headline: 'JVB COPY-PASTE FOUT!',
        label: 'Foute Justen-handtekening van 22 dec (+70 ptn)',
        timeLeft: 18,
        tokenActive: true,
        tokenX: spot.x,
        tokenZ: spot.z,
        points: 70,
        heal: 5,
        colorHex: 0xc084fc,
      };
      windowResidents.forEach((res, i) => {
        if (i % 2 === 0 && !res.activeQuote) {
          res.activeQuote = 'Haha! Geert heeft Justen weer per ongeluk onderaan de brief geplakt!';
          res.quoteTimer = 4.6;
        }
      });
      return {
        headline: 'JUSTEN COPY-PASTE ALARM!',
        detail: 'JVB heeft per ongeluk een oud sjabloon verzonden — pak de foute handtekening binnen 18s (+70 ptn)!',
        colorHex: 0xc084fc,
      };
    }

    if (kind === 'kantoor') {
      eventCoreMat.color.setHex(0x38bdf8);
      eventCoreMat.emissive.setHex(0x0369a1);
      eventRingMat.color.setHex(0xbae6fd);
      eventTokenGroup.position.set(spot.x, 0.72, spot.z);
      eventTokenGroup.visible = true;
      activeEvent = {
        kind: 'kantoor',
        headline: '(MEDEWERKER KANTOOR)!',
        label: 'Post-it uit 2025 gevonden (+65 ptn & +10% Geduld)',
        timeLeft: 19,
        tokenActive: true,
        tokenX: spot.x,
        tokenZ: spot.z,
        points: 65,
        heal: 10,
        colorHex: 0x38bdf8,
      };
      return {
        headline: '(MEDEWERKER KANTOOR) GESPOT!',
        detail: 'Iemand van kantoor verloor een gele post-it uit nov 2025 — raap het spookbriefje op (+65 ptn)!',
        colorHex: 0x38bdf8,
      };
    }

    // 'koffiebus'
    eventCoreMat.color.setHex(0x34d399);
    eventCoreMat.emissive.setHex(0x047857);
    eventRingMat.color.setHex(0x6ee7b7);
    eventTokenGroup.position.set(spot.x, 0.72, spot.z);
    eventTokenGroup.visible = true;
    activeEvent = {
      kind: 'koffiebus',
      headline: 'KOFFIE-BAKFIETS!',
      label: 'Dubbele espresso (+60 ptn & +15% Geduld)',
      timeLeft: 20,
      tokenActive: true,
      tokenX: spot.x,
      tokenZ: spot.z,
      points: 60,
      heal: 15,
      colorHex: 0x34d399,
    };
    return {
      headline: 'ESPRESSO-BAKFIETS STOPT VOOR 23-1!',
      detail: 'Willekeurig straatevent: Haal een dubbele espresso op de stoep binnen 20s (+60 ptn & +15% Geduld)!',
      colorHex: 0x34d399,
    };
  };

  const collectEventToken: StreetLifeController['collectEventToken'] = (px, py, pz) => {
    if (!activeEvent || !activeEvent.tokenActive) return null;
    if (py > 2.2) return null;
    const dist = Math.hypot(px - activeEvent.tokenX, pz - activeEvent.tokenZ);
    if (dist > 1.7) return null;

    const result: StreetEventCollectResult = {
      kind: activeEvent.kind,
      label: activeEvent.label,
      points: activeEvent.points,
      heal: activeEvent.heal,
      x: activeEvent.tokenX,
      y: 0.75,
      z: activeEvent.tokenZ,
      colorHex: activeEvent.colorHex,
    };
    activeEvent = null;
    eventTokenGroup.visible = false;
    return result;
  };

  const clearActiveEvent = () => {
    activeEvent = null;
    eventTokenGroup.visible = false;
  };

  let leakFactor = 0;
  let lampGlow = 0.2;

  const pickQuote: StreetLifeController['pickQuote'] = (resident, state) => {
    const pool: string[] = [...resident.quotes];
    if (state.isRaining && resident.rainQuotes.length > 0) {
      pool.unshift(...resident.rainQuotes);
    }
    if (state.isDriving && resident.carQuotes.length > 0) {
      pool.unshift(...resident.carQuotes);
    }
    if (state.progressCount >= 5 && resident.scaffoldQuotes.length > 0) {
      pool.push(...resident.scaffoldQuotes);
    }
    const q = pool[resident.quoteIdx % pool.length];
    resident.quoteIdx += 1;
    return q;
  };

  const update: StreetLifeController['update'] = (delta, elapsed, state) => {
    // Bounce pad idle pulse & squash recovery
    padSquash = THREE.MathUtils.damp(padSquash, 0, 8, delta);
    padTop.position.y = 0.2 + Math.sin(elapsed * 3.2) * 0.03 + padSquash * 0.22;
    padRing.scale.setScalar(1 + Math.sin(elapsed * 3.6) * 0.06);

    // Random street event countdown & token animation
    if (activeEvent) {
      activeEvent.timeLeft = Math.max(0, activeEvent.timeLeft - delta);
      if (activeEvent.tokenActive) {
        eventTokenGroup.visible = true;
        eventCoreMesh.rotation.y = elapsed * 2.8;
        eventCoreMesh.rotation.x = Math.sin(elapsed * 2.2) * 0.25;
        eventTokenGroup.position.y = 0.72 + Math.sin(elapsed * 3.8) * 0.14;
        eventRingMesh.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.12);
      }
      if (activeEvent.timeLeft <= 0) {
        activeEvent = null;
        eventTokenGroup.visible = false;
      }
    } else {
      eventTokenGroup.visible = false;
    }

    // Respawning espresso boosts
    coffeePickups.forEach((cup, ci) => {
      if (cup.cooldown > 0) {
        cup.cooldown = Math.max(0, cup.cooldown - delta);
        cup.mesh.visible = cup.cooldown <= 0;
      } else {
        cup.mesh.visible = true;
        cup.mesh.rotation.y = elapsed * 2.2 + ci;
        cup.mesh.position.y = cup.y + Math.sin(elapsed * 3.4 + ci) * 0.14;
      }
    });

    // Update Amsterdam streetlamps & subtle twilight/rain warm glow
    const targetGlow = state.isEveningOrRain ? 1.85 : 0.22;
    lampGlow = THREE.MathUtils.damp(lampGlow, targetGlow, 3.2, delta);
    lampBulbMat.emissiveIntensity = lampGlow;
    lampPoolMat.opacity = state.isEveningOrRain ? 0.2 : 0.03;

    // Update rain puddles & dripping water leaks
    const targetLeak = state.isRaining ? 1 : 0;
    leakFactor = THREE.MathUtils.damp(leakFactor, targetLeak, state.isRaining ? 2.4 : 3.2, delta);

    leakClusters.forEach((cluster, idx) => {
      const visible = leakFactor > 0.04;
      cluster.puddle.visible = visible;
      if (visible) {
        const pulse = 1 + Math.sin(elapsed * 3.5 + idx) * 0.06;
        const s = leakFactor * pulse;
        cluster.puddle.scale.set(s, 1, s);
      }
      cluster.drops.forEach((drop, di) => {
        drop.visible = state.isRaining && leakFactor > 0.2;
        if (drop.visible) {
          const span = Math.max(0.5, cluster.topY - cluster.baseY);
          const fallT = ((elapsed * 1.45 + idx * 0.37 + di * 0.33) % 1);
          drop.position.y = cluster.topY - fallT * span;
        }
      });
    });

    // Update progressive scaffolding stages
    scaffoldStages.forEach((stage) => {
      const unlocked = state.progressCount >= stage.threshold;
      if (unlocked) {
        stage.group.visible = true;
        stage.scaleY = THREE.MathUtils.damp(stage.scaleY, 1, 7, delta);
        stage.group.scale.set(1, stage.scaleY, 1);
      } else {
        stage.scaleY = 0.01;
        stage.group.visible = false;
      }
    });

    // Animate window-leaning residents & proximity reactions
    windowResidents.forEach((res, idx) => {
      const dist = Math.hypot(state.playerX - res.worldAnchor.x, state.playerZ - res.worldAnchor.z);
      const waveAmp = dist < 9.5 || res.activeQuote ? 0.52 : 0.16;
      res.waveArm.rotation.z = Math.sin(elapsed * 4.8 + idx) * waveAmp - 0.3;
      res.headGroup.rotation.y = Math.sin(elapsed * 1.7 + idx) * 0.24;

      if (res.quoteTimer > 0) {
        res.quoteTimer -= delta;
        if (res.quoteTimer <= 0) {
          res.activeQuote = null;
        }
      }

      res.nextSpeakTimer -= delta;
      if (res.nextSpeakTimer <= 0) {
        if (dist < 11.5) {
          res.activeQuote = pickQuote(res, state);
          res.quoteTimer = 4.8;
        }
        res.nextSpeakTimer = dist < 11.5 ? 7.5 + Math.random() * 4.5 : 4.0 + Math.random() * 3.0;
      }
    });
  };

  return {
    windowResidents,
    clickables,
    bouncePad,
    coffeePickups,
    leakCoords,
    getActiveEvent: () => activeEvent,
    triggerRandomEvent,
    collectEventToken,
    clearActiveEvent,
    update,
    pickQuote,
  };
}

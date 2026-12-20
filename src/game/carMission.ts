import * as THREE from 'three';
import { WORLD_LIMITS } from './gameData';
import { createSignTexture } from './textures';

export interface CarMissionProxy {
  id: string;
  label: string;
  group: THREE.Group;
  ring: THREE.Mesh;
  collected: boolean;
}

export interface CarMissionObstacle {
  kind: 'bakfiets' | 'meeuw' | 'foutparkeerder';
  label: string;
  group: THREE.Group;
  wheels?: THREE.Mesh[];
  wings?: THREE.Mesh;
  baseX: number;
  baseZ: number;
  speed: number;
  direction: 1 | -1;
  radius: number;
  hitCooldown: number;
}

export interface CarMissionStateSnapshot {
  active: boolean;
  completed: boolean;
  failed: boolean;
  timeLeft: number;
  collectedCount: number;
  totalCount: number;
  nextProxyLabel: string;
  nextProxyX: number;
  nextProxyZ: number;
}

export interface CarMissionController {
  start: () => void;
  stop: () => void;
  reset: () => void;
  scatterNearby: (x: number, z: number, radius?: number) => { count: number; positions: Array<{ x: number; y: number; z: number }> };
  getSnapshot: () => CarMissionStateSnapshot;
  update: (
    delta: number,
    elapsed: number,
    carX: number,
    carZ: number,
    isDriving: boolean,
    callbacks: {
      onCollectProxy: (label: string, doneCount: number, total: number, isAllDone: boolean) => void;
      onObstacleHit: (kind: CarMissionObstacle['kind'], label: string, ox: number, oz: number) => void;
      onTimeout: () => void;
    }
  ) => void;
}

export const CAR_MISSION_DURATION = 90;

export function buildCarMission(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): CarMissionController {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // Materials & Geometries for 3 Spookvolmacht Beacons
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.65,
  });
  const docMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const sealMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });

  const folderGeo = new THREE.BoxGeometry(0.95, 1.15, 0.22);
  const sheetGeo = new THREE.BoxGeometry(0.84, 1.02, 0.28);
  const sealGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 16);
  const ringGeo = new THREE.RingGeometry(1.15, 1.5, 28);
  const beamGeo = new THREE.CylinderGeometry(0.45, 1.1, 4.6, 16, 1, true);
  disposables.push(
    goldMat,
    docMat,
    sealMat,
    ringMat,
    beamMat,
    folderGeo,
    sheetGeo,
    sealGeo,
    ringGeo,
    beamGeo
  );

  const proxyDefs = [
    { id: 'proxy-woonfonds', label: 'Volmacht Woonfonds 5B', pos: [-18.8, 10.6] as [number, number] },
    { id: 'proxy-rvg', label: 'Volmacht RVG Vastgoed', pos: [19.0, 13.4] as [number, number] },
    { id: 'proxy-timestamp', label: 'Tijdstempel ALV-kluis', pos: [-1.5, 15.65] as [number, number] },
  ];

  const proxies: CarMissionProxy[] = proxyDefs.map((def) => {
    const grp = new THREE.Group();
    const spinner = new THREE.Group();
    spinner.position.y = 1.3;
    const folder = new THREE.Mesh(folderGeo, goldMat);
    folder.castShadow = true;
    const sheet = new THREE.Mesh(sheetGeo, docMat);
    const seal = new THREE.Mesh(sealGeo, sealMat);
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0.2, -0.22, 0.04);
    spinner.add(folder, sheet, seal);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 2.3;

    grp.add(spinner, ring, beam);
    grp.position.set(def.pos[0], 0, def.pos[1]);
    root.add(grp);

    return {
      id: def.id,
      label: def.label,
      group: grp,
      ring,
      collected: false,
    };
  });

  // Obstacles: 2 Bakfietsen, 3 Swooping Meeuwen, 2 Verkeerd Geparkeerde Auto's
  const woodBoxMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const riderMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const gullBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const gullWingMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const badCarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.45 });
  const hazardSignTex = createSignTexture('FOUT GEPARKEERD!', 'ALLEEN EVEN EEN PAKKETJE', '#b91c1c');
  const hazardSignMat = new THREE.MeshStandardMaterial({ map: hazardSignTex, roughness: 0.45 });

  const boxGeo = new THREE.BoxGeometry(1.1, 0.58, 0.72);
  const wheelGeo = new THREE.TorusGeometry(0.28, 0.05, 8, 16);
  const riderBodyGeo = new THREE.BoxGeometry(0.4, 0.65, 0.3);
  const gullBodyGeo = new THREE.SphereGeometry(0.28, 10, 8);
  const gullWingGeo = new THREE.BoxGeometry(0.95, 0.05, 0.24);
  const gullBeakGeo = new THREE.ConeGeometry(0.06, 0.22, 8);
  const badCarBodyGeo = new THREE.BoxGeometry(2.5, 0.72, 1.35);
  const badCarCabGeo = new THREE.BoxGeometry(1.3, 0.52, 1.15);
  const badCarSignGeo = new THREE.PlaneGeometry(1.6, 0.5);

  disposables.push(
    woodBoxMat,
    riderMat,
    tireMat,
    gullBodyMat,
    gullWingMat,
    beakMat,
    badCarMat,
    hazardSignTex,
    hazardSignMat,
    boxGeo,
    wheelGeo,
    riderBodyGeo,
    gullBodyGeo,
    gullWingGeo,
    gullBeakGeo,
    badCarBodyGeo,
    badCarCabGeo,
    badCarSignGeo
  );

  const obstacles: CarMissionObstacle[] = [];

  // 2 Bakfietsen patrolling roadway lanes
  [
    { x: -12, z: 10.6, dir: 1 as const, speed: 4.8, label: 'Bakfiets-moeder op het midden!' },
    { x: 10, z: 13.7, dir: -1 as const, speed: 5.3, label: 'Elektrische bakfiets op turbo!' },
  ].forEach((b) => {
    const grp = new THREE.Group();
    const cargo = new THREE.Mesh(boxGeo, woodBoxMat);
    cargo.position.set(0.45, 0.52, 0);
    cargo.castShadow = true;
    const wF = new THREE.Mesh(wheelGeo, tireMat);
    wF.position.set(0.75, 0.28, 0.38);
    const wF2 = new THREE.Mesh(wheelGeo, tireMat);
    wF2.position.set(0.75, 0.28, -0.38);
    const wB = new THREE.Mesh(wheelGeo, tireMat);
    wB.position.set(-0.75, 0.28, 0);
    const rider = new THREE.Mesh(riderBodyGeo, riderMat);
    rider.position.set(-0.45, 0.9, 0);
    rider.castShadow = true;
    grp.add(cargo, wF, wF2, wB, rider);
    grp.position.set(b.x, 0, b.z);
    if (b.dir < 0) grp.rotation.y = Math.PI;
    root.add(grp);
    obstacles.push({
      kind: 'bakfiets',
      label: b.label,
      group: grp,
      wheels: [wF, wF2, wB],
      baseX: b.x,
      baseZ: b.z,
      speed: b.speed,
      direction: b.dir,
      radius: 1.45,
      hitCooldown: 0,
    });
  });

  // 3 Swooping Meeuwen flying across road
  [
    { x: -10, z: 12.0, dir: 1 as const, speed: 6.2 },
    { x: 4, z: 11.2, dir: -1 as const, speed: 5.6 },
    { x: 14, z: 14.1, dir: -1 as const, speed: 6.6 },
  ].forEach((m) => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(gullBodyGeo, gullBodyMat);
    body.scale.set(1.3, 0.7, 0.7);
    const wings = new THREE.Mesh(gullWingGeo, gullWingMat);
    wings.position.set(0, 0.1, 0);
    const beak = new THREE.Mesh(gullBeakGeo, beakMat);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.42, 0.02, 0);
    grp.add(body, wings, beak);
    grp.position.set(m.x, 1.4, m.z);
    root.add(grp);
    obstacles.push({
      kind: 'meeuw',
      label: 'Slachtafval-meeuw op de voorruit!',
      group: grp,
      wings,
      baseX: m.x,
      baseZ: m.z,
      speed: m.speed,
      direction: m.dir,
      radius: 1.15,
      hitCooldown: 0,
    });
  });

  // 2 Badly parked cars blocking half the road
  [
    { x: -10.5, z: 14.2, rotY: 0.42 },
    { x: 7.4, z: 10.6, rotY: -0.38 },
  ].forEach((p) => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(badCarBodyGeo, badCarMat);
    body.position.y = 0.46;
    body.castShadow = true;
    const cab = new THREE.Mesh(badCarCabGeo, badCarMat);
    cab.position.set(-0.15, 1.0, 0);
    cab.castShadow = true;
    const sign = new THREE.Mesh(badCarSignGeo, hazardSignMat);
    sign.position.set(0, 1.55, 0);
    grp.add(body, cab, sign);
    grp.position.set(p.x, 0, p.z);
    grp.rotation.y = p.rotY;
    root.add(grp);
    obstacles.push({
      kind: 'foutparkeerder',
      label: 'Verkeerd geparkeerde bezorgbus!',
      group: grp,
      baseX: p.x,
      baseZ: p.z,
      speed: 0,
      direction: 1,
      radius: 1.65,
      hitCooldown: 0,
    });
  });

  let active = false;
  let completed = false;
  let failed = false;
  let timeLeft = CAR_MISSION_DURATION;

  const resetProxiesAndObstacles = () => {
    proxies.forEach((p, idx) => {
      p.collected = false;
      p.group.visible = true;
      p.group.position.set(proxyDefs[idx].pos[0], 0, proxyDefs[idx].pos[1]);
    });
    obstacles.forEach((o) => {
      o.group.position.set(o.baseX, o.kind === 'meeuw' ? 1.4 : 0, o.baseZ);
      o.hitCooldown = 0;
    });
  };

  const start: CarMissionController['start'] = () => {
    resetProxiesAndObstacles();
    active = true;
    completed = false;
    failed = false;
    timeLeft = CAR_MISSION_DURATION;
    root.visible = true;
  };

  const stop: CarMissionController['stop'] = () => {
    active = false;
    root.visible = false;
  };

  const reset: CarMissionController['reset'] = () => {
    active = false;
    completed = false;
    failed = false;
    timeLeft = CAR_MISSION_DURATION;
    root.visible = false;
    resetProxiesAndObstacles();
  };

  const scatterNearby: CarMissionController['scatterNearby'] = (x, z, radius = 8.5) => {
    if (!active) return { count: 0, positions: [] };
    const positions: Array<{ x: number; y: number; z: number }> = [];
    obstacles.forEach((o) => {
      if (o.kind === 'foutparkeerder') return;
      const dist = Math.hypot(o.group.position.x - x, o.group.position.z - z);
      if (dist <= radius) {
        if (o.kind === 'meeuw') {
          o.hitCooldown = 3.2;
          o.group.position.y = 3.4;
          o.direction = o.group.position.x >= x ? 1 : -1;
          positions.push({ x: o.group.position.x, y: o.group.position.y, z: o.group.position.z });
        } else if (o.kind === 'bakfiets') {
          o.hitCooldown = 2.0;
          positions.push({ x: o.group.position.x, y: 1.1, z: o.group.position.z });
        }
      }
    });
    return { count: positions.length, positions };
  };

  const getSnapshot: CarMissionController['getSnapshot'] = () => {
    const collectedCount = proxies.filter((p) => p.collected).length;
    const remaining = proxies.find((p) => !p.collected);
    return {
      active,
      completed,
      failed,
      timeLeft: Math.max(0, Math.ceil(timeLeft)),
      collectedCount,
      totalCount: proxies.length,
      nextProxyLabel: remaining ? remaining.label : 'Alle volmachten binnen!',
      nextProxyX: remaining ? remaining.group.position.x : 0,
      nextProxyZ: remaining ? remaining.group.position.z : 0,
    };
  };

  const update: CarMissionController['update'] = (
    delta,
    elapsed,
    carX,
    carZ,
    isDriving,
    callbacks
  ) => {
    if (!active) return;

    timeLeft -= delta;
    if (timeLeft <= 0) {
      timeLeft = 0;
      active = false;
      failed = true;
      root.visible = false;
      callbacks.onTimeout();
      return;
    }

    // Animate remaining proxy beacons & check collection
    proxies.forEach((p, idx) => {
      if (p.collected) return;
      const spinner = p.group.children[0];
      if (spinner) {
        spinner.rotation.y = elapsed * 2.1 + idx;
        spinner.position.y = 1.3 + Math.sin(elapsed * 3.0 + idx) * 0.16;
      }
      const s = 1 + Math.sin(elapsed * 4.0 + idx) * 0.1;
      p.ring.scale.set(s, s, 1);

      if (isDriving) {
        const d = Math.hypot(carX - p.group.position.x, carZ - p.group.position.z);
        if (d < 2.65) {
          p.collected = true;
          p.group.visible = false;
          const doneCount = proxies.filter((pr) => pr.collected).length;
          const allDone = doneCount >= proxies.length;
          if (allDone) {
            active = false;
            completed = true;
            root.visible = false;
          }
          callbacks.onCollectProxy(p.label, doneCount, proxies.length, allDone);
        }
      }
    });

    // Update patrolling bakfietsen, swooping seagulls & collision checks
    obstacles.forEach((o, idx) => {
      if (o.hitCooldown > 0) o.hitCooldown = Math.max(0, o.hitCooldown - delta);
      if (o.kind === 'bakfiets') {
        o.group.position.x += o.direction * o.speed * delta;
        o.group.position.z = o.baseZ + Math.sin(elapsed * 1.9 + idx) * 0.45;
        if (o.wheels) {
          const spin = (o.speed * delta) / 0.28;
          o.wheels.forEach((w) => {
            w.rotation.z -= spin;
          });
        }
        if (o.group.position.x > WORLD_LIMITS.maxX + 4) o.group.position.x = WORLD_LIMITS.minX - 4;
        if (o.group.position.x < WORLD_LIMITS.minX - 4) o.group.position.x = WORLD_LIMITS.maxX + 4;
      } else if (o.kind === 'meeuw') {
        o.group.position.x += o.direction * o.speed * delta;
        o.group.position.z = o.baseZ + Math.cos(elapsed * 2.3 + idx) * 1.6;
        const targetY =
          o.hitCooldown > 1.0
            ? 3.2 + Math.sin(elapsed * 12 + idx) * 0.3
            : 1.05 + Math.abs(Math.sin(elapsed * 3.1 + idx)) * 1.1;
        o.group.position.y = THREE.MathUtils.damp(o.group.position.y, targetY, 6, delta);
        if (o.wings) {
          o.wings.rotation.x = Math.sin(elapsed * 15 + idx) * 0.55;
        }
        o.group.rotation.y = o.direction > 0 ? 0 : Math.PI;
        if (o.group.position.x > WORLD_LIMITS.maxX + 4) o.group.position.x = WORLD_LIMITS.minX - 4;
        if (o.group.position.x < WORLD_LIMITS.minX - 4) o.group.position.x = WORLD_LIMITS.maxX + 4;
      } else {
        // Bobbing warning sign on illegally parked vehicle
        const sign = o.group.children[2];
        if (sign) {
          sign.rotation.y = elapsed * 1.6;
        }
      }

      if (isDriving && o.hitCooldown <= 0) {
        const d = Math.hypot(carX - o.group.position.x, carZ - o.group.position.z);
        if (d < o.radius + 1.0) {
          o.hitCooldown = 1.4;
          callbacks.onObstacleHit(o.kind, o.label, o.group.position.x, o.group.position.z);
        }
      }
    });
  };

  return { start, stop, reset, scatterNearby, getSnapshot, update };
}

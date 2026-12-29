import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  gravity: number;
  rotSpeed: number;
  rot: number;
}

export interface ParticleSystem {
  spawnBurst: (
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count?: number,
    speed?: number,
    upward?: number,
    scale?: number
  ) => void;
  update: (delta: number) => void;
  dispose: () => void;
}

export function createParticleSystem(scene: THREE.Scene, maxParticles = 160): ParticleSystem {
  const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.2,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const slots: ParticleSlot[] = [];
  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();
  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  for (let i = 0; i < maxParticles; i += 1) {
    slots.push({
      active: false,
      life: 0,
      maxLife: 0.6,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      scale: 1,
      gravity: 12,
      rotSpeed: 4,
      rot: 0,
    });
    mesh.setMatrixAt(i, zeroMatrix);
    mesh.setColorAt(i, tempColor.setHex(0xffffff));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  let cursor = 0;
  let activeCount = 0;

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 16,
    speed = 5.5,
    upward = 4.2,
    scale = 1
  ) => {
    tempColor.setHex(colorHex);
    let dirtyColor = false;
    for (let n = 0; n < count; n += 1) {
      const slot = slots[cursor];
      const idx = cursor;
      cursor = (cursor + 1) % maxParticles;
      if (!slot.active) activeCount += 1;
      const angle = Math.random() * Math.PI * 2;
      const radial = (0.35 + Math.random() * 0.65) * speed;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.42 + Math.random() * 0.42;
      slot.pos.set(x, y, z);
      slot.vel.set(
        Math.cos(angle) * radial,
        upward * (0.5 + Math.random() * 0.8),
        Math.sin(angle) * radial
      );
      slot.scale = scale * (0.7 + Math.random() * 0.7);
      slot.gravity = 13 + Math.random() * 4;
      slot.rot = Math.random() * Math.PI;
      slot.rotSpeed = (Math.random() - 0.5) * 14;
      mesh.setColorAt(idx, tempColor);
      dirtyColor = true;
    }
    if (dirtyColor && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    if (activeCount > 0) {
      mesh.visible = true;
    }
  };

  const update = (delta: number) => {
    if (activeCount <= 0) return;
    let anyDirty = false;
    for (let i = 0; i < maxParticles; i += 1) {
      const s = slots[i];
      if (!s.active) continue;
      anyDirty = true;
      s.life += delta;
      if (s.life >= s.maxLife) {
        s.active = false;
        activeCount = Math.max(0, activeCount - 1);
        mesh.setMatrixAt(i, zeroMatrix);
        continue;
      }
      s.vel.y -= s.gravity * delta;
      s.pos.addScaledVector(s.vel, delta);
      s.rot += s.rotSpeed * delta;
      const t = 1 - s.life / s.maxLife;
      dummy.position.copy(s.pos);
      dummy.rotation.set(s.rot, s.rot * 0.7, 0);
      dummy.scale.setScalar(s.scale * Math.max(0.05, t));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (anyDirty) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (activeCount <= 0) {
      mesh.visible = false;
    }
  };

  const dispose = () => {
    scene.remove(mesh);
    geo.dispose();
    mat.dispose();
  };

  return { spawnBurst, update, dispose };
}

export interface RainSystem {
  setVisible: (visible: boolean) => void;
  setDensityRatio: (ratio: number) => void;
  update: (delta: number, centerX: number, centerZ: number) => void;
  dispose: () => void;
}

export function createRainSystem(scene: THREE.Scene, dropCount = 380): RainSystem {
  const positions = new Float32Array(dropCount * 6);
  const speeds = new Float32Array(dropCount);
  const spreadX = 48;
  const spreadZ = 40;
  const height = 24;

  for (let i = 0; i < dropCount; i += 1) {
    const x = (Math.random() - 0.5) * spreadX;
    const y = Math.random() * height;
    const z = (Math.random() - 0.5) * spreadZ;
    speeds[i] = 17 + Math.random() * 9;
    const idx = i * 6;
    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
    positions[idx + 3] = x - 0.14;
    positions[idx + 4] = y - 0.95;
    positions[idx + 5] = z + 0.08;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeBoundingSphere();
  let activeDrops = dropCount;
  geo.setDrawRange(0, activeDrops * 2);
  const mat = new THREE.LineBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.visible = false;
  lines.frustumCulled = false;
  scene.add(lines);

  const setVisible = (visible: boolean) => {
    lines.visible = visible;
  };

  const setDensityRatio = (ratio: number) => {
    const clamped = Math.max(0.2, Math.min(1, ratio));
    activeDrops = Math.max(24, Math.round(dropCount * clamped));
    geo.setDrawRange(0, activeDrops * 2);
  };

  const update = (delta: number, centerX: number, centerZ: number) => {
    if (!lines.visible) return;
    lines.position.set(centerX * 0.35, 0, centerZ * 0.35);
    const arr = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < activeDrops; i += 1) {
      const idx = i * 6;
      const dy = speeds[i] * delta;
      arr[idx + 1] -= dy;
      arr[idx + 4] -= dy;
      if (arr[idx + 4] < -1) {
        const y = height + Math.random() * 4;
        arr[idx + 1] = y;
        arr[idx + 4] = y - 0.95;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(lines);
    geo.dispose();
    mat.dispose();
  };

  return { setVisible, setDensityRatio, update, dispose };
}

interface FloatingTextSlot {
  active: boolean;
  life: number;
  maxLife: number;
  worldPos: THREE.Vector3;
  el: HTMLDivElement;
}

export interface FloatingPopupSystem {
  spawn: (x: number, y: number, z: number, text: string, color?: string) => void;
  update: (delta: number, camera: THREE.Camera, vw: number, vh: number) => void;
  dispose: () => void;
}

export function createFloatingPopups(layer: HTMLDivElement | null, poolSize = 14): FloatingPopupSystem {
  const slots: FloatingTextSlot[] = [];
  const proj = new THREE.Vector3();

  if (layer) {
    for (let i = 0; i < poolSize; i += 1) {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.display = 'none';
      el.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
      el.style.fontSize = '15px';
      el.style.fontWeight = '900';
      el.style.letterSpacing = '0.02em';
      el.style.textShadow = '0 2px 0 #000, 0 -1px 0 #000, 1px 0 0 #000, -1px 0 0 #000';
      el.style.pointerEvents = 'none';
      el.style.whiteSpace = 'nowrap';
      el.style.willChange = 'transform, opacity';
      layer.appendChild(el);
      slots.push({
        active: false,
        life: 0,
        maxLife: 1.0,
        worldPos: new THREE.Vector3(),
        el,
      });
    }
  }

  let cursor = 0;

  const spawn = (x: number, y: number, z: number, text: string, color = '#fde047') => {
    if (slots.length === 0) return;
    const s = slots[cursor];
    cursor = (cursor + 1) % slots.length;
    s.active = true;
    s.life = 0;
    s.maxLife = 1.05;
    s.worldPos.set(x, y, z);
    s.el.textContent = text;
    s.el.style.color = color;
    s.el.style.opacity = '1';
    s.el.style.display = 'block';
  };

  const update = (delta: number, camera: THREE.Camera, vw: number, vh: number) => {
    for (let i = 0; i < slots.length; i += 1) {
      const s = slots[i];
      if (!s.active) continue;
      s.life += delta;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.el.style.display = 'none';
        continue;
      }
      s.worldPos.y += delta * 1.65;
      proj.copy(s.worldPos).project(camera);
      if (proj.z > 1 || proj.z < -1) {
        s.el.style.display = 'none';
        continue;
      }
      const sx = (proj.x * 0.5 + 0.5) * vw;
      const sy = (-proj.y * 0.5 + 0.5) * vh;
      const alpha = Math.max(0, 1 - Math.pow(s.life / s.maxLife, 1.8));
      const pop = 1 + Math.max(0, 0.35 - s.life * 1.4);
      s.el.style.display = 'block';
      s.el.style.opacity = alpha.toFixed(2);
      s.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
    }
  };

  const dispose = () => {
    for (const s of slots) {
      s.el.remove();
    }
    slots.length = 0;
  };

  return { spawn, update, dispose };
}

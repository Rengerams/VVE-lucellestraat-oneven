import * as THREE from 'three';
import { createRainReflection } from './rainReflection';
import { assetUrl } from '../utils/assetUrl';
import type { GameMood } from './GameCanvas';
import type { WorldContext } from './worldBuilder';

const base = '/assets/lucellestraat/';

export function createStreetGraphics(scene: THREE.Scene, world: WorldContext, maxAniso: number) {
  const { masonry, sidewalk, road: street, roof, windows, lamps, leaves } = world.surfaces;
  const road = street.material;
  const { width, height } = street.geometry.parameters;
  const loader = new THREE.TextureLoader();
  const surfaces = [
    { name: 'masonry', materials: masonry, repeat: [14, 3.2], relief: 0.85 },
    { name: 'sidewalk', materials: [sidewalk], repeat: [72, 72], relief: 0.62 },
    { name: 'pavers', materials: [road], repeat: [width / 2.375, height / 2.375], relief: 0.78 },
    { name: 'roofing', materials: [roof], repeat: [28 / 2.35, 12 / 2.35], relief: 0.55 },
  ];
  const originals = surfaces.flatMap(({ materials }) =>
    materials.map(material => ({ material, map: material.map, bumpMap: material.bumpMap }))
  );

  // A generation owns both completed maps and pending requests. Switching to
  // Bespaar or unmounting invalidates late callbacks before they can attach maps.
  let assets: THREE.Texture[] | undefined;
  let sky: THREE.Texture | undefined;
  let reflectRain = false;
  let reflection: ReturnType<typeof createRainReflection> | undefined;
  let requestedSky: GameMood | undefined;
  let wet = 0;
  let lights = 0;

  function release() {
    if (!assets) return;
    originals.forEach(({ material, map, bumpMap }) => {
      material.map = map;
      material.bumpMap = bumpMap;
      material.normalMap = material.roughnessMap = material.aoMap = null;
      material.needsUpdate = true;
    });
    scene.background = null;
    scene.environment = world.cinematicSky;
    assets.forEach(texture => texture.dispose());
    assets = undefined;
    reflection?.dispose();
    reflection = undefined;
    sky?.dispose();
    sky = undefined;
    requestedSky = undefined;
  }

  function enable(enabled: boolean, high: boolean) {
    leaves.visible = high;
    reflectRain = high;
    if (!enabled) return release();
    if (assets) return;
    const batch: THREE.Texture[] = [];
    assets = batch;
    for (const { name, materials, repeat, relief } of surfaces) {
      // Install a complete matched set at once. The existing procedural surfaces
      // remain usable on first paint, offline, or when any file is unavailable.
      const maps = ['color', 'normal', 'arm'].map(async channel => {
        const texture = await loader.loadAsync(assetUrl(base + name + '-' + channel + '.webp'));
        if (assets !== batch) {
          texture.dispose();
          return texture;
        }
        batch.push(texture);
        if (channel === 'color') texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat[0], repeat[1]);
        texture.anisotropy = Math.min(maxAniso, 8);
        return texture;
      });
      Promise.all(maps).then(([map, normal, arm]) => {
        if (assets !== batch) return;
        for (const material of materials) {
          material.map = map;
          material.bumpMap = null;
          material.normalMap = normal;
          material.normalScale.setScalar(relief);
          material.aoMap = material.roughnessMap = arm;
          material.aoMapIntensity = 0.82;
          material.needsUpdate = true;
        }
      }).catch(() => console.warn('Using procedural surface:', name));
    }
  }

  function update(mood: GameMood, sunnyCinema: boolean, fallback: THREE.Color, blend: number, time = 0) {
    const batch = assets;
    if (batch && requestedSky !== mood) {
      requestedSky = mood;
      // Retain only the current panorama so the renderer can release its
      // associated cube map and prefiltered lighting when the weather changes.
      loader.load(assetUrl(base + mood + '.webp'), texture => {
        if (assets !== batch || requestedSky !== mood) {
          texture.dispose();
          return;
        }
        sky?.dispose();
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        sky = texture;
      }, undefined, () => {
        if (assets !== batch || requestedSky !== mood) return;
        sky?.dispose();
        sky = undefined;
        console.warn('Using procedural sky:', mood);
      });
    }
    const dusk = mood === 'schemer';
    const rain = mood === 'regen';
    scene.background = sky ?? (sunnyCinema ? world.cinematicSky : fallback);
    scene.environment = sky ?? world.cinematicSky;
    world.sunSprite.visible = !sky && sunnyCinema;
    scene.backgroundIntensity = THREE.MathUtils.lerp(scene.backgroundIntensity, dusk ? 0.46 : rain ? 0.65 : 1.15, blend);
    scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, dusk ? 0.28 : rain ? 0.44 : 0.58, blend);

    wet = THREE.MathUtils.lerp(wet, rain ? 1 : 0, blend);
    lights = THREE.MathUtils.lerp(lights, dusk ? 1 : rain ? 0.42 : 0, blend);
    // The packed green channel preserves matte joints among the wet highlights.
    road.roughness = 0.94 - wet * 0.67;
    sidewalk.roughness = 0.98 - wet * 0.5;
    roof.roughness = 0.92 - wet * 0.64;
    road.color.setScalar(1 - wet * 0.34);
    sidewalk.color.setScalar(1 - wet * 0.24);
    roof.color.setScalar(0.82 - wet * 0.25);
    lamps.emissiveIntensity = 0.08 + lights * 2.6;
    windows.emissiveIntensity = lights;
    if (reflectRain && road.normalMap && wet > 0.04) {
      reflection ??= createRainReflection(scene, street, road.normalMap);
      reflection.update(wet, time);
    } else if (reflection) {
      reflection.dispose();
      reflection = undefined;
    }
  }

  return { enable, update, dispose: release };
}

// Run with `node scripts/graphics-test.mjs`. No browser or GPU is required.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  base: '/VVE/',
  optimizeDeps: { noDiscovery: true },
});
const load = THREE.TextureLoader.prototype.load;

try {
  const { createStreetGraphics } = await vite.ssrLoadModule('/src/game/streetGraphics.ts');
  const { buildingBox } = await vite.ssrLoadModule('/src/game/architecture.ts');
  const material = () => new THREE.MeshStandardMaterial({
    map: new THREE.Texture(), bumpMap: new THREE.Texture(),
  });
  const scene = new THREE.Scene();
  const road = new THREE.Mesh(new THREE.PlaneGeometry(76, 5.8), material());
  const { map, bumpMap } = road.material;
  const surfaces = {
    road, roof: material(), masonry: [material(), material()], sidewalk: material(),
    windows: material(), lamps: material(), leaves: new THREE.Group(),
  };
  const world = { surfaces, cinematicSky: new THREE.Texture(), sunSprite: new THREE.Sprite() };
  const graphics = createStreetGraphics(scene, world, 12);
  const update = mood => graphics.update(mood, true, new THREE.Color(), 1);

  // Finish requests explicitly to simulate races between graphics profiles.
  const pending = [];
  THREE.TextureLoader.prototype.load = (url, success, _, fail) => {
    assert.ok(url.startsWith('/VVE/assets/lucellestraat/'));
    const texture = new THREE.Texture();
    texture.name = url;
    pending.push({ url, resolve: () => success(texture), fail });
    return texture;
  };
  async function complete(failedName) {
    for (const request of pending.splice(0)) {
      if (failedName && request.url.endsWith(failedName)) request.fail(new Error('missing test asset'));
      else request.resolve();
    }
    await new Promise(setImmediate);
  }

  graphics.enable(false, false);
  update('zon');
  assert.equal(pending.length, 0);
  graphics.enable(true, true);
  update('zon');
  assert.equal(pending.length, 13);
  graphics.enable(false, false);
  await complete();
  assert.equal(road.material.map, map);
  assert.equal(scene.children.length, 0);

  // A missing file keeps the complete original surface, including its bump map.
  graphics.enable(true, true);
  update('regen');
  await complete('pavers-normal.webp');
  update('regen');
  assert.equal(road.material.map, map);
  assert.equal(road.material.bumpMap, bumpMap);
  assert.ok(surfaces.roof.normalMap);
  assert.equal(scene.children.length, 0);

  graphics.enable(false, false);
  graphics.enable(true, true);
  update('zon');
  update('regen');
  pending.reverse();
  await complete();
  update('regen');
  assert.ok(scene.environment.name.endsWith('regen.webp'));
  assert.equal(scene.children.length, 1);
  assert.ok(scene.children[0].isReflector);
  assert.equal(road.material.aoMap, road.material.roughnessMap);
  assert.equal(road.material.normalMap.anisotropy, 8);
  assert.equal(road.material.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(surfaces.masonry[0].normalMap, surfaces.masonry[1].normalMap);
  const wet = road.material.roughness;
  graphics.enable(true, false);
  update('regen');
  assert.equal(scene.children.length, 0);
  update('schemer');
  assert.equal(surfaces.windows.emissiveIntensity, 1);
  assert.ok(road.material.roughness > wet);
  graphics.dispose();
  await complete();
  assert.equal(scene.environment, world.cinematicSky);
  assert.equal(road.material.bumpMap, bumpMap);

  for (const width of [1.3, 13.5, 28, 30]) {
    const box = buildingBox(width, 6.4, 12);
    const { uv, normal } = box.attributes;
    const front = [];
    for (let i = 0; i < uv.count; i++) {
      if (normal.getZ(i) === 1) front.push(uv.getX(i));
    }
    assert.ok(Math.abs(Math.max(...front) - width / 28) < 1e-5);
    box.dispose();
  }
  console.log('Graphics checks passed.');
} finally {
  THREE.TextureLoader.prototype.load = load;
  await vite.close();
}

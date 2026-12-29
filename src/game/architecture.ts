import * as THREE from 'three';

type Resources = Array<{ dispose(): void }>;

// Keep a course of bricks the same size on a chimney, a side wall and a long facade.
// The texture repeats are relative to the main block, including its original canvas maps.
export function buildingBox(width: number, height: number, depth: number, roof = false) {
  const box = new THREE.BoxGeometry(width, height, depth, 1, roof ? 1 : 12, 1);
  const { uv, normal } = box.attributes;
  for (let i = 0; i < uv.count; i++) {
    const w = normal.getX(i) ? depth : width;
    const h = normal.getY(i) ? depth : height;
    uv.setXY(i, uv.getX(i) * w / 28, uv.getY(i) * h / (roof ? 12 : 6.4));
  }
  if (!roof) {
    // Bake contact shading below the eaves and along the plinth. This still
    // reads as depth when the adaptive renderer turns off dynamic shadows.
    const color = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
    for (let i = 0; i < uv.count; i++) {
      const y = box.attributes.position.getY(i) + height / 2;
      const shade = 1 - 0.44 * Math.exp(-y / 0.58) - 0.58 * Math.exp((y - height) / 0.4);
      color.setXYZ(i, shade, shade, shade);
    }
    box.setAttribute('color', color);
  }
  return box;
}

// Place curtains and blinds slightly behind the reflective surface. The variation
// comes from the apartment position, so it remains stable when the camera moves.
export function apartmentWindows(map: THREE.Texture) {
  const glass = new THREE.MeshStandardMaterial({
    map, color: 0xb9cddd, roughness: 0.13, metalness: 0.18,
    emissive: 0xffb36b, emissiveIntensity: 0,
  });
  glass.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vApartment;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vApartment = vec3(0.0);
      #ifdef USE_INSTANCING
        vec3 origin = instanceMatrix[3].xyz;
        float seed = dot(origin, vec3(3.21, 17.73, 1.53));
        vApartment.x = fract(sin(seed) * 411.51);
        vApartment.yz = (cameraPosition.xy - origin.xy) / max(1.0, abs(cameraPosition.z - origin.z));
      #endif`
    );
    shader.fragmentShader = 'varying vec3 vApartment;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `float room = vApartment.x;
      vec2 interior = vMapUv - 0.065 * clamp(vApartment.yz, -2.0, 2.0);
      float side = abs(interior.x - 0.5);
      float curtain = smoothstep(0.27, 0.30, side + 0.17 * sin(room * 34.0));
      float shade = smoothstep(1.0 - 0.43 * room, 1.02 - 0.43 * room, interior.y);
      vec3 fabric = texture2D(map, vec2(fract(interior.x + room), interior.y)).rgb;
      float slats = 0.85 + 0.15 * cos(125.0 * interior.y);
      vec3 inside = mix(vec3(0.022, 0.028, 0.035), fabric, curtain);
      diffuseColor.rgb *= mix(inside, vec3(0.28 * slats), shade);
      float lamp = exp(-7.0 * distance(interior, vec2(0.25 + 0.5 * room, 0.64)));
      totalEmissiveRadiance *= step(0.51, room) * (0.53 + 1.8 * lamp + fabric.r)
        * (1.0 - 0.52 * curtain) * (1.0 - 0.56 * shade);`
    );
  };
  return glass;
}

// All extra leaves share a single cutout texture, mesh and draw call. Keep the
// existing solid crowns as the shaded core and as the low-detail silhouette.
export function createCanopy(crowns: THREE.InstancedMesh, disposables: Resources) {
  let seed = 1939;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 180; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 111;
    const size = 6 + random() * 10;
    ctx.fillStyle = ['#46662b', '#547735', '#729343', '#93ac53'][i % 4];
    ctx.beginPath();
    ctx.ellipse(128 + r * Math.cos(angle), 128 + r * Math.sin(angle), size, size * 0.52, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.94,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const perCrown = 42;
  const leaves = new THREE.InstancedMesh(geo, material, crowns.count * perCrown);
  const crown = new THREE.Matrix4();
  const cluster = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < crowns.count; i++) {
    crowns.getMatrixAt(i, crown);
    for (let j = 0; j < perCrown; j++) {
      const y = 2 * (j + 0.5) / perCrown - 1;
      const r = Math.sqrt(1 - y * y);
      const azimuth = 2.4 * j + i;
      cluster.position.set(r * Math.cos(azimuth), y, r * Math.sin(azimuth)).multiplyScalar(1.28 + random() * 0.25);
      cluster.lookAt(0, 0, 0);
      cluster.rotateX((random() - 0.5) * 1.5);
      cluster.rotateZ(random() * Math.PI);
      cluster.scale.setScalar(0.7 + random() * 0.68);
      cluster.updateMatrix();
      const id = i * perCrown + j;
      leaves.setMatrixAt(id, cluster.matrix.premultiply(crown));
      leaves.setColorAt(id, tint.setScalar(0.74 + 0.33 * y + random() * 0.26));
    }
  }
  leaves.receiveShadow = true;
  disposables.push(leaves, geo, map, material);
  return leaves;
}

// The skyline sits beyond the walkable area. Two instanced batches keep the
// rooftop and the ends of the street from looking out onto a bare ground plane.
export function addCityBackdrop(scene: THREE.Scene, disposables: Resources) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#926c54';
  ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = '#b7977870';
    ctx.fillRect(0, y, 512, 1);
  }
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      const x = col * 56 + 11, y = row * 49 + 12;
      ctx.fillStyle = '#d1c7b5';
      ctx.fillRect(x, y, 36, 34);
      ctx.fillStyle = ['#435058', '#283541', '#60727c', '#9c9178'][(col * 5 + row * 7) % 4];
      ctx.fillRect(x + 2, y + 2, 15, 30);
      ctx.fillRect(x + 19, y + 2, 15, 30);
      ctx.fillStyle = '#3b302b';
      ctx.fillRect(x - 1, y + 34, 38, 2);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BoxGeometry();
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x645951 });
  const blocks = new THREE.InstancedMesh(geo, mat, 28);
  const trim = new THREE.InstancedMesh(geo, trimMat, blocks.count * 3);
  const model = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < blocks.count; i++) {
    const side = Math.floor(i / 7);
    const h = 6.8 + (i * 13 % 9) * 0.51;
    const x = (i % 7 - 3) * 15.4;
    const z = -51 - (i * 7 % 4);
    model.rotation.y = side * Math.PI / 2;
    const place = (mesh: THREE.InstancedMesh, index: number, dx: number, y: number, w: number, height: number, depth: number) => {
      model.position.set(x + dx, y, z).applyEuler(model.rotation);
      model.scale.set(w, height, depth);
      model.updateMatrix();
      mesh.setMatrixAt(index, model.matrix);
    };
    place(blocks, i, 0, h / 2, 15.38, h, 9);
    blocks.setColorAt(i, tint.setScalar(0.52 + (i * 23 % 11) * 0.047));
    place(trim, 3 * i, 0, h, 15.6, 0.25, 9.4);
    place(trim, 3 * i + 1, -5, h + 0.54, 1.25, 1.08, 1.1);
    place(trim, 3 * i + 2, 4, h + 0.46, 0.8, 0.92, 0.9);
  }
  scene.add(blocks, trim);
  disposables.push(geo, map, mat, trimMat, blocks, trim);
}

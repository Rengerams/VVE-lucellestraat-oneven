import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// Only Hoog uses a second view of the street. A small, non-MSAA reflection
// buffer is sufficient once the joints and grain of the pavers break it up.
export function createRainReflection(scene: THREE.Scene, street: THREE.Mesh, normal: THREE.Texture) {
  const surface = new Reflector(street.geometry, {
    textureWidth: 512, textureHeight: 320, multisample: 0, clipBias: 0.001,
    shader: {
      name: 'Rain on klinkers',
      uniforms: {
        color: { value: null }, textureMatrix: { value: null }, tDiffuse: { value: null },
        paving: { value: null }, tiles: { value: null }, wetness: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        uniform vec2 tiles;
        varying vec4 projected;
        varying vec2 pavingUv;
        varying float grazing;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.);
          projected = textureMatrix * vec4(position, 1.);
          pavingUv = uv * tiles;
          grazing = 1.0 - clamp(normalize(cameraPosition - world.xyz).y, 0., 1.);
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D paving;
        uniform float wetness;
        varying vec4 projected;
        varying vec2 pavingUv;
        varying float grazing;
        void main() {
          vec2 ripple = texture2D(paving, pavingUv).rg - 0.5;
          vec2 st = projected.xy / projected.w + ripple * vec2(0.048, 0.13);
          vec3 reflected = texture2D(tDiffuse, st).rgb;
          float water = smoothstep(0.20, 0.65, texture2D(paving, pavingUv * 0.075).g);
          float alpha = wetness * (0.12 + 0.45 * grazing * grazing) * (0.28 + water);
          gl_FragColor = vec4(reflected, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  const shader = surface.material as THREE.ShaderMaterial;
  shader.uniforms.paving.value = normal;
  shader.uniforms.tiles.value = normal.repeat;
  shader.transparent = true;
  shader.depthWrite = false;
  surface.rotation.copy(street.rotation);
  surface.position.copy(street.position);
  surface.position.y += 0.003;
  scene.add(surface);
  return {
    update(wetness: number) {
      shader.uniforms.wetness.value = wetness;
    },
    dispose() {
      scene.remove(surface);
      surface.dispose();
    },
  };
}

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
        time: { value: 0 },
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
        uniform float time;
        varying vec4 projected;
        varying vec2 pavingUv;
        varying float grazing;

        vec2 raindropRipple(vec2 p, float t) {
          vec2 cell = floor(p);
          vec2 f = fract(p) - 0.5;
          float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float cycle = fract(t * 0.85 + h);
          vec2 center = (vec2(fract(h * 17.3), fract(h * 31.7)) - 0.5) * 0.45;
          vec2 d = f - center;
          float dist = length(d);
          float ring = sin((dist - cycle * 0.46) * 48.0) * exp(-abs(dist - cycle * 0.46) * 18.0);
          float fade = (1.0 - cycle) * smoothstep(0.0, 0.08, cycle);
          return normalize(d + 1e-4) * ring * fade * 0.014;
        }

        void main() {
          vec2 ripple = texture2D(paving, pavingUv).rg - 0.5;
          float water = smoothstep(0.18, 0.62, texture2D(paving, pavingUv * 0.075).g);
          vec2 drop = (raindropRipple(pavingUv * 1.4, time) + raindropRipple(pavingUv * 2.1 + 7.3, time * 1.18)) * (0.35 + water);
          vec2 st = projected.xy / projected.w + ripple * vec2(0.044, 0.115) + drop;
          vec3 reflected = texture2D(tDiffuse, clamp(st, 0.002, 0.998)).rgb;
          vec3 skySheen = mix(vec3(0.55, 0.68, 0.84), reflected, 0.84);
          float fresnel = 0.14 + 0.62 * pow(grazing, 2.0);
          float alpha = wetness * fresnel * (0.30 + water * 0.82);
          gl_FragColor = vec4(skySheen, clamp(alpha, 0.0, 0.88));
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
    update(wetness: number, time = 0) {
      shader.uniforms.wetness.value = wetness;
      shader.uniforms.time.value = time;
    },
    dispose() {
      scene.remove(surface);
      surface.dispose();
    },
  };
}

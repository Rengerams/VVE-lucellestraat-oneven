import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Cross-sections in local metres. Retain the existing shoulder, hip and neck
// pivots so the same meshes work with walking, waving and driving animations.
function profile(depth: number, points: [number, number][]) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 16)
    .scale(1, 1, depth);
}

function oval(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  return new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz).translate(x, y, z);
}

function combined(parts: THREE.BufferGeometry[]) {
  const shape = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return shape;
}

export const clothing = {
  trousers: () => profile(1.05, [
    [0, -0.32], [0.087, -0.32], [0.096, -0.29], [0.084, -0.27], [0.094, -0.16],
    [0.084, -0.03], [0.096, 0.01], [0.089, 0.04], [0.116, 0.24], [0.11, 0.32], [0, 0.37],
  ]),
  shoe: () => combined([
    profile(1.5, [[0, -0.07], [0.099, -0.07], [0.102, -0.046], [0.093, 0.01], [0.072, 0.036], [0, 0.04]]),
    oval(0, 0.036, -0.04, 0.09, 0.095, 0.093),
  ]),
  jacket: () => profile(0.61, [
    [0, -0.38], [0.218, -0.37], [0.234, -0.34], [0.217, -0.3], [0.213, -0.2],
    [0.221, -0.17], [0.217, -0.14], [0.244, 0.12], [0.25, 0.22],
    [0.218, 0.28], [0.12, 0.326], [0.11, 0.35], [0, 0.35],
  ]),
  sleeve: () => profile(1.07, [
    [0, -0.28], [0.061, -0.28], [0.06, -0.24], [0.075, -0.22],
    [0.082, -0.075], [0.074, -0.048], [0.083, -0.02], [0.096, 0.188],
    [0.09, 0.23], [0.065, 0.278], [0, 0.304],
  ]),
  hand: () => combined([
    oval(0, 0, 0.025, 0.05, 0.078, 0.061),
    oval(0.015, 0.008, 0.075, 0.035, 0.046, 0.032),
  ]),
  collar: () => profile(0.81, [[0, -0.055], [0.162, -0.054], [0.157, -0.012], [0.143, 0.05], [0, 0.055]]),
  hardHat: () => profile(1.08, [
    [0, -0.085], [0.188, -0.085], [0.18, -0.065], [0.17, 0.004],
    [0.136, 0.053], [0.075, 0.08], [0, 0.085],
  ]),
};

export function faceGeometry() {
  const head = combined([
    profile(1.12, [
      [0, -0.15], [0.079, -0.138], [0.105, -0.1], [0.127, -0.035],
      [0.136, 0.04], [0.13, 0.099], [0.092, 0.155], [0, 0.174],
    ]),
    oval(0, -0.17, 0, 0.079, 0.115, 0.082),
    oval(0, -0.014, 0.143, 0.024, 0.04, 0.027),
    oval(-0.129, -0.012, 0, 0.019, 0.036, 0.024),
    oval(0.129, -0.012, 0, 0.019, 0.036, 0.024),
  ]);
  const hair = combined([
    oval(0, 0.109, -0.012, 0.143, 0.088, 0.157),
    oval(0, 0.038, -0.065, 0.142, 0.131, 0.114),
  ]);
  const features = combined([
    oval(-0.054, 0.013, 0.138, 0.012, 0.013, 0.009),
    oval(0.054, 0.013, 0.138, 0.012, 0.013, 0.009),
    oval(-0.054, 0.042, 0.139, 0.03, 0.005, 0.006),
    oval(0.054, 0.042, 0.139, 0.03, 0.005, 0.006),
    oval(0, -0.074, 0.127, 0.029, 0.004, 0.005),
  ]);
  return { head, hair, features };
}

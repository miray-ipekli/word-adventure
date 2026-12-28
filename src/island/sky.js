// The air: how sunlight is scattered on its way to the eye (Rayleigh for the blue, Mie for the glow around
// the sun). The sky, the reflections in the sea and the haze far away all use this one formula, so they
// always fit together.
import * as THREE from 'three'

export const SUN = new THREE.Vector3(18, 32, 16).normalize()

export const SCATTER = /* glsl */ `
  const vec3 RAYLEIGH = vec3(0.034, 0.108, 0.232);
  const float MIE = 0.022;
  const vec3 SUN = vec3(${SUN.toArray().map((n) => n.toFixed(4)).join(', ')});
  vec3 outOfSight(float air) { return exp(-(RAYLEIGH + MIE) * air); }
  // Light that joins the ray in direction dir after passing that much air.
  vec3 scatter(vec3 dir, float air) {
    float c = dot(dir, SUN);
    float mie = 0.4224 / pow(1.5776 - 1.52 * c, 1.5);
    vec3 light = (RAYLEIGH * 0.75 * (1.0 + c * c) + MIE * min(mie, 9.0)) / (RAYLEIGH + MIE);
    return light * (1.0 - outOfSight(air)) * vec3(1.04, 1.0, 0.94) * 1.12;
  }
  vec3 skyColor(vec3 dir) {
    float up = max(dir.y, 0.0);
    return scatter(normalize(vec3(dir.x, up + 0.001, dir.z)), min(8.0, 1.15 / (up + 0.13)));
  }`

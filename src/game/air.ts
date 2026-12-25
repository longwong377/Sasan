// What lies between the eye and a far thing. One air for every surface: thin haze that thickens with
// distance, lies heaviest near the ground, and takes the colour of the sky behind it, brighter towards the sun.
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, dot, equirectUV, exp, float, fog, max, mix, normalize, normalWorldGeometry, positionWorld, pow, smoothstep, texture as tex, time, uniform, vec3 } from 'three/tsl';
import type { Place } from './place';

const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
const near: any = uniform(20), thick: any = uniform(0.003), fall: any = uniform(24), flat: any = uniform(new THREE.Color()), open: any = uniform(0.65), tint: any = uniform(new THREE.Vector3(1, 1, 1)), sun: any = uniform(new THREE.Vector3(0, 1, 0)), glare: any = uniform(new THREE.Vector3()), disc: any = uniform(new THREE.Vector3()), size: any = uniform(0.99996), shut: any = uniform(1);
const skyTex: any = tex(blank);
const toward: any = positionWorld.sub(cameraPosition), far: any = toward.length(), dir: any = toward.div(far.max(0.001));
// How much air: the haze thins with height, so the way up to a hilltop holds less of it than the way along the plain.
const rise: any = toward.y.div(fall), lie: any = mix(float(1).sub(exp(rise.negate())).div(mix(rise, float(1), abs(rise).lessThan(0.001) as any)), float(1), abs(rise).lessThan(0.001) as any).mul(exp(max(cameraPosition.y, 0).div(fall).negate()));
/* Haze is not poured evenly: it gathers in banks and leaves clear lanes between them, and the whole slowly drifts. Low waves of unequal length, laid over each other, never quite repeat. */
const gx: any = positionWorld.x.add((time as any).mul(1.1)), gz: any = positionWorld.z.add((time as any).mul(0.5)), wave = (x: number, z: number, o: number): any => gx.mul(x).add(gz.mul(z)).add(o).sin();
const banks: any = wave(0.031, 0.012, 0).add(wave(-0.014, 0.037, 1.9)).add(wave(0.052, -0.041, 4.1).mul(0.6)).add(wave(0.011, 0.017, 2.7)).mul(0.28).add(1), uneven: any = mix(float(1), banks.max(0.25), smoothstep(15, 70, far));
const amount: any = float(1).sub(exp(thick.mul(uneven).mul(far).mul(far).div(far.add(near)).mul(lie).negate())).min(0.985);
const level: any = normalize(vec3(dir.x, max(dir.y, 0.035), dir.z)), beyond: any = skyTex.sample(equirectUV(level)).level(5).rgb.mul(tint), mu: any = dot(dir, sun);
/** Rain takes the gold out of the air: 0 dry, 1 pouring. */
export const gloom: any = uniform(0);
const wetAir = (c: any): any => mix(c, vec3(0.80, 0.93, 1.06).mul(dot(c, vec3(0.3, 0.59, 0.11))).mul(0.78), gloom.mul(0.78));
/** For `scene.fogNode`. */
export const haze: any = fog(wetAir(mix(flat, beyond, open).add(glare.mul(pow(max(mu, 0), 12)).mul(gloom.mul(0.7).oneMinus()))), amount);
const look: any = skyTex.sample(equirectUV(normalWorldGeometry)).rgb.mul(tint), face: any = dot(normalize(normalWorldGeometry), sun);
/** For `scene.backgroundNode`: the sky with the sun's own face in it. */
export const heavens: any = look.add(disc.mul(smoothstep(size, size.add(0.000012), face)));
/** The sky towards `d`, for water to mirror. */
export const above = (d: any): any => mix(flat, skyTex.sample(equirectUV(normalize(vec3(d.x, max(d.y, 0.01), d.z)))).level(1).rgb.mul(tint), shut);
/** The same air without the sun's face, for what reflections are made from. */
export const behind: any = look;

export function breathe(p: Place) {
  const a = p.air, L = p.look, f = a?.fog ?? L.fog, c = p.sun.color, k = p.sun.intensity, day = k > 1.5;
  skyTex.value = p.sky; flat.value.set(f[0]); near.value = f[1] * 1.2; thick.value = 1.15 / (f[1] + f[2]) * (a ? 1.35 : 1); fall.value = a?.fog && a.sky === null ? 40 : 22; open.value = a?.sky === null ? 0 : a && !p.own ? 0.45 : 0.72; shut.value = a?.sky === null ? 0 : 1; const t = p.own ? [1, 1, 1] : (a?.sky ?? L.veil ?? [1, 1, 1]); tint.value.set(t[0], t[1], t[2]);
  sun.value.copy(p.sun.position).sub(p.sun.target.position).normalize(); const g = a?.sky === null ? 0.05 : 0.10; glare.value.set(c.r * k * g, c.g * k * g, c.b * k * g);
  // A quarter of a degree across, and far too bright to look at. At night the same face is the moon's, and the sky already holds it.
  const grit = a?.sky === null && !a.snow; if (grit) glare.value.multiplyScalar(3.4); const b = grit ? 1.1 : a?.sky === null ? 0 : day ? 30 : a && !p.own ? 2.4 : 0; disc.value.set(c.r * b, c.g * b, c.b * b); size.value = Math.cos((day ? 0.36 : 0.42) * Math.PI / 180);
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
// Collects many small shapes, paints them with vertex colours, and bakes them into one draw call.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1);
export interface Put { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }
export class Batch {
  list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, col: number, p: Put = {}, uv = 0) {
    let q = g.index ? g.toNonIndexed() : g.clone(); q.deleteAttribute('uv1'); M.compose(V.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), Q.setFromEuler(EU.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), SC.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1)); q.applyMatrix4(M);
    const n = q.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(col); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (uv) { const P = q.attributes.position, N = q.attributes.normal, U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); let u, v; if (ay > ax && ay > az) { u = P.getX(i); v = P.getZ(i); } else if (ax > az) { u = P.getZ(i); v = P.getY(i); } else { u = P.getX(i); v = P.getY(i); } U[i * 2] = u * uv; U[i * 2 + 1] = v * uv; } q.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
    this.list.push(q); return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, col: number, r = 0, ry = 0, uv = 0) { return this.add(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), col, { x, y, z, ry }, uv); }
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, col: number, seg = 14, p: Put = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), col, { x, y, z, ...p }); }
  ball(r: number, x: number, y: number, z: number, col: number, p: Put = {}, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), col, { x, y, z, ...p }); }
  geo() { const g = this.list.length ? mergeGeometries(this.list, false)! : new THREE.BufferGeometry(); this.list = []; return g; }
  mesh(m: THREE.Material, cast = true, recv = true) { const q = new THREE.Mesh(this.geo(), m); q.castShadow = cast; q.receiveShadow = recv; return q; }
}
export const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 });
export const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .85, envMapIntensity: .9 });
export const glossy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .05 });
export const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

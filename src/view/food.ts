import * as THREE from 'three';
import { Batch, glossy } from './geo';
import { canvas, tex } from './textures';
import { drawPizza } from '../ui/pizzaArt';
import type { Pie } from '../sim/types';
const mats = new Map<string, THREE.MeshStandardMaterial>(); const disc = new THREE.CircleGeometry(1, 28); disc.rotateX(-Math.PI / 2); let panG: THREE.BufferGeometry | null = null;
// Textures are cached by recipe and doneness, so a full dinner rush reuses a few dozen images.
export function pieMat(p: Pie) { const b = Math.round(Math.min(1.8, p.bake) * 6) / 6; const k = [p.name, p.half ? p.left[0] + p.right[0] : '', b, p.parts.dist > 60 ? 1 : 0, p.hand ? p.art.seed : 0].join('|'); let m = mats.get(k); if (!m) { if (mats.size > 110) { const [f, v] = mats.entries().next().value!; v.map?.dispose(); v.dispose(); mats.delete(f); } m = new THREE.MeshStandardMaterial({ map: tex(canvas(128, 128, c => drawPizza(c, p, 64, 64, 60, { pan: false, bake: b })), false), transparent: true, roughness: .55, alphaTest: .3 }); mats.set(k, m); } return m; }
export function pieMesh(p: Pie, r = .3, pan = true): THREE.Object3D { const g = new THREE.Group(); const s = { S: .78, M: .92, L: 1.08 }[p.size]; if (!panG) { const b = new Batch(); b.cyl(1.1, .98, .09, 0, 0, 0, 0xaeb8bf, 24); panG = b.geo(); } if (pan) { const m = new THREE.Mesh(panG, glossy); m.scale.setScalar(r * s); m.castShadow = true; g.add(m); } const d = new THREE.Mesh(disc, pieMat(p)); d.scale.setScalar(r * s); d.position.y = .03; g.add(d); return g; }
export function repaint(g: THREE.Object3D, p: Pie) { const d = g.children[g.children.length - 1] as THREE.Mesh; d.material = pieMat(p); }

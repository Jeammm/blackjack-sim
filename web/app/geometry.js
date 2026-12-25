import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ACCEPTOR, COIN } from './layout.js';
import { seeded } from './random.js';

// A flat board cut to a shape. Material 0 is the printed face (+z) with UVs 0-1
// over the given rectangle, 1 the cut edges, with UVs for the corrugated edge
// texture, 2 the plain face behind, with UVs in cm.
export function board(shape, thickness, { x0, y0, w, h }) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 24 });
  const position = g.attributes.position, uv = g.attributes.uv, normal = g.attributes.normal;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    if (normal.getZ(i) < -0.5) uv.setXY(i, x, y);
    else if (normal.getZ(i) > 0.5) uv.setXY(i, (x - x0) / w, (y - y0) / h);
    else uv.setXY(i, Math.abs(normal.getX(i)) > 0.7 ? y : x, z / thickness);
  }
  // Three.js puts the back face first, then the front, then the edges.
  const [faces, edges] = g.groups;
  g.clearGroups();
  g.addGroup(0, faces.count / 2, 2);
  g.addGroup(faces.count / 2, faces.count / 2, 0);
  g.addGroup(edges.start, edges.count, 1);
  return g;
}

// A box with UVs in cm, for plain board. One face (0-5) may keep UVs 0-1 for a print.
export function plainBox(size, printed) {
  const g = new THREE.BoxGeometry(...size);
  const uv = g.attributes.uv, [w, h, d] = size;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    if (face === printed) continue;
    const [u, v] = [[d, h], [w, d], [w, h]][face >> 1];
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  return g;
}

export function plainTube(r, h, open = false) {
  const g = new THREE.CylinderGeometry(r, r, h, 40, 1, open);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * h);
  return g;
}

// The reject lever: a small and a large circle joined by straight sides.
export function teardrop([x0, y0, r0], [x1, y1, r1]) {
  const along = Math.atan2(y1 - y0, x1 - x0);
  const lean = Math.acos((r0 - r1) / Math.hypot(x1 - x0, y1 - y0));
  const s = new THREE.Shape();
  s.absarc(x0, y0, r0, along + lean, along - lean + Math.PI * 2, false);
  s.absarc(x1, y1, r1, along - lean, along + lean, false);
  s.closePath();
  return s;
}

export function rectangle(x0, y0, x1, y1, Type = THREE.Shape) {
  const s = new Type();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
  return s;
}

// A rectangle cut by hand: edges wander a little and corners are not quite square.
export function handCut(w, d, seed, wander = 0.07) {
  const random = seeded(seed);
  const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
    .map(([x, y]) => [x + random(-0.15, 0.15), y + random(-0.15, 0.15)]);
  const points = [];
  corners.forEach(([x, y], i) => {
    const [nx, ny] = corners[(i + 1) % 4];
    const n = Math.round(Math.hypot(nx - x, ny - y) / 0.7);
    for (let k = 0; k < n; k++) {
      const jitter = k === 0 ? 0 : 1;
      points.push(new THREE.Vector2(
        x + ((nx - x) * k) / n + random(-wander, wander) * jitter,
        y + ((ny - y) * k) / n + random(-wander, wander) * jitter));
    }
  });
  return points;
}

// The controllers' sides: cardboard strips folded into uneven upright ribs, with
// dark gaps between them.
export function flutedSides(w, d, h, seed) {
  const random = seeded(seed);
  const corners = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
  const position = [], uv = [], color = [];
  let along = 0;
  const quad = (a, b, topA, topB, shadeA, shadeB, length) => {
    const [ax, az] = a, [bx, bz] = b, [tax, taz] = topA, [tbx, tbz] = topB;
    position.push(ax, 0, az, bx, 0, bz, tbx, h, tbz, ax, 0, az, tbx, h, tbz, tax, h, taz);
    const u0 = along, u1 = along + length;
    uv.push(u0, 0, u1, 0, u1, h, u0, 0, u1, h, u0, h);
    for (const s of [shadeA * 0.8, shadeB * 0.8, shadeB, shadeA * 0.8, shadeB, shadeA]) color.push(s, s, s);
    along = u1;
  };
  corners.forEach(([x0, z0], side) => {
    const [x1, z1] = corners[(side + 1) % 4];
    const length = Math.hypot(x1 - x0, z1 - z0);
    const dir = [(x1 - x0) / length, (z1 - z0) / length], out = [-dir[1], dir[0]].map((v) => -v);
    const point = (t, depth) => [x0 + dir[0] * t + out[0] * depth, z0 + dir[1] * t + out[1] * depth];
    let t = 0;
    while (t < length - 0.05) {
      const width = Math.min(random(0.55, 1.15), length - t);
      const lean = random(-0.06, 0.06), bulge = random(0.02, 0.1), shade = random(0.78, 1.05);
      const gap = random() < 0.16 ? 0.3 : 0.12; // some strips have pulled apart
      const steps = [[0, -gap], [0.1, 0], [0.5, bulge], [0.9, random(-0.02, 0.05)], [1, -gap]];
      for (let i = 0; i < steps.length - 1; i++) {
        const [f0, d0] = steps[i], [f1, d1] = steps[i + 1];
        const fold = i === 0 || i === steps.length - 2;
        const l = (f) => Math.min(length, Math.max(0, t + f * width + lean));
        quad(point(t + f0 * width, d0), point(t + f1 * width, d1), point(l(f0), d0), point(l(f1), d1),
          fold && i === 0 ? 0.12 : shade, fold && i !== 0 ? 0.12 : shade, (f1 - f0) * width);
      }
      t += width;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}

// A brace of thick honeycomb board standing on its edge: it holds the leaning
// panel to the top of the box. Side view, in cm, with depth towards the players
// first: the back edge follows the panel, the top slopes down to the front.
export const braceProfile = ({ reach, back, front }, lean) =>
  [[0, 0], [reach, 0], [reach, front], [-back * Math.tan(lean), back]];

// One of the board's two flat sheets, standing in the y-z plane.
export function braceSheet(profile, thickness) {
  const shape = new THREE.Shape(profile.map((p) => new THREE.Vector2(...p)));
  return board(shape, thickness, { x0: 0, y0: 0, w: 1, h: 1 }).rotateY(-Math.PI / 2);
}

// The cut front and top of the board, where the torn paper cells between the two
// sheets show as light folds with dark gaps.
export function braceCells(profile, width, seed) {
  const random = seeded(seed);
  const position = [], uv = [], color = [];
  let along = 0;
  for (let side = 1; side < 3; side++) {
    const [z0, y0] = profile[side], [z1, y1] = profile[side + 1];
    const length = Math.hypot(z1 - z0, y1 - y0);
    const dir = [(z1 - z0) / length, (y1 - y0) / length], out = [dir[1], -dir[0]];
    const point = (t, depth) => [z0 + dir[0] * t + out[0] * depth, y0 + dir[1] * t + out[1] * depth];
    for (let t = 0; t < length - 0.05; ) {
      const cell = Math.min(random(0.55, 1.05), length - t);
      const gap = random(0.35, 0.6), shade = random(0.8, 1.1), skew = random(-0.12, 0.12);
      // Along the cut: a deep gap, the torn edge of a cell wall, then its slope down again.
      const steps = [[0, -gap, 0.1], [0.22, -gap, 0.14], [0.3, -0.04, 1], [0.62, random(-0.12, 0), 0.95], [1, -gap, 0.1]];
      const across = 6;
      const wobble = Array.from({ length: across + 1 }, () => random(-0.05, 0.05));
      const at = (step, i) => {
        const [f, depth] = steps[step], inner = step > 0 && step < steps.length - 1;
        const [z, y] = point(t + f * cell + (inner ? skew * (i / across - 0.5) + wobble[i] : 0), depth + (inner ? wobble[i] : 0));
        return [(i / across - 0.5) * width, y, z];
      };
      for (let k = 0; k < steps.length - 1; k++)
        for (let i = 0; i < across; i++) {
          const v = along + t;
          for (const [step, j] of [[k, i], [k, i + 1], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k + 1, i]]) {
            position.push(...at(step, j));
            uv.push((j / across) * width, v + steps[step][0] * cell);
            const c = shade * steps[step][2];
            color.push(c, c, c);
          }
        }
      t += cell;
    }
    along += length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------- coin acceptor
// A mirror, almost flat, standing on a bevelled ring.
const domeHeight = (x, y) => 0.32 + 0.09 * (1 - (x * x + y * y) / ACCEPTOR.discR ** 2);

export function acceptorDisc() {
  const points = [];
  for (let i = 0; i <= 20; i++) {
    const r = (ACCEPTOR.discR * i) / 20;
    points.push(new THREE.Vector2(r, domeHeight(r, 0)));
  }
  for (const p of [[1.72, 0.36], [1.77, 0.37], [1.82, 0.34], [2.02, 0.06], [2.05, -0.05]]) points.push(new THREE.Vector2(...p));
  const g = new THREE.LatheGeometry(points.reverse(), 72);
  g.rotateX(Math.PI / 2);
  return toCreasedNormals(g, 0.5);
}

// A strip that follows the dome, for the slot and its bevelled lips.
export function slotStrip(halfWidth, halfHeight, lift) {
  const g = new THREE.PlaneGeometry(halfWidth * 2, halfHeight * 2, 2, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, domeHeight(p.getX(i), p.getY(i)) + lift);
  g.computeVertexNormals();
  return g;
}

// The chrome spout that returns rejected coins: a solid wedge with a round nose,
// its top sunk inside a rim and sloping down away from the plate.
const SPOUT = { half: 1.4, nose: 0.46, reach: 2.05, bottom: -0.95 };
export const spoutTop = (z) => 0.75 - 0.3 * z;
export function spout() {
  const { half, nose, reach, bottom } = SPOUT;
  // Half its width at a distance from the plate.
  const halfWidth = (z) => (z <= reach
    ? nose + (half - nose) * (1 - z / reach) ** 1.5
    : Math.sqrt(Math.max(0, nose ** 2 - (z - reach) ** 2)));
  const rows = [];
  for (let i = 0; i <= 20; i++) rows.push((reach * i) / 20);
  for (let i = 1; i <= 14; i++) rows.push(reach + nose * Math.sin((i / 14) * Math.PI / 2));
  const position = [], index = [];
  const grid = (lines) => { // a surface through lines of points
    const n = lines[0].length, base = position.length / 3;
    for (const line of lines) for (const point of line) position.push(...point);
    for (let j = 0; j < lines.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = base + j * n + i, b = a + 1, c = a + n, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
  };
  const rim = 0.05;
  // Across the top: outer edge, rim, then down into the sunk part.
  grid(rows.map((z) => {
    const x = halfWidth(z), wall = Math.min(0.13, x);
    const sunk = z > reach + nose - 0.13 ? 0 : 0.16;
    return [[-x, -rim], [-x + rim * 0.5, 0], [-x + wall * 0.8, 0], [-x + wall, -sunk], [x - wall, -sunk], [x - wall * 0.8, 0], [x - rim * 0.5, 0], [x, -rim]]
      .map(([px, dy]) => [px, spoutTop(z) + dy, Math.min(z, reach + nose - (z > reach ? 0.001 : 0))]);
  }));
  const wall = (side) => rows.map((z) => [bottom, spoutTop(z) - rim].map((y) => [side * halfWidth(z), y, z]));
  grid(wall(1));
  grid(wall(-1).map((line) => line.reverse()));
  grid(rows.map((z) => [[halfWidth(z), bottom, z], [-halfWidth(z), bottom, z]]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return toCreasedNormals(g, 0.6);
}

// The coin slot where it runs along the top of the spout.
export function spoutSlot() {
  const w = 0.23, end = SPOUT.reach - 0.05, shape = new THREE.Shape();
  shape.moveTo(-w, 0); shape.lineTo(w, 0); shape.lineTo(w, end);
  shape.absarc(0, end, w, 0, Math.PI, false);
  shape.lineTo(-w, 0);
  const g = new THREE.ShapeGeometry(shape, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getY(i);
    p.setXYZ(i, p.getX(i), spoutTop(z) - 0.145, z);
  }
  return g;
}

// ---------------------------------------------------------------------- coin
export function coinFaces() {
  const { r, h } = COIN, bevel = 0.045;
  const g = new THREE.LatheGeometry([
    new THREE.Vector2(r, -h / 2 + bevel), new THREE.Vector2(r - bevel, -h / 2), new THREE.Vector2(0.001, -h / 2),
  ].reverse(), 64);
  const top = g.clone().rotateX(Math.PI);
  const both = mergeGeometries([g, top]);
  const p = both.attributes.position, uv = both.attributes.uv;
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, 0.5 + p.getX(i) / r / 2, 0.5 + (p.getZ(i) / r / 2) * (p.getY(i) > 0 ? -1 : 1));
  return both;
}
export const coinRim = () => new THREE.CylinderGeometry(COIN.r, COIN.r, COIN.h - 0.09, 64, 1, true);

// A hanging or looping wire through some points.
export function wire(points, radius = 0.065) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, points.length * 9, radius, 7);
}

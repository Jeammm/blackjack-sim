import { useTexture } from '@react-three/drei';
import { createContext, useContext, useMemo } from 'react';
import * as THREE from 'three';
import { breadboardPicture } from './breadboard.js';
import { BOX } from './layout.js';
import { seeded } from './random.js';

const NAMES = ['front', 'top', 'side', 'back', 'panel', 'controller', 'kraft', 'kraft_normal', 'edge',
  'oled', 'encoder', 'button', 'esp', 'label', 'sparkle', 'coin', 'coin_normal', 'desk'];
const DATA = new Set(['kraft_normal', 'sparkle', 'coin_normal']);
const KRAFT_TILE_CM = 12.8;

const urls = Object.fromEntries(NAMES.map((name) => [name, `${import.meta.env.BASE_URL}tex/${name}.webp`]));

const Context = createContext(null);
export const useMaterials = () => useContext(Context);
export const MaterialsProvider = Context.Provider;

function canvasTexture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'));
  return new THREE.CanvasTexture(canvas);
}

// Where the front of the box is covered with clear packing tape, as in the photo.
const tapeMask = () => canvasTexture(256, 256, (c) => {
  c.fillStyle = '#000';
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#fff';
  c.fillRect(0, 85, 256, 109);
});

// Thin film pulled over a surface: soft folds.
const filmNormal = () => canvasTexture(256, 256, (c) => {
  const random = seeded(11);
  c.fillStyle = 'rgb(128,128,255)';
  c.fillRect(0, 0, 256, 256);
  c.filter = 'blur(2px)';
  for (let i = 0; i < 90; i++) {
    c.strokeStyle = `rgba(${random(40, 215)},${random(40, 215)},235,.5)`;
    c.lineWidth = random(1, 7);
    c.beginPath();
    c.moveTo(random(0, 256), random(0, 256));
    c.lineTo(random(0, 256), random(0, 256));
    c.stroke();
  }
});

// A hand-torn patch of tape, clear in the middle with white creases at the edges.
const tapePatch = () => canvasTexture(256, 256, (c) => {
  const random = seeded(5);
  c.fillStyle = '#000';
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#1c1c1c';
  c.beginPath();
  for (let i = 0; i < 40; i++) {
    const side = Math.floor(i / 10), t = (i % 10) / 10, jag = random(3, 13);
    const p = [[t * 256, jag], [256 - jag, t * 256], [256 - t * 256, 256 - jag], [jag, 256 - t * 256]][side];
    c.lineTo(...p);
  }
  c.fill();
  for (let i = 0; i < 26; i++) {
    const edge = random(), a = random(8, 48), along = random(20, 236);
    const [x, y] = edge < 0.25 ? [a, along] : edge < 0.5 ? [256 - a, along] : edge < 0.75 ? [along, a] : [along, 256 - a];
    c.strokeStyle = `rgba(255,255,255,${random(0.15, 0.7)})`;
    c.lineWidth = random(0.5, 2.6);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + random(-14, 14), y + random(-14, 14), x + random(-24, 24), y + random(-24, 24));
    c.stroke();
  }
});

// Dried glue that has soaked into the cardboard around a brace.
const glueStain = () => canvasTexture(128, 256, (c) => {
  const random = seeded(23);
  c.filter = 'blur(1.5px)';
  c.fillStyle = 'rgba(74,50,28,.5)';
  c.beginPath();
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, r = random(0.8, 0.97);
    const box = Math.min(1 / Math.abs(Math.cos(a) || 1e-6), 1 / Math.abs(Math.sin(a) || 1e-6)) * r;
    c.lineTo(64 + Math.cos(a) * box * 60, 128 + Math.sin(a) * box * 122);
  }
  c.fill();
});

// The faint rows of recycling marks printed on one of the braces.
const boardPrint = () => canvasTexture(256, 384, (c) => {
  c.strokeStyle = c.fillStyle = 'rgba(92,66,34,.6)';
  c.lineWidth = 3;
  c.font = 'bold 15px sans-serif';
  c.textAlign = 'center';
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const cx = 32 + x * 64, cy = 36 + y * 96;
      c.beginPath();
      c.moveTo(cx, cy - 20); c.lineTo(cx + 20, cy + 14); c.lineTo(cx - 20, cy + 14); c.closePath();
      c.stroke();
      c.fillText('PAP', cx, cy + 34);
    }
});

// The soft shadow around something standing on a surface.
const contactShadow = () => canvasTexture(128, 128, (c) => {
  c.filter = 'blur(9px)';
  c.fillStyle = 'rgba(255,255,255,.62)';
  c.fillRect(20, 20, 88, 88);
});

export function useCreateMaterials(anisotropy) {
  const tex = useTexture(urls);
  return useMemo(() => {
    for (const [name, texture] of Object.entries(tex)) {
      texture.colorSpace = DATA.has(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = anisotropy;
    }
    const repeat = (texture, x, y) => {
      const t = texture.clone();
      t.repeat.set(x, y);
      t.needsUpdate = true;
      return t;
    };
    const standard = (options) => new THREE.MeshStandardMaterial(options);
    const physical = (options) => new THREE.MeshPhysicalMaterial(options);

    // A printed face with UVs 0-1 over w x h cm.
    const face = (map, w, h, extra) => (extra?.clearcoat ? physical : standard)({
      map,
      normalMap: repeat(tex.kraft_normal, w / KRAFT_TILE_CM, h / KRAFT_TILE_CM),
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.92,
      ...extra,
    });
    // Plain board with UVs in cm.
    const kraft = (extra) => standard({
      map: repeat(tex.kraft, 1 / KRAFT_TILE_CM, 1 / KRAFT_TILE_CM),
      normalMap: repeat(tex.kraft_normal, 1 / KRAFT_TILE_CM, 1 / KRAFT_TILE_CM),
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.92,
      ...extra,
    });

    const wires = {};
    const breadboard = new THREE.CanvasTexture(breadboardPicture());
    breadboard.colorSpace = THREE.SRGBColorSpace;
    breadboard.anisotropy = anisotropy;
    const tape = tapeMask();
    const film = filmNormal();
    const decal = (map, extra) => standard({ map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, ...extra });
    const plastic = (color, roughness = 0.45, extra) => standard({ color, roughness, ...extra });

    return {
      tex,
      front: face(tex.front, BOX.w, BOX.h, {
        clearcoat: 0.55, clearcoatMap: tape, clearcoatRoughness: 0.2, clearcoatNormalMap: film,
        clearcoatNormalScale: new THREE.Vector2(0.12, 0.12),
      }),
      top: face(tex.top, BOX.w, BOX.d),
      side: face(tex.side, BOX.d, BOX.h),
      back: face(tex.back, BOX.w, BOX.h),
      panel: face(tex.panel, 36.3, 10.9),
      controllerTop: face(tex.controller, 14, 10, { normalScale: new THREE.Vector2(0.32, 0.32) }),
      kraft: kraft(),
      kraftInside: kraft({ color: '#e6dccd', envMapIntensity: 0.7, side: THREE.DoubleSide }),
      flutes: kraft({ vertexColors: true, color: '#f1e9df', envMapIntensity: 1.2 }),
      // A cut edge: u in cm along it, v 0-1 across the board.
      edge: standard({ map: repeat(tex.edge, 1 / 5.6, 1), roughness: 0.95 }),
      desk: standard({ map: repeat(tex.desk, 9, 5.3), roughness: 0.4 }),
      glue: decal(glueStain()),
      boardPrint: decal(boardPrint()),
      sticky: plastic('#dfe99a', 0.9),

      chrome: standard({ color: '#e9eaec', metalness: 1, roughness: 0.07, envMapIntensity: 2 }),
      chromeInside: standard({ color: '#e2e3e5', metalness: 1, roughness: 0.12, envMapIntensity: 2, side: THREE.DoubleSide }),
      sparkle: standard({
        color: '#eceded', metalness: 1, roughness: 0.2, normalMap: repeat(tex.sparkle, 0.36, 0.36),
        normalScale: new THREE.Vector2(3, 3), envMapIntensity: 2.4,
      }),
      zinc: standard({ color: '#c6c8ca', metalness: 1, roughness: 0.32, envMapIntensity: 1.8 }),
      gold: standard({ color: '#d9b45a', metalness: 1, roughness: 0.35 }),
      solder: standard({ color: '#d4d4d0', metalness: 1, roughness: 0.25 }),
      hole: new THREE.MeshBasicMaterial({ color: '#030303', side: THREE.DoubleSide }),
      label: standard({ map: tex.label, roughness: 0.38 }),

      black: plastic('#0c0c0e', 0.6, { envMapIntensity: 0.6 }),
      blackGloss: physical({ color: '#08080a', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
      abs: plastic('#17171a', 0.62),
      red: physical({ color: '#e02a12', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      darkRed: plastic('#a5282a', 0.55),
      white: plastic('#e9e9e6', 0.5),
      servo: physical({ color: '#1b49b8', roughness: 0.28, transmission: 0, clearcoat: 0.7 }),
      greenSticker: plastic('#2f9e4a', 0.6),
      card: plastic('#a9d3e2', 0.35),
      copperCoil: plastic('#d8b62a', 0.5),
      clip: plastic('#77787c', 0.4),
      greenBoard: plastic('#1d6b45', 0.45),
      led: standard({ color: '#400', emissive: '#ff2418', emissiveIntensity: 3 }),
      wire: (color) => (wires[color] ??= plastic(color, 0.42)),
      contact: new THREE.MeshBasicMaterial({
        map: contactShadow(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, color: '#1c0f05',
      }),

      oledBoard: standard({ map: tex.oled, roughness: 0.6, envMapIntensity: 0.6 }),
      encoderBoard: standard({ map: tex.encoder, roughness: 0.62, envMapIntensity: 0.5 }),
      buttonBoard: standard({ map: tex.button, roughness: 0.62, envMapIntensity: 0.5 }),
      espBoard: standard({ map: tex.esp, roughness: 0.4 }),
      breadboard: standard({ map: breadboard, roughness: 0.5 }),
      pcbEdge: plastic('#0d1c3c', 0.6),

      tapePatch: standard({
        color: '#ffffff', transparent: true, alphaMap: tapePatch(), normalMap: film, metalness: 1, roughness: 0.2, envMapIntensity: 0.8,
        normalScale: new THREE.Vector2(0.5, 0.5), depthWrite: false,
      }),

      coin: standard({
        map: tex.coin, normalMap: tex.coin_normal, metalness: 0.9, roughness: 0.27,
        normalScale: new THREE.Vector2(1.1, 1.1), envMapIntensity: 2.4,
      }),
      coinRim: standard({
        color: '#c9c9c5', metalness: 0.9, roughness: 0.3, envMapIntensity: 2,
        bumpScale: 2.5,
        bumpMap: Object.assign(canvasTexture(8, 1, (c) => {
          c.fillStyle = '#000'; c.fillRect(0, 0, 8, 1);
          c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 1);
        }), { wrapS: THREE.RepeatWrapping, repeat: new THREE.Vector2(110, 1) }),
      }),
    };
  }, [tex, anisotropy]);
}

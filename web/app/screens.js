// Draws each board's OLED glass onto a canvas, used as a texture on the machine
// and copied to the enlarged screens on the page.
import * as THREE from 'three';
import { GLASS_HEIGHT, GLASS_WIDTH } from '../sim/board.js';

const SCALE = 4;

export function createScreens(machine) {
  const screens = {};
  for (const [name, board] of Object.entries(machine.boards)) {
    const small = Object.assign(document.createElement('canvas'), { width: GLASS_WIDTH, height: GLASS_HEIGHT });
    const canvas = Object.assign(document.createElement('canvas'), { width: GLASS_WIDTH * SCALE, height: GLASS_HEIGHT * SCALE });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const context = small.getContext('2d');
    screens[name] = {
      board, small, canvas, texture, context,
      image: context.createImageData(GLASS_WIDTH, GLASS_HEIGHT),
      shown: new Uint8Array(GLASS_WIDTH * GLASS_HEIGHT).fill(2),
      copies: new Set(), // functions to call when the picture changes
    };
  }
  return screens;
}

// Returns whether any screen looks different. The firmware sends the same picture
// 20 times a second, so most of the time none does.
export function drawScreens(screens) {
  let changed = false;
  for (const { board, small, canvas, texture, context, image, shown, copies } of Object.values(screens)) {
    const glass = board.renderGlass();
    if (!glass || shown.every((lit, i) => lit === glass[i])) continue;
    shown.set(glass);
    const pixels = new Uint32Array(image.data.buffer);
    for (let i = 0; i < pixels.length; i++) pixels[i] = glass[i] ? 0xffffe9d6 : 0xff000000; // ABGR
    context.putImageData(image, 0, 0);
    const big = canvas.getContext('2d');
    big.imageSmoothingEnabled = false;
    big.drawImage(small, 0, 0, canvas.width, canvas.height);
    texture.needsUpdate = true;
    for (const copy of copies) copy();
    changed = true;
  }
  return changed;
}

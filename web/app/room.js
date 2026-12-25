// Decodes tex/room.webp, the HDR photo of a school canteen that lights the scene
// and shows up in the chrome. See room() in scripts/textures.py.
import * as THREE from 'three';

export function decodeRoom(image) {
  const { width, height } = image;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height).data;
  const table = Uint16Array.from({ length: 256 }, (_, v) =>
    THREE.DataUtils.toHalfFloat(((4096 ** (v / 255) - 1) / 4095) * 24));
  const data = new Uint16Array(width * height * 4);
  const one = THREE.DataUtils.toHalfFloat(1);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = ((height - 1 - y) * width + x) * 4;
      for (let c = 0; c < 3; c++) data[to + c] = table[pixels[from + c]];
      data[to + 3] = one;
    }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

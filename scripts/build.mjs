// Compiles the three original sketches to WebAssembly with Emscripten in Docker.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sketchToCpp } from './sketch.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMAGE = 'emscripten/emsdk:7.0.5';

const sketches = {
  dealer: [],
  player: ['vendor/ezbutton/src/ezButton.cpp', 'vendor/encoder/src/ESP32RotaryEncoder.cpp'],
  creditor: ['vendor/ezbutton/src/ezButton.cpp'],
};
const common = [
  'shim/board.cpp',
  'shim/ssd1306_chip.cpp',
  'vendor/gfx/Adafruit_GFX.cpp',
  'vendor/ssd1306/Adafruit_SSD1306.cpp',
  'vendor/arduino-esp32/Print.cpp',
  'vendor/arduino-esp32/WString.cpp',
  'vendor/arduino-esp32/WMath.cpp',
  'vendor/arduino-esp32/stdlib_noniso.c',
];
const flags = [
  '-Os', '-DESP32', '-DARDUINO=10819',
  '-Ishim/include', '-Ivendor/arduino-esp32', '-Ivendor/gfx', '-Ivendor/ssd1306', '-Ivendor/busio',
  '-Ivendor/encoder/src', '-Ivendor/ezbutton/src',
  // Warnings from the original sources, which stay as they are.
  '-Wno-format', '-Wno-deprecated-declarations', '-Wno-fortify-source',
  '-sDEFAULT_TO_CXX', '--no-entry', '-sASYNCIFY', '-sSTACK_SIZE=65536', '-sINITIAL_MEMORY=1048576',
  '-sMODULARIZE', '-sEXPORT_ES6', '-sENVIRONMENT=web,node', '-sFILESYSTEM=0',
  '-sINCOMING_MODULE_JS_API=locateFile,wasmBinary', '-sEXPORTED_RUNTIME_METHODS=HEAPU8',
  '-sEXPORTED_FUNCTIONS=_malloc,_free',
];

mkdirSync(join(root, 'build'), { recursive: true });
mkdirSync(join(root, 'web/wasm'), { recursive: true });

for (const [name, extra] of Object.entries(sketches)) {
  writeFileSync(join(root, `build/${name}.cpp`), sketchToCpp(join(root, 'firmware', name), name));
  const command = ['emcc', `-Ifirmware/${name}`, ...flags, `build/${name}.cpp`, ...common, ...extra,
    '-o', `web/wasm/${name}.mjs`];
  console.log(`compiling ${name}`);
  execFileSync('docker', ['run', '--rm', '-u', `${process.getuid()}:${process.getgid()}`,
    '-v', `${root}:/src`, '-w', '/src', IMAGE, ...command], { stdio: 'inherit' });
}

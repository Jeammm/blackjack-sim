"""Writes web/public/THIRD_PARTY_NOTICES.txt: the licences of everything that ends up in
the published page. Needs `npm install` and `npm run deps`. Usage: notices.py EMSCRIPTEN_LICENSE
(a copy of emscripten's LICENSE file)."""
import glob, json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# What vite bundles, from the source map of a build.
FIBER = '''MIT License

Copyright (c) 2020 Paul Henschel

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.'''
NPM = ['@babel/runtime', '@fontsource/barlow-semi-condensed', '@react-three/drei', '@react-three/fiber', '@vercel/analytics',
       'camera-controls', 'its-fine', 'react', 'react-dom', 'react-reconciler', 'react-use-measure',
       'scheduler', 'suspend-react', 'three', 'three-stdlib', 'zustand']


def read(path):
    return open(os.path.join(ROOT, path), encoding='utf-8', errors='replace').read().strip()


def licence(folder):
    found = [f for f in sorted(os.listdir(os.path.join(ROOT, folder))) if re.match(r'(?i)(licen[cs]e|copying)', f)]
    return read(f'{folder}/{found[0]}') if found else None


parts = []
def add(title, text):
    parts.append(f"{'=' * 80}\n{title}\n{'=' * 80}\n\n{text}\n")


add('Blackjack machine firmware\nhttps://github.com/Jeammm/bid-leaw-ruay-suay-leaw-kunn', licence('firmware'))
for name, folder in [('Adafruit GFX Library 1.11.9', 'gfx'), ('Adafruit SSD1306 2.5.9', 'ssd1306'),
                     ('Adafruit BusIO 1.15.0', 'busio'), ('ESP32RotaryEncoder 1.1.0', 'encoder')]:
    add(name, licence(f'vendor/{folder}'))
header = read('vendor/ezbutton/src/ezButton.h').split('*/')[0]
add('ezButton 1.0.4', '\n'.join(re.sub(r'^\s*/?\*+ ?', '', l) for l in header.splitlines()).strip())
add('Emscripten runtime', open(sys.argv[1]).read().strip())
add('Arduino core for the ESP32 2.0.14 (Print, WString, WMath, stdlib_noniso, pgmspace)',
    'Copyright (c) 2004-06, 2009-10 Hernando Barragan, (c) 2008 David A. Mellis,\n'
    '(c) 2011 Paul Stoffregen, (c) 2011 Adrian McEwen, (c) 2014 Ivan Grokhotkov,\n'
    '(c) 2015 Hristo Gochkov.\n\n'
    'Used unmodified, under the GNU Lesser General Public License, version 2.1, below.\n'
    'Its source is at https://github.com/espressif/arduino-esp32/tree/2.0.14/cores/esp32,\n'
    'and https://github.com/Jeammm/blackjack-sim has the scripts and source to change it\n'
    'and build the WebAssembly files again.\n\n' + open('/usr/share/common-licenses/LGPL-2.1').read().strip())
for name in NPM:
    package = json.loads(read(f'node_modules/{name}/package.json'))
    text = licence(f'node_modules/{name}')
    if name == '@react-three/fiber':  # its package leaves the file out
        text = FIBER
    assert text, name
    add(f"{name} {package['version']}", text)
add('Photos', 'Newman Cafeteria (room) and Oak Veneer 01 (desk), from Poly Haven, https://polyhaven.com, CC0.')

out = os.path.join(ROOT, 'web/public/THIRD_PARTY_NOTICES.txt')
open(out, 'w').write('This page includes the following software and pictures.\n\n' + '\n'.join(parts))
print(os.path.getsize(out) // 1024, 'KB')

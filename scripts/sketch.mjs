// Turns an Arduino sketch folder into one C++ file, the way the Arduino builder
// does: join the .ino files (main one first, the rest alphabetically), add
// Arduino.h, and declare every function ahead of the first definition.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FUNCTION = /^([A-Za-z_][\w \t]*?[\w*&][ \t*&]+[A-Za-z_]\w*[ \t]*\([^;{}()]*\))\s*\{/gm;

// Blanks out comments and strings, keeping length and line breaks, so the
// function pattern cannot match inside them.
function blank(source) {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"/g, (m) =>
    m.replace(/[^\n]/g, ' '),
  );
}

export function sketchToCpp(dir, name) {
  const files = readdirSync(dir).filter((f) => f.endsWith('.ino') && f !== `${name}.ino`).sort();
  files.unshift(`${name}.ino`);

  const parts = files.map((file) => ({
    file,
    text: readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n'),
  }));
  const found = parts.flatMap(({ text }) => [...blank(text).matchAll(FUNCTION)]);
  const prototypes = found.map((m) => m[1].replace(/\s+/g, ' ') + ';');

  const main = parts[0];
  const first = blank(main.text).matchAll(FUNCTION).next().value.index;
  const line = main.text.slice(0, first).split('\n').length;

  return [
    '#include <Arduino.h>',
    `#line 1 "${name}/${main.file}"`,
    main.text.slice(0, first),
    ...prototypes,
    `#line ${line} "${name}/${main.file}"`,
    main.text.slice(first),
    ...parts.slice(1).flatMap(({ file, text }) => [`#line 1 "${name}/${file}"`, text]),
    '',
  ].join('\n');
}

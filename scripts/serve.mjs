// Static server for the built page. Usage: node scripts/serve.mjs [port] [host]
// The default host is this computer only; 0.0.0.0 also lets the network in.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
};
const compress = promisify(gzip);
const zipped = new Map();

export function serve(port, host = '127.0.0.1') {
  const server = createServer(async (request, response) => {
    try {
      const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
      const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
      let body = await readFile(file);
      const headers = {
        'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        // Built files in assets/ have a hash in their name, so they never change.
        'Cache-Control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache',
      };
      if (extname(file) !== '.webp' && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')) {
        const key = `${file} ${body.length}`;
        if (!path.startsWith('/assets/') || !zipped.has(key)) zipped.set(key, await compress(body));
        body = zipped.get(key);
        headers['Content-Encoding'] = 'gzip';
      }
      response.writeHead(200, headers).end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) =>
    server.once('error', reject).listen(port, host, () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [port = '8000', host = '127.0.0.1'] = process.argv.slice(2);
  await serve(Number(port), host);
  console.log(`Blackjack machine: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
}

// Confetti over the controller of whoever won, and a sound for how it went.
import { useEffect, useRef } from 'react';
import { useGame } from './game.js';
import { PLACES } from './places.js';
import { sound } from './sound.js';

const COLORS = ['#cf3216', '#a81e63', '#f2c14e', '#2f7de1', '#1d9a5b', '#ffffff'];
const PIECES = 110;
const SECONDS = 3.2;

export function Results({ guides, humans }) {
  const { controls } = useGame();
  const canvas = useRef();
  const pieces = useRef([]);
  const handle = useRef(null);

  // The back of the player's controller, or of their panel if that is out of view.
  const origin = (id) => {
    const p = PLACES[id].back.point.clone().project(controls.current.camera);
    if (Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && p.z < 1) return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
    const box = document.querySelector(`.console[data-player="${id}"]`)?.getBoundingClientRect();
    return box ? [box.x + box.width / 2, box.y] : null;
  };

  const burst = (id) => {
    const from = origin(id);
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < PIECES; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = 380 + Math.random() * 620;
      pieces.current.push({
        x: from[0], y: from[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 6 + Math.random() * 7,
        turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, color: COLORS[i % COLORS.length], age: 0,
      });
    }
    if (handle.current === null) run();
  };

  const run = () => {
    const element = canvas.current, context = element.getContext('2d');
    element.width = innerWidth;
    element.height = innerHeight;
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      context.clearRect(0, 0, element.width, element.height);
      pieces.current = pieces.current.filter((p) => (p.age += dt) < SECONDS && p.y < innerHeight + 20);
      for (const p of pieces.current) {
        const drag = Math.exp(-1.7 * dt);
        p.vx *= drag;
        p.vy = p.vy * drag + 620 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.turn += p.spin * dt;
        context.save();
        context.globalAlpha = Math.min(1, (SECONDS - p.age) * 1.6);
        context.translate(p.x, p.y);
        context.rotate(p.turn);
        context.scale(1, Math.cos(p.turn * 1.7)); // tumbling paper
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        context.restore();
      }
      handle.current = pieces.current.length > 0 ? requestAnimationFrame(frame) : null;
    };
    handle.current = requestAnimationFrame(frame);
  };
  useEffect(() => () => cancelAnimationFrame(handle.current), []);

  const results = [guides[1].result, guides[2].result];
  useEffect(() => {
    if (!results[0]) return;
    results.forEach((result, i) => result === 'win' && burst(i + 1));
    // The sound is for the people playing: happy if any of them won.
    const mine = humans.map((id) => results[id - 1]);
    sound[mine.includes('win') ? 'win' : mine.includes('draw') ? 'draw' : 'lose']();
  }, results);
  return <canvas ref={canvas} className="confetti" aria-hidden="true" />;
}

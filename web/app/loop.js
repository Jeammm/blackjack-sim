// Draws only when something has changed. Anything that moves registers with
// useAnimate and says whether it is still moving; everything else calls wake().
import { useEffect, useRef } from 'react';
import { MathUtils } from 'three';
import { useGame } from './game.js';

export class Loop {
  shadows = true; // whether the shadows must be drawn again too
  #frames = 6;
  #animators = new Set();
  #watchers = new Set();

  wake(frames = 2) {
    this.#frames = Math.max(this.#frames, frames);
  }

  wakeShadows() {
    this.shadows = true;
    this.wake();
  }

  // fn(dt) returns true while it is moving.
  animate(fn) {
    this.#animators.add(fn);
    return () => this.#animators.delete(fn);
  }

  // Called after each drawn frame.
  onFrame(fn) {
    this.#watchers.add(fn);
    return () => this.#watchers.delete(fn);
  }

  step(dt) {
    for (const fn of this.#animators) if (fn(dt)) this.wake();
  }

  draw(render) {
    if (this.#frames === 0) return false;
    this.#frames--;
    render();
    this.shadows = false;
    for (const fn of this.#watchers) fn();
    return true;
  }
}

export function useAnimate(fn) {
  const { loop } = useGame();
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => loop.animate((dt) => latest.current(dt)), [loop]);
}

// Moves a number smoothly to its goal. Returns whether it changed.
export function settle(object, key, goal, speed, dt) {
  const value = object[key];
  if (value === goal) return false;
  object[key] = Math.abs(goal - value) < 1e-3 ? goal : MathUtils.damp(value, goal, speed, dt);
  return true;
}

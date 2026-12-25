// Runs the clock: the simulated machine always, the graphics only when needed.
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { useGame } from '../game.js';
import { Resolution } from '../resolution.js';
import { drawScreens } from '../screens.js';

const FRAME_MS = 1000 / 60;
const MAX_STEP_S = 0.1; // after a stall or a hidden tab, carry on from where we were

export function Driver() {
  const { table, coins, screens, controls, loop } = useGame();
  const { gl, advance } = useThree();
  const size = useThree((s) => s.size);
  useEffect(() => loop.wakeShadows(), [loop, size]);
  useEffect(() => {
    const resolution = new Resolution(gl.getPixelRatio());
    let handle, last = performance.now();
    const tick = (now) => {
      handle = requestAnimationFrame(tick);
      const passed = now - last;
      if (passed < FRAME_MS - 3) return; // 60 a second is plenty on a 120 Hz screen
      last = now;
      const dt = Math.min(passed / 1000, MAX_STEP_S);
      table.machine.advance(dt * 1000);
      if (coins.update(dt)) loop.wakeShadows();
      if (drawScreens(screens)) loop.wake(1);
      loop.step(dt);
      if (controls.current?.update(dt)) loop.wake();
      const drawn = loop.draw(() => {
        gl.shadowMap.needsUpdate = loop.shadows;
        resolution.draw(passed);
        if (gl.getPixelRatio() !== resolution.ratio) gl.setPixelRatio(resolution.ratio);
        advance(now);
      });
      if (!drawn && resolution.rest()) loop.wake(1);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [table, coins, screens, controls, loop, gl, advance]);
  return null;
}

import { useLayoutEffect, useRef } from 'react';
import { useGame } from '../game.js';
import { merge } from '../merge.js';

export { MOVING } from '../merge.js';

// Draws the still parts inside together. Mark the ones that move with userData={MOVING}.
export function Merged({ children, ...props }) {
  const root = useRef();
  const { loop } = useGame();
  useLayoutEffect(() => {
    const undo = merge(root.current);
    loop.wakeShadows();
    return undo;
  }, [loop]);
  return <group ref={root} {...props}>{children}</group>;
}

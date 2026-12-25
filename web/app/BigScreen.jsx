import { useEffect, useRef } from 'react';
import { useGame } from './game.js';

// An OLED enlarged. The glass lights only every second row; filling the gaps dimly
// makes small text easier to read at this size.
export function BigScreen({ name, title }) {
  const { screens } = useGame();
  const canvas = useRef();
  useEffect(() => {
    const { canvas: source, copies } = screens[name];
    const copy = () => {
      const context = canvas.current.getContext('2d');
      context.globalCompositeOperation = 'copy';
      context.globalAlpha = 1;
      context.drawImage(source, 0, 0);
      context.globalCompositeOperation = 'lighter';
      context.globalAlpha = 0.5;
      context.drawImage(source, 0, source.height / 64);
    };
    copy();
    copies.add(copy);
    return () => copies.delete(copy);
  }, [screens, name]);
  return (
    <figure className="big-screen">
      {title && <figcaption>{title}</figcaption>}
      <canvas ref={canvas} data-board={name} width="512" height="256" />
    </figure>
  );
}

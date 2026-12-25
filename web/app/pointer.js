// Pressing things on the machine without also turning the view.
import { useMemo } from 'react';
import { useGame } from './game.js';

const DRAG_LIMIT = 6; // pixels a tap may wander

// onPress: a tap. onDown/onUp: held parts, such as buttons. onDrag(dx, dy): knobs.
export function usePress({ label, onPress, onDown, onUp, onDrag, disabled }) {
  const game = useGame();
  return useMemo(() => {
    if (!onPress && !onDown && !onDrag) return {};
    return {
      onPointerOver(event) {
        event.stopPropagation();
        if (disabled) return;
        document.body.style.cursor = onDrag ? 'grab' : 'pointer';
        game.setLabel(event.pointerType === 'mouse' ? label : null);
      },
      onPointerOut() {
        document.body.style.cursor = '';
        game.setLabel(null);
      },
      onPointerDown(event) {
        event.stopPropagation();
        if (disabled || (!onDown && !onDrag)) return;
        const camera = game.controls.current;
        if (camera) camera.enabled = false;
        onDown?.();
        let { clientX: x, clientY: y } = event.nativeEvent;
        const move = (e) => {
          onDrag?.(e.clientX - x, e.clientY - y);
          x = e.clientX;
          y = e.clientY;
        };
        const up = () => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          if (camera) camera.enabled = true;
          onUp?.();
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      },
      onClick(event) {
        event.stopPropagation();
        if (!disabled && event.delta <= DRAG_LIMIT) onPress?.();
      },
    };
  }, [game, label, onPress, onDown, onUp, onDrag, disabled]);
}

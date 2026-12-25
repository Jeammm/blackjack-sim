import { createContext, useContext } from 'react';

// { table, screens, coins, loop, controls, flyTo(name or { position, target }), setLabel(text), hatchOpen,
//   toggleHatch(), botOn, showMessages }
export const GameContext = createContext(null);
export const useGame = () => useContext(GameContext);

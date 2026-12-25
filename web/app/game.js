import { createContext, useContext } from 'react';

// { table, screens, coins, loop, controls, flyTo(view), setLabel(text), hatchOpen,
//   toggleHatch(), botOn, showMessages }
export const GameContext = createContext(null);
export const useGame = () => useContext(GameContext);

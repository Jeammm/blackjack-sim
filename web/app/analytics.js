// Counts visits to the published site, without cookies. Not used anywhere else.
import { inject } from '@vercel/analytics';

if (location.hostname === 'blackjack.jeammm.com') inject({ mode: 'production' });

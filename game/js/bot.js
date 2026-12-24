// The playtest bot: flies the player's saucer with the rivals' brain at a chosen skill, and picks specials.
import { think } from './ai.js';
import { HUNGER, STEP } from './data.js';

const LIKES = ['belly', 'plate', 'slurp', 'wheels', 'gum', 'tip', 'cloche', 'soda', 'menu', 'bell'];
export class Bot {
  constructor(level = 'starving') { this.h = HUNGER[level]; }
  act(sim) { if (sim.offer) { this.choose(sim); return; } if (sim.me.alive) think(sim, sim.me, STEP, this.h); }
  pick(offer) { let b = 0; offer.forEach((s, k) => { if (LIKES.indexOf(s.id) < LIKES.indexOf(offer[b].id)) b = k; }); return b; }
  choose(sim) { sim.choose(this.pick(sim.offer)); }
}

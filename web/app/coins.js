// Every coin on show, and how it moves. Coins are only scenery: money goes in
// through the simulated acceptor and comes out when the simulated servo pushes.
import * as THREE from 'three';
import { ACCEPTOR, COIN, FRONT, OPENING, PLAYERS } from './layout.js';
import { seeded } from './random.js';
import { sound } from './sound.js';

export const MAX_COINS = 160;
const START_COINS = 14;
const REFILL = 8;

const UP = new THREE.Vector3(0, 1, 0);
const flat = (turn, tiltX = 0, tiltZ = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, turn, tiltZ));
const onEdge = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2); // flat side facing left and right
const smooth = (t) => t * t * (3 - 2 * t);
const vec = (...v) => new THREE.Vector3(...v);

// Loose stacks on the desk in front of each player.
const STACKS = [[0, 0], [2.75, 0.5], [1.1, 2.7], [-1.9, 2.3], [4.0, 3.0], [-2.9, -0.4], [5.6, 0.9], [-0.6, 5.1]];
const PER_STACK = 5;
function pursePlace(player, index) {
  const random = seeded(player * 1000 + index);
  const stack = Math.floor(index / PER_STACK) % STACKS.length;
  const level = (index % PER_STACK) + Math.floor(index / PER_STACK / STACKS.length) * PER_STACK;
  const [px, pz] = PLAYERS[player].purse, mirror = player === 1 ? 1 : -1;
  return {
    position: vec(px + STACKS[stack][0] * mirror + random(-0.1, 0.1), COIN.h * (level + 0.5), pz + STACKS[stack][1] + random(-0.1, 0.1)),
    quaternion: flat(random(0, 6.28)),
  };
}

// In the return opening: two rows of two, then more on top.
function trayPlace(player, index) {
  const random = seeded(player * 5000 + index);
  const layer = Math.floor(index / 4), cell = index % 4, { opening } = PLAYERS[player];
  const tilt = layer ? 0.06 : 0;
  return {
    position: vec(
      opening.x + (cell % 2 ? 1.42 : -1.42) + random(-0.12, 0.12),
      OPENING.y + COIN.h * (layer * 1.12 + 0.52),
      FRONT - 0.3 - (cell < 2 ? 0 : 2.65) + random(-0.25, 0.2) - layer * 0.05),
    quaternion: flat(random(0, 6.28), random(-tilt, tilt), random(-tilt, tilt)),
  };
}

export class Coins {
  list = []; // { place: 'purse' | 'tray' | 'moving' | 'reject', player, position, quaternion, path }
  version = 0; // goes up whenever a coin moves
  #time = 0;
  #slotFreeAt = { 1: 0, 2: 0 };

  constructor(table) {
    this.table = table;
    for (const player of [1, 2]) {
      for (let i = 0; i < START_COINS; i++) this.#add('purse', player, pursePlace(player, i));
      table.players[player].dropCoin = () => this.insert(player);
    }
    table.machine.on('payout', ({ player }) => this.#payOut(player));
    table.machine.on('coin', ({ board, status, count }) => {
      if (status === 'refused') for (let i = 0; i < count; i++) this.#reject(Number(board.at(-1)), i * 0.25);
    });
  }

  count(place, player) {
    return this.list.filter((c) => c.place === place && c.player === player).length;
  }

  // Takes the top coin of the purse to the slot.
  insert(player) {
    const purse = this.list.filter((c) => c.place === 'purse' && c.player === player);
    if (purse.length <= 1) this.#refill(player);
    const coin = purse.at(-1);
    if (!coin) return;
    const seat = this.table.players[player];
    seat.coinsInHand++;
    const [x, y] = PLAYERS[player].acceptor;
    const slot = vec(x, y + ACCEPTOR.slotY, FRONT + ACCEPTOR.face);
    const start = Math.max(this.#time, this.#slotFreeAt[player]);
    this.#slotFreeAt[player] = start + 0.45;
    coin.place = 'moving';
    this.#move(coin, start - this.#time, [
      { time: 0.75, position: slot.clone().add(vec(0, 0, 4.2)), quaternion: onEdge, arc: 5 },
      { time: 0.14, position: slot.clone().add(vec(0, 0, 1.75)), quaternion: onEdge },
      { time: 0.1, position: slot.clone().add(vec(0, 0, 1.75)), quaternion: onEdge, done: sound.coin },
      { time: 0.24, position: slot.clone().add(vec(0, 0, -1.6)), quaternion: onEdge },
    ], () => {
      this.#remove(coin);
      seat.coinsInHand--;
      seat.coinSlot.insert(); // from here on it is the firmware's coin
    });
  }

  // Picks up everything in a player's return opening.
  collect(player) {
    const coins = this.list.filter((c) => c.place === 'tray' && c.player === player);
    coins.reverse().forEach((coin, i) => {
      coin.place = 'moving';
      const out = vec(coin.position.x, OPENING.y + 3, FRONT + 5);
      this.#move(coin, i * 0.09, [
        { time: 0.28, position: out, quaternion: flat(coin.position.x) },
        { time: 0.45, ...this.#nextPurse(player), arc: 3 },
      ], () => {
        coin.place = 'purse';
        sound.coinSoft();
      });
    });
  }

  // Returns whether anything moved.
  update(dt) {
    this.#time += dt;
    const before = this.version;
    for (const coin of [...this.list]) this.#advance(coin, dt);
    return this.version !== before;
  }

  #add(place, player, { position, quaternion }) {
    if (this.list.length >= MAX_COINS) this.#remove(this.list.find((c) => c.place === 'purse') ?? this.list[0]);
    const coin = { place, player, position: position.clone(), quaternion: quaternion.clone(), path: null };
    this.list.push(coin);
    return coin;
  }

  #remove(coin) {
    this.list.splice(this.list.indexOf(coin), 1);
  }

  #nextPurse(player) {
    // Coins already on their way home hold their places too.
    const taken = this.list.filter((c) => c.player === player && (c.place === 'purse' || c.home)).length;
    return pursePlace(player, taken);
  }

  #refill(player) {
    for (let i = 0; i < REFILL; i++) {
      const place = pursePlace(player, this.count('purse', player));
      const coin = this.#add('purse', player, { ...place, position: place.position.clone().add(vec(0, 9, 3)) });
      this.#move(coin, i * 0.07, [{ time: 0.35, ...place, fall: true, done: sound.coinSoft }]);
    }
  }

  // The servo has just pushed a coin off the bottom of its tube.
  #payOut(player) {
    const index = this.list.filter((c) => c.player === player && (c.place === 'tray' || c.toTray)).length;
    const rest = trayPlace(player, index);
    const from = vec(PLAYERS[player].acceptor[0], OPENING.y + COIN.h / 2 + 0.02, FRONT - 7.6);
    const coin = this.#add('moving', player, { position: from, quaternion: flat(0) });
    coin.toTray = true;
    const layer = Math.floor(index / 4) * COIN.h;
    this.#move(coin, 0.03, [
      { time: 0.3, position: vec(rest.position.x * 0.5 + from.x * 0.5, from.y + layer + 0.3, FRONT - 4.4), quaternion: flat(2.2, 0.12, 0.1) },
      { time: 0.26, ...rest, done: sound.coin },
      { time: 0.05, position: rest.position.clone().add(vec(0, 0.12, 0)), quaternion: rest.quaternion },
      { time: 0.07, ...rest, done: sound.coinSoft },
    ], () => {
      coin.place = 'tray';
      coin.toTray = false;
    });
  }

  // A coin the acceptor does not want drops onto the chrome spout, and goes home.
  #reject(player, delay) {
    const [x, y] = PLAYERS[player].acceptor;
    const spout = vec(x, y + ACCEPTOR.spoutY + 1.35, FRONT + ACCEPTOR.face + 0.95);
    const coin = this.#add('moving', player, { position: spout.clone().add(vec(0, 1.6, -1.4)), quaternion: onEdge });
    const leaning = new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), 0.25).multiply(onEdge);
    coin.home = true;
    this.#move(coin, delay + 0.35, [
      { time: 0.18, position: spout, quaternion: leaning, fall: true, done: sound.coin },
      { time: 1.1, position: spout, quaternion: leaning },
      { time: 0.3, position: spout.clone().add(vec(0, 1.5, 4)), quaternion: onEdge },
      { time: 0.5, ...this.#nextPurse(player), arc: 2 },
    ], () => {
      coin.place = 'purse';
      coin.home = false;
      sound.coinSoft();
    });
  }

  #move(coin, delay, steps, done) {
    coin.path = { delay, steps, step: 0, t: 0, from: coin.position.clone(), fromTurn: coin.quaternion.clone(), done };
  }

  #advance(coin, dt) {
    const { path } = coin;
    if (!path) return;
    if (path.delay > 0) {
      path.delay -= dt;
      return;
    }
    this.version++;
    const step = path.steps[path.step];
    path.t = Math.min(1, path.t + dt / step.time);
    const t = step.fall ? path.t ** 2 : smooth(path.t);
    coin.position.lerpVectors(path.from, step.position, t);
    if (step.arc) coin.position.addScaledVector(UP, step.arc * 4 * t * (1 - t));
    coin.quaternion.slerpQuaternions(path.fromTurn, step.quaternion, t);
    if (path.t < 1) return;
    path.from.copy(coin.position);
    path.fromTurn.copy(coin.quaternion);
    path.t = 0;
    path.step++;
    step.done?.();
    if (path.step === path.steps.length) {
      coin.path = null;
      path.done?.();
    }
  }
}

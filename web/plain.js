import { GLASS_HEIGHT, GLASS_WIDTH } from './sim/board.js';
import { guide } from './sim/guide.js';
import { NAMES, describe } from './sim/messages.js';
import { createTable } from './sim/table.js';

const MAX_LOG = 200;
const MAX_FRAME_MS = 100; // after a stall or a hidden tab, carry on from where we were
const DRAG_PX_PER_CLICK = 14;
const WHEEL_PER_CLICK = 100; // one notch of a mouse wheel
const DEGREES_PER_CLICK = 18; // 20 detents per turn

const $ = (selector, root = document) => root.querySelector(selector);

const table = await createTable();
const { machine, players, bot } = table;
window.table = table; // handy in the console

// ------------------------------------------------------------------ screens
const screens = [];
function addScreen(canvas, board, label) {
  canvas.dataset.board = board;
  if (label) canvas.setAttribute('aria-label', label);
  const context = canvas.getContext('2d');
  screens.push({ board: machine.boards[board], context, image: context.createImageData(GLASS_WIDTH, GLASS_HEIGHT) });
}

function drawScreens() {
  for (const { board, context, image } of screens) {
    const glass = board.renderGlass();
    if (!glass) continue;
    const pixels = new Uint32Array(image.data.buffer);
    for (let i = 0; i < pixels.length; i++) pixels[i] = glass[i] ? 0xffffe9d6 : 0xff0c0705; // ABGR
    context.putImageData(image, 0, 0);
  }
}

// ----------------------------------------------------------------- controls
function wireButton(element, button) {
  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    element.setPointerCapture(event.pointerId);
    button.down();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    element.addEventListener(type, () => button.up());
  // Keyboard and assistive technology send a click without pointer events.
  element.addEventListener('click', (event) => event.detail === 0 && button.tap());
  element.addEventListener('contextmenu', (event) => event.preventDefault());
}

function wireKnob(root, player) {
  const dial = $('.knob', root);
  let dragged = null;
  dial.addEventListener('pointerdown', (event) => {
    dial.setPointerCapture(event.pointerId);
    dragged = { x: event.clientX, y: event.clientY, rest: 0 };
  });
  dial.addEventListener('pointermove', (event) => {
    if (!dragged) return;
    dragged.rest += event.clientX - dragged.x - (event.clientY - dragged.y);
    Object.assign(dragged, { x: event.clientX, y: event.clientY });
    const clicks = Math.trunc(dragged.rest / DRAG_PX_PER_CLICK);
    if (clicks === 0) return;
    dragged.rest -= clicks * DRAG_PX_PER_CLICK;
    player.turnKnob(clicks);
  });
  for (const type of ['pointerup', 'pointercancel']) dial.addEventListener(type, () => (dragged = null));

  let scrolled = 0;
  dial.addEventListener('wheel', (event) => {
    event.preventDefault();
    scrolled += event.deltaMode === 0 ? event.deltaY : event.deltaY * 40;
    const clicks = Math.trunc(scrolled / WHEEL_PER_CLICK);
    scrolled -= clicks * WHEEL_PER_CLICK;
    if (clicks !== 0) player.turnKnob(-clicks); // scrolling up raises the bet
  }, { passive: false });
  dial.addEventListener('keydown', (event) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    player.turnKnob(step);
  });
  for (const step of root.querySelectorAll('.step'))
    step.addEventListener('click', () => player.turnKnob(Number(step.dataset.step)));
}

// -------------------------------------------------------------------- seats
const seats = [];
for (const player of Object.values(players)) {
  const root = $('#seat').content.cloneNode(true).firstElementChild;
  const { id } = player;
  root.dataset.player = id;
  $('h2', root).textContent = `Player ${id}`;
  $('.controller', root).setAttribute('aria-label', `Player ${id} controller`);
  addScreen($('.controller .oled', root), `player${id}`, `Player ${id} screen`);
  addScreen($('.coin-box .oled', root), `creditor${id}`, `Player ${id} coin box screen`);

  wireKnob(root, player);
  $('.slot', root).addEventListener('click', () => player.coinSlot.insert());
  const pushes = [...root.querySelectorAll('[data-button]')].map((element) => {
    const button = player[element.dataset.button];
    wireButton(element, button);
    return { element, button };
  });

  const toggle = $('.bot-toggle', root);
  if (id === 2) {
    const checkbox = $('input', toggle);
    const apply = () => {
      bot.enabled = checkbox.checked;
      for (const part of root.querySelectorAll('.controller, .coin-box')) part.inert = bot.enabled;
      root.classList.toggle('played-by-bot', bot.enabled);
    };
    checkbox.addEventListener('change', apply);
    apply();
  } else {
    toggle.remove();
  }

  $('#seats').append(root);
  seats.push({
    player,
    pushes,
    dial: $('.knob span', root),
    position: $('output', root),
    arm: $('.arm', root),
    servoLabel: $('figcaption', root),
    coins: $('.coins', root),
    count: $('.tray-count', root),
    slot: $('.slot', root),
    paid: 0,
  });
}

machine.on('servo', ({ board, degrees }) => {
  if (!board.startsWith('creditor')) return;
  const seat = seats[Number(board.at(-1)) - 1];
  seat.arm.style.transform = `rotate(${degrees - 75}deg)`;
  seat.servoLabel.textContent = `Servo ${degrees}°`;
});

function showTray(seat, text) {
  seat.coins.replaceChildren(...Array.from({ length: Math.min(seat.paid, 12) }, () => document.createElement('i')));
  seat.count.textContent = text;
}
const coinWord = (n) => `${n} coin${n === 1 ? '' : 's'}`;
machine.on('payout', ({ player }) => {
  const seat = seats[player - 1];
  seat.paid++;
  showTray(seat, `${coinWord(seat.paid)} paid out`);
});
machine.on('coin', ({ board, status, count }) => {
  if (status !== 'refused') return;
  const seat = seats[Number(board.at(-1)) - 1];
  showTray(seat, `${coinWord(count)} handed back: wait for the round to end`);
});
for (const seat of seats) showTray(seat, 'Empty');

// ---------------------------------------------------------------------- log
const logList = $('#log');
machine.on('message', (message) => {
  const row = document.createElement('li');
  for (const [name, text] of [
    ['time', (message.ms / 1000).toFixed(2)],
    ['route', `${NAMES[message.from]} → ${NAMES[message.to]}`],
    ['text', describe(message)],
  ]) {
    const cell = document.createElement('span');
    cell.className = name;
    cell.textContent = text;
    row.append(cell);
  }
  logList.prepend(row);
  if (logList.childElementCount > MAX_LOG) logList.lastElementChild.remove();
});

// ---------------------------------------------------------------- main loop
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

let last = performance.now();
function frame(time) {
  machine.advance(Math.min(Math.max(time - last, 0), MAX_FRAME_MS));
  last = time;
  drawScreens();
  const { title, detail } = guide(players, 1);
  setText($('#hint'), `${title}. ${detail}`);
  for (const { player, pushes, dial, position, slot } of seats) {
    dial.style.transform = `rotate(${player.knob.clicks * DEGREES_PER_CLICK}deg)`;
    setText(position, `${player.knob.position}/10`);
    slot.classList.toggle('closed', !player.coinSlot.isOpen());
    for (const { element, button } of pushes) element.classList.toggle('pressed', button.isDown);
  }
  requestAnimationFrame(frame);
}
addScreen($('.back-panel .oled'), 'dealer');
requestAnimationFrame(frame);

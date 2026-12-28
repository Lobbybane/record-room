// The people come alive: every few seconds something small happens. Two friends chat
// (speech bubbles, heads turned, mouths moving), someone sips a drink or scrolls their
// phone, someone gets up for snacks and comes back, and now and then a visitor walks in,
// says hello and leaves. Each room adds its own moments (see `chats`, `moments`,
// `visitor` and `wanders` in js/groups.js). Nothing happens when the room is dozing,
// with "Nobody" there, with Lively people off, or with reduced motion.

import { sfx } from './sounds.js';
import { personSvg, setHold, walkerDrop, offscreenX, holdIn, holdOut, isLapItem } from './people.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg';
const TV_EDGE = 380;          // bubbles stay right of the TV (people-group units)
const CARD_EDGE = 1000;       // ...and clear of the right edge of the room

let stage = null;
let scene = null;             // { room, root, group }
let generation = 0;           // bumps when the people are redrawn, so old events stop
const busy = new Set();
export { busy as lifeBusy }; // js/cafe.js leaves these people alone
let lastVisitor = 0;
let lastSnack = 0;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/**
 * Plays one CSS moment on a person: adds the class, waits until that person's animations
 * from it have really finished (so nothing snaps back early), then removes the class.
 */
export async function act(el, cls, fallback = 4000) {
  el.classList.add(cls);
  await frame();
  const running = el.getAnimations({ subtree: true }).filter((a) => {
    const t = a.effect?.getComputedTiming?.();
    return t && Number.isFinite(t.activeDuration) && t.activeDuration > 0 && t.progress !== null;
  });
  await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), wait(fallback)]);
  el.classList.remove(cls);
  await settle();
}

/**
 * Lets the page catch up after an animation ends, before the next pose starts. (If a move's
 * animation is removed and a new pose is set in the same instant, the browser skips the
 * pose's transition and jumps straight to it.)
 */
export const settle = async () => { await frame(); await frame(); };

/**
 * Stops a looping move at the end of its current cycle (where it's back at the pose), then
 * takes the class off: typing, scrolling, steaming… `targets` are the elements whose
 * looping animations belong to the move (default: el and everything inside it).
 */
export async function endLoop(el, cls, targets = [el]) {
  const loops = targets.filter(Boolean).flatMap((t) => t.getAnimations({ subtree: true }))
    .filter((a) => a.effect?.getTiming?.().iterations === Infinity && a.playState === 'running');
  await Promise.race([Promise.all(loops.map((a) => {
    const t = a.effect.getComputedTiming();
    a.effect.updateTiming({ iterations: (t.currentIteration ?? 0) + 1 });
    return a.finished.catch(() => {});
  })), wait(3000)]);
  for (const t of targets.filter(Boolean)) t.classList.remove(cls);
  await settle();
}

export function initPeopleLife(theStage) {
  stage = theStage;
  lastVisitor = Date.now() - 50_000; // the first visitor turns up after a little while
  const loop = () => setTimeout(async () => { tick(); loop(); }, rand(6000, 11000));
  loop();
  // Santa's sleigh flying past (js/outside.js): somebody spots it.
  stage.addEventListener('sleigh', () => setTimeout(() => {
    if (!allowed()) return;
    const el = pick(present());
    if (!el) return;
    busy.add(el.dataset.pid);
    talk(el, dataOf(el), pick(['did you see that?!', 'was that… Santa?!', 'reindeer!! 🦌', 'make a wish!', 'look, the sleigh!', 'he\'s early this year']), 2600)
      .finally(() => busy.delete(el.dataset.pid));
  }, rand(1500, 3500)));
  // A record starts: cheers, and somebody gets up to dance.
  stage.addEventListener('recordstart', () => setTimeout(() => { if (allowed() && scene.room !== 'cafe') party(); }, 900));
  // Blinks, on their own quicker rhythm.
  setInterval(() => {
    if (!allowed()) return;
    const el = pick(present());
    if (!el) return;
    el.classList.add('blink');
    setTimeout(() => el.classList.remove('blink'), 150);
  }, 1400);
}

/** Called after js/people.js redraws the room. */
export function peopleRedrawn(info) {
  generation++;
  busy.clear();
  scene = info;
}

function allowed() {
  return Boolean(scene && stage
    && stage.dataset.lively !== 'off'
    && stage.dataset.crowd !== 'empty'
    && stage.dataset.phase !== 'idle'
    && !reduceMotion.matches
    && !document.hidden);
}

const dataOf = (el) => scene.group.people[Number(el.dataset.pid)];
function present() {
  // (Café customers who come and go are js/cafe.js's, so only the room's own group is here.)
  return [...scene.root.querySelectorAll('.person:not(.walker):not(.visitor):not(.away):not(.lying):not(.cafe-busy):not(.gone)')]
    .filter((el) => dataOf(el))
    .filter((el) => !busy.has(el.dataset.pid));
}

function tick() {
  if (!allowed()) return;
  const now = Date.now();
  const g = scene.group;
  // In the café, js/cafe.js gives each customer their own moves; here they only chat.
  const options = [['chat', 4], ['solo', scene.room === 'cafe' ? 0 : 3]];
  if (g.moments?.length) options.push(['moment', 2.5]);
  if (scene.room !== 'cafe') options.push(['together', 3]);
  if (now - lastSnack > 55_000 && present().some((el) => dataOf(el).wanders)) options.push(['snack', 1.4]);
  if (g.visitor && now - lastVisitor > rand(70_000, 130_000)) options.push(['visitor', 6]);
  if (christmas() && scene.room !== 'cafe') options.push(['xmas', 2.6]);
  let roll = Math.random() * options.reduce((sum, [, w]) => sum + w, 0);
  const [kind] = options.find(([, w]) => (roll -= w) < 0) || options[0];
  ({ chat, solo, moment, snack, visitor, xmas, together })[kind]();
}

/* ---------- speech bubbles ---------- */

function headPoint(p) {
  const s = p.s || 1.5;
  return { x: p.x + (p.face === 'right' ? 2 : -2) * s, y: p.y - 84 * s };
}

export function say(p, text, ms = 2400) {
  const { x, y } = headPoint(p);
  const w = Math.max(34, text.length * 7.2 + 20);
  const left = Math.min(CARD_EDGE - w, Math.max(TV_EDGE, x - w / 2));
  const tail = Math.min(left + w - 10, Math.max(left + 10, x));
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'bubble');
  g.innerHTML = `<rect x="${left}" y="${y - 30}" width="${w}" height="24" rx="12"/>
    <path d="M${tail - 6} ${y - 7} L${tail} ${y + 2} L${tail + 5} ${y - 7} Z"/>
    <text x="${left + w / 2}" y="${y - 13.5}" text-anchor="middle">${text.replace(/[<&]/g, '')}</text>`;
  scene.root.append(g);
  setTimeout(() => g.classList.add('leaving'), ms - 300);
  setTimeout(() => g.remove(), ms);
  return wait(ms);
}

export async function talk(el, p, text, ms) {
  el.classList.add('talking');
  await say(p, text, ms);
  el.classList.remove('talking');
}

/* ---------- events ---------- */

function contextLines() {
  const lines = [];
  if (stage.dataset.source === 'record' && stage.dataset.phase === 'playing') lines.push(['this song!', 'so good'], ['who picked this?', 'me :)']);
  if (stage.dataset.weather === 'snow') lines.push(["it's snowing!", 'so pretty']);
  if (['rain', 'storm'].includes(stage.dataset.weather)) lines.push(['listen to that rain', 'so cozy']);
  if (stage.dataset.weather === 'storm') lines.push(['whoa, thunder!', 'eek']);
  if (stage.dataset.holiday && stage.dataset.holiday !== 'none') lines.push(['happy holidays!', 'you too!']);
  if (christmas()) {
    lines.push(...{
      eve: [['Santa comes tonight!', 'better get to sleep then'], ['did you leave the cookies out?', 'and the milk!'], ['I can\'t sleep, too excited', 'same 😆']],
      morning: [['merry Christmas!!', 'merry Christmas!'], ['I got socks again', 'cozy though'], ['the cookies are gone!', 'he came!!']],
    }[stage.dataset.xmas] || [], pick([
      ['did you finish your shopping?', 'not even close'], ['what do you want for Christmas?', 'snow. lots of snow'],
      ['is it too early for carols?', 'never'], ['I wrapped everything myself', 'I can tell 😅'],
      ['cookies after this?', 'obviously'], ["who's hosting this year?", 'not me!'],
      ['the tree looks so good', 'I did the lights!'], ['ugly sweater party friday?', "I'm ready 😎"],
    ]));
  }
  if (stage.dataset.sky === 'midnight') lines.push(['one more episode?', 'always']);
  return lines;
}

async function chat() {
  const people = present();
  if (people.length < 2) return solo();
  const a = pick(people);
  const pa = dataOf(a);
  const near = people.filter((el) => el !== a && Math.abs(dataOf(el).x - pa.x) < 190);
  if (!near.length) return solo();
  const b = pick(near);
  const pb = dataOf(b);
  const lines = pick([...(scene.group.chats || []), ...contextLines(), ...contextLines()]);
  if (!lines) return;
  const gen = generation;
  busy.add(a.dataset.pid); busy.add(b.dataset.pid);
  // Most people face left (toward the TV), so the one on the left turns round to talk.
  // Café tablemates already face each other, so nobody needs to turn.
  const [lp, rp] = pa.x < pb.x ? [pa, pb] : [pb, pa];
  const facingEachOther = lp.face === 'right' && rp.face !== 'right';
  const leftOne = facingEachOther ? null : (pa.x < pb.x ? a : b);
  leftOne?.classList.add('turned');
  const speakers = [[a, pa], [b, pb]];
  try {
    for (let i = 0; i < lines.length; i++) {
      if (gen !== generation) return;
      const [el, p] = speakers[i % 2];
      await talk(el, p, lines[i], 2300);
      await wait(250);
    }
    if (Math.random() < 0.4) await Promise.all([act(a, 'laugh'), act(b, 'laugh')]);
  } finally {
    leftOne?.classList.remove('turned');
    busy.delete(a.dataset.pid); busy.delete(b.dataset.pid);
  }
}

// What someone can do depends on what they're holding: a drink gets sipped, a laptop
// typed on, popcorn eaten. Only empty hands stretch or wave.
const SOLO_FOR = { mug: 'sip', latte: 'sip', cocoa: 'sip', hotcocoa: 'sip', redcup: 'sip', lemonade: 'sip', togo: 'sip', hot: 'sip', hotlatte: 'sip', iced: 'sip', phone: 'scroll', laptop: 'type', book: 'scroll', popcorn: 'munch' };
async function solo() {
  if (scene.room === 'cafe') return; // café customers' own moves come from js/cafe.js
  const el = pick(present());
  if (!el) return;
  const p = dataOf(el);
  const hold = el.dataset.hold.split(':')[0];
  // Café customers busy with a laptop, phone or book keep their pose (their own moves come
  // from js/cafe.js); they only laugh here.
  const own = /\bact-(type|phone|read)\b/.test(el.getAttribute('class')) ? null : SOLO_FOR[hold];
  const action = own ? (Math.random() < 0.8 ? own : 'laugh') : hold ? 'laugh' : pick(['laugh', 'stretch', 'wave']);
  busy.add(el.dataset.pid);
  if (action === 'laugh') say(p, pick(['haha', 'lol', 'hehe']), 1600);
  await act(el, action);
  busy.delete(el.dataset.pid);
}

/* ---------- Christmas moments (any room but the café, which has its own) ---------- */

const christmas = () => (stage.dataset.holiday || '').split(' ').includes('winter');
const handsFree = (el) => !isLapItem(el.dataset.hold);
const PAPER = ['#D63A4A', '#2E8A5E', '#4F7FD9', '#8E6CC8', '#F28DB2'];

// Music notes floating up from people's heads (a sing-along) or from someone dancing.
function notes(people) {
  for (const el of people) {
    const { x, y } = headPoint(dataOf(el));
    notesAt(x, y, 3);
  }
}
function notesAt(x, y, count) {
  for (let i = 0; i < count; i++) {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('class', 'carol-note');
    t.setAttribute('x', x + rand(-14, 14)); t.setAttribute('y', y - 8);
    t.textContent = pick(['♪', '♫', '♪']);
    scene.root.append(t);
    const a = t.animate([
      { transform: 'translate(0, 0)', opacity: 0 },
      { transform: `translate(${rand(-8, 8)}px, -18px)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${rand(-16, 16)}px, -54px)`, opacity: 0 },
    ], { duration: rand(2200, 3200), delay: i * 900 + rand(0, 400), easing: 'ease-out', fill: 'backwards' });
    a.finished.then(() => t.remove(), () => t.remove());
  }
}

const XMAS = {
  // Two neighbours swap a present: one holds it out, the other takes it and opens it.
  async gift() {
    const people = present().filter(handsFree);
    if (people.length < 2) return XMAS.cocoa();
    const a = pick(people);
    const pa = dataOf(a);
    const near = people.filter((el) => el !== a && Math.abs(dataOf(el).x - pa.x) < 190);
    if (!near.length) return XMAS.cocoa();
    const b = pick(near);
    const pb = dataOf(b);
    const gen = generation;
    const [holdA, holdB] = [a.dataset.hold, b.dataset.hold];
    busy.add(a.dataset.pid); busy.add(b.dataset.pid);
    const leftOne = pa.x < pb.x ? a : b;
    if (!(dataOf(leftOne).face === 'right')) leftOne.classList.add('turned');
    try {
      const paper = `gift:${pick(PAPER)}`;
      await holdIn(a, paper);
      await talk(a, pa, pick(['for you! 🎁', 'merry Christmas!', 'I got you something']), 2200);
      if (gen !== generation) return;
      await Promise.all([holdOut(a, holdA), wait(120).then(() => holdIn(b, paper))]);
      await talk(b, pb, pick(['for me?!', 'aww, thank you!', 'you shouldn\'t have!']), 2000);
      if (gen !== generation) return;
      await holdOut(b, 'giftopen');
      await talk(b, pb, pick(['cozy socks!', 'a scarf!', 'a new record!!', 'a snow globe!', 'hot cocoa mix!', 'a tiny cactus!']), 2200);
      await Promise.all([act(a, 'laugh'), act(b, 'laugh')]);
      await wait(900);
      if (gen === generation) await holdOut(b, holdB);
    } finally {
      leftOne.classList.remove('turned');
      busy.delete(a.dataset.pid); busy.delete(b.dataset.pid);
    }
  },
  // Someone gets a mug of hot cocoa with marshmallows (and keeps it).
  async cocoa() {
    const el = pick(present().filter((e) => !e.dataset.hold || /^(mug|hot|hotlatte|cocoa|togo)\b/.test(e.dataset.hold)));
    if (!el) return;
    busy.add(el.dataset.pid);
    try {
      await holdIn(el, `hotcocoa:${pick(['#F4ECFF', '#D63A4A', '#2E8A5E', '#F2C14E'])}`);
      await talk(el, dataOf(el), pick(['mmm, cocoa', 'extra marshmallows 😋', 'hot cocoa time']), 2000);
      await act(el, 'sip');
    } finally { busy.delete(el.dataset.pid); }
  },
  // Everyone sways and sings a carol, with notes floating up.
  async sing() {
    const people = present();
    if (people.length < 2) return XMAS.cocoa();
    people.forEach((el) => busy.add(el.dataset.pid));
    const [a, b] = [pick(people), pick(people)];
    try {
      notes(people);
      const sway = Promise.all(people.map((el) => act(el, 'groove')));
      await talk(a, dataOf(a), pick(['♪ jingle bells… ♪', '♪ deck the halls… ♪', '♪ let it snow… ♪']), 2400);
      await talk(b === a ? pick(people) : b, dataOf(b), pick(['♪ jingle all the way! ♪', '♪ fa la la la la ♪', '♪ let it snow! ♪']), 2400);
      await sway;
    } finally { people.forEach((el) => busy.delete(el.dataset.pid)); }
  },
};
async function xmas() {
  await pick([XMAS.gift, XMAS.gift, XMAS.cocoa, XMAS.sing])();
}

/* ---------- each room's own moments ---------- */

function personWith(test) {
  return present().find((el) => test(dataOf(el)));
}

function dots(points, cls, duration) {
  for (const [x, y, dx, dy, delay = 0] of points) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('class', cls);
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 2.4);
    c.style.setProperty('--dx', `${dx}px`); c.style.setProperty('--dy', `${dy}px`);
    c.style.animationDelay = `${delay}ms`;
    scene.root.append(c);
    setTimeout(() => c.remove(), duration + delay);
  }
}

const MOMENTS = {
  async popcorn() {
    const el = personWith((p) => p.hold === 'popcorn');
    if (!el) return;
    const p = dataOf(el);
    await act(el, 'munch');
    await talk(el, p, 'mmm', 1200);
  },
  async groove() {
    const el = personWith((p) => (p.extras || []).some((e) => e.startsWith('headphones')));
    if (!el || stage.dataset.phase !== 'playing') return;
    await act(el, 'groove');
  },
  async warm() {
    if (stage.dataset.fire !== 'on') return MOMENTS.shiver();
    const el = personWith((p) => p.warms);
    if (!el) return;
    el.classList.add('warm');
    await wait(700);
    await talk(el, dataOf(el), pick(['ahh, warm', 'cozy fire']), 2400);
    el.classList.remove('warm');
    await wait(700);
  },
  async shiver() {
    if (!['snow', 'storm'].includes(stage.dataset.weather) && stage.dataset.season !== 'winter') return;
    const el = pick(present());
    if (!el) return;
    await Promise.all([act(el, 'shiver'), talk(el, dataOf(el), 'brrr', 1800)]);
  },
  async fan() {
    const el = personWith((p) => (p.extras || []).some((e) => e.startsWith('sunhat')));
    if (!el) return;
    await Promise.all([act(el, 'fan'), talk(el, dataOf(el), pick(['so warm today', 'phew']), 2400)]);
  },
  async water() {
    const el = personWith((p) => p.hold === 'can');
    if (!el) return;
    const p = dataOf(el); const s = p.s || 1.5;
    const sx = p.x - 50 * s; const sy = p.y - 30 * s;
    setTimeout(() => dots([[sx, sy, -4, 46, 0], [sx + 3, sy, -2, 50, 250], [sx - 2, sy, -6, 44, 500], [sx + 1, sy, -3, 48, 750]], 'droplet', 900), 450);
    const pot = scene.root.querySelector('.f-plantpot');
    pot?.classList.remove('grow');
    pot?.classList.add('grow');
    await act(el, 'pour');
    await talk(el, p, "it's growing!", 2000);
  },
  async snore() {
    const bag = scene.root.querySelector('.f-sleepingbag');
    if (!bag) return;
    bag.classList.add('wriggle');
    const el = scene.root.querySelector('.person.lying');
    if (el) await say(dataOf(el), 'zzz…', 2200); else await wait(2200);
    bag.classList.remove('wriggle');
  },
  async owl() {
    const el = pick(present());
    if (!el) return;
    el.classList.add('turned');
    await talk(el, dataOf(el), 'did you hear that?', 2200);
    el.classList.remove('turned');
  },
  async window() {
    const el = pick(present());
    if (!el) return;
    el.classList.add('turned');
    await talk(el, dataOf(el), pick(['ooh, the lights!', 'almost there?', 'look outside']), 2400);
    el.classList.remove('turned');
  },
  async type() {
    const el = personWith((p) => p.hold === 'laptop');
    if (!el) return;
    await act(el, 'type');
    await talk(el, dataOf(el), pick(['deadline…', 'almost done', 'one more email']), 2000);
  },
};

async function moment() {
  const name = pick(scene.group.moments);
  if (MOMENTS[name]) await MOMENTS[name]();
}

/* ---------- walking ---------- */

// Moves an SVG group from x to toX, keeping its y and size; faces the way it walks.
// The walk speeds up gently at the start and slows to a stop at the end.
const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
function walkTo(el, { x, y, s }, toX, speed = 110) {
  const facing = toX > x ? -1 : 1; // everyone is drawn facing left
  const duration = (Math.abs(toX - x) / speed) * 1000 * 1.15;
  el.classList.add('walking', 'stepping');
  const start = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const cx = x + (toX - x) * easeInOut(t);
      // The stride and the body's dip come from CSS (.stepping, --stride in css/style.css).
      el.setAttribute('transform', `translate(${cx.toFixed(1)} ${y}) scale(${facing * s} ${s})`);
      if (t < 1) requestAnimationFrame(step);
      else {
        el.classList.remove('walking');           // the stride eases out…
        setTimeout(() => { if (!el.classList.contains('walking')) el.classList.remove('stepping'); }, 450); // …then stops
        el.setAttribute('transform', `translate(${toX} ${y}) scale(${s} ${s})`);
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}

/* ---------- a snack run ---------- */

// Standing up and sitting down: the seated person and their standing copy crossfade.
async function standUp(seated, walker) {
  walker.classList.add('out');
  await frame();
  walker.classList.add('shown');
  seated.classList.add('away');
  await wait(320);
}
async function sitDown(seated, walker) {
  seated.classList.remove('away');
  walker.classList.remove('shown');
  await wait(320);
  walker.classList.remove('out');
}

async function snack() {
  const el = present().find((e) => dataOf(e).wanders);
  if (!el) return;
  const p = dataOf(el);
  const walker = scene.root.querySelector(`.walker[data-pid="w${el.dataset.pid}"]`);
  if (!walker) return;
  const gen = generation;
  lastSnack = Date.now();
  busy.add(el.dataset.pid);
  const s = p.s || 1.5;
  const at = { x: p.x, y: p.y + walkerDrop(p), s };
  try {
    await talk(el, p, pick(p.snackLines || ['snack run!', 'anyone want anything?']), 2000);
    if (gen !== generation) return;
    await standUp(el, walker);
    await walkTo(walker, at, offscreenX());
    walker.classList.remove('out', 'shown');
    await wait(rand(12_000, 22_000));
    if (gen !== generation) return;
    const treat = pick(p.snacks || ['snacks']);
    setHold(walker, treat);
    walker.classList.add('out', 'shown');
    await walkTo(walker, { ...at, x: offscreenX() }, p.x);
    if (gen !== generation) return;
    setHold(el, treat);
    await sitDown(el, walker);
    await talk(el, p, pick(['got snacks!', "who's hungry?", 'back!']), 2000);
    const friend = present().find((e) => e !== el && Math.abs(dataOf(e).x - p.x) < 190);
    if (friend) await talk(friend, dataOf(friend), pick(['yay!', 'thanks!', 'my hero']), 1800);
  } finally {
    if (gen === generation) {
      el.classList.remove('away');
      walker.classList.remove('out', 'shown', 'walking');
    }
    busy.delete(el.dataset.pid);
  }
}

/* ---------- a visitor ---------- */

let visiting = false; // someone is standing at the visitor's spot
async function visitor() {
  const v = scene.group.visitor;
  if (!v || visiting) return; // the café's customers come in through js/cafe.js instead
  lastVisitor = Date.now();
  visiting = true;
  const gen = generation;
  const look = typeof v.look === 'function' ? v.look(stage) : v.look;
  const p = { ...look, pose: 'stand', x: offscreenX(), y: v.y, s: v.s || 1.4, pid: 'v' };
  if (v.order) { p.hold = ''; p.carries = true; } // picks up their order on the way in
  const holder = document.createElementNS(NS, 'g');
  holder.innerHTML = personSvg(p, 7, 'visitor');
  const el = holder.firstElementChild; // (starts off screen, so it simply walks in)
  // Slot the visitor in at the right depth among the group.
  const before = [...scene.root.children].find((c) => Number(c.dataset.y) > v.y);
  scene.root.insertBefore(el, before || null);
  try {
    if (v.order) {
      await walkTo(el, { x: offscreenX(), y: v.y, s: p.s }, v.order.x);
      if (gen !== generation) return;
      await wait(1600);
      setHold(el, v.order.item);
      await wait(700);
      if (gen !== generation) return;
      await walkTo(el, { x: v.order.x, y: v.y, s: p.s }, v.x);
    } else {
      await walkTo(el, { x: offscreenX(), y: v.y, s: p.s }, v.x);
    }
    if (gen !== generation) return;
    if (v.effect) effect(v.effect, { ...p, x: v.x });
    const host = present().sort((a, b) => Math.abs(dataOf(a).x - v.x) - Math.abs(dataOf(b).x - v.x))[0];
    const lines = pick(v.lines);
    for (let i = 0; i < lines.length; i++) {
      if (gen !== generation) return;
      if (i % 2 === 0 || !host) await talk(el, { ...p, x: v.x }, lines[i], 2300);
      else {
        host.classList.add('turned');
        await talk(host, dataOf(host), lines[i], 2100);
        host.classList.remove('turned');
      }
      await wait(200);
    }
    // Only an empty hand waves (a full one would fling its drink).
    if (!el.dataset.hold) await act(el, 'wave');
    if (gen !== generation) return;
    await walkTo(el, { x: v.x, y: v.y, s: p.s }, offscreenX());
  } finally {
    visiting = false;
    el.remove();
  }
}

/* ---------- a record starts: cheers and a dance ---------- */

let dancing = false;
async function party() {
  const gen = generation;
  const people = present();
  if (!people.length) return;
  sfx.sparkle();
  // Free hands go up; full ones just bounce along.
  people.forEach((el, i) => setTimeout(() => {
    if (gen === generation) act(el, el.dataset.hold ? 'laugh' : 'cheer');
  }, i * 140));
  const fan = pick(people);
  say(dataOf(fan), pick(['yesss!', 'I love this one!', 'ooh, this song!', 'turn it up!', 'good pick!']), 2200);
  await wait(1900);
  if (gen === generation) await dance();
}

// The room's wanderer gets up, walks out to the open floor, dances, and sits back down.
async function dance() {
  const el = present().find((e) => dataOf(e).wanders);
  const walker = el && scene.root.querySelector(`.walker[data-pid="w${el.dataset.pid}"]`);
  if (!walker || dancing || visiting) return;
  const gen = generation;
  const p = dataOf(el);
  const s = p.s || 1.5;
  const at = { x: p.x, y: p.y + walkerDrop(p), s };
  const spot = 893;
  const kept = walker.dataset.hold;
  dancing = visiting = true;
  busy.add(el.dataset.pid);
  try {
    setHold(walker, '');
    await standUp(el, walker);
    await walkTo(walker, at, spot);
    if (gen !== generation) return;
    walker.classList.add('dancing');
    const friends = present();
    friends.forEach((f) => act(f, 'groove'));
    for (let i = 0; i < 3; i++) {
      notesAt(spot, at.y - 88 * s, 2);
      await wait(2200);
      if (gen !== generation) return;
      if (i === 1) await twirl(walker, { ...at, x: spot });
    }
    await endLoop(walker, 'dancing');
    if (gen !== generation) return;
    const friend = pick(present());
    if (friend) say(dataOf(friend), pick(['woo!', 'nice moves!', '10 out of 10', 'encore!']), 1900);
    await walkTo(walker, { ...at, x: spot }, p.x);
    if (gen !== generation) return;
    await sitDown(el, walker);
  } finally {
    dancing = visiting = false;
    if (gen === generation) {
      el.classList.remove('away');
      walker.classList.remove('out', 'shown', 'walking', 'dancing');
      setHold(walker, kept || '');
    }
    busy.delete(el.dataset.pid);
  }
}

// Once round on the spot: narrows, shows the other side, and comes back.
function twirl(el, { x, y, s }) {
  const start = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1100));
      const turn = Math.cos(easeInOut(t) * Math.PI * 2);
      el.setAttribute('transform', `translate(${x} ${(y - Math.sin(t * Math.PI) * 5).toFixed(1)}) scale(${(turn * s).toFixed(3)} ${s})`);
      if (t < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}

/* ---------- together: high fives, cheers, shared popcorn, yawns, a shoulder to nap on ---------- */

// Works out how the shoulder and elbow must turn for the hand to reach a point (in the
// group's units), plays it on top of the pose, holds, and eases back. The wrist turns the
// other way so a cup stays level. Measurements are people.js's arm (shoulder 2,-42).
function reachTo(el, p, X, Y, { go = 420, hold = 260, back = 520 } = {}) {
  const s = p.s || 1.5;
  const A = 24.74; const B = 20.22; const deg = 180 / Math.PI;
  // Too far for the arm alone: lean the body that way first (it turns at the hip).
  const short = Math.hypot((X - p.x) / s - 2, (Y - p.y) / s + 42) - (A + B);
  const lean = short > 0 ? Math.sign(X - p.x) * Math.min(13, 3 + short * 1.2) : 0;
  const [sin, cos] = [Math.sin(lean / deg), Math.cos(lean / deg)];
  let dx = (X - p.x) / s - (2 * cos + 42 * sin);
  let dy = (Y - p.y) / s - (2 * sin - 42 * cos);
  const d = Math.hypot(dx, dy);
  const far = Math.min(Math.max(d, 8), A + B - 0.5);
  dx *= far / d; dy *= far / d;
  const base = Math.atan2(dy, dx);
  const bend = Math.acos((A * A + far * far - B * B) / (2 * A * far));
  // Of the two ways to bend, the one with the lower elbow.
  const a = [base + bend, base - bend].sort((m, n) => Math.sin(n) - Math.sin(m))[0];
  const f = Math.atan2(dy - A * Math.sin(a), dx - A * Math.cos(a));
  const wrap = (v, lo) => ((v - lo) % 360 + 360) % 360 + lo;
  const arm = wrap(a * deg - Math.atan2(24, -6) * deg - lean, -70); // up by way of the front
  const fore = wrap(f * deg - Math.atan2(3, -20) * deg - arm - lean, -180);
  const total = go + hold + back;
  const turn = (sel, r) => el.querySelector(sel)?.animate([
    { transform: 'rotate(0deg)', easing: 'cubic-bezier(.4, 0, .3, 1)' },
    { transform: `rotate(${r.toFixed(1)}deg)`, offset: go / total },
    { transform: `rotate(${r.toFixed(1)}deg)`, offset: (go + hold) / total, easing: 'cubic-bezier(.45, .05, .55, .95)' },
    { transform: 'rotate(0deg)' },
  ], { duration: total, composite: 'add' })?.finished.catch(() => {});
  return Promise.all([turn('.arm', arm), turn('.forearm', fore), turn('.wrist', -(arm + fore + lean)), lean && turn('.bodywrap', lean)]);
}

const DRINKS = /^(mug|latte|cocoa|hotcocoa|redcup|lemonade|togo|hot|hotlatte|iced)\b/;
const upright = (el) => !['recline', 'lie'].includes(dataOf(el).pose) && dataOf(el).face !== 'right';
// Pairs sitting within arm's reach of each other, left one first, that pass a test.
function pairs(test, reach = 128) {
  const people = present().filter(upright).sort((a, b) => dataOf(a).x - dataOf(b).x);
  const out = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const [a, b] = [dataOf(people[i]), dataOf(people[j])];
      if (Math.hypot(b.x - a.x, b.y - a.y) <= reach && b.x - a.x > 24 && test(people[i], people[j])) out.push([people[i], people[j]]);
    }
  }
  return out;
}
async function withPair([a, b], fn) {
  busy.add(a.dataset.pid); busy.add(b.dataset.pid);
  a.classList.add('turned');
  try { await wait(320); await fn(dataOf(a), dataOf(b)); } finally {
    a.classList.remove('turned');
    busy.delete(a.dataset.pid); busy.delete(b.dataset.pid);
  }
}
// A little star where hands or cups meet.
function spark(x, y) {
  const g = document.createElementNS(NS, 'path');
  g.setAttribute('class', 'spark');
  g.setAttribute('d', `M${x} ${y - 13} V${y - 7} M${x + 10} ${y - 8} L${x + 6} ${y - 4} M${x - 10} ${y - 8} L${x - 6} ${y - 4} M${x + 13} ${y + 2} H${x + 8} M${x - 13} ${y + 2} H${x - 8}`);
  g.style.transformOrigin = `${x}px ${y}px`;
  scene.root.append(g);
  setTimeout(() => g.remove(), 600);
}

// One piece of popcorn in an arc; a miss bounces off and drops to the floor.
async function toss([x, y], [tx, ty], miss) {
  const k = document.createElementNS(NS, 'circle');
  k.setAttribute('class', 'kernel'); k.setAttribute('r', 3.2);
  scene.root.append(k);
  const top = Math.min(y, ty) - 46;
  const frames = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const cy = (1 - t) ** 2 * y + 2 * (1 - t) * t * (2 * top - (y + ty) / 2) + t * t * ty;
    frames.push({ transform: `translate(${(x + (tx - x) * t).toFixed(1)}px, ${(miss ? cy - 14 * t : cy).toFixed(1)}px)`, offset: t * (miss ? 0.6 : 1) });
  }
  if (miss) {
    const away = Math.sign(x - tx) || 1;
    frames.push({ transform: `translate(${tx + away * 12}px, ${ty - 30}px)`, offset: 0.74, easing: 'ease-in' }, { transform: `translate(${tx + away * 26}px, ${ty + 110}px)`, opacity: 1, offset: 0.96 }, { transform: `translate(${tx + away * 27}px, ${ty + 110}px)`, opacity: 0, offset: 1 });
  }
  await k.animate(frames, { duration: miss ? 1050 : 620, fill: 'forwards' }).finished.catch(() => {});
  k.remove();
}

const TOGETHER = {
  async five() {
    const two = pick(pairs((m, n) => dataOf(n).x - dataOf(m).x > 58, 150));
    if (!two) return TOGETHER.cheers();
    const [a, b] = two;
    const gen = generation;
    // Hands full? Put it down for a moment.
    const kept = two.map((el) => (el.dataset.hold && !isLapItem(el.dataset.hold) ? el.dataset.hold : ''));
    await withPair(two, async (pa, pb) => {
      await Promise.all([talk(b, pb, pick(['up high!', 'high five!', 'we did it!']), 1300), ...two.map((el, i) => kept[i] && holdOut(el))]);
      if (gen !== generation) return;
      const x = (pa.x + pb.x) / 2;
      const y = Math.min(pa.y - 42 * (pa.s || 1.5), pb.y - 42 * (pb.s || 1.5)) - 26;
      setTimeout(() => { spark(x, y); sfx.flick(); }, 430);
      await Promise.all([reachTo(a, pa, x - 2, y), reachTo(b, pb, x + 2, y)]);
      if (gen !== generation) return;
      await Promise.all(two.map((el, i) => kept[i] && holdIn(el, kept[i])));
      if (Math.random() < 0.5) await Promise.all(two.map((el) => act(el, 'laugh')));
    });
  },
  async cheers() {
    const two = pick(pairs((a, b) => DRINKS.test(a.dataset.hold) && DRINKS.test(b.dataset.hold)));
    if (!two) return TOGETHER.popcorn();
    await withPair(two, async (pa, pb) => {
      const x = (pa.x + pb.x) / 2;
      const y = Math.min(pa.y - 42 * (pa.s || 1.5), pb.y - 42 * (pb.s || 1.5)) + (pb.x - pa.x < 70 ? 14 : -4);
      say(pb, 'cheers!', 1500);
      setTimeout(() => { spark(x, y - 6); sfx.flick(); }, 430);
      await Promise.all([reachTo(two[0], pa, x - 9, y), reachTo(two[1], pb, x + 9, y)]);
      await Promise.all(two.map((el) => act(el, 'sip')));
    });
  },
  // Popcorn tossed to a friend's open mouth: two catches and one off the nose.
  async popcorn() {
    const owner = present().find((el) => el.dataset.hold === 'popcorn');
    if (!owner) return TOGETHER.yawn();
    const p = dataOf(owner);
    const friend = pick(present().filter((el) => el !== owner && upright(el) && Math.abs(dataOf(el).x - p.x) > 60 && Math.abs(dataOf(el).x - p.x) < 330));
    if (!friend) return TOGETHER.yawn();
    const f = dataOf(friend);
    const gen = generation;
    const [s, fs] = [p.s || 1.5, f.s || 1.5];
    const left = f.x < p.x; // the one on the left turns round to face the other
    busy.add(owner.dataset.pid); busy.add(friend.dataset.pid);
    (left ? friend : owner).classList.add('turned');
    try {
      say(p, pick(['catch!', 'open wide!', 'ready?']), 1500);
      await wait(700);
      const miss = Math.floor(rand(0, 3));
      for (let i = 0; i < 3; i++) {
        if (gen !== generation) return;
        const mouth = [f.x + (left ? 12 : -12) * fs, f.y - 55 * fs];
        const from = [p.x - 34 * s, p.y - 50 * s];
        friend.classList.add('catching');
        reachTo(owner, p, from[0], from[1], { go: 260, hold: 60, back: 380 });
        await wait(270);
        await toss(from, mouth, i === miss);
        if (i === miss) say(f, pick(['ow!', 'missed!', 'my nose!']), 1200);
        else { friend.classList.remove('catching'); await act(friend, 'chew', 1200); }
        await wait(260);
      }
      friend.classList.remove('catching');
      await talk(friend, f, pick(['nice throw!', 'two out of three!', 'again!']), 1700);
    } finally {
      friend.classList.remove('turned', 'catching'); owner.classList.remove('turned');
      busy.delete(owner.dataset.pid); busy.delete(friend.dataset.pid);
    }
  },
  // One yawn sets off the next, spreading out from whoever started.
  async yawn() {
    const people = present();
    const first = pick(people);
    if (!first) return;
    const x = dataOf(first).x;
    const line = [...people].sort((a, b) => Math.abs(dataOf(a).x - x) - Math.abs(dataOf(b).x - x)).slice(0, 4);
    line.forEach((el) => busy.add(el.dataset.pid));
    try {
      say(dataOf(first), '*yaaawn*', 1900);
      await Promise.all(line.map((el, i) => wait(i * 1100).then(() => act(el, 'yawn', 4500))));
      if (line[1]) await talk(line[1], dataOf(line[1]), pick(['stop, you started it', 'now I\'m sleepy', 'contagious!']), 1900);
    } finally { line.forEach((el) => busy.delete(el.dataset.pid)); }
  },
  // Someone nods off against the friend in front of them, then wakes with a start.
  async nap() {
    const two = pick(pairs((a, b) => !b.dataset.hold || DRINKS.test(b.dataset.hold) || isLapItem(b.dataset.hold), 110));
    if (!two) return TOGETHER.yawn();
    const [friend, sleepy] = two;
    const gen = generation;
    busy.add(friend.dataset.pid); busy.add(sleepy.dataset.pid);
    const pf = dataOf(friend); const ps = dataOf(sleepy); const s = ps.s || 1.5;
    const lean = -Math.min(17, Math.max(7, Math.asin(Math.min(1, Math.max(0, ps.x - pf.x - 24 * s) / (66 * s))) * 180 / Math.PI));
    try {
      await act(sleepy, 'yawn', 4500);
      sleepy.classList.add('napping');
      const ease = 'cubic-bezier(.45, .05, .55, .95)';
      const body = sleepy.querySelector('.bodywrap').animate([
        { transform: 'rotate(0deg)', easing: ease }, { transform: `rotate(${lean * 0.5}deg)`, offset: 0.1, easing: ease }, { transform: `rotate(${lean * 0.3}deg)`, offset: 0.14, easing: ease },
        { transform: `rotate(${lean}deg)`, offset: 0.24, easing: ease }, { transform: `rotate(${lean * 0.94}deg)`, offset: 0.55, easing: ease }, { transform: `rotate(${lean}deg)`, offset: 0.93, easing: 'cubic-bezier(.3, 1.4, .5, 1)' }, { transform: 'rotate(0deg)' },
      ], { duration: 11000, composite: 'add' });
      await wait(4200);
      if (gen === generation) { friend.classList.add('turned'); await talk(friend, pf, pick(['aww', 'shh, sleeping', '…again?', 'comfy?']), 2200); friend.classList.remove('turned'); }
      await body.finished.catch(() => {});
      sleepy.classList.remove('napping');
      if (gen === generation) await talk(sleepy, ps, pick(["I'm awake!", 'huh? what?', 'just resting my eyes']), 1900);
    } finally {
      sleepy.classList.remove('napping'); friend.classList.remove('turned');
      busy.delete(friend.dataset.pid); busy.delete(sleepy.dataset.pid);
    }
  },
};
async function together() {
  const late = stage.dataset.sky === 'midnight';
  await pick([TOGETHER.five, TOGETHER.cheers, TOGETHER.popcorn, TOGETHER.yawn, TOGETHER.nap, ...(late ? [TOGETHER.yawn, TOGETHER.nap] : [TOGETHER.five])])();
}

function effect(name, p) {
  const s = p.s || 1.4;
  if (name === 'snow') {
    dots(Array.from({ length: 8 }, (_, i) => [p.x + rand(-14, 14) * s, p.y - rand(20, 70) * s, rand(-8, 8), 50 * s, i * 120]), 'flake', 1400);
  } else if (name === 'drip') {
    dots(Array.from({ length: 6 }, (_, i) => [p.x - rand(20, 60) * s, p.y - rand(0, 30) * s, 0, 40 * s, i * 200]), 'droplet', 1300);
  }
}

/** Plays one kind of event right away (for testing): chat, solo, moment, snack or visitor. */
export function playEvent(kind, name) {
  if (kind === 'moment' && name) return MOMENTS[name]?.();
  if (kind === 'xmas' && name) return XMAS[name]?.();
  if (kind === 'pairs') return { five: pairs(() => true, 150).length, cheers: pairs((a, b) => DRINKS.test(a.dataset.hold) && DRINKS.test(b.dataset.hold)).length, nap: pairs(() => true, 110).length };
  if (kind === 'together' && name) return TOGETHER[name]?.();
  return ({ chat, solo, moment, snack, visitor, xmas, together, party })[kind]?.();
}

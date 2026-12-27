// Life outside the window.
// - City views (bedroom, café, greenhouse): people walk along the pavement under the
//   elevated train, in both directions, some with a bag or a dog; umbrellas open in the
//   rain and everyone hurries in a storm. Now and then a cyclist or a bus goes by on the
//   road, and a manhole steams (css/style.css).
// - Every view: a bird (or a little flock) flies across the sky now and then, more
//   seldom in rain and never in a storm; gulls by the sea.
// How busy it is follows the time of day. Nothing moves with reduced motion or with
// Lively people off: then a few people simply stand on the pavement.
// Positions are in the old window's pixels (0-512 x 0-322 inside .glass-in).

import { sfx } from './sounds.js';

const NS = 'http://www.w3.org/2000/svg';
const COATS = ['#C8728E', '#5E86B8', '#D9A95E', '#6FA08A', '#9A78C8', '#C8644A', '#4F5E8E', '#E0C9A0', '#7A6A9E', '#B85A6E'];
const UMBRELLAS = ['#F28DB2', '#6FE3F2', '#FFD34A', '#B79CFF', '#F4ECFF', '#FF8A6E', '#2B2440'];
const SKINS = ['#F6D6C2', '#E8B896', '#C98E67', '#9C6646', '#6E4430'];
const HAIR = ['#2A1E2E', '#15101A', '#6E4430', '#C9956A', '#3A2A3A'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rand = (a, b) => a + Math.random() * (b - a);
const LEFT = -60;   // off the glass on the left (the glass shows -30 to 562)
const RIGHT = 590;  // off the glass on the right
const GIFTS = ['#D63A4A', '#2E8A5E', '#F2C14E', '#4F7FD9', '#F28DB2', '#B79CFF'];
const christmas = () => (stage?.dataset.holiday || '').split(' ').includes('winter');
const FEET = 298;   // the pavement

let stage = null;

/** One passer-by, drawn facing right with feet at (0, 0). */
export function passerbySvg({ coat = pick(COATS), umbrella = pick(UMBRELLAS), skin = pick(SKINS), hair = pick(HAIR), dog = false, bag = false, gift = '' } = {}) {
  const legs = '#1E1A3A';
  return `<g class="bob"><g class="legs"><path class="leg-a" d="M-0.8 -5.5 L-1.6 0" stroke="${legs}" stroke-width="1.7" stroke-linecap="round"/>`
    + `<path class="leg-b" d="M0.8 -5.5 L1.6 0" stroke="${legs}" stroke-width="1.7" stroke-linecap="round"/></g>`
    + `<rect x="-2.7" y="-12.5" width="5.4" height="7.6" rx="2.2" fill="${coat}"/>`
    + `<circle cx="0.2" cy="-14.6" r="2.1" fill="${skin}"/>`
    + `<path d="M-1.9 -15.6 Q0.2 -18.4 2.3 -15.8 Q0.2 -16.6 -1.9 -15.6 Z" fill="${hair}"/>`
    + (bag ? '<rect x="2" y="-9" width="3" height="3.6" rx=".8" fill="#2A2440"/>' : '')
    // At Christmas: a wrapped present under the arm, or a gift bag with tissue paper.
    + (gift === 'box' ? `<g class="gift"><rect x="1.6" y="-10.4" width="4.6" height="4" rx=".5" fill="${pick(GIFTS)}"/><path d="M3.9 -10.4 V-6.4 M1.6 -8.4 H6.2" stroke="#F2C14E" stroke-width=".7"/><path d="M3.9 -10.4 q-1.4 -1.4 -1.8 0 M3.9 -10.4 q1.4 -1.4 1.8 0" fill="none" stroke="#F2C14E" stroke-width=".6"/></g>` : '')
    + (gift === 'bag' ? `<g class="gift"><path d="M1.8 -9.6 H6 L5.6 -5 H2.2 Z" fill="${pick(GIFTS)}"/><path d="M2.8 -9.6 q1.1 -1.8 2.2 0" fill="none" stroke="#2A2440" stroke-width=".4"/><path d="M2.6 -9.6 l.6 -1.2 l.6 1 l.7 -1.3 l.6 1.4" fill="#F4ECFF"/></g>` : '')
    + `<g class="umbrella"><path d="M0.3 -13 V-19.5" stroke="#2A2440" stroke-width=".7"/><path d="M-6.6 -19 Q0.3 -26.6 7.2 -19 Q0.3 -20.6 -6.6 -19 Z" fill="${umbrella}"/></g></g>`
    + (dog ? '<g class="dog"><path d="M6 -4.6 H12 Q13.6 -4.6 13.6 -3.2 V-2.6 H6 Z" fill="#8A5A3C"/><circle cx="13.4" cy="-5.4" r="1.6" fill="#8A5A3C"/>'
      + '<path class="dog-a" d="M7 -2.6 V0" stroke="#8A5A3C" stroke-width="1.1"/><path class="dog-b" d="M12 -2.6 V0" stroke="#8A5A3C" stroke-width="1.1"/>'
      + '<path d="M1.8 -8 Q5 -6 6.4 -4.2" fill="none" stroke="#2A2440" stroke-width=".5"/></g>' : '');
}

function figure(container, cls, viewBox, w, h, inner) {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('class', cls);
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('width', w);
  el.setAttribute('height', h);
  el.innerHTML = inner;
  container.append(el);
  return el;
}

// Stands a passer-by at x (used when nothing moves).
function standAt(container, x, look, face = 1) {
  const el = figure(container, 'passerby', '-18 -30 36 32', 36, 32, `<g transform="scale(${face} 1)">${passerbySvg(look)}</g>`);
  el.style.transform = `translate(${x - 18}px, ${FEET - 30}px)`;
  return el;
}

/* ---------- what's going on ---------- */

const weather = () => stage.dataset.weather;
const wet = () => ['rain', 'storm'].includes(weather());
const cityShown = () => {
  const view = stage.querySelector('.view-city');
  return Boolean(view) && getComputedStyle(view).display !== 'none' && stage.dataset.room !== 'theater';
};
const lively = () => stage.dataset.lively !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// People about: busiest in the evening, fewest at midnight and in a storm.
function busyness() {
  const sky = stage.dataset.sky;
  let n = { sunrise: 0.6, golden: 1, dusk: 1, midnight: 0.35 }[sky] ?? 0.8;
  if (weather() === 'storm') n *= 0.45;
  else if (weather() === 'rain') n *= 0.75;
  else if (weather() === 'snow') n *= 0.7;
  return n;
}

/* ---------- people walking by ---------- */

function walker(container, gust = false) {
  const right = Math.random() < 0.5;
  const storm = weather() === 'storm';
  const look = { bag: Math.random() < 0.3, dog: !storm && Math.random() < 0.12 };
  // At Christmas about half of them are carrying presents home.
  if (christmas() && !look.bag && Math.random() < 0.5) look.gift = Math.random() < 0.55 ? 'box' : 'bag';
  const near = Math.random() < 0.55; // two lanes: nearer people are a touch bigger and lower
  const size = near ? 1 : 0.86;
  const feet = near ? FEET + 1 : FEET - 1.5;
  // Hurry in the rain, dawdle with a dog.
  const pace = (storm ? rand(34, 44) : wet() ? rand(26, 34) : rand(17, 25)) * (look.dog ? 0.85 : 1) * size;
  const el = figure(container, `passerby walking${near ? ' near' : ''}${storm ? ' hurry' : ''}`, '-18 -30 36 32', 36, 32,
    `<g transform="scale(${right ? 1 : -1} 1)">${passerbySvg(look)}</g>`);
  el.style.setProperty('--step', `${(0.62 * 22 / pace).toFixed(2)}s`);
  const [from, to] = right ? [LEFT, RIGHT] : [RIGHT, LEFT];
  const at = (x) => `translate(${x - 18}px, ${feet - 30}px) scale(${size})`;
  const anim = el.animate([{ transform: at(from) }, { transform: at(to) }], { duration: (Math.abs(to - from) / pace) * 1000, easing: 'linear' });
  anim.finished.then(() => el.remove(), () => el.remove());
  if (storm && (gust || Math.random() < 0.35)) setTimeout(() => blowOut(el, anim), gust ? 2500 : rand(0.25, 0.7) * (Math.abs(to - from) / pace) * 1000);
}

// A gust turns someone's umbrella inside out; they stop, wrestle it back, and hurry on.
function blowOut(el, anim) {
  if (!el.isConnected) return;
  el.classList.add('blown');
  setTimeout(() => { anim.pause(); el.classList.remove('walking'); }, 500);
  setTimeout(() => { el.classList.add('fixing'); }, 2300);
  setTimeout(() => { el.classList.remove('blown', 'fixing'); el.classList.add('walking'); anim.play(); }, 3300);
}

// A cyclist with a little front light, or the night bus, along the road.
function roadTraffic(container) {
  const right = Math.random() < 0.5;
  const bus = Math.random() < 0.35;
  let el;
  if (bus) {
    const windows = Array.from({ length: 6 }, (_, i) => `<rect x="${-36 + i * 11}" y="-17" width="8" height="6" rx="1" fill="#FFE2A8" opacity="${0.6 + (i % 3) * 0.15}"/>`).join('');
    el = figure(container, 'bus', '-44 -24 88 26', 88, 26, `<g transform="scale(${right ? 1 : -1} 1)">`
      + '<rect x="-40" y="-20" width="80" height="17" rx="3" fill="#C8644A"/><rect x="-40" y="-8" width="80" height="2" fill="#8A3A2A"/>'
      + `${windows}<rect x="34" y="-17" width="5" height="9" rx="1" fill="#FFE2A8"/>`
      + '<circle cx="-26" cy="-2.6" r="3" fill="#15132B"/><circle cx="24" cy="-2.6" r="3" fill="#15132B"/>'
      + '<circle class="headlight" cx="40" cy="-6" r="1.4" fill="#FFF4D6"/></g>');
    el.style.setProperty('--glow', right ? '1' : '-1');
  } else {
    el = figure(container, 'cyclist', '-12 -18 24 20', 24, 20, `<g transform="scale(${right ? 1 : -1} 1)">`
      + '<g class="wheels" fill="none" stroke="#15132B" stroke-width=".9"><circle cx="-5" cy="-3" r="3"/><circle cx="5" cy="-3" r="3"/></g>'
      + '<path d="M-5 -3 L-1 -8 L4 -8 L5 -3 M-1 -8 L0 -3" fill="none" stroke="#2A2440" stroke-width=".8"/>'
      + `<rect x="-3" y="-15" width="4" height="7" rx="1.6" fill="${pick(COATS)}" transform="rotate(14 -1 -11)"/><circle cx="1.5" cy="-16" r="1.7" fill="${pick(SKINS)}"/>`
      + '<circle class="headlight" cx="5.5" cy="-7.6" r=".9" fill="#FFF4D6"/></g>');
  }
  const y = bus ? 316 : 315;
  const [w, h] = bus ? [88, 26] : [24, 20];
  const [from, to] = right ? [LEFT - 40, RIGHT + 30] : [RIGHT + 30, LEFT - 40];
  const at = (x) => `translate(${x - w / 2}px, ${y - h + 2}px)`;
  const speed = bus ? 70 : rand(48, 62);
  const anim = el.animate([{ transform: at(from) }, { transform: at(to) }], { duration: (Math.abs(to - from) / speed) * 1000, easing: 'linear' });
  anim.finished.then(() => el.remove(), () => el.remove());
}

/* ---------- birds ---------- */

function birds(container) {
  const right = Math.random() < 0.5;
  const sea = stage.dataset.room === 'beach';
  const count = Math.random() < 0.4 ? Math.floor(rand(3, 6)) : 1;
  const top = rand(-20, 90);
  const color = stage.dataset.sky === 'midnight' ? '#0E0C24' : '#2A2450';
  const span = Math.abs(RIGHT - LEFT) + 80;
  const speed = sea ? rand(36, 48) : rand(50, 70);
  const flock = [];
  for (let i = 0; i < count; i++) {
    const s = rand(0.75, 1.15) * (sea ? 1.25 : 1);
    const el = figure(container, `bird${sea ? ' gull' : ''}`, '-8 -6 16 8', 16, 8,
      `<path class="wings" d="M-7 -1 Q-3.5 -5 0 -0.6 Q3.5 -5 7 -1" fill="none" stroke="${sea ? '#F4ECFF' : color}" stroke-width="${sea ? 1.4 : 1.2}" stroke-linecap="round"/>`);
    el.style.setProperty('--flap', `${rand(0.28, 0.4).toFixed(2)}s`);
    el.style.animationDelay = `${-rand(0, 0.4).toFixed(2)}s`;
    const dx = i ? (right ? -1 : 1) * (i * rand(10, 16)) : 0;
    const dy = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * rand(5, 8) : 0;
    const from = (right ? LEFT - 20 : RIGHT + 20) + dx;
    const to = from + (right ? span : -span);
    const y = top + dy;
    const at = (x, yy) => `translate(${x - 8}px, ${yy - 4}px) scale(${right ? s : -s}, ${s})`;
    const anim = el.animate([
      { transform: at(from, y) },
      { transform: at((from + to) / 2, y + rand(-12, 12)) },
      { transform: at(to, y + rand(-20, 6)) },
    ], { duration: (span / speed) * 1000, easing: 'linear' });
    anim.finished.then(() => el.remove(), () => el.remove());
    flock.push(el);
  }
}

/* ---------- a hot-air balloon by day, a cat on the roofs ---------- */

const BALLOONS = [['#F28DB2', '#FFE3EF'], ['#FFB38A', '#FFF0DC'], ['#8E7CD8', '#F4ECFF'], ['#6FC3C8', '#FFF6D8']];
function balloon(container) {
  const right = Math.random() < 0.5;
  const [a, b] = pick(BALLOONS);
  const size = rand(0.7, 1.05);
  const el = figure(container, 'balloon', '-16 -22 32 48', 32, 48,
    `<g class="balloon-sway"><path d="M0 -20 C11 -20 15 -11 14 -4 C13 4 6 10 4 13 H-4 C-6 10 -13 4 -14 -4 C-15 -11 -11 -20 0 -20 Z" fill="${a}"/>`
    + `<path d="M0 -20 C5 -20 6.4 -11 6 -4 C5.6 4 3 10 2 13 H-2 C-3 10 -5.6 4 -6 -4 C-6.4 -11 -5 -20 0 -20 Z" fill="${b}"/>`
    + '<path d="M-3.6 13 L-2.6 18 M3.6 13 L2.6 18" stroke="#5A3A2C" stroke-width=".6"/><path class="burner" d="M0 17 q-1.6 -2 0 -4.6 q1.6 2.6 0 4.6 Z" fill="#FFD34A"/>'
    + '<rect x="-3.2" y="18" width="6.4" height="4.6" rx="1" fill="#8A5A3C"/><circle cx="-1.2" cy="17.4" r="1" fill="#3A2A3A"/><circle cx="1.4" cy="17.2" r="1" fill="#6E3A2A"/></g>');
  const [from, to] = right ? [LEFT - 20, RIGHT + 20] : [RIGHT + 20, LEFT - 20];
  const y = rand(6, 40);
  const at = (x, dy) => `translate(${x - 16}px, ${y + dy - 22}px) scale(${size})`;
  const xs = [0, 0.25, 0.5, 0.75, 1];
  const anim = el.animate(xs.map((t, i) => ({ transform: at(from + (to - from) * t, [10, -4, 5, -9, -2][i]), easing: 'linear' })), { duration: rand(56000, 72000) });
  anim.finished.then(() => el.remove(), () => el.remove());
}

// A cat steps out from behind the box on the low roof, strolls along the edge, sits and
// watches the street for a bit, and strolls back.
function roofCat(container) {
  if (container.querySelector('.roof-cat')) return;
  const el = figure(container, 'roof-cat', '-9 -12 18 13', 18, 13,
    '<g class="rc-walk"><path class="rc-tail" d="M5 -5 Q9 -6 8 -11" fill="none" stroke="#15132B" stroke-width="1.3" stroke-linecap="round"/><path class="rc-a" d="M-3 -4 V0 M3.6 -4 V0" stroke="#15132B" stroke-width="1.2" stroke-linecap="round"/><path class="rc-b" d="M-1.6 -4 V0 M5 -4 V0" stroke="#15132B" stroke-width="1.2" stroke-linecap="round"/><ellipse cx="1" cy="-5" rx="5" ry="2.3" fill="#15132B"/><path d="M-7 -6 a2.3 2.3 0 1 0 4.4 0 l.2 -2.8 l-1.6 1.2 h-1.2 l-1.6 -1.2 Z" fill="#15132B"/></g>'
    + '<g class="rc-sit"><path class="rc-tail2" d="M3 -.8 Q8 0 8.4 -3.6" fill="none" stroke="#15132B" stroke-width="1.3" stroke-linecap="round"/><path d="M-3 0 Q-3 -7 0 -7.6 Q4.6 -6 4 0 Z" fill="#15132B"/><path d="M-3.4 -8 a2.4 2.4 0 1 0 4.6 0 l.3 -3 l-1.7 1.3 h-1.2 l-1.7 -1.3 Z" fill="#15132B"/><circle cx="-2" cy="-7.6" r=".4" fill="#FFE7A8"/><circle cx="-.2" cy="-7.6" r=".4" fill="#FFE7A8"/></g>');
  // The low roof between the towers (js/city.js); the moving city is drawn a touch bigger.
  const roof = document.getElementById('glass').classList.contains('parallax') ? 200 : 194;
  const at = (x, f) => `translate(${x - 9}px, ${roof - 12}px) scaleX(${f})`;
  const go = (a, b, f) => { el.classList.remove('sitting'); return el.animate([{ transform: at(a, f) }, { transform: at(b, f) }], { duration: (Math.abs(b - a) / 9) * 1000, fill: 'forwards', easing: 'cubic-bezier(.3, .1, .7, .9)' }).finished; };
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700 });
    await go(226, 203, 1);
    el.classList.add('sitting');
    await pause(rand(6000, 11000));
    await go(203, 226, -1);
    await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished;
    el.remove();
  })().catch(() => el.remove());
}

/* ---------- Santa's sleigh (Christmas nights) ---------- */

// Facing right, about 100 x 34: the sleigh with Santa and his sack, reins, four reindeer
// (Rudolph in front with his nose) and a trail of glitter.
const REINDEER = (x, nose) => `<g class="rd" style="animation-delay:${(-x / 90).toFixed(2)}s">`
  + `<path class="rd-legs" d="M${x - 4} 20 l-2 5 M${x - 2} 20 l1 5 M${x + 3} 20 l-1 5 M${x + 5} 20 l2 4.5" stroke="#5A3A2C" stroke-width="1.1" stroke-linecap="round"/>`
  + `<ellipse cx="${x}" cy="18" rx="6.5" ry="3.2" fill="#8A5A3C"/>`
  + `<path d="M${x + 4} 17 q3 -3 4 -7" stroke="#8A5A3C" stroke-width="2.6" stroke-linecap="round" fill="none"/>`
  + `<ellipse cx="${x + 9.4}" cy="9.6" rx="2.6" ry="1.9" fill="#8A5A3C"/>`
  + `<path d="M${x + 8} 8 l-1.5 -4 m1 2 l-2 -.5 M${x + 9.5} 8 l1 -4 m-.6 2 l1.8 -.8" stroke="#E0C9A0" stroke-width=".8" stroke-linecap="round" fill="none"/>`
  + (nose ? `<circle class="rudolph" cx="${x + 12}" cy="10" r="1.4" fill="#FF3B4E"/>` : `<circle cx="${x + 12}" cy="10" r=".8" fill="#3A2420"/>`)
  + '</g>';
const SLEIGH = '<g class="sleigh-bob">'
  + '<g class="glitter"><circle cx="2" cy="22" r=".9"/><circle cx="-6" cy="25" r=".7"/><circle cx="-13" cy="21" r=".6"/><circle cx="-20" cy="26" r=".5"/><circle cx="-27" cy="23" r=".45"/></g>'
  + '<path d="M30 21 Q50 20 58 17" stroke="#C9A57A" stroke-width=".6" fill="none"/>'
  + '<path d="M12 12 q-4 -6 4 -7" fill="#7A4A2E"/><ellipse cx="13" cy="13" rx="6" ry="5" fill="#9A6A3E"/>'
  + '<circle cx="21" cy="9" r="4.2" fill="#D63A4A"/><circle cx="23.6" cy="5" r="2.1" fill="#F6D6C2"/>'
  + '<path d="M22 6.2 q1.6 3.8 3.6 0 Z" fill="#F4ECFF"/><path d="M21.4 4 L23.6 0.4 L26 3.8 Z" fill="#D63A4A"/><circle cx="23.6" cy=".6" r=".9" fill="#F4ECFF"/>'
  + '<path d="M6 12 H30 Q34 12 33 17 Q31 21 24 21 H10 Q6 21 6 16 Z" fill="#B32E3B"/>'
  + '<path d="M6 13.6 H31.6" stroke="#F2C14E" stroke-width=".9"/>'
  + '<path d="M5 24 H28 Q34 24 35 20" stroke="#F2C14E" stroke-width="1.1" fill="none" stroke-linecap="round"/>'
  + '<path d="M10 21 V24 M24 21 V24" stroke="#F2C14E" stroke-width=".9"/>'
  + REINDEER(44, false) + REINDEER(60, false) + REINDEER(76, false) + REINDEER(92, true)
  + '</g>';

const sleighTime = () => christmas() && ['dusk', 'midnight'].includes(stage.dataset.sky)
  && weather() !== 'storm' && stage.dataset.room !== 'theater';

// Across the sky from low on the left to high on the right, past the moon, with sleigh bells.
function sleigh(container) {
  const el = figure(container, 'sleigh', '-30 -2 130 32', 175, 43, SLEIGH);
  const at = (x, y, tilt) => `translate(${x - 88}px, ${y - 22}px) rotate(${tilt}deg)`;
  const anim = el.animate([
    { transform: at(LEFT - 120, 120, -10) },
    { transform: at(200, 70, -8), offset: 0.4 },
    { transform: at(410, 46, -5), offset: 0.7 },
    { transform: at(RIGHT + 120, 16, -6) },
  ], { duration: 15000, easing: 'linear' });
  anim.finished.then(() => el.remove(), () => el.remove());
  sfx.bells(9);
  setTimeout(() => sfx.bells(6), 5200);
  // The room notices (js/life-people.js listens).
  stage.dispatchEvent(new CustomEvent('sleigh'));
}

/* ---------- running it ---------- */

let timers = [];
function every(fn, gap, first = gap) {
  const t = { id: 0 };
  const next = (wait) => { t.id = setTimeout(() => { if (!document.hidden) fn(); next(gap()); }, wait); };
  next(first());
  timers.push(t);
}

function start() {
  timers.forEach((t) => clearTimeout(t.id));
  timers = [];
  const street = document.getElementById('passersby');
  const road = document.getElementById('road-life');
  const sky = document.getElementById('birds');
  for (const box of [street, road, sky]) box?.replaceChildren();
  if (!street || !road || !sky) return;
  if (!lively()) {
    // Still: a few people standing on the pavement.
    standAt(street, 70, { coat: '#C8728E', umbrella: '#6FE3F2' });
    standAt(street, 168, { coat: '#5E86B8', umbrella: '#FFD34A', bag: true }, -1);
    standAt(street, 300, { coat: '#D9A95E', umbrella: '#F28DB2', dog: true });
    standAt(street, 470, { coat: '#9A78C8', umbrella: '#F4ECFF' }, -1);
    return;
  }
  // A few people already about, then a steady trickle.
  if (cityShown()) {
    for (let i = 0; i < Math.round(3 * busyness()); i++) {
      walker(street);
      street.lastElementChild?.getAnimations().forEach((a) => { a.currentTime = rand(0.1, 0.9) * a.effect.getComputedTiming().duration; });
    }
  }
  every(() => cityShown() && walker(street), () => rand(2500, 6500) / Math.max(0.2, busyness()));
  every(() => cityShown() && weather() !== 'snow' && roadTraffic(road), () => rand(14000, 30000) / Math.max(0.3, busyness()));
  every(() => weather() !== 'storm' && (weather() !== 'rain' || Math.random() < 0.35) && stage.dataset.room !== 'theater' && birds(sky),
    () => rand(18000, 40000));
  // By day in calm weather, a hot-air balloon drifts over; in the city a cat walks the low roof.
  every(() => ['sunrise', 'golden'].includes(stage.dataset.sky) && weather() === 'clear' && stage.dataset.room !== 'theater' && balloon(sky),
    () => rand(110000, 200000), () => rand(9000, 30000));
  every(() => cityShown() && weather() !== 'storm' && roofCat(street), () => rand(70000, 150000), () => rand(18000, 45000));
  // Santa's sleigh on Christmas nights: every few minutes (more often on Christmas Eve).
  every(() => sleighTime() && sleigh(sky), () => (stage.dataset.xmas === 'eve' ? rand(60000, 110000) : rand(170000, 320000)), () => rand(25000, 55000));
}

export function initOutside(theStage) {
  stage = theStage;
  let was = '';
  const check = () => {
    const now = `${stage.dataset.room}|${stage.dataset.lively}|${stage.dataset.weather}|${stage.dataset.sky}|${stage.dataset.holiday}`;
    if (now !== was) { was = now; start(); }
  };
  new MutationObserver(check).observe(stage, { attributes: true, attributeFilter: ['data-room', 'data-lively', 'data-weather', 'data-sky', 'data-holiday'] });
  check();
}

/** For testing: outsideNow('walker' | 'traffic' | 'birds'). */
export function outsideNow(kind) {
  if (kind === 'walker') walker(document.getElementById('passersby'));
  if (kind === 'traffic') roadTraffic(document.getElementById('road-life'));
  if (kind === 'birds') birds(document.getElementById('birds'));
  if (kind === 'balloon') balloon(document.getElementById('birds'));
  if (kind === 'roofcat') roofCat(document.getElementById('passersby'));
  if (kind === 'gust') walker(document.getElementById('passersby'), true);
  if (kind === 'sleigh') sleigh(document.getElementById('birds'));
}

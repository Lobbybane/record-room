import { loadLibrary, saveCrate, parseYouTubeId } from './records.js';
import { findCover, youtubeThumb, guessFromVideo, fetchVideoInfo, isThumbnail } from './covers.js';
import { createPlayer, loadYouTubeApi } from './player.js';
import { initDecor, OPTIONS } from './decor.js';
import { initKeys, keysPage } from './keys.js';
import { menuPage, renderMenu } from './cafemenu.js';
import { youPage, youLook } from './you.js';
import { sfx, setSoundEnabled, initThunder, setAmbience } from './sounds.js';
import { confirmDialog, actionSheet } from './ui.js';
import { sleepPage, initSleepTimer, onSleepChange, sleepLeftText, setSleepTimer } from './sleep.js';
import { initPets, initLamp, initCityLife, initFishTank, buildWeather } from './life.js';
import { buildCity as drawCity, relightCity } from './city.js';
import { initWeather } from './weather.js';
import { initStudyTimer } from './study.js';
import { lookPages } from './looks.js';
import { drawPeople } from './people.js';
import { initPeopleLife, peopleRedrawn } from './life-people.js';
import { initCafe, cafeRedrawn } from './cafe.js';
import { initOutside } from './outside.js';
import { drawAudience, initTheater } from './theater.js';
import { initParallax, setParallax } from './parallax.js';
import { updateAwake } from './awake.js';
import { initXmas } from './xmas.js';
import { STATIONS, CHRISTMAS, stationFor, nextStation, stationsPage, showingFor, nextShowing, allShowings, showingsPage } from './radio.js';

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

/* ---------------- fit the 1280 x 820 stage to the window ---------------- */

// The whole room is always visible; any spare screen space is filled by the
// wall and floor. CSS gets the screen's edges in stage pixels (--fx, --fy, --fw, --fh).
// While the Decorate panel is open, the room fits into the space beside or above it.
// On a phone held upright, the room sits at the top with a big TV below it.
const viewport = stage.parentElement;
const decorPanel = $('#decor-panel');
const spacer = $('#scroll-spacer');

// The window view (tap the window): the camera zooms in until the glass fills the room's
// space, and the TV glides to a corner so YouTube's player stays on screen (it must always be
// visible). A fit is worked out as numbers first ({ layout, scale, cx, cy, cover, tv }), so the
// zoom can animate between two of them.
const GLASS = { x: 344, y: 52, w: 592, h: 354 };
const useZoom = CSS.supports('zoom', '0.5');
const tvSet = $('.tv-set');
let windowView = false;
let zoomAnim = 0;
let camera = null; // where the camera is mid-zoom, so a second tap turns it round smoothly

function windowAllowed() {
  return stage.dataset.room !== 'theater' && !decorPanel.open;
}

// The TV body, or the movie theater's screen.
function screenBox() {
  if (stage.dataset.room === 'theater') {
    return stage.dataset.seat === 'front' ? { x: 210, y: 40, w: 860, h: 484, screenH: 484 } : { x: 290, y: 92, w: 700, h: 394, screenH: 394 };
  }
  return { x: 14, y: 192, w: 316, h: 254, screenH: 200 };
}

// The screen's edges in stage pixels for a placement (2px of slack: the train rocks).
function coverFor(scale, cx, cy, width, height) {
  return { fx: 640 - cx / scale - 2, fy: 410 - cy / scale - 2, fw: width / scale + 4, fh: height / scale + 4 };
}

function computeFit(view) {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  if (!width || !height) return null;
  const box = screenBox();

  if (width <= 600 && height >= width * 1.3) {
    // Phone held upright: the room on top, a big TV below it, the page scrolls if needed.
    const base = Number((width / 1280).toFixed(4));
    const top = 48; // room for the Decorate button
    // Enlarge the TV (or the theater screen) so YouTube's player is at least 200px tall, and
    // centre it under the room. tv is its screen rectangle: left, top and screen px per stage px.
    const k = Math.max((width - 24) / box.w, 206 / box.screenH);
    const tv = { x: (width - box.w * k) / 2, y: top + 820 * base - 6, k };
    const contentBottom = tv.y + box.h * k + 20;
    const fullHeight = Math.max(height, contentBottom);
    // The window view fills the room's space at the top with the glass, edge to edge.
    const scale = view ? Number((width / GLASS.w).toFixed(4)) : base;
    const cx = width / 2;
    const cy = view ? top + (410 - GLASS.y) * scale : top + 410 * base;
    return { layout: 'phone', view, scale, cx, cy, tv, box, cover: coverFor(scale, cx, cy, width, fullHeight), contentBottom, fullHeight, height };
  }

  let roomWidth = width;
  let roomHeight = height;
  if (decorPanel.open) {
    const panel = decorPanel.getBoundingClientRect();
    // A bottom sheet on phones, a floating sheet on the right elsewhere.
    if (panel.left < 2) roomHeight = Math.max(120, panel.top);
    else roomWidth = Math.max(200, panel.left - 8);
  }
  if (!view) {
    const scale = Number(Math.min(roomWidth / 1280, roomHeight / 820).toFixed(4));
    const cx = roomWidth / 2;
    const cy = roomHeight / 2;
    // The TV where it stands on the wall (used as the start of the zoom).
    const tv = { x: cx + (box.x - 640) * scale, y: cy + (box.y - 410) * scale, k: scale };
    return { layout: 'wide', view, scale, cx, cy, tv, box, cover: coverFor(scale, cx, cy, width, height) };
  }
  // On a computer the glass covers the whole screen (a little is cropped off one way); on a
  // phone or tablet the whole glass fits, framed by the window (less to draw close up, which
  // phones need). The TV sits in the bottom-left corner with its picture at least 206px tall.
  const fill = matchMedia('(pointer: fine)').matches ? Math.max : Math.min;
  const scale = Number(fill(roomWidth / GLASS.w, roomHeight / GLASS.h).toFixed(4));
  const cx = roomWidth / 2;
  const cy = roomHeight / 2 + (410 - (GLASS.y + GLASS.h / 2)) * scale;
  const k = Math.max(206, Math.min(250, roomHeight * 0.27)) / box.screenH;
  const margin = Math.max(12, Math.min(24, roomWidth * 0.02));
  const tv = { x: margin, y: roomHeight - margin - box.h * k, k };
  return { layout: 'wide', view, scale, cx, cy, tv, box, cover: coverFor(scale, cx, cy, width, height) };
}

const px = (n) => `${n.toFixed(1)}px`;

// The TV's transform inside the stage that puts it at screen rectangle tv, for a camera.
function tvTransform(tv, box, scale, cx, cy) {
  const k = tv.k / scale;
  const x = 640 + (tv.x - cx) / scale - box.x * k;
  const y = 410 + (tv.y - cy) / scale - box.y * k;
  return `translate(${px(x)}, ${px(y)}) scale(${k.toFixed(4)})`;
}

function applyFit(fit, cover = fit.cover) {
  stage.dataset.layout = fit.layout;
  stage.dataset.view = fit.view ? 'window' : 'room';
  stage.style.setProperty('--s', fit.scale);
  stage.style.setProperty('--cx', px(fit.cx));
  stage.style.setProperty('--cy', px(fit.cy));
  stage.style.setProperty('--fx', px(cover.fx));
  stage.style.setProperty('--fy', px(cover.fy));
  stage.style.setProperty('--fw', px(cover.fw));
  stage.style.setProperty('--fh', px(cover.fh));
  // The buttons in the corner keep the size they have in the room.
  const base = fit.layout === 'phone' ? viewport.clientWidth / 1280 : fit.scale;
  stage.style.setProperty('--ctl', fit.view ? (roomScale / fit.scale).toFixed(4) : 1);
  if (!fit.view) roomScale = base;
  if (fit.layout === 'phone' || fit.view) stage.style.setProperty('--tv-t', tvTransform(fit.tv, fit.box, fit.scale, fit.cx, fit.cy));
  if (fit.layout === 'phone') {
    viewport.classList.toggle('scrolls', fit.contentBottom > fit.height);
    spacer.style.height = px(fit.fullHeight);
  } else {
    viewport.classList.remove('scrolls');
    spacer.style.height = '0px';
  }
}
let roomScale = 1;

function stopZoom() {
  if (!zoomAnim) return;
  zoomAnim.forEach((a) => a.cancel());
  zoomAnim = 0;
  stage.classList.remove('zooming');
}

function fitStage() {
  if (windowView && !windowAllowed()) setWindowButton(windowView = false);
  stopZoom();
  const fit = computeFit(windowView);
  if (fit) applyFit(fit);
}

// Zoom smoothly between the room and the window view. While the camera moves, the stage
// stays laid out as the room and is magnified with a transform (laying it out close up
// would draw the whole room at 2-3 times the size: far too much memory on a phone); the TV
// glides between its two spots. Both run as animations the browser plays on the graphics
// chip (sampled keyframes of one camera path). At the end the close-up is laid out for real,
// sharp, with the room behind hidden (CSS: .stage[data-view="window"]).
function zoomTo(view) {
  if (view && !windowAllowed()) return;
  if (view === windowView && !zoomAnim) return;
  // Turning round mid-zoom starts from wherever the camera is now.
  const from = zoomAnim && camera ? camera(zoomAnim[0].currentTime) : computeFit(windowView);
  stopZoom();
  windowView = view;
  setWindowButton(view);
  const to = computeFit(view);
  if (!to) return;
  if (!from || reduceMotion || from.layout !== to.layout) { applyFit(to); return; }
  const room = computeFit(false);
  applyFit(room);
  stage.classList.add('zooming');
  const anchorX = viewport.clientWidth / 2;
  const anchorY = viewport.clientHeight / 2;
  // The stage point under the anchor, for each fit (the camera's focus).
  const focus = (f) => ({ x: 640 + (anchorX - f.cx) / f.scale, y: 410 + (anchorY - f.cy) / f.scale });
  const fa = focus(from);
  const fb = focus(to);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const duration = Math.round(950 * (from.view === to.view ? 0.6 : 1));
  // The camera at a time: the scale changes evenly in ratio, the focus slides across.
  const at = (ms) => {
    const e = ease(Math.max(0, Math.min(1, ms / duration)));
    const scale = from.scale * (to.scale / from.scale) ** e;
    const cx = anchorX + (640 - (fa.x + (fb.x - fa.x) * e)) * scale;
    const cy = anchorY + (410 - (fa.y + (fb.y - fa.y) * e)) * scale;
    const tv = { x: from.tv.x + (to.tv.x - from.tv.x) * e, y: from.tv.y + (to.tv.y - from.tv.y) * e, k: from.tv.k + (to.tv.k - from.tv.k) * e };
    return { layout: to.layout, view: true, scale, cx, cy, tv, box: to.box };
  };
  camera = at;
  const stageFrames = [];
  const tvFrames = [];
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const c = at((i / steps) * duration);
    const r = c.scale / room.scale;
    const tx = c.cx - room.cx;
    const ty = c.cy - room.cy;
    stageFrames.push({ transform: useZoom
      ? `translate(-50%, -50%) translate(${px(tx / room.scale)}, ${px(ty / room.scale)}) scale(${r.toFixed(5)})`
      : `translate(-50%, -50%) translate(${px(tx)}, ${px(ty)}) scale(${(r * room.scale).toFixed(5)})` });
    tvFrames.push({ transform: tvTransform(c.tv, to.box, c.scale, c.cx, c.cy) });
  }
  const timing = { duration, easing: 'linear', fill: 'both' };
  zoomAnim = [stage.animate(stageFrames, timing), tvSet.animate(tvFrames, timing)];
  const mine = zoomAnim;
  mine[0].finished.then(() => {
    if (zoomAnim !== mine) return;
    // Settle on the real fit first, then drop the animations (same frame: no jump).
    applyFit(to);
    stopZoom();
  }, () => {});
}

function setWindowButton(view) {
  $('#window-back').hidden = !view;
}
$('#window-back').addEventListener('click', () => zoomTo(false));

// Tap the glass to look out; tap it again (or Back, or Esc) to come back in.
stage.addEventListener('click', (event) => {
  if (event.target.closest('button, a, input, select, dialog, .tv-set, .pet, .room-controls, [role="button"]')) return;
  const scale = parseFloat(stage.style.getPropertyValue('--s')) || 1;
  const cx = parseFloat(stage.style.getPropertyValue('--cx'));
  const cy = parseFloat(stage.style.getPropertyValue('--cy'));
  const box = viewport.getBoundingClientRect();
  const x = 640 + (event.clientX - box.left + viewport.scrollLeft - cx) / scale;
  const y = 410 + (event.clientY - box.top + viewport.scrollTop - cy) / scale;
  if (x < GLASS.x || x > GLASS.x + GLASS.w || y < GLASS.y || y > GLASS.y + GLASS.h) return;
  zoomTo(!windowView);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && windowView && !decorPanel.open && !document.querySelector('dialog[open]')) zoomTo(false);
});
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(fitStage);
  observer.observe(viewport);
  observer.observe(decorPanel);
}
window.addEventListener('resize', fitStage);
decorPanel.addEventListener('close', fitStage);
fitStage();
window.roomFitted?.(); // the room fits the screen now: lift the loading screen (index.html)

/* ---------------- the city outside ---------------- */

function seeded(seed) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

// The city outside is drawn by js/city.js; it is redrawn when the time of day changes.
function buildCity(sky, { fade = 0 } = {}) {
  // A blend keeps the buildings and switches windows on or off one by one.
  if (fade && $('#buildings .city-svg')) relightCity($('#buildings'), sky, fade);
  else drawCity($('#buildings'), sky);
}

function buildStars() {
  const stars = [[30, 20, 2], [96, 44, 1.6], [150, 14, 2.2], [210, 58, 1.6], [262, 24, 2], [320, 50, 1.6], [460, 90, 2], [488, 20, 1.6], [60, 86, 1.4], [300, 96, 1.4],
    [-16, 6, 1.6], [70, -18, 1.8], [190, -22, 1.4], [350, -14, 2], [440, -24, 1.6], [530, 10, 1.8], [548, 60, 1.4], [522, -18, 1.4]];
  $('#stars').replaceChildren(...stars.map(([x, y, d], i) => {
    const star = document.createElement('div');
    star.className = 'star';
    Object.assign(star.style, { left: `${x}px`, top: `${y}px`, width: `${d}px`, height: `${d}px`, opacity: i % 2 ? 0.55 : 0.8 });
    return star;
  }));
}

function buildLights() {
  const dots = [];
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const dot = document.createElement('div');
    dot.className = 'fairy';
    Object.assign(dot.style, {
      left: `${Math.round(322 + t * 616 - 4)}px`,
      top: `${Math.round(34 + 124 * t * (1 - t) - 1)}px`,
      animationDelay: `${(-i * 0.73).toFixed(2)}s`,
    });
    dots.push(dot);
  }
  $('#lights').replaceChildren(...dots);
}

/* ---------------- decorating and little details ---------------- */

let drawnPeople = '';
let fittedFor = '';
let drawnAudience = '';
// Christmas in every room: the tree, presents by the day, Eve and morning (js/xmas.js).
const xmas = initXmas(stage);
const decor = initDecor(stage, {
  onSky: buildCity,
  custom: { ...lookPages(() => decor), keys: keysPage, menu: menuPage, you: youPage(() => decor), sleep: sleepPage, stations: stationsPage(() => decor), showings: showingsPage(() => decor) },
  onApply: (d) => {
    setSoundEnabled(d.sound === 'on');
    xmas.update({ preview: d.holiday !== 'auto' });
    setParallax(d.parallax === 'on', { fromTap: Boolean(window.event && window.event.isTrusted) });
    updateAwake({ mode: d.awake });
    // Room sounds: the sliders, plus the room's own sounds when "Match the room" is on.
    const match = d.mixMatch === 'on';
    const wet = ['rain', 'storm'].includes(d.weather);
    setAmbience({
      rain: Math.max(d.mixRain, match && wet ? (d.weather === 'storm' ? 55 : 40) : 0) / 100,
      // A lit fireplace always crackles softly.
      fire: Math.max(d.mixFire, d.fire === 'on' && ['cabin', 'treehouse'].includes(d.room) ? (match ? 40 : 22) : 0) / 100,
      cafe: Math.max(d.mixCafe, match && d.room === 'cafe' ? 35 : 0) / 100,
      purr: d.mixPurr / 100,
    });
    // After this file has finished setting up (the radio code is further down).
    queueMicrotask(() => musicSettingsChanged(d));
    // The phone layout depends on the room (the theater's screen is bigger).
    if (`${d.room}|${d.seat}` !== fittedFor) {
      fittedFor = `${d.room}|${d.seat}`;
      queueMicrotask(fitStage);
    }
    // The movie theater's audience depends on the crowd and where you sit.
    if (d.room === 'theater' && `${d.crowd}|${d.seat}` !== drawnAudience) {
      drawnAudience = `${d.crowd}|${d.seat}`;
      drawAudience($('#theater-audience'), { crowd: d.crowd, seat: d.seat });
    }
    // Redraw the room's group when the room, the crowd or the season changes.
    const you = youLook(d);
    const peopleKey = `${d.room}|${d.crowd}|${stage.dataset.season}|${JSON.stringify(you)}`;
    if (peopleKey !== drawnPeople) {
      drawnPeople = peopleKey;
      const drawn = { room: d.room, ...drawPeople($('#people'), { room: d.room, crowd: d.crowd, season: stage.dataset.season, you }) };
      peopleRedrawn(drawn);
      cafeRedrawn(drawn);
    }
  },
});
// The study timer: the room's studier reads while you focus and has tea on breaks (CSS, data-study).
initStudyTimer(stage);
initThunder(stage);
initParallax(stage);
initPeopleLife(stage);
initCafe(stage);
initOutside(stage);
initTheater(stage);
// Candles and the fireplace: click to light or blow out.
for (const [id, name, label] of [['candles', 'candles', 'candles'], ['fireplace', 'fire', 'fire']]) {
  const button = $(`#${id}`);
  const sync = () => {
    const lit = decor.get(name) === 'on';
    button.setAttribute('aria-pressed', String(lit));
    button.setAttribute('aria-label', lit ? `Put out the ${label}` : `Light the ${label}`);
  };
  button.addEventListener('click', () => {
    const lit = decor.get(name) === 'on';
    if (lit) sfx.puff(); else sfx.strike();
    decor.set(name, lit ? 'off' : 'on');
    sync();
  });
  sync();
  new MutationObserver(sync).observe(stage, { attributes: true, attributeFilter: [`data-${name}`] });
}
setParallax(decor.get('parallax') === 'on');
initWeather(stage);
initPets(stage);
initLamp(decor);
initCityLife();
initFishTank();
buildWeather();

/* ---------------- records ---------------- */

let crate = loadLibrary();
let crateIndex = 0;   // which crate record is showing in the flip-through
let current = null;   // the record on the turntable: { from: 'crate', index }
let phase = 'idle';   // idle | moving | loading | playing | paused | ended | error | returning
let busy = false;

// Records come out of the crate on the floor and go back into it.
const CRATE_SPOT = { x: 818, y: 690 };
const recordOf = (ref) => (ref ? crate[ref.index] : null);
const originOf = () => CRATE_SPOT;
const isCurrent = (from, index) => current !== null && current.from === from && current.index === index;

/* ---------------- record animation ---------------- */

const vinylWrap = $('#vinyl');
const vinyl = vinylWrap.querySelector('.vinyl');
const PLATTER = { x: 1030, y: 500 };
const LANDED = 'scale(1.5, 0.37)';

function animate(frames, duration, easing) {
  return vinylWrap.animate(frames, { duration: reduceMotion ? 1 : duration, easing, fill: 'forwards' }).finished;
}

function pathTo(ref) {
  const { x, y } = originOf(ref);
  const dx = PLATTER.x - (x + 50);
  const dy = PLATTER.y - (y + 50);
  const mid = `translate(${Math.round(dx / 2)}px, ${Math.round(Math.min(dy / 2, -62) - 110)}px) scale(1.15, 0.85)`;
  return { end: `translate(${dx}px, ${dy}px) ${LANDED}`, mid };
}

async function moveToPlatter(ref) {
  const { x, y } = originOf(ref);
  const { end, mid } = pathTo(ref);
  vinylWrap.getAnimations().forEach((a) => a.cancel());
  vinylWrap.style.left = `${x + 2}px`;
  vinylWrap.style.top = `${y + 2}px`;
  vinylWrap.style.zIndex = '4';
  vinylWrap.hidden = false;

  // Slide out of the sleeve, then arc across the room and settle onto the platter.
  sfx.swoosh();
  await animate([{ transform: 'translate(0px, 0px)' }, { transform: 'translate(0px, -62px)' }], 650, 'ease-out');
  vinylWrap.style.zIndex = '30';
  await animate([
    { transform: 'translate(0px, -62px) scale(1, 1)' },
    { transform: mid, offset: 0.5 },
    { transform: end },
  ], 1400, 'cubic-bezier(.45, 0, .2, 1)');
}

async function moveToSleeve(ref) {
  const { end, mid } = pathTo(ref);
  sfx.swoosh();
  await animate([
    { transform: end },
    { transform: mid, offset: 0.5 },
    { transform: 'translate(0px, -62px) scale(1, 1)' },
  ], 1200, 'cubic-bezier(.45, 0, .2, 1)');
  vinylWrap.style.zIndex = '4';
  await animate([{ transform: 'translate(0px, -62px)' }, { transform: 'translate(0px, 0px)' }], 500, 'ease-in');
  vinylWrap.getAnimations().forEach((a) => a.cancel());
  vinylWrap.hidden = true;
}

// The platter has some weight: the record spins up over a second and winds down over a
// second and a half (its playback rate eases), instead of starting and stopping dead.
let spin = null;
let spinRamp = 0;
function spinTo(rate) {
  if (reduceMotion || (!spin && !rate)) return;
  spin ??= vinyl.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1800, iterations: Infinity });
  cancelAnimationFrame(spinRamp);
  const from = spin.playState === 'paused' ? 0 : spin.playbackRate;
  if (from === rate) return;
  if (!from) { spin.playbackRate = 0.01; spin.play(); }
  const length = rate ? 1000 : 1500;
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - t0) / length));
    spin.playbackRate = Math.max(0.01, from + (rate - from) * (1 - (1 - t) ** 2));
    if (t < 1) spinRamp = requestAnimationFrame(step);
    else if (!rate) spin.pause();
  };
  spinRamp = requestAnimationFrame(step);
}

function setDeck({ spinning = false, paused = false, needle = false } = {}) {
  spinTo(spinning && !paused ? 1 : 0);
  stage.classList.toggle('platter-on', spinning && !paused);
  stage.classList.toggle('needle-down', needle);
}

/* ---------------- playback ---------------- */

const ERRORS = {
  2: 'That link has a bad video id.',
  5: 'YouTube could not play this one here.',
  100: 'That video was removed or made private.',
  101: 'The uploader turned off playing it on other sites. Try another upload.',
  150: 'The uploader turned off playing it on other sites. Try another upload.',
};

const player = createPlayer('yt-player', {
  onState(state) {
    if (current === null) {
      radioState(state);
      return;
    }
    // Ignore the radio winding down while the record is still on its way.
    if (phase === 'returning' || phase === 'moving') return;
    if (state === 1) {
      asleep = false;
      if (phase !== 'playing') upgradeCover(current);
      // A new record starts (not one coming back from a pause): the room cheers and dances.
      if (!['playing', 'paused'].includes(phase)) stage.dispatchEvent(new CustomEvent('recordstart'));
      phase = 'playing';
      setDeck({ spinning: true, needle: true });
      $('#tv-idle').hidden = true;
    } else if (state === 2) {
      phase = 'paused';
      setDeck({ spinning: true, paused: true, needle: false });
    } else if (state === 0) {
      phase = 'ended';
      setDeck({ needle: false });
      // The side is over: the record goes back by itself and the radio returns.
      const ref = current;
      setTimeout(() => { if (current === ref && phase === 'ended' && !busy) putBack({ advance: true }); }, 3000);
    }
    updateCard();
  },
  onError(code) {
    if (current === null) {
      radioError();
      return;
    }
    if (phase === 'moving' || phase === 'returning') return;
    phase = 'error';
    errorText = ERRORS[code] || 'Something went wrong playing this one.';
    setDeck();
    showTv('Can’t play this one', errorText);
    updateCard();
  },
});
let errorText = '';

// A record that still shows a video thumbnail gets another try at a real cover once it
// plays, using the title and channel the YouTube player reports.
const triedCovers = new Set();
async function upgradeCover(ref) {
  const record = recordOf(ref);
  if (!record || !isThumbnail(record.cover) || triedCovers.has(record.id)) return;
  triedCovers.add(record.id);
  const info = player.videoData();
  if (!info) return;
  const guess = guessFromVideo(info.title, info.channel);
  const known = record.artist !== 'Unknown artist' && record.title !== 'Untitled record';
  const cover = (known && await findCover(record.artist, record.title)) || await findCover(guess.artist, guess.title);
  if (!cover || recordOf(ref) !== record) return;
  record.cover = cover;
  if (!known) Object.assign(record, { artist: guess.artist || record.artist, title: guess.title || record.title });
  saveCrate(crate);
  renderCrate();
  updateCard();
  $('#vinyl-label').style.backgroundImage = `url(${JSON.stringify(cover)})`;
}

function showTv(title, sub) {
  $('#tv-title').textContent = title;
  $('#tv-sub').textContent = sub;
  $('#tv-idle').hidden = false;
}

async function playRecord(ref) {
  busy = true;
  current = ref;
  phase = 'moving';
  const record = recordOf(ref);
  // The radio fades out while the record flies over.
  const radioFade = radioPhase === 'playing' ? player.fade(0, 900) : Promise.resolve();
  radioPhase = 'off';
  updateTvTag();
  $('#vinyl-label').style.backgroundImage = `url(${JSON.stringify(record.cover || youtubeThumb(record.id))})`;
  renderCrate();
  updateCard();

  await moveToPlatter(ref);
  await radioFade;
  player.stop();
  phase = 'loading';
  setDeck({ needle: true });
  sfx.crackle();
  showTv('Tuning in…', record.title);
  updateCard();
  await wait(700);

  try {
    player.unMute();
    player.setVolume(0);
    await player.load(record.id);
    player.fade(vol(), 500);
  } catch {
    phase = 'error';
    errorText = 'Could not reach YouTube. Check your connection or ad blocker.';
    setDeck();
    showTv('No signal', errorText);
  }
  busy = false;
  updateCard();
  // Moved to the café while the record was on its way: it goes straight back.
  if (!recordsHere()) putBack();
}

// advance: play the next queued record (when a record ends or is skipped).
// Putting a record back by hand clears the queue.
async function putBack({ advance = false } = {}) {
  if (current === null) return;
  if (!advance) queue = [];
  busy = true;
  phase = 'returning';
  updateCard();
  await player.fade(0, 500);
  player.stop();
  setDeck();
  if (advance && queue.length) showTv('Up next…', queue[0].title);
  else if (radioOn) showTv('Tuning in…', station.name);
  else showRadioOff();
  await wait(600);
  await moveToSleeve(current);
  current = null;
  phase = 'idle';
  busy = false;
  renderCrate();
  updateCard();
  if (advance && await playNextInQueue()) return;
  if (radioOn) tuneRadio();
}

/* ---------------- the queue ---------------- */

// Records waiting to play after the current one. Kept as the record objects themselves,
// so moving or removing records can't make the queue point at the wrong one.
let queue = [];

function refOfRecord(record) {
  const inCrate = crate.indexOf(record);
  return inCrate >= 0 ? { from: 'crate', index: inCrate } : null;
}

async function playNextInQueue() {
  while (queue.length) {
    const ref = refOfRecord(queue.shift());
    if (ref) {
      await playRecord(ref);
      return true;
    }
  }
  updateCard();
  return false;
}

// While a record plays, picking another asks whether to play it now or queue it.
async function chooseHowToPlay(ref) {
  const record = recordOf(ref);
  const choice = await actionSheet({
    title: record.title,
    message: record.artist,
    actions: [
      { label: 'Play Now', value: 'now' },
      { label: 'Play Next', value: 'next' },
      { label: 'Play Later', value: 'later' },
    ],
  });
  if (!choice || busy) return;
  if (choice === 'now') {
    if (current !== null) await putBack();
    const now = refOfRecord(record);
    if (now) await playRecord(now);
    return;
  }
  queue = queue.filter((r) => r !== record);
  if (choice === 'next') queue.unshift(record);
  else queue.push(record);
  sfx.click();
  updateCard();
}

/* ---------------- sleep timer ---------------- */

let asleep = false; // the timer ran out: the listener dozes until music plays again

initSleepTimer({
  async onEnd() {
    queue = [];
    const playing = current !== null ? phase === 'playing' : radioPhase === 'playing';
    if (playing) {
      await player.fade(0, reduceMotion ? 3000 : 30000);
      player.pause();
      player.setVolume(vol());
    }
    asleep = true;
    decor.set('lamp', 'off');
    updateCard();
  },
});
onSleepChange(() => {
  updateCard();
  decor.refresh();
});

/* ---------------- volume knob ---------------- */

let volumeTimer = 0;
// The little volume bar on the TV.
function showVolume(level, text = `${level}%`) {
  const bar = $('#tv-vol');
  bar.style.setProperty('--v', `${level}%`);
  bar.querySelector('span').textContent = text;
  bar.classList.add('show');
  clearTimeout(volumeTimer);
  volumeTimer = setTimeout(() => bar.classList.remove('show'), 1500);
}
$('#tv-volume').addEventListener('click', () => {
  sfx.click();
  const next = VOLUME_STEPS.find((step) => step < vol() - 2) ?? VOLUME_STEPS[0];
  decor.set('volume', next);
  showVolume(next);
});

/* ---------------- the radio ---------------- */

// Whenever no record is on, the TV plays a live lofi stream (js/radio.js).
// It starts muted, because browsers only allow sound after a tap; the first tap
// anywhere turns the sound up.

const VOLUME_STEPS = [100, 70, 40, 15];
const vol = () => decor.get('volume');
let lastVolume = null;
let station = STATIONS[0];
let radioOn = null;          // the "Lofi radio" setting; null until the settings first arrive
let theater = false;         // in the movie theater the screen plays "Now showing" instead
let radioPhase = 'off';      // off | tuning | playing | paused | error
let soundOn = false;         // true once a tap has let the radio play out loud
let radioFailures = 0;
let settingKey = null;     // the station chosen in Decorate (a broken one may be skipped)
// The Christmas café: while the café's Christmas decorations are up, the TV plays the
// Christmas station, until the station knob is turned (then it follows the knob as usual).
let xmasOn = false;
let xmasFollow = false;
let lastStationSetting = null;
let stallTimer = 0;

function musicSettingsChanged(d) {
  if (d.volume !== lastVolume) {
    lastVolume = d.volume;
    if (soundOn || current !== null) player.setVolume(d.volume);
    const knob = $('#tv-volume');
    knob.style.setProperty('--turn', `${Math.round((d.volume / 100) * 240 - 120)}deg`);
    knob.setAttribute('aria-label', `Volume ${d.volume}%: turn down`);
    knob.title = `Volume ${d.volume}%`;
  }
  // The café has no records: a record that's on goes back and the radio returns.
  if (current !== null && !busy && !recordsHere(d.room)) putBack();
  // In the movie theater the screen plays the "Now showing" list (always on).
  theater = d.room === 'theater';
  const xmas = d.room === 'cafe' && (stage.dataset.holiday || '').split(' ').includes('winter');
  if (xmas && !xmasOn) xmasFollow = true;                       // the decorations just went up
  else if (!xmas) xmasFollow = false;
  else if (d.station !== lastStationSetting) xmasFollow = false; // a station was picked
  xmasOn = xmas;
  lastStationSetting = d.station;
  const nextOn = theater || d.radio === 'on';
  const next = theater ? showingFor(d.showing) : xmasFollow ? CHRISTMAS : stationFor(d.station);
  const wanted = theater ? `theater:${next.key}` : `${xmasFollow ? 'xmas' : d.station}:${next.key}`; // "auto" can change station as the day goes on
  const first = radioOn === null;
  if (!first && nextOn === radioOn && wanted === settingKey) return;
  const retune = nextOn && (wanted !== settingKey || !radioOn);
  radioOn = nextOn;
  settingKey = wanted;
  station = next;
  updateKnob();
  if (current !== null) { updateCard(); return; } // a record is on; the radio waits
  if (!radioOn) stopRadio();
  else if (retune || first) {
    radioFailures = 0;
    tuneRadio({ flash: !first });
  }
}

// Auto station: check the clock each minute.
setInterval(() => {
  if (decor.get('station') === 'auto') musicSettingsChanged(decor.snapshot());
}, 60_000);

// Rooms with a record player and a crate (the café has neither).
function recordsHere(room = decor.get('room')) {
  return room !== 'cafe';
}

function showRadioOff() {
  showTv('Radio’s off', recordsHere() ? 'Turn the knob, or pick a record' : 'Turn the knob to switch it on');
}

async function tuneRadio({ flash = false } = {}) {
  if (current !== null || !radioOn) return;
  radioPhase = 'tuning';
  if (flash) staticFlash();
  showTv('Tuning in…', station.name);
  updateCard();
  updateTvTag();
  const tuning = station;
  try {
    if (soundOn) {
      player.unMute();
      player.setVolume(0);
    }
    await player.load(station.id, { muted: !soundOn });
    if (soundOn) player.fade(vol(), 1200);
  } catch {
    radioPhase = 'error';
    showTv('No signal', 'Could not reach YouTube. Check your connection or ad blocker.');
    updateCard();
    return;
  }
  // Some browsers won't start even a muted stream on their own; ask for a tap.
  clearTimeout(stallTimer);
  stallTimer = setTimeout(() => {
    if (current === null && station === tuning && radioPhase === 'tuning') {
      $('#tv-idle').hidden = true; // show YouTube's own play button so a tap can start it
      updateTvTag(true);
    }
  }, 4000);
}

function stopRadio() {
  clearTimeout(stallTimer);
  player.stop();
  radioPhase = 'off';
  showRadioOff();
  updateCard();
  updateTvTag();
}

function radioState(state) {
  if (!radioOn || radioPhase === 'off') return;
  if (state === 1) {
    asleep = false;
    radioPhase = 'playing';
    // Show the stream's real title (from YouTube) for stations without a fixed one.
    const info = player.videoData();
    if (info && (station.key === 'main' || station.show)) station.liveTitle = info.title;
    radioFailures = 0;
    $('#tv-idle').hidden = true;
  } else if (state === 2) {
    radioPhase = 'paused';
  } else if (state === 0) {
    // A video station (the Christmas one) starts again from the top.
    if (station.loop) { player.restart(); return; }
    // A live stream ended (it happens when a stream restarts): move along the dial.
    nextOnDial();
    return;
  }
  updateCard();
  updateTvTag();
}

function radioError() {
  if (!radioOn) return;
  radioFailures++;
  if (radioFailures < (theater ? allShowings().length : STATIONS.length)) {
    // This station won't play here: try the next one without saving the change.
    station = theater ? nextShowing(station.key) : nextStation(station.key);
    tuneRadio({ flash: true });
    return;
  }
  radioPhase = 'error';
  showTv('No signal', recordsHere() ? 'The radio can’t play here right now. Pick a record instead.' : 'The radio can’t play here right now.');
  updateCard();
  updateTvTag();
}

function nextOnDial() {
  if (theater) {
    decor.set('showing', nextShowing(station.key).key);
    return;
  }
  const next = nextStation(station.key);
  if (xmasFollow) {
    // Leaving the Christmas station in the café: follow the knob from now on.
    xmasFollow = false;
    if (decor.get('station') === next.key && decor.get('radio') === 'on') {
      settingKey = null;
      musicSettingsChanged(decor.snapshot());
      return;
    }
  }
  if (decor.get('radio') !== 'on') decor.set('radio', 'on');
  decor.set('station', next.key); // retunes through musicSettingsChanged
}

function staticFlash() {
  if (reduceMotion) return;
  const screen = $('.tv-screen');
  screen.classList.remove('is-static');
  void screen.offsetWidth;
  screen.classList.add('is-static');
  setTimeout(() => screen.classList.remove('is-static'), 650);
}

// The little "Tap for sound" tag on the TV screen.
function updateTvTag(stalled = false) {
  const tag = $('#tv-sound');
  const show = current === null && radioOn && !['off', 'error'].includes(radioPhase)
    && (stalled || (!soundOn && radioPhase === 'playing'));
  tag.hidden = !show;
  $('#tv-sound-text').textContent = stalled ? 'Tap the video to play' : 'Tap for sound';
}

function updateKnob() {
  const knob = $('#tv-knob');
  const label = current !== null
    ? 'Change radio station (plays when the record is put back)'
    : radioOn ? `Change station (now: ${station.label})` : 'Turn on the radio';
  knob.setAttribute('aria-label', label);
  knob.title = label;
}

$('#tv-knob').addEventListener('click', () => {
  sfx.click();
  const knob = $('#tv-knob');
  knob.style.setProperty('--turn', `${(parseFloat(knob.style.getPropertyValue('--turn')) || 0) + 60}deg`);
  if (!radioOn) decor.set('radio', 'on');
  else nextOnDial();
});

// The first tap or key press anywhere lets the radio play out loud.
function enableSound() {
  if (soundOn) return;
  soundOn = true;
  clearTimeout(stallTimer);
  if (current !== null || !radioOn) return;
  player.unMute();
  if (radioPhase === 'playing') {
    player.setVolume(0);
    player.fade(vol(), 1500);
  } else {
    player.setVolume(vol());
    player.play();
  }
  updateTvTag();
  // If the browser still kept it quiet or paused it, the next tap tries again.
  setTimeout(() => {
    if (current !== null || !radioOn) return;
    if (player.isMuted() || player.state() !== 1) {
      soundOn = false;
      updateTvTag(player.state() !== 1);
    }
  }, 1500);
}
// iPhones only count the end of a tap (touchend, click) as permission to play
// sound, so a touch must wait for that; a mouse can go on pointerdown.
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') enableSound(); }, { capture: true });
for (const type of ['touchend', 'click', 'keydown']) window.addEventListener(type, enableSound, { capture: true });

// "No signal" isn't final: try again when the phone is back online, when the
// page comes back into view, or when the TV screen is tapped.
function retryNoSignal() {
  if (current !== null || !radioOn || radioPhase !== 'error') return;
  radioFailures = 0;
  tuneRadio({ flash: true });
}
window.addEventListener('online', retryNoSignal);
document.addEventListener('visibilitychange', () => { if (!document.hidden) retryNoSignal(); });
$('#tv-idle').addEventListener('click', retryNoSignal);

/* ---------------- now spinning card ---------------- */

const KICKERS = {
  idle: 'Turntable’s free',
  moving: 'Pulling a record',
  loading: 'Dropping the needle',
  playing: 'Now spinning',
  paused: 'Needle lifted',
  ended: 'Side finished',
  error: 'Can’t play this one',
  returning: 'Putting it back',
};

const THEATER_KICKERS = { tuning: 'Starting soon', playing: 'Now showing', paused: 'Intermission', error: 'Projector trouble' };
const RADIO_KICKERS = {
  tuning: 'Tuning in',
  playing: 'On the air',
  paused: 'Radio paused',
  error: 'No signal',
};
// What the listener sees while the radio plays (data-phase drives their reactions in CSS).
const RADIO_PHASES = { tuning: 'loading', playing: 'playing', paused: 'paused', error: 'error' };

// Keeps the room in step with what's playing. There's no card on screen: the TV, its knobs,
// the record on the turntable and the theater's marquee are the controls; a hidden status
// line tells screen readers what's on.
function updateCard() {
  const record = recordOf(current);
  const radio = current === null && radioOn && radioPhase !== 'off';
  let shownPhase = current !== null ? phase : (RADIO_PHASES[radioPhase] || 'idle');
  if (asleep && shownPhase !== 'playing') shownPhase = 'idle';
  stage.dataset.phase = shownPhase; // the people react to this in CSS
  stage.dataset.source = current !== null ? 'record' : 'radio';
  stage.classList.toggle('is-on', shownPhase === 'playing');
  updateAwake({ playing: shownPhase === 'playing', asleep }); // keep the screen awake while it plays
  $('#marquee-title').textContent = theater ? (station.liveTitle || station.name).slice(0, 34) : '';
  updateKnob();

  let status = '';
  if (radio) {
    const kicker = theater ? (THEATER_KICKERS[radioPhase] || 'Now showing') : RADIO_KICKERS[radioPhase];
    status = `${kicker}: ${station.liveTitle || station.name}`;
  } else if (record) {
    status = `${KICKERS[phase] || ''}: ${record.title} by ${record.artist}${phase === 'error' ? `. ${errorText}` : ''}`;
  }
  const line = $('#np-status');
  if (line.textContent !== status) line.textContent = status;

  const deck = $('#deck-btn');
  deck.hidden = record === null || busy;
  if (record) deck.setAttribute('aria-label', `${record.title} by ${record.artist}: put it back, skip or remove`);
  const next = $('#th-next');
  next.disabled = busy;
  next.title = next.ariaLabel = theater && !radioOn ? 'Start the showings' : 'Next showing';
}

// Tap the record on the turntable: put it back, skip to the next one, or remove it.
$('#deck-btn').addEventListener('click', async () => {
  if (busy || current === null) return;
  const ref = current;
  const record = recordOf(ref);
  const upNext = queue.filter((r) => refOfRecord(r));
  const actions = [{ label: 'Put It Back', value: 'back' }];
  if (upNext.length) actions.push({ label: `Skip to “${upNext[0].title}”`, value: 'skip' });
  actions.push({ label: 'Remove from Crate', value: 'remove', destructive: true });
  const sleepLeft = sleepLeftText();
  const message = [
    record.artist,
    upNext.length > 1 ? `${upNext.length} records up next` : '',
    sleepLeft ? `Sleep timer: ${sleepLeft}` : '',
  ].filter(Boolean).join(' · ');
  const choice = await actionSheet({ title: record.title, message, actions });
  if (busy || current !== ref) return;
  if (choice === 'back') putBack();
  if (choice === 'skip') putBack({ advance: true });
  if (choice === 'remove') {
    if (!await confirmDialog({ title: 'Remove from Crate?', message: `“${record.title}” by ${record.artist}` })) return;
    await putBack();
    takeFromCrate(ref.index);
  }
});

// Tap the theater's marquee for the next showing.
$('#th-next').addEventListener('click', () => {
  if (busy) return;
  sfx.click();
  if (!radioOn) decor.set('radio', 'on');
  else nextOnDial();
});

/* ---------------- the record crate ---------------- */

const crateDialog = $('#crate-dialog');

// Remove a record from the crate, keeping the turntable's reference pointing at the right one.
function takeFromCrate(index) {
  const [record] = crate.splice(index, 1);
  if (current?.from === 'crate' && current.index > index) current.index -= 1;
  crateIndex = Math.max(0, Math.min(crateIndex, crate.length - 1));
  saveCrate(crate);
  renderCrate();
  return record;
}

function coverUrl(record) {
  return `url(${JSON.stringify(record.cover || youtubeThumb(record.id))})`;
}

function renderCrate() {
  // The tops of the first few records peek out of the crate in the room.
  const peeks = [0, 1, 2, 3].map((k) => {
    const sleeve = document.createElement('span');
    sleeve.className = 'crate-sleeve';
    if (crate[k]) sleeve.style.backgroundImage = coverUrl(crate[k]);
    else sleeve.classList.add('blank');
    return sleeve;
  });
  $('#crate-sleeves').replaceChildren(...peeks);
  $('#crate').setAttribute('aria-label', crate.length
    ? `Flip through the record crate, ${crate.length} record${crate.length === 1 ? '' : 's'}`
    : 'Open the record crate');
  if (crateDialog.open) renderCrateBrowser();
}

function renderCrateBrowser(direction = '') {
  const empty = crate.length === 0;
  const record = crate[crateIndex];
  $('#crate-browser').hidden = empty;
  $('#crate-info').hidden = empty;
  $('#crate-empty').hidden = !empty;
  $('#crate-actions').hidden = empty;
  if (empty) return;

  const cover = $('#crate-cover');
  cover.style.backgroundImage = coverUrl(record);
  cover.classList.remove('flip-next', 'flip-prev');
  if (direction) {
    void cover.offsetWidth;
    cover.classList.add(direction === 'next' ? 'flip-next' : 'flip-prev');
  }
  $('#crate-rec-title').textContent = record.title;
  $('#crate-rec-artist').textContent = record.artist;
  $('#crate-count').textContent = `${crateIndex + 1} of ${crate.length}`;
  $('#crate-prev').disabled = crate.length < 2;
  $('#crate-next').disabled = crate.length < 2;

  const playing = isCurrent('crate', crateIndex);
  const play = $('#crate-play');
  play.disabled = playing || busy;
  play.textContent = playing ? 'On the Turntable' : current !== null ? 'Play Now' : 'Play';
  const queued = queue.includes(record);
  const addToQueue = $('#crate-queue');
  addToQueue.hidden = current === null || playing;
  addToQueue.disabled = queued;
  addToQueue.textContent = queued ? 'In the Queue' : 'Play Later';
  $('#crate-remove').disabled = playing;
}

function openCrate() {
  renderCrateBrowser();
  crateDialog.showModal();
  (crate.length ? $('#crate-play:not(:disabled)') || $('#crate-next') : $('#crate-add')).focus();
}

function flip(step) {
  if (crate.length < 2) return;
  sfx.flick();
  crateIndex = (crateIndex + step + crate.length) % crate.length;
  renderCrateBrowser(step > 0 ? 'next' : 'prev');
}

$('#crate').addEventListener('click', () => {
  sfx.flick();
  openCrate();
});
$('#crate-close').addEventListener('click', () => crateDialog.close());
$('#crate-prev').addEventListener('click', () => flip(-1));
$('#crate-next').addEventListener('click', () => flip(1));
crateDialog.addEventListener('keydown', (event) => {
  if (event.target.closest('button') && event.key === 'Enter') return;
  if (event.key === 'ArrowLeft') { event.preventDefault(); flip(-1); }
  if (event.key === 'ArrowRight') { event.preventDefault(); flip(1); }
});

$('#crate-play').addEventListener('click', async () => {
  const index = crateIndex;
  if (busy || isCurrent('crate', index)) return;
  crateDialog.close();
  if (current !== null) await putBack();
  await playRecord({ from: 'crate', index });
});

$('#crate-queue').addEventListener('click', () => {
  const record = crate[crateIndex];
  if (!record || current === null) return;
  queue = queue.filter((r) => r !== record);
  queue.push(record);
  sfx.click();
  updateCard();
  renderCrateBrowser();
});

$('#crate-remove').addEventListener('click', async () => {
  const record = crate[crateIndex];
  if (!record || isCurrent('crate', crateIndex)) return;
  if (!await confirmDialog({ title: 'Remove from Crate?', message: `“${record.title}” by ${record.artist}` })) return;
  takeFromCrate(crateIndex);
});

$('#crate-add').addEventListener('click', () => {
  crateDialog.close();
  openDialog();
});

/* ---------------- add a record ---------------- */

const dialog = $('#add-dialog');
const form = $('#add-form');
const errorBox = $('#f-error');
const submit = $('#f-submit');
function openDialog() {
  submit.textContent = 'Add';
  $('#add-title').textContent = 'Add to Crate';
  form.reset();
  errorBox.textContent = '';
  dialog.showModal();
  $('#f-link').focus();
}

$('#f-cancel').addEventListener('click', () => dialog.close());

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = parseYouTubeId($('#f-link').value);
  if (!id) {
    errorBox.textContent = 'That doesn’t look like a YouTube link. Copy it from the Share button on the video.';
    $('#f-link').focus();
    return;
  }

  let artist = $('#f-artist').value.trim();
  let title = $('#f-album').value.trim();
  submit.disabled = true;
  submit.textContent = 'Adding…';

  // Left blank? Use the video's own title and channel when YouTube shares them.
  if (!artist || !title) {
    const info = await fetchVideoInfo(id);
    if (info) {
      const guess = guessFromVideo(info.title, info.channel);
      artist ||= guess.artist;
      title ||= guess.title;
    }
  }
  const cover = await findCover(artist, title);
  const record = {
    id,
    artist: artist || 'Unknown artist',
    title: title || 'Untitled record',
    cover: cover || youtubeThumb(id),
  };
  crate.push(record);
  crateIndex = crate.length - 1;
  saveCrate(crate);
  renderCrate();

  submit.disabled = false;
  submit.textContent = 'Add';
  dialog.close();
  openCrate();
});

/* ---------------- full screen ---------------- */

// Shown only where the browser can go full screen (not iPhone Safari: there, Add to
// Home Screen opens the room like an app instead).
{
  const button = $('#fullscreen-toggle');
  const root = document.documentElement;
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (enter && (document.fullscreenEnabled || document.webkitFullscreenEnabled) && !standalone) {
    button.hidden = false;
    const sync = () => {
      const full = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      button.classList.toggle('is-full', full);
      button.setAttribute('aria-label', full ? 'Exit full screen' : 'Full screen');
      button.title = full ? 'Exit full screen' : 'Full screen';
    };
    button.addEventListener('click', () => {
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else enter.call(root).catch?.(() => {});
    });
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
  }
}

/* ---------------- keyboard shortcuts ---------------- */

initKeys({
  pause() {
    if (current !== null) {
      if (phase === 'playing') player.pause();
      else if (['paused', 'ended'].includes(phase)) player.play();
      return;
    }
    if (!radioOn) { decor.set('radio', 'on'); return; }
    if (radioPhase === 'playing') player.pause();
    else if (radioPhase === 'paused') player.play();
  },
  next() {
    if (theater) $('#th-next').click();
    else $('#tv-knob').click();
  },
  volume(step) {
    const next = Math.max(0, Math.min(100, Math.round((vol() + step) / 5) * 5));
    decor.set('volume', next);
    if (player.isMuted() && soundOn && next > 0) player.unMute();
    showVolume(next);
  },
  mute() {
    if (player.isMuted()) {
      player.unMute();
      player.setVolume(vol());
      showVolume(vol());
    } else {
      player.mute();
      showVolume(0, 'Muted');
    }
  },
  room(n) {
    const key = Object.keys(OPTIONS.room.choices)[n];
    if (key) decor.set('room', key);
  },
  toggle(name) {
    if (name === 'rain') {
      if (theater) return;
      decor.set('weather', ['rain', 'storm'].includes(decor.get('weather')) ? 'clear' : 'rain');
    } else if (name === 'lamp') {
      $('#lamp-switch').click();
    } else if (name === 'candles' && !theater) {
      $('#candles').click();
    }
  },
  crate() {
    if (recordsHere() && !theater) $('#crate').click();
  },
  window: () => zoomTo(!windowView),
  decorate: () => decor.toggle(),
  fullscreen() {
    const button = $('#fullscreen-toggle');
    if (!button.hidden) button.click();
  },
  help: () => decor.openPage('keys'),
});

/* ---------------- start ---------------- */

buildStars();
buildLights();
renderMenu();

renderCrate();
updateCard();
window.roomReady?.(); // start finished (index.html's watchdog stands down)
loadYouTubeApi().catch(() => { /* reported when a record is played */ });

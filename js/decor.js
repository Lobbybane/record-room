// Decorating the room: time of day, weather, neon sign, pets and who's in the room.
// Choices are saved in this browser and applied as data attributes and CSS variables on the stage.

import { HOLIDAYS, HAT_FOR, holidaysForDate, hanukkahNight, nextHoliday, christmasDay } from './holidays.js';
import { createPanel } from './panel.js';
import { confirmDialog } from './ui.js';
import { YOU_OPTIONS, YOU_DEFAULTS } from './you.js';
import { STATIONS, isStation, isShowing } from './radio.js';

const KEY = 'record-room:settings:v1';

// Every choice, in the order the Decorate panel shows them.
// Swatch values are [main color, second color] used by the CSS variables in applyDecor().
export const OPTIONS = {
  room: {
    label: 'Room',
    choices: { bedroom: 'City bedroom', cafe: 'Corner café', cabin: 'Mountain cabin', beach: 'Beach house', greenhouse: 'Rooftop greenhouse', treehouse: 'Forest treehouse', train: 'Night train', theater: 'Movie theater' },
  },
  crowd: {
    label: 'People',
    choices: { busy: 'Busy', cozy: 'A cozy few', empty: 'Nobody' },
    footer: 'Each room has its own group watching the TV.',
  },
  lively: {
    label: 'Lively people',
    choices: { on: 'On', off: 'Off' },
  },
  seat: {
    label: 'Theater seat',
    choices: { back: 'Back rows', front: 'Front row' },
    footer: 'In the movie theater: sit at the back to see the whole crowd, or up front for a bigger screen.',
  },
  time: {
    label: 'Time of day',
    choices: { auto: 'Auto', cycle: 'Day & night', sunrise: 'Sunrise', golden: 'Golden hour', dusk: 'Dusk', midnight: 'Midnight' },
  },
  weather: {
    label: 'Weather',
    choices: { rain: 'Rain', storm: 'Storm', snow: 'Snow', clear: 'Clear' },
  },
  neonColor: {
    label: 'Color',
    swatches: {
      pink: ['Pink', '#F28DB2', '#FFE3EF'],
      cyan: ['Cyan', '#6FE3F2', '#E3FBFF'],
      peach: ['Peach', '#FFB38A', '#FFF0E6'],
      mint: ['Mint', '#7EF2B8', '#E6FFF3'],
      lilac: ['Lilac', '#B79CFF', '#F0EAFF'],
    },
  },
  pet: {
    label: 'Pet',
    choices: { cat: 'Cat', dog: 'Dog', none: 'No pet' },
  },
  tank: {
    label: 'Fish tank',
    choices: { on: 'On', off: 'Off' },
  },
  coat: {
    label: 'Coat',
    swatches: {
      ginger: ['Ginger', '#E8955A', '#C2703E', '#F6C49A'],
      grey: ['Grey', '#A49DC0', '#7D769C', '#CFC9E2'],
      cream: ['Cream', '#F3E4CC', '#D8C4A4', '#FFF6E6'],
      midnight: ['Midnight', '#3A3260', '#262046', '#5A5088'],
    },
  },
  season: {
    label: 'Season',
    choices: { auto: 'By date', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' },
  },
  holiday: {
    label: 'Decorations',
    select: true,
    choices: {
      auto: 'By date',
      off: 'Off',
      ...Object.fromEntries(Object.entries(HOLIDAYS).map(([key, name]) => [key, `Preview: ${name}`])),
      xmaseve: 'Preview: Christmas Eve',
      xmasday: 'Preview: Christmas morning',
    },
  },
  celebrate: {
    label: 'Celebrate',
    multi: true,
    choices: HOLIDAYS,
  },
  hats: {
    label: 'Holiday hats',
    choices: { on: 'On', off: 'Off' },
  },
  rug: {
    label: 'Rug',
    choices: { round: 'Round dotted', stripes: 'Striped', checker: 'Checkered', braided: 'Braided', none: 'No rug' },
  },
  wallpaper: {
    label: 'Wallpaper',
    choices: { plain: 'Plain', stripes: 'Soft stripes', dots: 'Polka dots', stars: 'Tiny stars', flowers: 'Little flowers' },
  },
  curtain: {
    label: 'Curtains',
    swatches: {
      room: ['Match the room', '#6E4C8E', '', ''],
      rose: ['Rose', '#C9708F', '#9C4E6C', '#E092AE'],
      sage: ['Sage', '#7FA08A', '#5C7C68', '#9CBDA6'],
      ocean: ['Ocean', '#4F7FB0', '#3A6090', '#6E9CCB'],
      mustard: ['Mustard', '#D0A048', '#A67C30', '#E8BC68'],
      cream: ['Cream', '#E6D8C2', '#C2B39C', '#F4EAD9'],
    },
  },
  lights: {
    label: 'String lights',
    swatches: {
      auto: ['Classic', 'linear-gradient(135deg, #FFD38A 50%, #F7A9C8 50%)'],
      warm: ['Warm white', '#FFD38A'],
      rainbow: ['Rainbow', 'conic-gradient(#FF5A6E, #FFB347, #FFE66D, #7EF2B8, #6FB8FF, #C29CFF, #FF5A6E)'],
      pastel: ['Pastel', 'conic-gradient(#F7A9C8, #C9B3FF, #9FE8D0, #FFF1A8, #F7A9C8)'],
      icy: ['Icy blue', 'linear-gradient(135deg, #E3FBFF 50%, #9FD8FF 50%)'],
      candy: ['Candy pink', 'linear-gradient(135deg, #FF7AA8 50%, #FFF0F5 50%)'],
      off: ['Off', 'rgba(120, 120, 128, .4)'],
    },
    footer: 'Classic lights change colour on holidays. A colour you pick stays all year.',
  },
  tv: {
    label: 'TV',
    swatches: {
      retro: ['Retro cream', '#D8C7B0'],
      pastel: ['Mint & pink', 'linear-gradient(135deg, #9FD8C4 55%, #F2A9C4 55%)'],
      wooden: ['Wooden', 'linear-gradient(135deg, #8A5634 55%, #C9A050 55%)'],
      flat: ['Flat-screen', '#1C1A26'],
    },
  },
  awake: {
    label: 'Stay awake',
    choices: { playing: 'While playing', always: 'Always', off: 'Off' },
    footer: 'Stops your computer or phone from dimming or going to sleep while the room is open in front of you: only while music plays, or always. When the sleep timer runs out, it’s allowed to sleep again.',
  },
  parallax: {
    label: 'Moving city',
    choices: { on: 'On', off: 'Off' },
  },
  candles: { label: 'Candles', choices: { on: 'On', off: 'Off' } },
  fire: { label: 'Fireplace', choices: { on: 'On', off: 'Off' }, footer: '' },
  radio: {
    label: 'Radio on the TV',
    choices: { on: 'On', off: 'Off' },
  },
  volume: {
    label: 'Volume',
    range: [0, 100, 5],
    format: (v) => `${v}%`,
  },
  station: {
    label: 'Station',
    choices: { auto: 'Auto', ...Object.fromEntries(STATIONS.map((s) => [s.key, s.label])) },
    validate: isStation, // also your own stations
  },
  mixMatch: { label: 'Match the room', choices: { on: 'On', off: 'Off' } },
  mixRain: { label: 'Rain', range: [0, 100, 5], format: (v) => `${v}%` },
  mixFire: { label: 'Fire', range: [0, 100, 5], format: (v) => `${v}%` },
  mixCafe: { label: 'Café', range: [0, 100, 5], format: (v) => `${v}%` },
  mixPurr: { label: 'Purring', range: [0, 100, 5], format: (v) => `${v}%` },
  showing: {
    label: 'Now showing',
    choices: { intermission: 'Lofi intermission' },
    validate: isShowing, // the theater's videos
  },
  sound: {
    label: 'Sound effects',
    choices: { on: 'On', off: 'Off' },
  },
  // "You" (js/you.js draws its own page for these).
  ...YOU_OPTIONS,
  // Not in the panel: switched by clicking the lamp.
  lamp: {
    label: 'Lamp',
    choices: { on: 'On', off: 'Off' },
  },
};

export const DEFAULTS = {
  room: 'bedroom',
  crowd: 'busy',
  lively: 'on',
  seat: 'back',
  time: 'dusk',
  weather: 'rain',
  neonText: 'side a',
  neonColor: 'pink',
  pet: 'cat',
  tank: 'on',
  coat: 'ginger',
  lamp: 'on',
  parallax: 'on',
  awake: 'playing',
  candles: 'off',
  fire: 'off',
  rug: 'round',
  wallpaper: 'plain',
  curtain: 'room',
  lights: 'auto',
  tv: 'retro',
  holiday: 'auto',
  sound: 'on',
  mixMatch: 'off',
  mixRain: 0,
  mixFire: 0,
  mixCafe: 0,
  mixPurr: 0,
  radio: 'on',
  volume: 100,
  station: 'main',
  showing: 'intermission',
  season: 'auto',
  celebrate: Object.keys(HOLIDAYS),
  hats: 'on',
  ...YOU_DEFAULTS,
};

const NEON_MAX = 16;

function isValid(name, value) {
  const option = OPTIONS[name];
  if (!option) return false;
  if (option.range) return typeof value === 'number' && value >= option.range[0] && value <= option.range[1];
  if (option.validate) return option.validate(value);
  const keys = option.choices || option.swatches;
  if (option.multi) return Array.isArray(value) && value.every((v) => Object.hasOwn(keys, v));
  return Object.hasOwn(keys, value);
}

export function loadDecor() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch { /* storage blocked: use defaults */ }

  // Earlier versions saved { sky: 'dusk' | 'midnight', rain: true | false }.
  if (!saved.time && saved.sky) saved.time = saved.sky;
  if (!saved.weather && saved.rain === false) saved.weather = 'clear';

  const decor = { ...DEFAULTS };
  for (const name of Object.keys(OPTIONS)) {
    if (isValid(name, saved[name])) decor[name] = Array.isArray(saved[name]) ? [...saved[name]] : saved[name];
  }
  // Holidays added after a visitor saved their list start switched on for them.
  if (Array.isArray(saved.celebrateKnown)) {
    for (const key of Object.keys(HOLIDAYS)) {
      if (!saved.celebrateKnown.includes(key) && !decor.celebrate.includes(key)) decor.celebrate.push(key);
    }
  }
  if (typeof saved.neonText === 'string') decor.neonText = saved.neonText.slice(0, NEON_MAX);
  // The main broadcast replaced lofi hip hop as the default station: move visitors still on the old default.
  if (!saved.stationV2 && decor.station === 'lofi') decor.station = 'main';
  return decor;
}

function saveDecor(decor) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...decor, celebrateKnown: Object.keys(HOLIDAYS), stationV2: true }));
  } catch { /* private mode: still works until reload */ }
}

// Northern-hemisphere seasons for "By date".
export function seasonForDate(date) {
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

// "Day & night": a new time of day every 2 minutes, round and round. Counted from the clock,
// so it carries on from the same place after a reload.
export const CYCLE = ['sunrise', 'golden', 'dusk', 'midnight'];
export const CYCLE_MS = 120_000;
export function cycleSky(now = Date.now()) {
  return CYCLE[Math.floor(now / CYCLE_MS) % CYCLE.length];
}
// How long a change of time blends (keep in step with --sky-fade-t in css/style.css).
const SKY_FADE_MS = 8000;
// How long the lights take to dip when the room changes (.room-dip in css/style.css).
const ROOM_DIP_MS = 280;

// "Auto" follows the visitor's own clock.
export function skyForHour(hour) {
  if (hour >= 5 && hour < 9) return 'sunrise';
  if (hour >= 9 && hour < 17) return 'golden';
  if (hour >= 17 && hour < 21) return 'dusk';
  return 'midnight';
}

function fitNeon(sign) {
  // Shrink long words so the sign stays between the ledge plant and the wall edge.
  sign.style.fontSize = '';
  const maxWidth = 200;
  const width = sign.scrollWidth;
  if (width > maxWidth) sign.style.fontSize = `${Math.max(18, Math.floor(42 * (maxWidth / width)))}px`;
}

/**
 * Sets up the Decorate panel and applies the saved look.
 * onSky(sky, { fade }) runs whenever the time of day changes, so the city can be redrawn
 * (fade: how many ms the change blends over, or 0 to switch at once).
 * Returns { get(name), set(name, value) } for things changed outside the panel (the lamp).
 */
export function initDecor(stage, { onSky, onApply = () => {}, custom = {} }) {
  const decor = loadDecor();
  const panel = document.getElementById('decor-panel');
  const toggle = document.getElementById('decor-toggle');
  const sign = document.getElementById('neon-sign');
  let shownSky = null;
  let fadeTimer = 0;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  function currentSky() {
    if (decor.time === 'auto') return skyForHour(new Date().getHours());
    if (decor.time === 'cycle') return cycleSky();
    return decor.time;
  }

  // Changing rooms: the lights dip (.room-changing), the room swaps in the dark and the lights
  // come back up. Anything else changed meanwhile waits for the swap. .room-dark is the dark
  // itself; .room-changing lasts until the lights are fully up (it keeps the TV above the dip).
  let upTimer = 0;
  function lightsUp() {
    stage.classList.remove('room-dark');
    clearTimeout(upTimer);
    upTimer = setTimeout(() => stage.classList.remove('room-changing'), 600);
  }
  let shownRoom = null;
  let dipTimer = 0;
  function apply() {
    if (shownRoom === null || decor.room === shownRoom || calm.matches || document.hidden) {
      clearTimeout(dipTimer);
      if (dipTimer) lightsUp();
      dipTimer = 0;
      applyNow();
      return;
    }
    if (dipTimer) return;
    clearTimeout(upTimer);
    stage.classList.add('room-changing', 'room-dark');
    ui?.refresh();
    dipTimer = setTimeout(() => {
      dipTimer = 0;
      applyNow();
      // Two frames for the new room to be drawn before the lights come up.
      let lit = false;
      const up = () => { if (!lit && !dipTimer) { lit = true; lightsUp(); } };
      requestAnimationFrame(() => requestAnimationFrame(up));
      setTimeout(up, 400); // frames pause in a hidden tab
    }, ROOM_DIP_MS);
  }

  function applyNow() {
    shownRoom = decor.room;
    const sky = currentSky();
    // After the first look, a new time of day blends in slowly (.sky-fade) instead of jumping.
    const fade = shownSky !== null && sky !== shownSky && !calm.matches;
    if (fade) {
      stage.classList.add('sky-fade');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => stage.classList.remove('sky-fade'), SKY_FADE_MS + 500);
    }
    stage.dataset.sky = sky;
    stage.dataset.room = decor.room;
    stage.dataset.crowd = decor.crowd;
    stage.dataset.lively = decor.lively;
    stage.dataset.seat = decor.seat;
    stage.dataset.weather = decor.weather;
    stage.dataset.pet = decor.pet;
    stage.dataset.lamp = decor.lamp;
    stage.dataset.tank = decor.tank;
    stage.dataset.candles = decor.candles;
    stage.dataset.fire = decor.fire;
    stage.dataset.rug = decor.rug;
    stage.dataset.wallpaper = decor.wallpaper;
    stage.dataset.curtain = decor.curtain;
    stage.dataset.lights = decor.lights;
    stage.dataset.tv = decor.tv;
    const [, , curtainA, curtainB] = OPTIONS.curtain.swatches[decor.curtain];
    for (const [name, value] of [['--curtain-a', curtainA], ['--curtain-b', curtainB]]) {
      if (value) stage.style.setProperty(name, value);
      else stage.style.removeProperty(name);
    }
    stage.dataset.season = decor.season === 'auto' ? seasonForDate(new Date()) : decor.season;
    applyHolidays(stage, decor);

    const [, neon, neonText] = OPTIONS.neonColor.swatches[decor.neonColor];
    const [, fur, furShade, furLight] = OPTIONS.coat.swatches[decor.coat];
    const vars = {
      '--neon': neon, '--neon-text': neonText,
      '--fur': fur, '--fur-shade': furShade, '--fur-light': furLight,
    };
    for (const [name, value] of Object.entries(vars)) stage.style.setProperty(name, value);

    sign.textContent = decor.neonText;
    sign.hidden = decor.neonText.trim() === '';
    fitNeon(sign);

    if (sky !== shownSky) {
      shownSky = sky;
      onSky(sky, { fade: fade ? SKY_FADE_MS : 0 });
    }
    onApply(decor);
    saveDecor(decor);
    ui?.refresh();
  }

  const ui = createPanel(panel, {
    options: OPTIONS,
    decor,
    maxText: NEON_MAX,
    custom,
    actions: {
      // Back to how the room first looked; music, records, stations and saved looks stay.
      async reset() {
        const ok = await confirmDialog({ title: 'Reset the room?', message: 'The room, outside, people, pets and sounds go back to how they first looked. Your records, stations and saved looks stay.', confirm: 'Reset' });
        if (!ok) return;
        const keep = new Set(['radio', 'station', 'volume', 'showing', 'celebrate']);
        for (const [name, value] of Object.entries(DEFAULTS)) {
          if (!keep.has(name)) decor[name] = Array.isArray(value) ? [...value] : value;
        }
        apply();
      },
    },
    onChange(name, value) {
      if (name === 'neonText') decor.neonText = String(value).slice(0, NEON_MAX);
      else if (isValid(name, value)) decor[name] = value;
      else return;
      apply();
    },
  });

  function setOpen(open) {
    if (open && !panel.open) {
      panel.show();
      ui.focusFirst();
    } else if (!open && panel.open) {
      panel.close();
    }
  }
  panel.addEventListener('close', () => {
    ui.reset();
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  });
  toggle.addEventListener('click', () => {
    setOpen(!panel.open);
    toggle.setAttribute('aria-expanded', String(panel.open));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !panel.open || document.querySelector('dialog[open].ios-sheet, dialog[open].ios-alert')) return;
    if (!ui.back()) setOpen(false);
  });

  // Re-check the clock each minute for "Auto", and every few seconds for the Day & night turn.
  setInterval(() => { if ([decor.time, decor.holiday, decor.season].includes('auto')) apply(); }, 60_000);
  setInterval(() => { if (decor.time === 'cycle' && cycleSky() !== shownSky) apply(); }, 3000);
  document.fonts?.ready.then(() => fitNeon(sign));

  apply();

  return {
    get: (name) => decor[name],
    set(name, value) {
      if (!isValid(name, value)) return;
      decor[name] = value;
      apply();
    },
    // Several settings at once (presets and saved looks); unknown or invalid ones are skipped.
    setMany(values) {
      for (const [name, value] of Object.entries(values || {})) {
        if (name === 'neonText' && typeof value === 'string') decor.neonText = value.slice(0, NEON_MAX);
        else if (isValid(name, value)) decor[name] = Array.isArray(value) ? [...value] : value;
      }
      apply();
    },
    // A copy of every setting, for saving a look.
    snapshot: () => JSON.parse(JSON.stringify(decor)),
    refresh: () => ui.refresh(),
    close: () => setOpen(false),
    toggle: () => toggle.click(),
    isOpen: () => panel.open,
    openPage(name) {
      if (!panel.open) toggle.click();
      ui.reset();
      ui.open(name);
    },
  };
}

// Holiday decorations on the stage: which holidays, the hat, the menorah's candles, and the panel's note.
function applyHolidays(stage, decor) {
  const now = new Date();
  const xmasPreview = { xmaseve: 'eve', xmasday: 'morning' }[decor.holiday];
  const holidays = decor.holiday === 'auto' ? holidaysForDate(now, decor.celebrate)
    : decor.holiday === 'off' ? [] : xmasPreview ? ['winter'] : [decor.holiday];
  stage.dataset.holiday = holidays.length ? holidays.join(' ') : 'none';
  // Christmas Eve and Christmas morning (js/xmas.js): by date, or previewed.
  stage.dataset.xmas = !holidays.includes('winter') ? 'none'
    : xmasPreview || (decor.holiday === 'auto' && christmasDay(now)) || 'season';
  const hatHoliday = holidays.find((h) => HAT_FOR[h]);
  stage.dataset.hat = decor.hats === 'on' && hatHoliday ? hatHoliday : 'none';

  // One more menorah candle each night of Hanukkah (all eight when previewing).
  const night = holidays.includes('hanukkah') ? (hanukkahNight(now) || 8) : 0;
  stage.querySelectorAll('.menorah .flame').forEach((flame, i) => flame.classList.toggle('lit', i < night));

  const note = document.getElementById('holiday-note');
  if (note) {
    const names = holidays.map((h) => HOLIDAYS[h]);
    const next = nextHoliday(now, decor.celebrate);
    const parts = [];
    if (decor.holiday === 'auto' && names.length) parts.push(`Now: ${names.join(' & ')}`);
    if (decor.holiday !== 'auto' && decor.holiday !== 'off') parts.push('Previewing. Choose “By date” to follow the calendar.');
    if (next) parts.push(`Next: ${HOLIDAYS[next.key]} in ${next.days} day${next.days === 1 ? '' : 's'}`);
    note.textContent = parts.join(' · ');
  }
}

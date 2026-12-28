// Small living details: pets that wake when clicked, the fish tank, the lamp, city windows, seasons.
import { sfx } from './sounds.js';

function seeded(seed) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

export function initPets(stage) {
  for (const pet of stage.querySelectorAll('.pet')) {
    let timer = null;
    pet.addEventListener('click', () => {
      if (pet.classList.contains('pet-cat')) sfx.purr();
      else sfx.thump();
      // At Christmas the bell on the collar jingles.
      if (christmas(stage)) setTimeout(() => sfx.bells(2), 120);
      // Restart the heart animation on every click.
      pet.classList.remove('awake');
      void pet.offsetWidth;
      pet.classList.add('awake');
      clearTimeout(timer);
      timer = setTimeout(() => pet.classList.remove('awake'), 3800);
    });
  }
  initWandering(stage);
}

const christmas = (stage) => (stage.dataset.holiday || '').split(' ').includes('winter');

/* ---------- pets that move about ---------- */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const between = (a, b) => a + Math.random() * (b - a);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// Stage pixels from a click.
// Worked out from the fit (--s, --cx, --cy) and the viewport, so it's the same whether the
// stage is zoomed or scaled (older browsers measured zoomed elements differently).
function stagePoint(stage, event) {
  const scale = parseFloat(stage.style.getPropertyValue('--s')) || 1;
  const cx = parseFloat(stage.style.getPropertyValue('--cx'));
  const cy = parseFloat(stage.style.getPropertyValue('--cy'));
  const host = stage.parentElement;
  const box = host.getBoundingClientRect();
  const left = box.left - host.scrollLeft + cx - 640 * scale;
  const top = box.top - host.scrollTop + cy - 410 * scale;
  return { x: (event.clientX - left) / scale, y: (event.clientY - top) / scale };
}

// For testing: petNow('cat') starts a stroll, petNow('dog') a trick.
let petMoves = null;
export const petNow = (kind) => petMoves?.[kind]?.();

function initWandering(stage) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cat = stage.querySelector('.pet-cat');
  const dog = stage.querySelector('.pet-dog');
  const pos = new Map([[cat, 0], [dog, 0]]); // how far each has moved left/right
  let catBusy = false;
  let dogBusy = false;
  let dogAway = 0; // timer to bring the dog back to its cushion
  let lookTimer = 0;

  const visible = (pet) => getComputedStyle(pet).display !== 'none';
  const facing = new Map([[cat, 1], [dog, 1]]); // 1 = facing left, as drawn; -1 = facing right
  const pose = (pet, extra = '') => `translateX(${pos.get(pet)}px) ${extra} scaleX(${facing.get(pet)})`;

  // Runs a Web Animation, then writes its end state into the style so cancelling it can't jump.
  async function play(pet, frames, options, end) {
    const anim = pet.animate(frames, { fill: 'forwards', ...options });
    try { await anim.finished; } catch { /* cancelled */ }
    pet.style.transform = end;
    anim.cancel();
  }

  // Turns round smoothly: the pet narrows to a side-on view and dips a little as it turns.
  async function turn(pet, to) {
    const from = facing.get(pet);
    if (from === to) return;
    const x = pos.get(pet);
    facing.set(pet, to);
    await play(pet, [
      { transform: `translateX(${x}px) translateY(0) scaleX(${from})` },
      { transform: `translateX(${x}px) translateY(2px) scaleX(${from * 0.12})`, offset: 0.5 },
      { transform: `translateX(${x}px) translateY(0) scaleX(${to})` },
    ], { duration: 380, easing: 'ease-in-out' }, pose(pet));
  }

  // Getting up: the lying pose fades into the standing one (see css/style.css).
  async function getUp(pet) {
    if (pet.classList.contains('standing')) return;
    pet.classList.add('standing');
    await sleep(420);
  }

  // Walks to x, easing in and out. The time is rounded to whole leg steps so the legs
  // finish where they started instead of snapping back.
  async function walk(pet, to, speed) {
    const from = pos.get(pet);
    if (Math.abs(to - from) < 2) return;
    await getUp(pet);
    await turn(pet, to > from ? -1 : 1);
    const stepMs = pet === dog ? 360 : 500;
    const duration = Math.max(2, Math.round((Math.abs(to - from) / speed) * 1250 / stepMs)) * stepMs;
    pet.classList.add('walking');
    const f = facing.get(pet);
    pos.set(pet, to);
    await play(pet, [
      { transform: `translateX(${from}px) scaleX(${f})` },
      { transform: `translateX(${to}px) scaleX(${f})` },
    ], { duration, easing: 'cubic-bezier(.45, .05, .55, .95)' }, pose(pet));
    pet.classList.remove('walking');
  }

  // Lying back down: face left again, then settle (standing fades into lying).
  async function lieDown(pet) {
    pet.classList.remove('walking');
    await turn(pet, 1);
    pet.classList.remove('standing', 'stretching');
    await sleep(500);
  }

  async function stretch(pet) {
    await getUp(pet);
    pet.classList.add('stretching');
    await sleep(1400);
    pet.classList.remove('stretching');
  }

  // The cat gets up now and then, stretches, wanders along the sill and lies back down.
  async function catStroll() {
    if (catBusy || !visible(cat) || document.hidden) return;
    catBusy = true;
    try {
      await stretch(cat);
      await walk(cat, -Math.round(between(80, 160)), 45);
      await sleep(between(1200, 2600));
      await walk(cat, 0, 45);
    } finally {
      await lieDown(cat);
      catBusy = false;
    }
  }

  // The dog chases its tail (two eased spins with little hops), or stretches, then lies down again.
  async function dogTrick() {
    if (dogBusy || !visible(dog) || document.hidden) return;
    dogBusy = true;
    try {
      if (Math.random() < 0.5) {
        await stretch(dog);
      } else {
        await getUp(dog);
        for (let i = 0; i < 4; i++) {
          const from = facing.get(dog);
          const x = pos.get(dog);
          facing.set(dog, -from);
          await play(dog, [
            { transform: `translateX(${x}px) translateY(0) scaleX(${from})` },
            { transform: `translateX(${x}px) translateY(-6px) scaleX(${from * 0.12})`, offset: 0.5 },
            { transform: `translateX(${x}px) translateY(0) scaleX(${-from})` },
          ], { duration: 420, easing: 'ease-in-out' }, pose(dog));
        }
      }
      await sleep(600);
    } finally {
      await lieDown(dog);
      dogBusy = false;
    }
  }
  // At Christmas, tapping the cat while it's lying down makes it bat its bauble along the sill.
  const bauble = stage.querySelector('.cat-bauble');
  let batting = false;
  async function batBauble() {
    if (batting || catBusy || !bauble || getComputedStyle(bauble).display === 'none') return;
    batting = true;
    cat.classList.remove('look-left');
    cat.classList.add('look-right');
    await sleep(250);
    const roll = bauble.animate([
      { transform: 'translateX(0) rotate(0deg)' },
      { transform: 'translateX(17px) rotate(150deg)', offset: 0.35 },
      { transform: 'translateX(11px) rotate(95deg)', offset: 0.55 },
      { transform: 'translateX(2px) rotate(10deg)', offset: 0.85 },
      { transform: 'translateX(0) rotate(0deg)' },
    ], { duration: 1500, easing: 'ease-out' });
    sfx.bells(1);
    try { await roll.finished; } catch { /* fine */ }
    await sleep(500);
    cat.classList.remove('look-right');
    batting = false;
  }
  cat?.addEventListener('click', () => { if (christmas(stage) && !cat.classList.contains('standing')) batBauble(); });

  // The cat washes its face: a paw comes up and rubs round while the head dips into it.
  async function catWash() {
    if (catBusy || !visible(cat) || document.hidden) return;
    catBusy = true;
    cat.classList.remove('look-left', 'look-right');
    cat.classList.add('washing');
    await sleep(6400);
    cat.classList.remove('washing');
    await sleep(500);
    catBusy = false;
  }

  // A moth flutters in over the sill. The cat follows it, gets up, jumps for it twice, misses.
  const moth = stage.querySelector('.moth');
  async function catMoth() {
    if (catBusy || !moth || !visible(cat) || document.hidden) return;
    catBusy = true;
    moth.classList.add('out');
    const path = [[960, 300, 0], [890, 340, .1], [842, 352, .2], [872, 336, .3], [800, 346, .4], [772, 330, .47], [806, 344, .55], [776, 326, .6], [764, 300, .66], [796, 340, .74], [770, 318, .79], [740, 260, .88], [690, 190, 1]];
    const flight = moth.animate(path.map(([x, y, offset]) => ({ transform: `translate(${x}px, ${y}px)`, offset, easing: 'ease-in-out' })), { duration: 11000 });
    try {
      await sleep(1100);
      cat.classList.add('look-right');
      await sleep(2200);
      cat.classList.replace('look-right', 'look-left');
      await sleep(900);
      cat.classList.remove('look-left');
      await getUp(cat);
      for (const wait of [1100, 1300]) {
        await sleep(wait);
        const x = pos.get(cat);
        const hop = Math.round(-between(8, 16));
        pos.set(cat, x + hop);
        cat.classList.add('swatting');
        // Crouch, spring, land.
        await play(cat, [
          { transform: `translate(${x}px, 0) scale(1, 1)`, easing: 'ease-out' },
          { transform: `translate(${x + 2}px, 0) scale(1.05, .88)`, offset: 0.24, easing: 'cubic-bezier(.2, .7, .4, 1)' },
          { transform: `translate(${x + hop * 0.6}px, -26px) scale(.96, 1.06)`, offset: 0.52, easing: 'ease-in' },
          { transform: `translate(${x + hop}px, 0) scale(1.05, .9)`, offset: 0.82, easing: 'ease-out' },
          { transform: `translate(${x + hop}px, 0) scale(1, 1)` },
        ], { duration: 760 }, pose(cat));
        cat.classList.remove('swatting');
      }
      await sleep(1500);
      await walk(cat, 0, 45);
    } finally {
      await flight.finished.catch(() => {});
      moth.classList.remove('out');
      await lieDown(cat);
      catBusy = false;
    }
  }

  // Someone throws the ball: it bounces across the floor, the dog fetches it and brings it to bed.
  const ball = stage.querySelector('.dog-ball');
  async function dogFetch() {
    const base = dog.offsetLeft;
    if (dogBusy || !ball || !visible(dog) || document.hidden || base > 500 || pos.get(dog)) return;
    dogBusy = true;
    clearTimeout(dogAway);
    const floor = 782;
    const land = between(470, 600);
    ball.classList.add('out');
    const arc = (x, y, offset, easing) => ({ transform: `translate(${x}px, ${y}px) rotate(${Math.round((x - 330) * 3)}deg)`, offset, easing });
    try {
      const throwIt = ball.animate([
        arc(330, 640, 0, 'cubic-bezier(.3, 0, .8, .7)'), arc(330 + (land - 330) * 0.42, floor, 0.3, 'cubic-bezier(.2, .5, .6, 1)'),
        arc(330 + (land - 330) * 0.58, floor - 54, 0.44, 'cubic-bezier(.4, 0, .8, .5)'), arc(330 + (land - 330) * 0.74, floor, 0.58, 'cubic-bezier(.2, .5, .6, 1)'),
        arc(330 + (land - 330) * 0.82, floor - 18, 0.67, 'cubic-bezier(.4, 0, .8, .5)'), arc(330 + (land - 330) * 0.89, floor, 0.76, 'ease-out'), arc(land, floor, 1),
      ], { duration: 1900, fill: 'forwards' });
      setTimeout(() => sfx.thump(), 570);
      await sleep(350);
      dog.classList.add('excited');
      await walk(dog, Math.round(land - base - 136), 185); // its nose is 136px along when it faces right
      await throwIt.finished.catch(() => {});
      dog.classList.add('has-ball');
      ball.classList.remove('out');
      throwIt.cancel();
      await sleep(350);
      await walk(dog, 0, 130);
      await sleep(400);
      // Drops it by the bed, where it rolls a little and stays a while.
      dog.classList.remove('has-ball');
      ball.classList.add('out');
      const drop = ball.animate([arc(86, 742, 0, 'ease-in'), arc(80, floor, 0.35, 'ease-out'), arc(77, floor - 6, 0.5, 'ease-in'), arc(74, floor, 0.65, 'ease-out'), arc(56, floor, 1)], { duration: 1100, fill: 'forwards' });
      setTimeout(() => { ball.classList.remove('out'); setTimeout(() => drop.cancel(), 500); }, 14000);
      await sleep(900);
    } finally {
      dog.classList.remove('excited', 'has-ball');
      await lieDown(dog);
      dogBusy = false;
    }
  }

  // A good shake from nose to tail (with flying drops when it's wet out).
  async function dogShake() {
    if (dogBusy || !visible(dog) || document.hidden) return;
    dogBusy = true;
    try {
      await getUp(dog);
      dog.classList.add('shaking');
      await sleep(1500);
      dog.classList.remove('shaking');
      await sleep(500);
    } finally {
      await lieDown(dog);
      dogBusy = false;
    }
  }
  const catIdle = () => pickOne([catStroll, catWash, catWash, catMoth])();
  const dogIdle = () => pickOne([dogTrick, dogFetch, dogShake])();
  petMoves = { cat: catStroll, dog: dogTrick, bauble: batBauble, wash: catWash, moth: catMoth, fetch: dogFetch, shake: dogShake };

  // Click the floor and the dog trots over (it stays clear of the card and crate on the right).
  stage.addEventListener('click', async (event) => {
    if (event.target.closest('button, a, input, dialog, .tv-set')) return;
    const point = stagePoint(stage, event);
    // The cat glances toward clicks.
    if (visible(cat) && !catBusy) {
      cat.classList.remove('look-left', 'look-right');
      cat.classList.add(point.x < 806 ? 'look-left' : 'look-right');
      clearTimeout(lookTimer);
      lookTimer = setTimeout(() => cat.classList.remove('look-left', 'look-right'), 2200);
    }
    if (!visible(dog) || dogBusy || point.y < 640) return;
    dogBusy = true;
    clearTimeout(dogAway);
    try {
      // The dog's centre is about 85px in from its left edge. Its bed is at x 60, or by the
      // counter (x 1040) in the café, where it trots only as far as the crate.
      const base = dog.offsetLeft;
      const [min, max] = base > 500 ? [-170, 40] : [0, 600];
      const target = Math.round(Math.min(max, Math.max(min, point.x - base - 85)));
      await walk(dog, target, 160);
    } finally {
      await lieDown(dog);
      dogBusy = false;
    }
    // After a while it goes back to its cushion.
    dogAway = setTimeout(async () => {
      if (dogBusy) return;
      dogBusy = true;
      try { await walk(dog, 0, 110); } finally { await lieDown(dog); dogBusy = false; }
    }, 20000);
  });

  const every = (fn, min, max) => {
    const next = () => setTimeout(async () => { await fn(); next(); }, between(min, max));
    next();
  };
  every(catIdle, 28000, 65000);
  every(dogIdle, 28000, 65000);
}

// Click the fish tank to sprinkle food; the fish swim up for it.
export function initFishTank() {
  const tank = document.getElementById('fish-tank');
  let timer = null;
  tank.addEventListener('click', () => {
    sfx.bubbles();
    tank.classList.remove('fed');
    void tank.offsetWidth;
    tank.classList.add('fed');
    clearTimeout(timer);
    timer = setTimeout(() => tank.classList.remove('fed'), 4500);
  });
}

// Click the lamp to switch it on or off; the room dims when it's off.
export function initLamp(decor) {
  const button = document.getElementById('lamp-switch');
  const sync = () => {
    const on = decor.get('lamp') === 'on';
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Turn the lamp off' : 'Turn the lamp on';
  };
  button.addEventListener('click', () => {
    sfx.click();
    decor.set('lamp', decor.get('lamp') === 'on' ? 'off' : 'on');
  });
  // Also follows changes made elsewhere (the sleep timer, presets).
  new MutationObserver(sync).observe(document.getElementById('stage'), { attributes: true, attributeFilter: ['data-lamp'] });
  sync();
}

// City windows switch off and on now and then, like people going to bed or getting up.
export function initCityLife() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(() => {
    const lit = document.querySelectorAll('#buildings .lit');
    if (!lit.length) return;
    const dark = document.querySelectorAll('#buildings .lit.dark');
    // Keep roughly one window in twelve dark at a time.
    if (dark.length > lit.length / 12) dark[Math.floor(Math.random() * dark.length)].classList.remove('dark');
    lit[Math.floor(Math.random() * lit.length)].classList.toggle('dark');
  }, 1400);
}

// Seasonal extras around the window (rain and snow are drawn by js/weather.js).
export function buildWeather() {
  const rnd = seeded(7);

  // Seasonal petals or leaves falling past the window.
  const falling = [];
  for (let i = 0; i < 14; i++) {
    const item = document.createElement('i');
    item.className = 'fall-item';
    Object.assign(item.style, {
      left: `${Math.round(rnd() * 470)}px`,
      animationDuration: `${(8 + rnd() * 7).toFixed(1)}s`,
      animationDelay: `${(-rnd() * 15).toFixed(1)}s`,
    });
    item.style.setProperty('--y', `${Math.round(20 + rnd() * 280)}px`);
    falling.push(item);
  }
  document.getElementById('season-fall').replaceChildren(...falling);

  // Petals or leaves stuck to wet glass.
  const stuck = [[60, 120, 20], [190, 210, -30], [300, 80, 45], [420, 160, 10], [250, 260, -15], [470, 50, 60], [120, 250, 30]];
  document.getElementById('stuck').replaceChildren(...stuck.map(([x, y, r]) => {
    const item = document.createElement('i');
    Object.assign(item.style, { left: `${x}px`, top: `${y}px`, transform: `rotate(${r}deg)` });
    return item;
  }));

  // Summer fireflies over the street.
  const flies = [];
  for (let i = 0; i < 9; i++) {
    const fly = document.createElement('div');
    fly.className = 'firefly';
    Object.assign(fly.style, {
      left: `${Math.round(30 + rnd() * 450)}px`,
      top: `${Math.round(180 + rnd() * 120)}px`,
      animationDuration: `${(5 + rnd() * 4).toFixed(1)}s`,
      animationDelay: `${(-rnd() * 9).toFixed(1)}s`,
    });
    flies.push(fly);
  }
  document.getElementById('fireflies').replaceChildren(...flies);
}

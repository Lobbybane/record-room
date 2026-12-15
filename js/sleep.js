// The sleep timer: after the chosen time the music fades out, the lamp goes off and the
// group dozes. It lasts for this visit only. Pick a ready-made length, any length you like
// ("Stop after", hours and minutes), or a clock time ("Stop at", e.g. 11:30 pm).

const CHOICES = [0, 15, 30, 45, 60, 90];
const MAX_MINUTES = 24 * 60;
let endsAt = 0;
let timer = 0;
let ending = () => {};
let lastLength = 20; // the last "Stop after" length, to start the pickers from
const listeners = new Set();

export function onSleepChange(fn) { listeners.add(fn); }
const changed = () => listeners.forEach((fn) => fn());

// Minutes left (rounded up), or 0 when the timer is off.
export function sleepMinutesLeft() {
  return endsAt ? Math.max(1, Math.ceil((endsAt - Date.now()) / 60000)) : 0;
}

// "1 h 20 min", "45 min", "2 h".
export function lengthText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ');
}

// What the panel row and the record's menu show, e.g. "1 h 20 min left".
export function sleepLeftText() {
  return endsAt ? `${lengthText(sleepMinutesLeft())} left` : '';
}

const clock = (date) => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function finish() {
  clearTimeout(timer);
  endsAt = 0;
  changed();
  ending();
}

export function setSleepTimer(minutes) {
  clearTimeout(timer);
  const length = Math.min(MAX_MINUTES, Math.max(0, minutes));
  endsAt = length > 0 ? Date.now() + length * 60000 : 0;
  if (endsAt) timer = setTimeout(finish, length * 60000);
  changed();
}

// Stop at a clock time ("23:30"): today, or tomorrow if that time has already gone by.
export function setSleepUntil(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return;
  const now = new Date();
  const at = new Date(now);
  at.setHours(h, m, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  setSleepTimer((at - now) / 60000);
}

export function initSleepTimer({ onEnd }) {
  ending = onEnd;
  setInterval(() => {
    if (!endsAt) return;
    // A phone that slept can hold timers back: end on time by the clock as well.
    if (Date.now() >= endsAt) finish();
    else changed();
  }, 20_000);
}

// The "Sleep timer" page in Decorate (a custom panel page).
export const sleepPage = {
  label: 'Sleep timer',
  value: () => (endsAt ? sleepLeftText() : 'Off'),
  build(scroll, { el, back }) {
    const group = el('div', { className: 'ios-group', role: 'radiogroup' });
    group.setAttribute('aria-label', 'Sleep timer');
    for (const minutes of CHOICES) {
      const on = minutes === 0 ? !endsAt : false;
      const row = el('button', { type: 'button', className: 'ios-row ios-option with-check' },
        el('span', { className: 'ios-label', textContent: minutes ? lengthText(minutes).replace(' min', ' minutes').replace('1 h 30 minutes', '1½ hours').replace(/^1 h$/, '1 hour') : 'Off' }));
      row.setAttribute('role', 'radio');
      row.setAttribute('aria-checked', String(on));
      row.insertAdjacentHTML('beforeend', `<svg class="ios-check" viewBox="0 0 16 13" width="16" height="13" aria-hidden="true" style="visibility:${on ? 'visible' : 'hidden'}"><path d="M1.5 7l4.5 4.5L14.5 1.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
      row.addEventListener('click', () => { setSleepTimer(minutes); back(); });
      group.append(row);
    }
    scroll.append(group, el('p', {
      className: 'ios-footer',
      textContent: endsAt
        ? `The music fades out at ${clock(new Date(endsAt))} (${sleepLeftText()}). Choosing a time starts the timer again.`
        : 'When the time is up, the music fades out, the lamp switches off and everyone dozes off.',
    }));

    // Your own length: any hours and minutes.
    scroll.append(el('h3', { className: 'ios-header', textContent: 'Stop after' }));
    const hours = el('select', { className: 'ios-select sleep-pick' });
    hours.setAttribute('aria-label', 'Hours');
    for (let h = 0; h <= 12; h++) hours.append(el('option', { value: h, textContent: `${h} h` }));
    const mins = el('select', { className: 'ios-select sleep-pick' });
    mins.setAttribute('aria-label', 'Minutes');
    for (let m = 0; m < 60; m++) mins.append(el('option', { value: m, textContent: `${m} min` }));
    hours.value = String(Math.floor(lastLength / 60));
    mins.value = String(lastLength % 60);
    const startAfter = el('button', { type: 'button', className: 'ios-row ios-action tint' });
    const label = () => {
      const total = Number(hours.value) * 60 + Number(mins.value);
      startAfter.textContent = total ? `Start: ${lengthText(total)}` : 'Pick a length';
      startAfter.disabled = !total;
    };
    hours.addEventListener('change', label);
    mins.addEventListener('change', label);
    label();
    startAfter.addEventListener('click', () => {
      const total = Number(hours.value) * 60 + Number(mins.value);
      if (!total) return;
      lastLength = total;
      setSleepTimer(total);
      back();
    });
    scroll.append(el('div', { className: 'ios-group' },
      el('div', { className: 'ios-row sleep-pickers' }, el('span', { className: 'ios-label', textContent: 'Length' }), hours, mins),
      startAfter));

    // A clock time: stop at 11:30 pm (tomorrow if that time has gone by today).
    scroll.append(el('h3', { className: 'ios-header', textContent: 'Stop at' }));
    const soon = new Date(endsAt || Date.now() + 60 * 60000);
    soon.setMinutes(Math.ceil(soon.getMinutes() / 5) * 5, 0, 0);
    const at = el('input', { type: 'time', className: 'sleep-time', value: `${String(soon.getHours()).padStart(2, '0')}:${String(soon.getMinutes()).padStart(2, '0')}` });
    at.setAttribute('aria-label', 'Stop at');
    const startAt = el('button', { type: 'button', className: 'ios-row ios-action tint', textContent: 'Start' });
    const atLabel = () => {
      const [h, m] = at.value.split(':').map(Number);
      if (!Number.isFinite(h)) { startAt.textContent = 'Pick a time'; startAt.disabled = true; return; }
      const when = new Date(); when.setHours(h, m, 0, 0);
      const tomorrow = when <= new Date();
      startAt.textContent = `Start: until ${clock(when)}${tomorrow ? ' tomorrow' : ''}`;
      startAt.disabled = false;
    };
    at.addEventListener('input', atLabel);
    at.addEventListener('change', atLabel);
    atLabel();
    startAt.addEventListener('click', () => { if (at.value) { setSleepUntil(at.value); back(); } });
    scroll.append(el('div', { className: 'ios-group' },
      el('label', { className: 'ios-row ios-field' }, el('span', { className: 'ios-label', textContent: 'Time' }), at),
      startAt),
    el('p', { className: 'ios-footer', textContent: 'Up to a day ahead. It’s for this visit only: if you close the page, the timer stops.' }));
  },
};

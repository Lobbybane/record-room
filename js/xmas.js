// Christmas in every room (data-holiday~="winter"; the café has its own, js/cafe.js + the
// .xmas-cafe layers): a tree at the front right with presents that pile up day by day and
// lights you tap to change, Christmas Eve (milk and cookies) and Christmas morning
// (crumbs, full stockings, opened presents, pyjamas). Santa's sleigh is js/sleigh.js.

import { sfx } from './sounds.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

// The café tree (index.html) is drawn around x 400 with its skirt at y 606. The room tree is
// a copy, a little smaller, standing in front of the record cabinet.
const TREE = { x: 1135, y: 792, k: 0.9 };

// Present slots in stage pixels, in the order they arrive (the middle ones first so any
// number looks like a pile): x, bottom, width, height, paper, ribbon, pattern.
const PRESENTS = [
  [1112, 806, 40, 30, '#D63A4A', '#F4ECFF', ''],
  [1158, 808, 34, 24, '#2E8A5E', '#F2C14E', 'dots'],
  [1076, 810, 30, 22, '#4F7FD9', '#F4ECFF', 'stripes'],
  [1194, 812, 30, 20, '#F2C14E', '#D63A4A', ''],
  [1140, 816, 26, 16, '#F28DB2', '#FFFFFF', 'dots'],
  [1042, 812, 32, 26, '#8E6CC8', '#FFD38A', ''],
  [1222, 814, 26, 30, '#3FB2A8', '#F4ECFF', 'stripes'],
  [1096, 818, 22, 14, '#F4ECFF', '#D63A4A', ''],
  [1176, 820, 24, 15, '#D63A4A', '#2E8A5E', 'dots'],
];

// How many presents are under the tree: one more every few days of December.
export function presentsFor(date, preview) {
  if (preview) return PRESENTS.length;
  if (date.getMonth() !== 11) return 0;
  return Math.min(PRESENTS.length, 1 + Math.floor(date.getDate() / 3));
}

function present([x, bottom, w, h, paper, ribbon, pattern], i) {
  const top = bottom - h;
  const g = svg('g', { class: 'room-present' });
  g.style.setProperty('--d', `${i * 0.05}s`);
  g.append(svg('rect', { x: x - w / 2, y: top, width: w, height: h, rx: 1.5, fill: paper }));
  if (pattern === 'dots') {
    for (let dx = -w / 2 + 5; dx < w / 2 - 2; dx += 8) {
      for (let dy = 5; dy < h - 2; dy += 7) g.append(svg('circle', { cx: x + dx + ((dy / 7) % 2) * 3, cy: top + dy, r: 1.2, fill: '#FFFFFF', opacity: 0.55 }));
    }
  } else if (pattern === 'stripes') {
    for (let dx = -w / 2 + 4; dx < w / 2; dx += 7) g.append(svg('rect', { x: x + dx, y: top, width: 2.4, height: h, fill: '#FFFFFF', opacity: 0.35 }));
  }
  g.append(svg('rect', { x: x - w / 2, y: top, width: w, height: Math.min(5, h * 0.2), fill: '#000', opacity: 0.12 }));
  g.append(svg('rect', { x: x - 2.2, y: top, width: 4.4, height: h, fill: ribbon }));
  g.append(svg('rect', { x: x - w / 2, y: top + h * 0.45, width: w, height: 3.6, fill: ribbon, opacity: 0.9 }));
  // The bow: two loops and a knot.
  g.append(svg('path', { d: `M${x} ${top} q-9 -9 -10 -2 q1 4 10 2 q9 2 10 -2 q-1 -7 -10 2 z`, fill: ribbon }));
  g.append(svg('circle', { cx: x, cy: top - 0.5, r: 2.2, fill: ribbon }));
  return g;
}

// Christmas morning: open boxes, lids beside them, crumpled paper and loose ribbon.
function openedPile() {
  const g = svg('g', { class: 'opened-pile' });
  const boxes = [[1100, 808, 38, 18, '#D63A4A'], [1168, 812, 34, 16, '#2E8A5E'], [1060, 814, 28, 14, '#4F7FD9'], [1214, 814, 26, 14, '#F2C14E']];
  for (const [x, bottom, w, h, paper] of boxes) {
    g.append(svg('path', { d: `M${x - w / 2} ${bottom - h} h${w} l-3 ${h} h${-(w - 6)} z`, fill: '#C9A57A' }));
    g.append(svg('path', { d: `M${x - w / 2 + 3} ${bottom - h + 2} h${w - 6} v3 h${-(w - 6)} z`, fill: '#8C6A48', opacity: 0.6 }));
    // Tissue paper spilling out.
    g.append(svg('path', { d: `M${x - w / 2 + 4} ${bottom - h} q4 -9 9 -2 q4 -8 9 0 q4 -7 8 1`, fill: '#FFF1F6', stroke: '#F7C8DA', 'stroke-width': 0.8 }));
    // The lid, tipped over beside the box.
    g.append(svg('rect', { x: x + w / 2 - 2, y: bottom - 6, width: w * 0.8, height: 6, rx: 1, fill: paper, transform: `rotate(-14 ${x + w / 2} ${bottom})` }));
  }
  const paper = [['#D63A4A', 1040, 812], ['#F2C14E', 1132, 818], ['#4F7FD9', 1190, 818], ['#F28DB2', 1080, 818], ['#2E8A5E', 1236, 806], ['#8E6CC8', 1150, 800]];
  for (const [fill, x, y] of paper) {
    g.append(svg('path', { d: `M${x} ${y} l7 -6 l6 3 l5 -5 l4 7 l-6 4 l2 5 l-9 -1 l-6 3 z`, fill, stroke: '#000', 'stroke-opacity': 0.12, 'stroke-width': 0.6 }));
  }
  g.append(svg('path', { d: 'M1118 818 q10 -10 18 -2 q8 8 16 -4 q6 -8 12 0', fill: 'none', stroke: '#F2C14E', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
  g.append(svg('path', { d: 'M1046 804 q6 -8 12 -1 q5 6 11 -3', fill: 'none', stroke: '#F4ECFF', 'stroke-width': 2, 'stroke-linecap': 'round' }));
  return g;
}

// The tree's light patterns, changed with a tap.
const PATTERNS = [['twinkle', 'Twinkle'], ['chase', 'Chasing lights'], ['breathe', 'Slow glow'], ['flash', 'Party flash'], ['steady', 'Steady']];
const PATTERN_KEY = 'record-room:tree-lights';

export function initXmas(stage) {
  const layer = document.getElementById('room-tree');
  const button = document.getElementById('tree-btn');
  const label = document.getElementById('tree-label');
  const big = document.querySelector('.xmas-tree-big');
  if (!layer || !big) return { update() {} };

  // Copy the café tree (its presents are replaced by our own pile) and its glow gradients.
  const defs = svg('defs');
  for (const id of ['xtree-glow', 'xstar-glow']) {
    const grad = document.getElementById(id)?.cloneNode(true);
    if (grad) { grad.id = `rt-${id}`; defs.append(grad); }
  }
  const tree = big.cloneNode(true);
  tree.setAttribute('class', 'room-tree-art');
  tree.querySelectorAll('.present').forEach((p) => p.remove());
  tree.querySelectorAll('[fill^="url(#x"]').forEach((el) => el.setAttribute('fill', el.getAttribute('fill').replace('url(#', 'url(#rt-')));
  tree.querySelectorAll('.tl').forEach((bulb, i) => bulb.style.setProperty('--i', i));
  const placed = svg('g', { class: 'room-tree', transform: `translate(${TREE.x - 400 * TREE.k} ${TREE.y - 606 * TREE.k}) scale(${TREE.k})` });
  placed.append(tree);
  const pile = svg('g', { class: 'present-pile' });
  PRESENTS.forEach((slot, i) => pile.append(present(slot, i)));
  layer.replaceChildren(defs, placed, pile, openedPile());

  let pattern = 0;
  try { pattern = Math.max(0, PATTERNS.findIndex(([key]) => key === localStorage.getItem(PATTERN_KEY))); } catch { /* no storage */ }
  const showPattern = () => { layer.dataset.pattern = PATTERNS[pattern][0]; };
  showPattern();
  let labelTimer = 0;
  button?.addEventListener('click', () => {
    pattern = (pattern + 1) % PATTERNS.length;
    showPattern();
    try { localStorage.setItem(PATTERN_KEY, PATTERNS[pattern][0]); } catch { /* fine */ }
    sfx.sparkle();
    layer.classList.remove('star-pop');
    void layer.getBoundingClientRect();
    layer.classList.add('star-pop');
    if (label) {
      label.textContent = `✨ ${PATTERNS[pattern][1]}`;
      label.classList.add('shown');
      clearTimeout(labelTimer);
      labelTimer = setTimeout(() => label.classList.remove('shown'), 1600);
    }
  });

  // Called whenever the decorations or the date may have changed (decor's onApply; decor sets
  // data-xmas to season / eve / morning).
  function update({ preview = false } = {}) {
    const count = presentsFor(new Date(), preview);
    pile.querySelectorAll('.room-present').forEach((p, i) => p.classList.toggle('shown', i < count));
  }
  return { update };
}

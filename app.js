'use strict';
/* The city: one building per task, one block per occupation, one district per job family. Data and grades: https://jagged-frontier-map.netlify.app/ */
const $ = (s, el = document) => el.querySelector(s), SITE = 'https://jagged-frontier-map.netlify.app/';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;

/* ---------- words and bands, as on the site ---------- */
const fmt = n => Number(n).toLocaleString('en-US'), plural = (n, a, b) => `${fmt(n)} ${n === 1 ? a : b || a + 's'}`, sentence = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const dec = v => v > 0 && v < .05 ? 'under 0.1' : v >= 9.95 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(Number.isInteger(v) ? 0 : 1);
const mins = v => v < .05 ? '0 min' : v < 1 ? '<1 min' : v < 89.5 ? `${Math.round(v)} min` : `${dec(v / 60)} h`, minutes = v => v < .05 ? 'nothing' : v < 1 ? 'under a minute' : v < 89.5 ? plural(Math.round(v), 'minute') : `${dec(v / 60)} hours`;
const hours = v => v < .95 ? minutes(60 * v) : plural(+dec(v), 'hour'), hrs = v => v < .95 ? mins(60 * v) : `${+dec(v)} h`;
const WAY = {
  t: { n: 'Time left', h: 'What is left for a person to do', band: ['', 'Over 2 hours', '45 minutes to 2 hours', '15 to 45 minutes', 'Up to 15 minutes', 'No human effort needed'], of: v => v < .05 ? 5 : v < 15.5 ? 4 : v < 45.5 ? 3 : v < 120.5 ? 2 : 1, val: r => r.left },
  s: { n: 'Time saved', h: 'Hours saved on one task', band: ['', 'Under 5 hours', '5 to 10 hours', '10 to 20 hours', '20 to 40 hours', 'Over 40 hours'], of: v => v >= 40.5 ? 5 : v >= 19.5 ? 4 : v >= 9.95 ? 3 : v >= 4.95 ? 2 : 1, val: r => Math.max(0, r.hours - r.left / 60) },
  m: { n: 'Mistakes', h: 'Mistakes that matter', band: ['', 'Seven or more', 'Four to six', 'Two or three', 'One', 'None'], of: v => v < .5 ? 5 : v < 1.5 ? 4 : v < 3.5 ? 3 : v < 6.5 ? 2 : 1, val: r => r.m } };
const NEEDS = ['', 'hands-on work', 'being there in person', 'live contact with people', 'leading people'], ZONE = ['Not rated', 'Little or none', 'High school or some training', 'Vocational or associate degree', 'Bachelor’s degree', 'Graduate degree'];
const HOPE = { 1: 'yes', 2: 'yes', 0: 'no' };

/* ---------- colors: the site's own, by day and by night ---------- */
/* 0 not computer work, 1 partly, 2 no result, 3-7 the five grades, 8-12 hours saved, 13 predicted, 14-17 in use */
const DAY = '#fdfcf8 #ece7d9 #dcd5bf #a8201a #e2703a #ebb93d #3fa796 #0d5f73 #7fc378 #55a85d #298646 #0b6135 #003e24 #4c35a0 #123f8c #3f7bd0 #8fb6ea #cfe0f6'.split(' '), NIGHT = '#25404a #2f4e59 #3b5c67 #d8433b #ee8650 #f3cb5c #56c4b1 #9be7f0 #3d8b57 #5aa96c #7fc587 #abdfa6 #dcf7cf #c3b2ff #c9e4ff #6aa8ec #3a6fb8 #294d7c'.split(' ');
const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255), flat = l => new Float32Array(l.flatMap(rgb));
/* ground: open water, water at the shore, parks, streets, sidewalks, lane marks, the river wall, piers */
const LOOK = {
  day: { night: 0, haze: rgb('#dfe6e2'), sky: rgb('#6fa8cc'), hawk: flat(['#7a5636', '#3a291c', '#e6d3b3', '#b4532a', '#2c2a28', '#6d4a30']), pal: flat(DAY), ground: flat(['#6f9dad', '#8bb4be', '#8fae6d', '#5d6266', '#cfc9bb', '#e9e3cf', '#8a8375', '#a89c86']), road: rgb('#ffffff'), hot: rgb('#e0007a'), edge: rgb('#111111'), pane: rgb('#14252d'), lamp: rgb('#fff6c9'), props: flat(['#5f8a4a', '#6b5a45', '#f5b700', '#23282c']) },
  dark: { night: 1, haze: rgb('#12222c'), sky: rgb('#050a10'), hawk: flat(['#8a6644', '#4a3626', '#d8c4a4', '#c2602f', '#c9c2b8', '#80593b']), pal: flat(NIGHT), ground: flat(['#081319', '#0c1c25', '#1c3527', '#0b1216', '#1a2a31', '#4a5a60', '#0a1114', '#18242a']), road: rgb('#c9d8dc'), hot: rgb('#ff8cc6'), edge: rgb('#ffffff'), pane: rgb('#071015'), lamp: rgb('#ffe9a3'), props: flat(['#24452f', '#2a2620', '#e0a800', '#0a0d10']) } };
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
let C = LOOK.day;

/* ---------- state ---------- */
let T, CITY, FAM, JOB, N, BYID = new Map(), TEXT = {}, HB, HT, CO, dirty = true; /* HB: height of the sign, HT: 0 to 1, how much of a tower stands under it */
let LEVEL = 'e', TEAM = 0, BY = 't', SRC = 'us', show = Array(18).fill(1), sel = -1, selJob = -1, selFam = -1, hover = -1;
let W = 0, H = 0, DPR = 1, padL = 0, padR = 0, padT = 0, padB = 0, tGrow = 0, growAt = 0, growMs = 2600;
let HAWK = null, EX = 1, TALL = 1, TOP = 'low'; /* EX: how far towers rise at this zoom, TALL: the reader's own setting, TOP: whether tall means low or high AI penetration */
const FOV = .52, TAN = Math.tan(FOV / 2), cam = { x: 0, y: 0, z: 0, s: 4, a: 0, p: 0 }; let home = { ...cam }, flight = null, fitS = 4; /* s: pixels per unit; a and p: turn and tilt on top of those that come with the zoom */

/* one grade: the first try, or what the team of AIs made of it */
function row(i, l = LEVEL, team = TEAM) { const r = T[i][l === 'e' ? 13 : 14]; if (!r) return null; const o = { title: r[0], m: r[1], left: r[2], hours: r[3], ai: r[4], slips: r[5], none: r[6], read: r[7] }; if (!team) return o; const c = T[i][l === 'e' ? 15 : 16]; if (!c) return null; [o.m, o.left, o.ai, o.slips, o.none, o.read] = c; return o; }
const why = (i, l = LEVEL) => T[i][l === 'e' ? 19 : 20] || '', nameOf = i => row(i, LEVEL, 0)?.title || row(i, 'e', 0)?.title || T[i][11];
const hoped = i => T[i][7] === '1' || T[i][7] === '2';
function codeOf(i) {
  if (SRC === 'pred') return hoped(i) ? 13 : T[i][7] === '0' ? 0 : 2; if (SRC === 'used') { const n = T[i][9]; return n >= 1000 ? 14 : n >= 100 ? 15 : n ? 16 : 0; }
  const r = row(i); return r ? (BY === 's' ? 7 : 2) + WAY[BY].of(Math.fround(WAY[BY].val(r))) : 2 - T[i][2]; /* fround: the site keeps these numbers in 32 bits, which decides a few that lie on an edge */
}
/* the few words that a hexagon shows on the site */
function headline(i) {
  if (SRC === 'pred') return hoped(i) ? 'Expected' : T[i][7] === '0' ? 'Not expected' : 'No label'; if (SRC === 'used') return T[i][9] ? `${fmt(T[i][9])} conversations` : 'Not listed';
  const r = row(i); if (!r) return T[i][2] ? '' : 'No result'; return BY === 'm' ? r.m ? plural(r.m, 'mistake') : 'No mistake that matters' : BY === 's' ? `${sentence(hours(WAY.s.val(r)))} saved` : r.left ? `${mins(r.left)} left to do` : 'Nothing left to do';
}
/* AI penetration: the share of a task's time that the AI takes off a person. For a task that was tried, what is saved of the hours from scratch; for one that is partly computer work, the part at the computer, which was not tested; for the rest nothing. null: no result */
const reach = i => { const t = T[i]; if (t[2]) return t[2] === 1 ? t[6] / 100 : 0; const r = row(i) || row(i, LEVEL, 0) || row(i, 'e', 0); return r ? Math.max(0, 1 - r.left / 60 / r.hours) : null; };
/* One color, one height. The place of a color in the key, from what the AI can do by itself (0) to what it cannot (1), is the height of the tower; the switch turns it around */
const place = k => SRC === 'pred' ? { 13: 0, 2: .5, 0: 1 }[k] : SRC === 'used' ? { 14: 0, 15: 1 / 3, 16: 2 / 3, 0: 1 }[k] : (k > 7 ? 12 - k : k > 2 ? 7 - k : 5) / 5, tower = k => TOP === 'low' ? place(k) : 1 - place(k);
const base = i => lot(i) ? .035 : CROWN, tallAt = i => HB[i] + HT[i] * EX, upOf = f => f.up * EX * HILL / TOWER, famOf = i => FAM[JOB[T[i][1]].f], raised = (y, f) => y + 4 * Math.round(f.up * 1000), /* the ground under a building; y with the height of the ground packed in, for the lettering */ pc = v => v == null ? 'no result' : v > 0 && v < .005 ? 'under 1%' : v < 1 && v > .995 ? 'over 99%' : Math.round(100 * v) + '%';
function tally(first) {
  for (const o of [...FAM, ...JOB]) { const S = o.cells.map(reach).filter(v => v != null); o.ai = S.reduce((a, b) => a + b, 0) / S.length; o.mid = TOP === 'low' ? 1 - o.ai : o.ai; }
  for (let i = 0; i < N; i++) {
    const o = i * 10, c = codeOf(i), h = lot(i) ? 0 : tower(c); INST[o + 2] = HB[i] = base(i); INST[o + 3] = first ? h : INST[o + 4]; INST[o + 4] = HT[i] = h; INST[o + 6] = first ? c : INST[o + 7]; INST[o + 7] = c; CO[i] = c; INST[o + 9] = first ? famOf(i).up || 0 : INST[o + 8];
  }
  for (const o of [...FAM, ...JOB]) { const R = o.cells.map(i => row(i)).filter(Boolean); o.n = R.length; o.av = R.length ? R.reduce((a, r) => a + WAY[BY].val(r), 0) / R.length : null; o.free = R.filter(r => r.left < .05).length; o.most = Math.max(...o.cells.map(i => HT[i])); o.tall = o.cells.reduce((a, i) => a + HT[i], 0) / o.cells.length; }
  /* the ground follows the AI penetration of the whole district, empty lots included: 0 for the lowest district, 1 for the highest */
  const m = FAM.map(f => f.mid), a = Math.min(...m), b = Math.max(...m); for (const f of FAM) { f.was = f.up ?? 0; f.up = b > a ? (f.mid - a) / (b - a) : 0; if (first) f.was = f.up; } for (let i = 0; i < N; i++) { INST[i * 10 + 8] = famOf(i).up; if (first) INST[i * 10 + 9] = INST[i * 10 + 8]; } ground();
}
const avg = o => o.av == null ? '' : BY === 't' ? o.av < .05 ? 'nothing left to do' : `${mins(o.av)} left a task` : BY === 's' ? `${hrs(o.av)} saved a task` : `${dec(o.av)} mistakes a task`;
function change(f) { f(); show.fill(1); tally(); sendBoxes(); clearText(); grow(still ? 1 : 1500); key(); if (sel >= 0) taskPanel(sel); else if (selJob >= 0) jobPanel(selJob); else if (selFam >= 0) famPanel(selFam); if (LEVEL === 'h') texts('h'); dirty = true; }
/* everything that lies on the ground of a district goes up and down with it */
function ground() {
  send('hill', FAM.flatMap(f => [f.box[0] - HEM, f.box[1] - HEM, f.box[2] + HEM, f.box[3] + HEM, f.was, f.up])); JOB.forEach((j, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, BUF.flat); gl.bufferSubData(gl.ARRAY_BUFFER, (PADS + k * 8 + 6) * 4, new Float32Array([FAM[j.f].up])); });
  send('trees', CITY.lots.flatMap(l => [l[0], l[1], l.s + 4 * Math.round(FAM[(l.j ||= JOB.find(j => l[0] > j.box[0] && l[0] < j.box[2] && l[1] > j.box[1] && l[1] < j.box[3])).f].up * 1000), 0])); if (ROADS) unword(ROADS); ROADS = roads();
}
const HEM = 1.4; /* the sidewalk of a district along its avenues */
let PADS = 0, RISE = 0, LOT; /* LOT: for each task, whether it is an empty lot */
/* who stands at the back of a block: the tallest, so that nothing hides what is lower. The order is that of everyday work after one try, so buildings change places only when the switch turns the heights around */
const rank = i => { if (lot(i)) return -1; const r = row(i, 'e', 0), k = r ? 5 - WAY.t.of(r.left) : 5; return TOP === 'low' ? k : 5 - k; };
function settle() {
  for (const j of JOB) {
    const mid = (j.box[1] + j.box[3]) / 2, back = j.cells.filter(i => T[i][4] < mid), top = new Set([...j.cells].sort((a, b) => rank(b) - rank(a) || a - b).slice(0, back.length)), out = back.filter(i => !top.has(i)), into = j.cells.filter(i => T[i][4] > mid && top.has(i));
    out.forEach((i, k) => { const m = into[k]; [T[i][3], T[m][3]] = [T[m][3], T[i][3]]; [T[i][4], T[m][4]] = [T[m][4], T[i][4]]; }); for (const i of j.cells) { INST[i * 10] = T[i][3]; INST[i * 10 + 1] = T[i][4]; }
  }
}
function turnOver(top) { if (top === TOP) return; change(() => { TOP = top; settle(); }); if (sel >= 0) route('task-' + T[sel][0]); }
const grow = (ms, rise = 0) => { RISE = rise; tGrow = still ? 1 : 0; growAt = performance.now(); growMs = ms; };

/* ---------- lettering ---------- */
let OUT = [], FLAT = 0; const lot = i => T[i][2] > 0; /* lot: a task that was not tried. FLAT marks letters that lie on an empty lot */
const CACHE = new Map(); let ROADS = null, SIDE_ = null;
const clearText = () => { for (const w of CACHE.values()) unword(w); CACHE.clear(); if (SIDE_) { unword(SIDE_); SIDE_ = null; } };
/* one line. at: middle of the building, height, color; kind: 0 roof, 1 front, 2 side, 3 road */
function line(at, kind, u, v, em, w, s, soft = 0) { const W_ = WIDTH[w]; for (const c of s) { const k = CODE_OF.get(c); if (k === undefined) { u += .3 * em; continue; } if (c !== ' ') OUT.push(at[0], at[1], at[2], at[3], u, v, em, k + w * SIGNS.length + 512 * kind + 2048 * soft + FLAT); u += W_[c] * em; } }
/* the largest letters at which a text fits a box */
function fit(s, w, bw, bh, hi, lo, lh = 1.08) { let em = hi, L; for (; ; em *= .94) { em = Math.max(em, lo); L = wrap(s, w, bw / em); if ((L.length * em * lh <= bh && Math.max(...L.map(l => measure(l, w))) * em <= bw + 1e-6) || em <= lo) break; } const max = Math.max(1, Math.floor(bh / em / lh + 1e-6)); if (L.length > max) { L = L.slice(0, max); L[max - 1] = L[max - 1].replace(/[\s,;.]*\S*$/, '') + '…'; } return { L, em, h: L.length * em * lh, lh: em * lh }; }
const share = i => T[i][9] ? `Claude use: ${fmt(T[i][9])} of 2 million conversations${T[i][10] >= 0 ? `, ${T[i][10]}% successful` : ''}` : 'Claude use: too rare to be listed';
const guess = i => { const h = HOPE[T[i][7]], g = HOPE[T[i][8]]; return !h && !g ? 'Could AI halve the time? No label' : h === g ? `Could AI halve the time? ${sentence(h)}, said people and GPT-4` : `Could AI halve the time? ${sentence(h || 'no label')}, said people. ${sentence(g || 'no label')}, said GPT-4`; };
function verdict(i, x, l = LEVEL) { const r = row(i, l, 0); return x[2] || `The judges would use the work as it is. But the testers confirmed ${r.m > 1 ? `${r.m} mistakes that matter, and those have` : 'a mistake that matters, and that has'} to be put right first.`; }
/* what is written on one building. deep: the facts; otherwise its name, its result, its district and its occupation */
function letter(i, deep) {
  if (lot(i)) return lotLetter(i, deep);
  const t = T[i], at = [t[3], t[4], raised(HB[i], famOf(i)), CO[i] + 32 * Math.round(HT[i] * 4096)], r = row(i), one = row(i, LEVEL, 0), name = one ? one.title : t[11], head = headline(i), j = JOB[t[1]], f = FAM[j.f];
  const block = (kind, g, w, v, mid) => { g.L.forEach((l, k) => line(at, kind, mid ? -measure(l, w) * g.em / 2 : -.41, v + g.lh * (k + .8), g.em, w, l)); return v + g.h; };
  if (!deep) { /* the roof: the name above, then the result, the district and the occupation */
    const p = fit(f.s, 0, .82, .08, .072, .03), q = fit(j.t, 1, .82, .13, .072, .036), g = head && fit(head, 1, .82, .15, .135, .05), room = .84 - p.h - q.h - (g ? g.h : 0) - .03, n = fit(name, 1, .82, room, .16, .04); let v = -.42 + (room - n.h) / 2; block(0, n, 1, v, 1); v = -.42 + room; if (g) v = block(0, g, 1, v, 1); block(0, q, 1, block(0, p, 0, v + .03, 1), 1);
  }
  const p = fit(f.s, 0, .82, .062, .055, .03), q = fit(j.t, 1, .82, .105, .055, .032), n = fit(name, 1, .82, one ? .26 : .4, one ? .115 : .1, .036), g = one && fit(head, 1, .82, .12, .12, .05), y = .04 + n.h + .012, z = y + (g ? g.h + .012 : 0), end = z + p.h + q.h;
  if (!deep) { block(1, n, 1, .04); if (g) block(1, g, 1, y); block(1, q, 1, block(1, p, 0, z)); return; }
  let v = end + .022;
  if (one) {
    const e = .045, two = (a, b) => { line(at, 1, -.41, v + e, e, 0, a, 1); line(at, 1, .41 - measure(b, 1) * e, v + e, e, 1, b); v += e * 1.16; }, X = l => row(i, l, 0), Y = l => row(i, l, 1), short = q => q ? q.left ? `${mins(q.left)} left` : 'nothing left' : 'no result';
    two('AI penetration', pc(reach(i))); two('A person, from scratch', hours(one.hours)); if (r) { two(TEAM ? 'The team of AIs' : 'The AI', `${mins(r.ai)}, then ${mins(r.read)} to read`); two('Testers found', `${r.m ? plural(r.m, 'mistake') : 'no mistake'}, ${r.slips ? plural(r.slips, 'slip') : 'no slip'}`); two('Judges who say nothing is left', `${r.none} of 3`); }
    if (TEAM) two('After one try', short(X(LEVEL))); else two('After review by a team of AIs', short(Y(LEVEL))); const o = LEVEL === 'e' ? 'h' : 'e'; two(LEVEL === 'e' ? 'Demanding version' : 'Everyday version', X(o) ? `${short(row(i, o))} of ${hrs(X(o).hours)}` : 'no result');
    const s = t[LEVEL === 'e' ? 17 : 18]; if (s) two('Other companies’ AIs say', s.map(z => z[1] ? mins(z[1]) : 'nothing').join(' and ') + ' left');
    const x = TEXT[LEVEL]?.get(t[0]), full = CROWN - .04; v += .018; const parts = x ? [[x[1], 0], [verdict(i, x), 1], ['Best: ' + x[3], 0], ['O*NET task: ' + t[11], 0]] : [['O*NET task: ' + t[11], 0]], gap = .014; let em = .047, L; for (; ; em *= .95) { L = parts.map(p => wrap(p[0], p[1], .82 / em)); if (L.reduce((a, l) => a + l.length * em * 1.1 + gap, 0) <= full - v || em < .024) break; }
    parts.forEach((p, k) => { L[k].forEach(l => { v += em * 1.1; line(at, 1, -.41, v - em * .22, em, p[1], l, p[1] ? 0 : 1); }); v += gap; }); return;
  }
  const facts = [why(i) || 'No result for this assignment.', guess(i) + '.', share(i) + '.']; let em = .052, L; for (; ; em *= .95) { L = facts.map(p => wrap(p, 0, .82 / em)); if (L.reduce((a, l) => a + l.length * em * 1.1 + .01, 0) <= HB[i] - .03 - v || em < .022) break; }
  L.forEach((l, k) => { l.forEach(s => { v += em * 1.1; line(at, 1, -.41, v - em * .22, em, 0, s, k ? 1 : 0); }); v += .01; });
}
/* an empty lot: everything lies on the ground. The sheet is as wide as it is deep, so that it fits from every side */
function lotLetter(i, deep) {
  const t = T[i], at = [t[3], t[4], raised(HB[i], famOf(i)), CO[i]], j = JOB[t[1]], S = 1.2, x = -S / 2, head = SRC === 'us' ? '' : headline(i); FLAT = 4096;
  const p = fit(FAM[j.f].s, 0, S, .1, .09, .05), q = fit(j.t, 1, S, .17, .09, .05), h = head && fit(head, 1, S, .14, .12, .06), n = fit(t[11], 1, S, .46, .15, .05), all = [[n, 1, .02], ...(h ? [[h, 1, .02]] : []), [p, 0, 0], [q, 1, .03]]; let v = x + .01;
  for (const [g, w, gap] of all) { if (!deep) g.L.forEach((l, k) => line(at, 0, x, v + g.lh * (k + .8), g.em, w, l)); v += g.h + gap; }
  if (deep) { const facts = [t[2] === 1 ? `AI penetration ${pc(reach(i))}: the share of the time at a computer, not tested. It also needs ${NEEDS[t[5]] || 'something else'}.` : `AI penetration 0%: not computer work. Needs ${NEEDS[t[5]] || 'more than a computer'}, so it was not tried.`, ...(t[12] ? [`At a computer: ${t[12][0]}.`, `Not at a computer: ${t[12][1]}.`] : []), guess(i) + '.', share(i) + '.']; let em = .06, L; for (; ; em *= .95) { L = facts.map(s => wrap(s, 0, S / em)); if (L.reduce((a, l) => a + l.length * em * 1.1 + .01, 0) <= S / 2 - v || em < .022) break; }
    L.forEach((l, k) => { l.forEach(s => { v += em * 1.1; line(at, 0, x, v - em * .22, em, 0, s, k ? 1 : 0); }); v += .01; }); }
  FLAT = 0;
}
/* in flight: the name, the district and the occupation again on every band down the tower, so that they can be read from the street */
function bands(i) {
  const t = T[i], at = [t[3], t[4], raised(HB[i], famOf(i)), CO[i] + 32 * Math.round(HT[i] * 4096)], j = JOB[t[1]], rows = Math.floor(HT[i] * EX / FLOOR); if (!rows) return; const n = fit(row(i, LEVEL, 0)?.title || t[11], 1, .82, .3, .11, .036), p = fit(FAM[j.f].s, 0, .82, .07, .06, .03), q = fit(j.t, 1, .82, .13, .06, .034), all = n.h + p.h + q.h + .015;
  for (let k = 1; k <= rows; k++) { let v = HB[i] + k * FLOOR - BAND + (BAND - all) / 2; for (const [g, w, gap] of [[n, 1, .015], [p, 0, 0], [q, 1, 0]]) { g.L.forEach((l, m) => line(at, 1, -.41, v + g.lh * (m + .8), g.em, w, l)); v += g.h + gap; } }
}
/* the side of the chosen building: the mistakes, what is left to do, and what other studies say */
function sideSheet(i) {
  const t = T[i], one = row(i, LEVEL, 0); if (!one) return null; const x = TEXT[LEVEL]?.get(t[0]); if (!x) return null; OUT = []; const at = [t[3], t[4], raised(HB[i], famOf(i)), CO[i] + 32 * Math.round(HT[i] * 4096)], P = [], big = s => P.push([s, 1, 1.25]), li = s => P.push([s, 0, 1]);
  big(x[4].length ? `What the testers found wrong${TEAM ? ' after one try' : ''}` : 'The testers found no mistake that matters'); x[4].forEach(li); if (x[5].length) { big('What a person still has to do'); x[5].forEach(s => li(`${mins(s[1])}: ${s[0]}`)); } big('What other studies say'); li(guess(i) + ', in 2023.'); li(share(i) + ', February 2026.');
  let em = .05, L; const need = () => L.reduce((a, l, k) => a + l.length * em * P[k][2] * 1.1 + .016, 0); for (; ; em *= .95) { L = P.map(p => wrap(p[0], p[1], .82 / em / p[2])); if (need() <= CROWN - .1 || em < .021) break; } let v = .05;
  P.forEach((p, k) => { L[k].forEach(l => { const e = em * p[2]; v += e * 1.1; if (v < CROWN - .02) line(at, 2, -.41, v - e * .22, e, p[1], l, 0); }); v += .016; }); return words(new Float32Array(OUT));
}
/* names of occupations on the road before their block, names of families along their avenue */
function roads() {
  OUT = []; for (const j of JOB) { const [x0, , x1, z1] = j.box, last = Math.abs(z1 - FAM[j.f].box[3]) < .1, w = x1 - x0 - .1, sub = j.wage ? `${j.t}` : j.t, f = fit(sub, 1, w, last ? 1.1 : 1.8, last ? .8 : .95, .25, 1), z = z1 + (last ? .75 : CITY.road / 2); f.L.forEach((l, k) => line([(x0 + x1) / 2, z, raised(1, FAM[j.f]), 0], 3, -measure(l, 1) * f.em / 2, (k - (f.L.length - 1) / 2) * f.lh + f.em * .34, f.em, 1, l)); }
  for (const f of FAM) { const [x0, , x1, z1] = f.box, w = x1 - x0 - 3, g = fit(f.s, 1, w, 4.2, 4.2, 1, 1); line([(x0 + x1) / 2, z1 + CITY.avenue / 2, .972, 0], 3, -measure(g.L[0], 1) * g.em / 2, g.em * .35, g.em, 1, g.L[0]); }
  return words(new Float32Array(OUT));
}
let made = 0; /* blocks lettered in this picture: only a few, to keep the picture moving */
function text(j, deep) { const k = j.i * 3 + deep; let w = CACHE.get(k); if (w) { CACHE.delete(k); CACHE.set(k, w); return w; } if (made > (deep ? 5 : 14)) { dirty = true; return null; } made++; OUT = []; for (const i of j.cells) deep === 2 ? bands(i) : letter(i, deep); w = words(new Float32Array(OUT)); w.box = j.box; CACHE.set(k, w); if (CACHE.size > 260) { const [a, b] = CACHE.entries().next().value; unword(b); CACHE.delete(a); } return w; }

/* ---------- the land ---------- */
function scene() {
  const [LX, LZ] = CITY.size.map(v => v / 2), A = CITY.avenue, R = CITY.road, rects = [], rect = (x0, z0, x1, z1, y, k) => rects.push(x0, z0, x1, z1, y, k, 0, 0), land = [], tri = (a, b, c, k) => { for (const p of [a, b, c]) land.push(p[0], p[1], p[2], k); };
  /* the island: straight shores, a long tip downtown, a blunt one uptown */
  const bz = LZ + A + 2.2, shore = []; for (let k = 0; k <= 40; k++) { const a = Math.PI * (.5 + k / 40); shore.push([-LX - A - 1 + 46 * Math.cos(a) * (.82 + .18 * Math.sin(a * 2 + .5)), bz * Math.sin(a)]); } for (let k = 0; k <= 40; k++) { const a = Math.PI * (1.5 + k / 40); shore.push([LX + A + 1 + 22 * Math.cos(a) * (1 + .35 * Math.sin(a)), bz * Math.sin(a)]); }
  shore.forEach((p, k) => { const q = shore[(k + 1) % shore.length]; tri([0, -.07, 0], [p[0], -.07, p[1]], [q[0], -.07, q[1]], 2); tri([p[0], -.07, p[1]], [q[0], -.07, q[1]], [q[0], -1.7, q[1]], 6); tri([p[0], -.07, p[1]], [q[0], -1.7, q[1]], [p[0], -1.7, p[1]], 6); });
  rect(-LX - A, -LZ - A, LX + A, LZ + A, -.05, 3); for (const p of CITY.parks) rect(p[0], p[1], p[2], p[3], -.02, 2);
  PADS = rects.length; for (const j of JOB) rect(j.box[0] - .1, j.box[1] - .1, j.box[2] + .1, j.box[3] + .1, 0, 4);
  /* dashes along the middle of the lanes, on both sides of the avenue's name */
  const zs = [-LZ - A / 2, LZ + A / 2]; for (const f of FAM) if (Math.abs(f.box[3] - LZ) > 1 && !zs.some(z => Math.abs(z - f.box[3] - A / 2) < .5) && FAM.some(g => g !== f && Math.abs(g.box[1] - f.box[3] - A) < .5 && g.box[0] < f.box[0] + 1 && Math.abs(g.box[3]) !== Math.abs(f.box[1]))) zs.push(f.box[3] + A / 2);
  const long = [-LZ - A / 2, LZ + A / 2, ...[1, 2].map(k => -LZ + k * (2 * LZ + A) / 3 - A / 2)]; for (const z of long) for (let x = -LX - A / 2; x < LX + A / 2; x += 1.5) for (const d of [-2.35, 2.35]) rect(x, z + d - .03, x + .75, z + d + .03, -.03, 5);
  for (const f of FAM) { const x = f.box[2] + A / 2; if (x < LX) for (let z = f.box[1]; z < f.box[3]; z += 1.5) rect(x - .03, z, x + .03, z + .75, -.03, 5); }
  for (let k = 0; k < 62; k++) { const x = -LX + 6 + k * (2 * LX - 12) / 61, h = 4 + 5 * Math.abs(Math.sin(k * 7.3)); if (k % 5 === 3) continue; rect(x - 1, bz - .5, x + 1, bz + h, -.4, 7); if (k % 3) rect(x - 1.1, -bz - h * .8, x + 1.1, -bz + .5, -.4, 7); }
  /* a tree: a trunk and two cones */
  const tree = [], cone = (y0, y1, r, k) => { for (let a = 0; a < 7; a++) { const p = a / 7 * 6.2832, q = (a + 1) / 7 * 6.2832, m = (p + q) / 2, n = [Math.cos(m), .5, Math.sin(m)]; for (const v of [[Math.cos(p) * r, y0, Math.sin(p) * r], [0, y1, 0], [Math.cos(q) * r, y0, Math.sin(q) * r]]) tree.push(...v, ...n, k); } }; cone(0, .5, .07, 1); cone(.18, .7, .34, 0); cone(.42, 1, .25, 0);
  const cab = [], box = (x0, x1, y0, y1, z0, z1, k) => { const c = cube(); for (let a = 0; a < c.length; a += 6) cab.push(mix(x0, x1, c[a] + .5), mix(y0, y1, c[a + 1]), mix(z0, z1, c[a + 2] + .5), c[a + 3], c[a + 4], c[a + 5], k); }; box(-.36, .36, .05, .2, -.15, .15, 2); box(-.17, .2, .2, .32, -.13, .13, 3); box(-.06, .06, .32, .37, -.07, .07, 2);
  let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, trees = CITY.lots.map(l => [l[0], l[1], l.s = .75 + .4 * rnd(), 0]).flat(), put = (x, z) => trees.push(x, z, .8 + 1.1 * rnd(), 0);
  for (const p of CITY.parks) for (let k = 0; k < 1500; k++) { const x = mix(p[0] + .6, p[2] - .6, rnd()), z = mix(p[1] + .6, p[3] - .6, rnd()), cx = (p[0] + p[2]) / 2, cz = (p[1] + p[3]) / 2; if (((x - cx) / 7) ** 2 + ((z - cz + 6) / 5) ** 2 < 1 || Math.abs(Math.sin(x * .5) * 3 + z - cz - 7) < .9) continue; put(x, z); }
  const inside = (x, z) => shore.reduce((c, p, k) => { const q = shore[(k + 1) % shore.length]; return (p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0] ? !c : c; }, false); for (let k = 0; k < 3000; k++) { const left = k % 3, x = left ? -LX - A - .8 - 44 * rnd() : LX + A + .8 + 24 * rnd(), z = bz * (2 * rnd() - 1) * .97; if (inside(x + (left ? -1 : 1), z)) put(x, z); }
  const cabs = []; long.forEach((z, a) => { for (let k = 0; k < 44; k++) { const d = k % 2 ? 1 : -1; cabs.push((rnd() * 2 - 1) * (LX + 2), z + d * 2.95, 1, d * (.7 + .5 * rnd())); } });
  const boxes = new Float32Array(N * 10); for (let i = 0; i < N; i++) { boxes[i * 10] = T[i][3]; boxes[i * 10 + 1] = T[i][4]; } return { rects, land, lot: LOT, hills: FAM.flatMap(f => [...f.box, 0, 0]), trees: [tree, trees], cabs: [cab, cabs], boxes, sdf: letters() };
}

/* ---------- the camera ---------- */
const portrait = () => W < H * .8, FAR_A = () => portrait() ? -1.42 : -.42;
const turn = s => mix(FAR_A(), 0, ease(clamp(Math.log(s / (fitS * 1.25)) / Math.log(portrait() ? 3.2 : 4), 0, 1))), tilt = s => mix(portrait() ? .9 : .7, .84, ease(clamp(Math.log(s / fitS) / 3, 0, 1)));
/* near the ground the towers step down, so that low buildings can be read behind tall ones */
const rise = s => TOWER * TALL * mix(1, .24, ease(clamp(Math.log(s / 11) / Math.log(3.6), 0, 1)));
function eyes(c = cam) {
  if (HAWK && c === cam) return hawkEyes(); EX = rise(c.s);
  const a = turn(c.s) + c.a, p = clamp(tilt(c.s) + c.p, .16, 1.5), d = H / 2 / TAN / c.s, e = [c.x + d * Math.sin(a) * Math.cos(p), c.y + d * Math.sin(p), c.z + d * Math.cos(a) * Math.cos(p)], t = [c.x, c.y, c.z], f = norm3([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), r = norm3(cross(f, [0, 1, 0])), u = cross(r, f), sx = (padL - padR) / W, sy = (padB - padT) / H;
  return { a, p, d, e, f, r, u, sx, sy, tan: TAN, fov: FOV, room: [d * .22, d * .48], near: Math.max(.02, Math.min(d * .12, 60)) };
}
let E = null;
const ray = (px, py, o = E) => { const nx = (2 * px / W - 1 - o.sx) * o.tan * W / H, ny = (1 - 2 * py / H - o.sy) * o.tan; return norm3([0, 1, 2].map(k => o.f[k] + o.r[k] * nx + o.u[k] * ny)); };
const onPlane = (px, py, y, o = E) => { const d = ray(px, py, o); if (d[1] > -.02) return null; const t = (y - o.e[1]) / d[1]; return t > 0 && t < o.d * 9 ? [o.e[0] + d[0] * t, o.e[2] + d[2] * t] : null; };
const project = (x, y, z) => { const v = [x - E.e[0], y - E.e[1], z - E.e[2]], w = dot3(v, E.f); if (w < .01) return null; return [(dot3(v, E.r) / w / E.tan * H / W + E.sx + 1) / 2 * W, (1 - dot3(v, E.u) / w / E.tan - E.sy) / 2 * H, H / 2 / E.tan / w]; };
/* like low() in gl.js: how far a building has stepped down to clear the view */
let selK = 0, jobK = 0, lastBox = [0, 0, 0, 0]; const DIR = [0, 1];
const stoop = i => { if (!jobK) return 1; const x = T[i][3], z = T[i][4], b = lastBox, p = x - clamp(x, b[0], b[2]), q = z - clamp(z, b[1], b[3]), a = p * DIR[0] + q * DIR[1]; return a > .1 && a < 26 && Math.hypot(p - DIR[0] * a, q - DIR[1] * a) < 6 ? 1 - jobK : 1; };
function lowered(i, h) { let s = 1; if (selK > 0 && i !== sel && sel >= 0) { const x = T[i][3] - T[sel][3], z = T[i][4] - T[sel][4], a = x * DIR[0] + z * DIR[1], l = Math.hypot(x - DIR[0] * a, z - DIR[1] * a); if (Math.hypot(x, z) > .3 && a > -.35 && a < 16 && l < 1.45 + a * .12) s = 1 - selK; } const d = Math.hypot(T[i][3] - E.e[0], Math.min(h, E.e[1]) - E.e[1], T[i][4] - E.e[2]); return s * ease(clamp((d - E.room[0]) / (E.room[1] - E.room[0]), 0, 1)); }
function pick(px, py) {
  const d = ray(px, py), o = E.e, half = SIDE / 2; let best = Infinity, at = -1; for (let i = 0; i < N; i++) {
    const X = T[i][3], Z = T[i][4], hx = LOT[i] ? LOT_W / 2 : half, hz = LOT[i] ? LOT_D / 2 : half, x1 = (X - hx - o[0]) / d[0], x2 = (X + hx - o[0]) / d[0], z1 = (Z - hz - o[2]) / d[2], z2 = (Z + hz - o[2]) / d[2], lo = Math.max(Math.min(x1, x2), Math.min(z1, z2)), hi = Math.min(Math.max(x1, x2), Math.max(z1, z2));
    let a = lo, b = hi; if (a > b || b < 0) continue; const y1 = -o[1] / d[1], h = HB[i] + HT[i] * EX * stoop(i), g = upOf(famOf(i)), y2 = (g + h - o[1]) / d[1]; a = Math.max(a, Math.min(y1, y2)); b = Math.min(b, Math.max(y1, y2)); if (a > b || b < 0) continue;
    const l = LOT[i] ? 1 : lowered(i, h + g); if (l < .98) { const y3 = (g + h * l - o[1]) / d[1]; a = Math.max(lo, Math.min(y1, y3)); b = Math.min(hi, Math.max(y1, y3)); if (a > b) continue; }
    if (a < best) { best = a; at = i; } }
  return at < 0 ? null : { i: at, p: [0, 1, 2].map(k => o[k] + d[k] * best) };
}
const maxS = 1400, bound = () => { const [LX, LZ] = CITY.size; cam.x = clamp(cam.x, -LX / 2 - 8, LX / 2 + 8); cam.z = clamp(cam.z, -LZ / 2 - 5, LZ / 2 + 5); cam.y = clamp(cam.y, 0, 150); };
function zoomAt(k, px, py) {
  flight = null; const hit = pick(px, py), g = hit ? hit.p : (q => q ? [q[0], 0, q[1]] : null)(onPlane(px, py, 0)), s = clamp(cam.s * k, fitS * .8, maxS), f = cam.s / s; if (g && k > 1) cam.y += (g[1] - cam.y) * (1 - f); else cam.y *= Math.min(1, s / cam.s) ** 1.5; if (s < fitS * 6) { cam.p *= .9; } cam.s = s;
  if (g) { E = eyes(); const q = onPlane(px, py, g[1]); if (q) { cam.x += g[0] - q[0]; cam.z += g[2] - q[1]; } } bound(); E = eyes(); dirty = true;
}
function fly(to, ms) {
  to = { ...cam, a: 0, p: 0, y: 0, ...to }; if (still || ms === 0) { Object.assign(cam, to); flight = null; dirty = true; return; } const a = { ...cam }, w0 = W / a.s, w1 = W / to.s, u = Math.hypot(to.x - a.x, to.z - a.z), top = Math.max(w0, w1, u * .9), up = u > Math.max(w0, w1) * .6 ? Math.log(top / Math.max(w0, w1)) + .15 : 0;
  flight = { to, t: performance.now(), ms: ms || clamp(700 + 420 * Math.abs(Math.log(w1 / w0)) + 500 * up, 700, 2600), at(k) { const e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; for (const n of ['x', 'y', 'z', 'a', 'p']) cam[n] = mix(a[n], to[n], e); cam.s = Math.exp(mix(Math.log(a.s), Math.log(to.s), e) - up * Math.sin(Math.PI * e)); } };
}
/* the largest view that shows a box whole */
function frameBox(b, y = 0, maxS_ = 400, extra = {}, up = 0) {
  const c = { ...cam, a: 0, p: 0, x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, y: 0, ...extra }; const keep = E, fw = W - padL - padR, fh = H - padT - padB; let lo = .3, hi = maxS_; for (let k = 0; k < 24; k++) { c.s = Math.sqrt(lo * hi); const g_ = up * rise(c.s) * HILL / TOWER; c.y = g_; E = eyes(c); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const x of [b[0], b[2]]) for (const z of [b[1], b[3]]) for (const h of [g_, g_ + y]) { const p = project(x, h, z) || [1e9, 1e9]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } const ok = x0 > padL + fw * .03 && x1 < W - padR - fw * .03 && y0 > padT + fh * .03 && y1 < H - padB - fh * .03; if (ok) lo = c.s; else hi = c.s;
    if (k % 3 === 2 && x1 < 1e8) { const o = onPlane(padL + fw / 2, padT + fh / 2, g_), m = onPlane((x0 + x1) / 2, (y0 + y1) / 2, g_); if (o && m) { c.x += (m[0] - o[0]) * .8; c.z += (m[1] - o[1]) * .8; hi = Math.min(maxS_, hi * 1.25); } } } c.s = lo; c.y = up * rise(c.s) * HILL / TOWER; E = keep; return c;
}
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2); for (const c of [$('#gl'), $('#ink')]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); } pads(); const at = Math.abs(cam.s - home.s) < 1e-6; const [LX, LZ] = CITY.size, k = sel >= 0 || selJob >= 0 || selFam >= 0; const R = [padR, padB]; if (k) { padR = 0; padB = W < 821 ? 70 : 0; } fitS = 1; for (let n = 0; n < 5; n++) fitS = frameBox([-LX / 2 - 20, -LZ / 2 - 4, LX / 2 + 10, LZ / 2 + 4], 44).s; home = frameBox([-LX / 2 - 20, -LZ / 2 - 4, LX / 2 + 10, LZ / 2 + 4], 44); [padR, padB] = R; if (at) Object.assign(cam, home); dirty = true;
}
function pads() { if (HAWK) { padL = padR = padT = padB = 0; return; } const phone = W < 821, open = !$('#panel').hidden; padL = phone ? 0 : $('#side').hidden ? 0 : $('#side').offsetWidth + 24; padR = !phone && open ? $('#panel').offsetWidth + 16 : 0; padT = phone ? 96 : 50; padB = phone ? open ? H * .56 : 74 : 16; }

/* ---------- pictures ---------- */
const lab = $('#ink'), cx = lab.getContext('2d'); let seen = [], clockOn = 0;
function frame(now) {
  requestAnimationFrame(frame); if (!T || document.hidden) return; if (HAWK) { stepHawk(now); dirty = true; } if (flight) { const k = clamp((now - flight.t) / flight.ms, 0, 1); flight.at(k); if (k === 1) flight = null; dirty = true; } if (tGrow < 1) { tGrow = clamp((now - growAt) / growMs, 0, 1); dirty = true; } const dt = Math.min(.25, (now - (frame.last || now)) / 1000); frame.last = now; const want = sel >= 0 ? 1 : 0; if (selK !== want) { selK = still ? want : clamp(selK + dt * (want ? 3 : -4.5), 0, 1); dirty = true; }
  const wish = selJob >= 0 && !HAWK ? 1 : 0; if (wish) lastBox = JOB[selJob].box; if (jobK !== wish) { jobK = still ? wish : clamp(jobK + dt * (wish ? 3 : -4.5), 0, 1); dirty = true; }
  const drive = !still && !coarse && cam.s > 14 && cam.s < 220 && !lab.dataset.calm; if (drive && now - clockOn > 33) dirty = true; if (!dirty) return; dirty = false; clockOn = now; render(now);
}
function render(now) {
  E = eyes(); const { a, p, d } = E, q = Math.round(a / (Math.PI / 2)), rest = a - q * Math.PI / 2, vp = mat.mul(mat.lens(E.fov, W / H, E.near, HAWK ? 1500 : d * 9 + 60, E.sx, E.sy), mat.view(E.e, [0, 1, 2].map(k => E.e[k] + E.f[k]))); DIR[0] = Math.sin(a); DIR[1] = Math.cos(a); const list = [], both = w => { if (w) list.push(w); }; made = 0; seen = [];
  /* blocks in sight get their lettering, the nearest first */
  const least = HAWK ? 52 : 34; if ((HAWK || cam.s > 34) && tGrow === 1) { for (const j of JOB) { const b = j.box, g_ = upOf(FAM[j.f]), top = g_ + 1.7 + j.most * EX, c = project((b[0] + b[2]) / 2, HAWK ? clamp(HAWK.y, g_, top) : g_ + 1, (b[1] + b[3]) / 2); if (!c) { if (!HAWK || Math.hypot((b[0] + b[2]) / 2 - E.e[0], (b[1] + b[3]) / 2 - E.e[2]) > 14) continue; } else if (c[2] < least) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const x of [b[0], b[2]]) for (const z of [b[1], b[3]]) for (const h of [g_, top]) { const s = project(x, h, z); if (!s) { x0 = y0 = -1e9; x1 = y1 = 1e9; } else { x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); } } if (x1 > 0 && x0 < W && y1 > 0 && y0 < H) seen.push([j, HAWK ? Math.hypot((b[0] + b[2]) / 2 - HAWK.x, (b[1] + b[3]) / 2 - HAWK.z) : Math.hypot(c[0] - W / 2, c[1] - H / 2)]); }
    seen.sort((m, n) => m[1] - n[1]); for (const [j] of seen.slice(0, HAWK ? 46 : 110)) both(text(j, 0)); if (HAWK || cam.s > 100) for (const [j] of seen.slice(0, HAWK ? 9 : 26)) both(text(j, 1)); if (HAWK) for (const [j] of seen.slice(0, 12)) both(text(j, 2)); }
  if (sel >= 0 && !SIDE_ && TEXT[LEVEL] && tGrow === 1) SIDE_ = sideSheet(sel); if (SIDE_ && sel >= 0) list.push(SIDE_);
  draw({ vp, eye: E.e, sel: sel >= 0 ? [T[sel][3], T[sel][4], selK, 0] : lastSel ? [...lastSel, selK, 0] : [1e5, 1e5, 0, 0], dir: DIR, block: lastBox, blockk: jobK, t: tGrow, far: HAWK ? 80 + HAWK.y * 1.5 : d, ex: EX, rise: RISE, isle: CITY.size.map(v => v / 2), room: E.room, cam: new Float32Array([...E.r, ...E.u, ...E.f.map(v => -v)]), lens: [E.tan * W / H, E.tan], hawk: HAWK && HAWK.body, q4: q, show, q: [q * Math.PI / 2, (q + (rest >= 0 ? 1 : -1)) * Math.PI / 2], flip: Math.cos(a) >= -.02 ? 1 : -1, px: H / 2 / E.tan, side: sel >= 0 ? 1 : 0, mark: [sel, hover], clock: still ? 0 : now / 1000 % 1e5, ground: ROADS ? [ROADS] : [], lot: LOT }, C, list); if (HAWK) signs(); else labels();
}
let lastSel = null;
function labels() {
  const c = cx, s = cam.s, dark = C.night; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; const put = [], free = (x, y, w, h) => { for (const r of put) if (x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) return false; put.push([x, y, w, h]); return true; }; for (const e of document.querySelectorAll('.block')) { const r = e.getBoundingClientRect(); if (r.width) put.push([r.x - 4, r.y - 4, r.width + 8, r.height + 8]); } if (tGrow < .55 && !still) return;
  /* family names on black station signs, with a pole down to the district */
  if (s < 17) { c.globalAlpha = clamp((17 - s) / 4, 0, 1); const z = clamp(8.5 + 3 * s / fitS, 11.5, 19), L = [...FAM].sort((a, b) => b.cells.length - a.cells.length), plates = []; for (const f of L) { const b = f.box, g = project((b[0] + b[2]) / 2, upOf(f) + f.tall * EX, (b[1] + b[3]) / 2); if (!g || g[0] < -80 || g[0] > W + 80) continue; const sub = SRC === 'us' ? `AI penetration ${pc(f.ai)}` : brief(f), two = W > 900 || s > fitS * 1.5; c.font = `700 ${z}px ${UI}`; const w1 = c.measureText(f.s).width; c.font = `500 ${z * .8}px ${UI}`; const w = Math.max(w1, two ? c.measureText(sub).width : 0) + z * 1.1, h = z * (two ? 2.75 : 1.65); let y = g[1] - h / 2 - clamp(9 * s / fitS, 9, 40), ok = false, x = g[0]; for (const [dx, dy] of [[0, 0], [0, -.8], [0, .8], [-.4, 0], [.4, 0], [0, -1.6], [0, 1.4], [-.5, .9], [.5, -.9], [.8, 0], [-.8, 0], [0, -2.3], [0, 2.1], [.7, 1], [-.7, -1], [1.05, .3], [-1.05, .3]]) if (free(x + dx * w - w / 2 - 2, y + dy * h - h / 2 - 2, w + 4, h + 4)) { x += dx * w; y += dy * h; ok = true; break; } if (!ok) continue; x = clamp(x, w / 2 + 4, W - w / 2 - 4);
      c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(clamp(g[0], x - w / 2 + 4, x + w / 2 - 4), y); c.stroke(); f.at = [x - w / 2, y - h / 2, w, h]; plates.push([f, x, y, w, h, two, sub]); } for (const [f, x, y, w, h, two, sub] of plates) { c.fillStyle = '#111'; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, 3); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - w / 2, y - h / 2 + 2.5, w, 1.3); c.font = `700 ${z}px ${UI}`; c.fillText(f.s, x, y + (two ? -z * .42 : z * .1)); if (two) { c.font = `500 ${z * .8}px ${UI}`; c.fillStyle = '#d6d6d6'; c.fillText(sub, x, y + z * .72); } } c.globalAlpha = 1; }
  /* occupations, until their names on the road can be read */
  if (selJob >= 0) frameBlock(JOB[selJob]);
  if (s >= 10 && s < 27) { c.globalAlpha = clamp((s - 10) / 2, 0, 1) * clamp((27 - s) / 3, 0, 1); const z = clamp(8.5 + s * .16, 11.5, 15); c.font = `600 ${z}px ${UI}`; c.lineJoin = 'round'; c.strokeStyle = dark ? '#0b1216' : '#fff'; c.fillStyle = dark ? '#fff' : '#111'; c.lineWidth = 4; for (const j of [...JOB].sort((a, b) => b.n - a.n || b.cells.length - a.cells.length)) { const b = j.box; if (selJob >= 0 && b[1] > JOB[selJob].box[1] - .1 && FAM[j.f] === FAM[JOB[selJob].f]) continue; const g = project((b[0] + b[2]) / 2, upOf(FAM[j.f]) + 1.2, b[3] + .8); if (!g || g[0] < 0 || g[0] > W || g[1] < 0 || g[1] > H) continue; const w = c.measureText(j.t).width; if (w > (b[2] - b[0] + 3) * g[2] * 1.4 && s < 18) continue; if (!free(g[0] - w / 2 - 3, g[1] - z * .62, w + 6, z * 1.24)) continue; c.strokeText(j.t, g[0], g[1]); c.fillText(j.t, g[0], g[1]); } c.globalAlpha = 1; }
}
/* a line around the chosen block */
function frameBlock(j) { const b = j.box, P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(p => project(p[0] + (p[0] === b[0] ? -.35 : .35), upOf(FAM[j.f]) + .02, p[1] + (p[1] === b[1] ? -.35 : .35))); if (P.some(p => !p)) return; cx.strokeStyle = C.night ? '#ff8cc6' : '#e0007a'; cx.lineWidth = 3.5; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(P[0][0], P[0][1]); for (const p of P.slice(1)) cx.lineTo(p[0], p[1]); cx.closePath(); cx.stroke(); }
const UI = '"Inter Tight", "Helvetica Neue", Helvetica, Arial, sans-serif', brief = o => { const n = o.cells.filter(i => SRC === 'pred' ? hoped(i) : T[i][9]).length; return `${Math.round(100 * n / o.cells.length)}% ${SRC === 'pred' ? 'expected' : 'in use'}`; };

/* ---------- the key and the headline ---------- */
const seg = (what, list, on) => `<div class="seg" role="group">${list.map(([k, n]) => `<button type="button" id="${what}-${k}" data-${what}="${k}" aria-pressed="${k === on}">${n}</button>`).join('')}</div>`, paint = k => (C.night ? NIGHT : DAY)[k], plot = k => SRC === 'us' && k < 2, dot = k => `<i class="dot${plot(k) ? ' lot' : ''}" style="background:${paint(k)}"></i>`, block = k => plot(k) ? `<i class="dot lot" style="background:${paint(k)}"></i>` : `<i class="dot tower" style="background:${paint(k)};height:${(9 + 21 * tower(k)).toFixed(1)}px"></i>`;
const hue = o => o.av == null ? 2 : (BY === 's' ? 7 : 2) + WAY[BY].of(o.av);
function key() {
  const all = T.map((_, i) => i), R = all.map(i => row(i)).filter(Boolean), pct = R.filter(r => r.left < .05).length / R.length, mean = f => R.reduce((a, r) => a + f(r), 0) / R.length, n = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const i of all) n[CO[i]]++;
  $('#lede').innerHTML = SRC === 'pred' ? `In a 2023 study, people judged whether a language model could halve the time of each task. They expected it for <b>${Math.round(100 * n[13] / N)}%</b> of all ${fmt(N)}.` : SRC === 'used' ? `Of the ${fmt(N)} tasks, <b>${fmt(n[14] + n[15] + n[16])}</b> came up at least 15 times in a sample of two million conversations with Claude, February 2026.` : `Each building and each empty lot is one of the ${fmt(N)} tasks that make up American jobs. ${TEAM ? 'A team of AIs' : 'An AI'} did invented ${LEVEL === 'h' ? 'demanding ' : ''}assignments for the ${fmt(R.length)} that need only a computer and got a result. As judged by copies of itself, <b>${Math.round(100 * pct)}%</b> of its work needs no human effort${TEAM ? '.' : `. AIs from other companies are stricter and say <b>${Math.round(LEVEL === 'h' ? CITY.othersHard : CITY.others)}%</b>.`} No person has checked the results.`;
  const codes = SRC === 'pred' ? [[13, 'Expected to halve the time'], [0, 'Not expected'], [2, 'No label']] : SRC === 'used' ? [[14, '1,000 conversations or more'], [15, '100 to 999'], [16, '15 to 99'], [0, 'Not listed']] : [[5, 4, 3, 2, 1].map(b => [(BY === 's' ? 7 : 2) + b, WAY[BY].band[b]]), [[2, 'Computer work, no result'], [1, 'Partly computer work, not tried'], [0, 'Not computer work, not tried']]].flat(), share_ = k => { const v = 100 * n[k] / R.length; return SRC === 'us' && k > 2 ? (v && v < 1 ? v.toFixed(1) : Math.round(v)) + '%' : fmt(n[k]); };
  $('#key').innerHTML = `<h2>Tall buildings show</h2>${seg('top', [['low', 'Low AI penetration'], ['high', 'High AI penetration']], TOP)}<label class="tall" for="tall"><span>Height contrast</span><input id="tall" type="range" min="0" max="2" step=".05" value="${TALL}"></label><h2>Color by</h2>${seg('src', [['us', 'Our test'], ['pred', 'Predicted'], ['used', 'In use']].map(([k, v]) => [k, k === 'us' ? 'AI test' : v]), SRC)}${seg('level', [['e', 'Everyday work'], ['h', 'Demanding work']], LEVEL)}${SRC === 'us' ? seg('team', [['0', 'One try'], ['1', 'Team of AIs']], String(TEAM)) + seg('by', Object.entries(WAY).map(([k, w]) => [k, w.n]), BY) : ''}
  <h2>${SRC === 'us' ? WAY[BY].h : SRC === 'pred' ? 'Could AI halve the time?' : 'Conversations with Claude'}</h2><div class="bands">${codes.map(([k, w]) => `<button type="button" id="band-${k}" data-band="${k}" aria-pressed="${!!show[k]}">${block(k)}<span>${w}</span><b>${share_(k)}</b></button>`).join('')}</div><p class="small">One color, one height, as drawn here: ${TOP === 'low' ? 'the less the AI can replace the person, the taller the building' : 'the more the AI can replace the person, the taller the building'}. Empty lots are tasks that no AI tried. The ground of a district is higher the ${TOP === 'low' ? 'lower' : 'higher'} its AI penetration.</p>${SRC === 'us' ? `<p class="small">On average ${hours(mean(r => r.hours))} of a person’s work per task, ${minutes(mean(r => r.left))} left to do, ${dec(mean(r => r.m))} mistakes that matter.</p>` : ''}
  <h2>AI penetration by district</h2><div class="ranks">${[...FAM].sort((a, b) => b.mid - a.mid).map(f => `<button type="button" data-go="family-${f.c}"><span>${esc(f.s)}</span><i><u style="width:${(100 * f.ai).toFixed(1)}%"></u></i><b>${pc(f.ai)}</b></button>`).join('')}</div><p class="small">AI penetration is the share of a task’s time that the AI takes off a person. Tried tasks: hours from scratch, less what is left. Partly computer work: its share at the computer, which was not tested. All other work counts as 0%, because it was not tried, not because an AI failed at it.</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.src) change(() => { SRC = d.src; }); else if (d.level) change(() => { LEVEL = d.level; }); else if (d.team) change(() => { TEAM = +d.team; }); else if (d.by) change(() => { BY = d.by; }); else if (d.top) turnOver(d.top);
  else if (d.band) { const k = +d.band, on = [...document.querySelectorAll('[data-band]')].map(x => +x.dataset.band), lit = on.filter(x => show[x]); if (lit.length === on.length) { show.fill(0); show[k] = 1; } else { show[k] = show[k] ? 0 : 1; if (!on.some(x => show[x])) show.fill(1); } document.querySelectorAll('[data-band]').forEach(x => x.setAttribute('aria-pressed', !!show[+x.dataset.band])); dirty = true; }
  else if (d.go !== undefined) go(d.go);
  if (b.id && document.activeElement === document.body) document.getElementById(b.id)?.focus({ preventScroll: true });
});

/* ---------- pages at the side ---------- */
const box = $('#panel-body'); function panel(h) { const was = $('#panel').hidden; $('#panel').hidden = false; box.innerHTML = h; if (was) box.scrollTop = 0; pads(); dirty = true; }
const trail = (f, j) => `<p class="trail"><button type="button" data-go="">All</button><button type="button" data-go="family-${f.c}">${esc(f.s)}</button>${j ? `<button type="button" data-go="job-${slug(j)}">${esc(j.t)}</button>` : ''}</p>`, slug = j => j.c.replace('.', '-');
const facts = l => `<dl>${l.filter(x => x[1] !== '').map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`, rowsOf = l => `<ul class="rows">${l.join('')}</ul>`;
document.addEventListener('input', e => { if (e.target.id === 'tall') { TALL = +e.target.value; if (home.s) { const at = Math.abs(cam.s - home.s) < 1e-6; E = eyes(); if (at && !HAWK) cam.s = home.s; } dirty = true; } });
function famPanel(k) { const f = FAM[k], J = [...f.jobs].sort((a, b) => (a.av == null) - (b.av == null) || (BY === 's' ? b.av - a.av : a.av - b.av)); panel(`${trail(f)}<h2>${esc(f.s)}</h2><p class="quiet">O*NET calls this group ${esc(f.l)} Occupations.</p>${facts([['Occupations', f.jobs.length], ['Tasks', fmt(f.cells.length)], ['AI penetration', pc(f.ai) + ' of task time'], ['Computer work', Math.round(100 * f.cells.filter(i => !T[i][2]).length / f.cells.length) + '%'], ['No human effort needed', f.n ? `${fmt(f.free)} of ${fmt(f.n)} tried` : 'none tried'], ['On average', f.n ? esc(avg(f)) : ''], ['Workers who rate AI’s answers usable', CITY.rated[k] ? `${CITY.rated[k][0]}%` : '']])}<h3>Occupations</h3>${rowsOf(J.map(j => `<li><button type="button" data-go="job-${slug(j)}">${dot(j.n ? hue(j) : 0)}<span>${esc(j.t)}</span><b>${j.n ? tag(j.av) : ''}</b></button></li>`))}`); }
const tag = v => BY === 't' ? mins(v) : BY === 's' ? hrs(v) : dec(v);
function jobPanel(k) { const j = JOB[k], f = FAM[j.f], L = [...j.cells].sort((a, b) => T[a][2] - T[b][2] || (row(a) ? WAY[BY].val(row(a)) : 1e9) - (row(b) ? WAY[BY].val(row(b)) : 1e9)); panel(`${trail(f)}<h2>${esc(j.t)}</h2><p>${esc(j.d)}</p>${facts([['AI penetration', pc(j.ai) + ' of task time'], ['Computer work', `${j.cells.filter(i => !T[i][2]).length} of ${j.cells.length} tasks`], ['No human effort needed', j.n ? `${j.free} of ${j.n} tried` : 'none tried'], ['On average', j.n ? esc(avg(j)) : ''], ['Median pay', j.wage ? '$' + fmt(j.wage) : 'not published'], ['People employed', j.emp ? fmt(j.emp) : 'not published'], ['Usual preparation', ZONE[j.zone]]])}${j.of ? `<p class="quiet">Pay and employment are published for ${esc(j.of)}, which includes this occupation.</p>` : ''}<h3>${j.cells.some(i => !lot(i)) ? plural(j.cells.filter(i => !lot(i)).length, 'building') : 'No building'}, ${plural(j.cells.filter(lot).length, 'empty lot')}</h3>${rowsOf(L.map(i => `<li><button type="button" data-go="task-${T[i][0]}">${dot(CO[i])}<span>${esc(nameOf(i))}${row(i, LEVEL, 0) ? `<small>${esc(T[i][11])}</small>` : ''}</span><b>${row(i) ? tag(WAY[BY].val(row(i))) : ''}</b></button></li>`))}`); }
function taskPanel(i) {
  const t = T[i], j = JOB[t[1]], f = FAM[j.f], one = row(i, LEVEL, 0), x = TEXT[LEVEL]?.get(t[0]), link = `<p><a href="${SITE}#task-${t[0]}${LEVEL === 'h' && one ? '-demanding' : ''}" target="_blank" rel="noopener">Open this hexagon on the original map</a>${one ? ' for the request, the files and the full grading.' : '.'}</p>`;
  const other = `<h3>What other studies say</h3><p>${esc(guess(i))}, in 2023.</p><p>${esc(share(i))}, February 2026.</p>`;
  if (!one) return panel(`${trail(f, j)}<h2>${esc(t[11])}</h2><p><b>${t[2] ? `AI penetration ${pc(reach(i))}.` : 'No result.'}</b> ${t[2] === 0 ? esc(why(i) || 'There is no result for this assignment.') : t[2] === 1 ? `About ${t[6]}% of the time is computer work. The rest needs ${NEEDS[t[5]] || 'something else'}, so it was not tried. That is different from failing it.` : `This needs ${NEEDS[t[5]] || 'more than a computer'}, so it was not tried. That is different from failing it.`}</p>${t[12] ? facts([['At a computer', esc(sentence(t[12][0]))], ['Not at a computer', esc(sentence(t[12][1]))]]) : ''}${other}${link}`);
  const cell = (l, tm) => { const r = row(i, l, tm); return `<tr${l === LEVEL && tm === TEAM ? ' class="on"' : ''}><th scope="row">${l === 'e' ? 'Everyday' : 'Demanding'}, ${tm ? 'team' : 'one try'}</th>${r ? `<td>${r.left ? mins(r.left) : 'nothing'}</td><td>${r.m}</td><td>${r.slips}</td><td>${mins(r.ai)}</td><td>${mins(r.read)}</td>` : '<td colspan="5">no result</td>'}</tr>`; }, q = t[LEVEL === 'e' ? 17 : 18], r = row(i);
  panel(`${trail(f, j)}<h2>${esc(one.title)}</h2><p class="result" style="--c:${(C.night ? NIGHT : DAY)[codeAs(r)]}">${r ? r.left ? `<span><b>${sentence(minutes(r.left))}</b> of a person’s time still needed. AI penetration ${pc(reach(i))}</span>` : '<span><b>No human effort needed.</b> AI penetration 100%</span>' : 'No result of the team for this one'}</p>${x ? `<p>${esc(x[1])}</p><p>${TEAM ? 'After one try: ' : ''}${esc(verdict(i, x))}</p><p><b>What was best:</b> ${esc(x[3])}</p>` : ''}<p class="quiet">O*NET task: ${esc(t[11])}</p>
  <p>A person would need about <b>${hours(one.hours)}</b> from scratch${LEVEL === 'e' && row(i, 'h', 0) ? `, and ${hours(row(i, 'h', 0).hours)} for the demanding version` : LEVEL === 'h' && row(i, 'e', 0) ? `, and ${hours(row(i, 'e', 0).hours)} for the everyday version` : ''}.</p><div class="scroll"><table><thead><tr><th></th><th>Left</th><th>Mis&shy;takes</th><th>Slips</th><th>AI took</th><th>To read</th></tr></thead><tbody>${cell('e', 0)}${cell('e', 1)}${cell('h', 0)}${cell('h', 1)}</tbody></table></div>${q ? `<p>AIs from other companies on the ${LEVEL === 'e' ? 'everyday' : 'demanding'} one: ${q.map(z => `${esc(CITY.judges[z[0]])} says ${z[1] ? minutes(z[1]) + ' left' : 'nothing is left'}`).join(', ')}.</p>` : ''}
  ${x ? `<h3>${x[4].length ? `What the testers found wrong${TEAM ? ' after one try' : ''}` : 'The testers found no mistake that matters'}</h3>${x[4].length ? `<ul>${x[4].map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}${x[5].length ? `<h3>What a person still has to do${TEAM ? ' after one try' : ''}</h3><ul>${x[5].map(m => `<li><b>${mins(m[1])}</b> ${esc(m[0])}</li>`).join('')}</ul>` : ''}` : ''}${other}<p class="quiet">The workplaces, people and records in the assignments are invented.</p>${link}`);
}
const codeAs = r => r ? 2 + WAY.t.of(r.left) : 2;

/* ---------- where to go: #family-11, #job-11-1011-00, #task-8825, as on the site ---------- */
function go(h, quiet) { if (!quiet && decodeURIComponent(location.hash.slice(1)) !== h) { try { history.pushState(null, '', h ? '#' + h : location.pathname + location.search); } catch { location.hash = h; } } route(h); }
function route(h = location.hash.slice(1), ms) {
  if (h === 'hawk') return takeOff(); if (HAWK) land();
  const m = /^(family|job|task)-([\d-]+)$/.exec(h); if (sel >= 0) lastSel = [T[sel][3], T[sel][4]]; sel = selJob = selFam = -1; if (SIDE_) { unword(SIDE_); SIDE_ = null; } hover = -1; tip(); if (m?.[1] === 'task' && BYID.has(+m[2])) sel = BYID.get(+m[2]); else if (m?.[1] === 'job') selJob = JOB.findIndex(j => slug(j) === m[2]); else if (m?.[1] === 'family') selFam = FAM.findIndex(f => f.c === m[2]);
  if (sel >= 0) { taskPanel(sel); lastSel = null; const t = T[sel], flat_ = lot(sel), a = flat_ ? 0 : .55, fw = W - padL - padR, fh = H - padT - padB, sign = HB[sel], s = flat_ ? Math.min(fw * .84 / LOT_W, fh * .84 / LOT_D / .9, maxS) : Math.min(fw * .86 / (SIDE * (Math.cos(a) + Math.sin(a))), fh * .84 / (sign + .35), maxS), hi = sign + (HT[sel] + famOf(sel).up * HILL / TOWER) * rise(s); fly({ x: t[3], z: t[4], y: hi - sign * .48, s, a: a - (flat_ ? turn(s) : 0), p: (flat_ ? 1.12 : .3) - tilt(s) }, ms); }
  else if (selJob >= 0) { jobPanel(selJob); const b = JOB[selJob].box; fly(frameBox([b[0], b[1], b[2], b[3] + 1], 4, 190, {}, FAM[JOB[selJob].f].up), ms); } else if (selFam >= 0) { famPanel(selFam); fly(frameBox(FAM[selFam].box, 12, 120, {}, FAM[selFam].up), ms); } else { $('#panel').hidden = true; pads(); fly(home, ms); } dirty = true;
}
$('#panel-close').onclick = () => { const was = sel; $('#panel').hidden = true; if (was >= 0) { lastSel = [T[was][3], T[was][4]]; sel = -1; if (SIDE_) { unword(SIDE_); SIDE_ = null; } } selJob = selFam = -1; pads(); try { history.pushState(null, '', location.pathname + location.search); } catch { } if (was >= 0) fly({ x: cam.x, z: cam.z, s: 130, y: 1.5 + famOf(was).up * rise(130) * HILL / TOWER }); dirty = true; };
addEventListener('hashchange', () => route()); addEventListener('popstate', () => route());

/* ---------- the hawk ---------- */
const HELD = new Set(), KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', ' ': 'h', Shift: 'f' }, toward = (a, b, k) => a + (b - a) * k;
/* it takes off over the harbor in front of downtown, or from where the reader is looking */
function takeOff() {
  const near = cam.s > fitS * 4 && !flight, e = near ? eyes() : null; sel = selJob = selFam = -1; if (SIDE_) { unword(SIDE_); SIDE_ = null; } lastSel = null; selK = 0; flight = null; hover = -1; tip(); $('#panel').hidden = true; clearText(); padL = padR = padT = padB = 0;
  HAWK = { x: near ? e.e[0] : -CITY.size[0] / 2 - 36, y: near ? clamp(e.e[1], 5, 110) : 46, z: near ? e.e[2] : CITY.size[1] / 2 - 22, yaw: near ? cam.a + turn(cam.s) : -1.42, pitch: 0, roll: 0, v: 9, turn: 0, beat: 0, amp: 1, cy: near ? cam.a + turn(cam.s) : -1.42, cp: 0, t: 0, over: -1 }; document.body.classList.add('flying'); $('#hud').hidden = false; HELD.clear(); lab.focus({ preventScroll: true }); pilot(); dirty = true;
}
function land() { const k = HAWK; HAWK = null; HELD.clear(); document.body.classList.remove('flying'); $('#hud').hidden = true; cam.x = k.x - Math.sin(k.yaw) * 8; cam.z = k.z - Math.cos(k.yaw) * 8; cam.y = 0; cam.a = cam.p = 0; cam.s = Math.max(fitS, 18); bound(); clearText(); resize(); }
const pilot = () => { $('#hud-top').innerHTML = `Tall: ${TOP} AI penetration`; };
function stepHawk(now) {
  const k = HAWK, dt = Math.min(.05, k.t ? (now - k.t) / 1000 : .016), h = n => HELD.has(n) ? 1 : 0, soft = r => 1 - Math.exp(-r * dt); k.t = now; const side = h('l') - h('r'), lift = h('u') - h('d'), still_ = h('h'), high = k.y;
  k.turn = toward(k.turn, side * (still_ ? 1.6 : 1.35), soft(5)); k.yaw += k.turn * dt; k.roll = toward(k.roll, still ? 0 : k.turn * .62, soft(5)); k.pitch = toward(k.pitch, lift * (lift > 0 ? .68 : .8) * (still_ ? .25 : 1), soft(3.2));
  k.v = toward(k.v, still_ ? 0 : (8 + Math.min(high, 90) * .55) * (h('f') ? 2.3 : 1) * (1 - .35 * Math.sin(k.pitch)), soft(still_ ? 3.4 : 1.8)); const c = Math.cos(k.pitch), f = [-Math.sin(k.yaw) * c, Math.sin(k.pitch), -Math.cos(k.yaw) * c]; k.x += f[0] * k.v * dt; k.y += f[1] * k.v * dt + (still_ ? lift * (2.2 + high * .3) * dt : 0); k.z += f[2] * k.v * dt;
  const [LX, LZ] = CITY.size; k.x = clamp(k.x, -LX / 2 - 90, LX / 2 + 90); k.z = clamp(k.z, -LZ / 2 - 90, LZ / 2 + 90); k.y = clamp(k.y, .55, 170);
  /* it rises over what stands in its way */
  let need = 0; k.over = -1; for (const f of FAM) if (k.x > f.box[0] - HEM - .3 && k.x < f.box[2] + HEM + .3 && k.z > f.box[1] - HEM - .3 && k.z < f.box[3] + HEM + .3) need = upOf(f) + .5; for (let i = 0; i < N; i++) { const dx = Math.abs(T[i][3] - k.x), dz = Math.abs(T[i][4] - k.z); if (dx < .62 && dz < .62) { const top = upOf(famOf(i)) + tallAt(i); need = Math.max(need, top + .28); if (dx < .5 && dz < .5) k.over = i; } } if (k.y < need) { k.y = Math.min(need, k.y + Math.max(16, k.v * 1.6) * dt); k.pitch = toward(k.pitch, .5, soft(6)); k.v *= 1 - 1.6 * dt; }
  const work = still_ || lift > 0 || h('f') || k.v < 5 ? 1 : lift < 0 ? .06 : .2; k.amp = toward(k.amp, still ? 0 : work, soft(3)); k.beat += dt * (still_ ? 17 : 11); const b = Math.sin(k.beat);
  k.cy = toward(k.cy, k.yaw, soft(4.2)); k.cp = toward(k.cp, k.pitch, soft(3.4));
  const cr = Math.cos(k.roll), sr = Math.sin(k.roll), back = [-f[0], -f[1], -f[2]], r0 = norm3(cross([0, 1, 0], back)), u0 = cross(back, r0), R = [0, 1, 2].map(n => r0[n] * cr + u0[n] * sr), U = [0, 1, 2].map(n => u0[n] * cr - r0[n] * sr), S = .62; k.body = { m: new Float32Array([...R, ...U, ...back].map(v => v * S)), at: [k.x, k.y + b * -.02 * k.amp, k.z], flap: [.16 + b * .8 * k.amp, -.25 + Math.sin(k.beat - .9) * .9 * k.amp] };
  if (now - (k.said || 0) > 240) { k.said = now; const g = JOB.find(j => k.x > j.box[0] - .8 && k.x < j.box[2] + .8 && k.z > j.box[1] - .1 && k.z < j.box[3] + 2.6), w = $('#hud-where'), s = g ? `${g.t}, ${FAM[g.f].s}. AI penetration ${pc(g.ai)}` : FAM.find(f_ => k.x > f_.box[0] && k.x < f_.box[2] && k.z > f_.box[1] && k.z < f_.box[3])?.s || (Math.abs(k.x) < LX / 2 + 10 && Math.abs(k.z) < LZ / 2 + 11 ? 'Over an avenue' : 'Over the river'); if (w.textContent !== s) w.textContent = s; }
}
function hawkEyes() {
  const k = HAWK, D = 2.5, tan = Math.tan(portrait() ? .62 : .5), dip = .09, cp = k.cp * .75 - dip, c = Math.cos(cp), f = [-Math.sin(k.cy) * c, Math.sin(cp), -Math.cos(k.cy) * c], e = [k.x - f[0] * D, Math.max(.3, k.y - f[1] * D + .42), k.z - f[2] * D], r = norm3(cross(f, [0, 1, 0])), u = cross(r, f); EX = TOWER * TALL;
  return { a: k.cy, p: -cp, d: D, e, f, r, u, sx: 0, sy: 0, tan, fov: 2 * Math.atan(tan), room: [.42, .74], near: .12 };
}
/* in flight the station signs hang over the districts, larger when near */
function signs() {
  const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; const L = [];
  for (const f of FAM) { const b = f.box, y = upOf(f) + 1.5 + EX * (f.most ?? 1) + 5, g = project((b[0] + b[2]) / 2, y, (b[1] + b[3]) / 2), w = Math.hypot((b[0] + b[2]) / 2 - E.e[0], (b[1] + b[3]) / 2 - E.e[2]); if (g && w > 12) L.push([w, f, g]); } L.sort((a, b) => a[0] - b[0]); const put = [];
  for (const [w, f, g] of L) { const z = clamp(15 * 100 / (w + 40), 10.5, 19), sub = SRC === 'us' ? `AI penetration ${pc(f.ai)}` : brief(f); c.font = `700 ${z}px ${UI}`; const w1 = c.measureText(f.s).width; c.font = `500 ${z * .8}px ${UI}`; const bw = Math.max(w1, c.measureText(sub).width) + z * 1.1, bh = z * 2.75, x = g[0] - bw / 2, y = g[1] - bh; if (x > W || x + bw < 0 || y > H || y + bh < 0 || put.some(r => x < r[0] + r[2] && x + bw > r[0] && y < r[1] + r[3] && y + bh > r[1])) continue; put.push([x, y, bw, bh]); c.globalAlpha = clamp((w - 12) / 10, 0, 1) * clamp((520 - w) / 100, .55, 1); const foot = project((f.box[0] + f.box[2]) / 2, upOf(f) + EX * f.tall, (f.box[1] + f.box[3]) / 2); if (foot) { c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(foot[0], foot[1]); c.stroke(); } c.fillStyle = '#111'; c.beginPath(); c.roundRect(x, y, bw, bh, 3); c.fill(); c.fillStyle = '#fff'; c.fillRect(x, y + 2.5, bw, 1.3); c.font = `700 ${z}px ${UI}`; c.fillText(f.s, g[0], y + bh / 2 - z * .42); c.font = `500 ${z * .8}px ${UI}`; c.fillStyle = '#d6d6d6'; c.fillText(sub, g[0], y + bh / 2 + z * .72); } c.globalAlpha = 1;
}
/* the building in the middle of the view, or the one under the hawk */
const ahead = () => { E = eyes(); for (const y of [.5, .44, .58, .66]) { const p = pick(W / 2, H * y); if (p && Math.hypot(p.p[0] - HAWK.x, p.p[2] - HAWK.z) < 30) return p.i; } return HAWK.over; };
const swap = () => turnOver(TOP === 'low' ? 'high' : 'low');
addEventListener('keydown', e => { if (!HAWK || e.target.closest?.('input')) return; const k = KEYS[e.key]; if (k) { HELD.add(k); e.preventDefault(); return; } if (e.key === 'Escape') go(''); else if (e.key === 'Enter' && !e.target.closest?.('button')) { const i = ahead(); if (i >= 0) go('task-' + T[i][0]); } else if (e.key === 'i' || e.key === 'I') { swap(); pilot(); } });
addEventListener('keyup', e => HELD.delete(KEYS[e.key])); addEventListener('blur', () => HELD.clear());
for (const b of document.querySelectorAll('#hud [data-hold]')) { const k = b.dataset.hold; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); HELD.add(k); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => HELD.delete(k)); b.addEventListener('contextmenu', e => e.preventDefault()); }
$('#fly').onclick = () => T && go('hawk'); $('#land').onclick = () => go(''); $('#hud-top').onclick = () => { swap(); pilot(); lab.focus({ preventScroll: true }); };

/* ---------- hands ---------- */
const pts = new Map(); let drag = null, pinch = null, tipAt = 0;
const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
lab.addEventListener('contextmenu', e => e.preventDefault());
lab.addEventListener('pointerdown', e => { lab.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); flight = null; tip(); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0, turn: e.button === 2 || e.shiftKey || e.ctrlKey }; else { drag = null; pinch = two(); } });
lab.addEventListener('pointermove', e => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2 && pinch) { const p = two(); E = eyes(); slide(pinch.x, pinch.y, p.x, p.y); let r = p.r - pinch.r; if (r > 3) r -= 2 * Math.PI; if (r < -3) r += 2 * Math.PI; if (Math.abs(r) < .4) cam.a += r; zoomAt(p.d / pinch.d, p.x, p.y); pinch = p; return; }
  if (HAWK) return; if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.hypot(dx, dy); if (drag.far > 4) { if (drag.turn) { cam.a -= dx * .006; cam.p = clamp(tilt(cam.s) + cam.p + dy * .004, .16, 1.5) - tilt(cam.s); dirty = true; } else { E = eyes(); slide(drag.x, drag.y, e.clientX, e.clientY); } } drag.x = e.clientX; drag.y = e.clientY; return; }
  if (e.pointerType === 'mouse' && T && tGrow === 1 && e.timeStamp - tipAt > 24) { tipAt = e.timeStamp; const p = pick(e.clientX, e.clientY), i = p ? p.i : -1; if (i !== hover) { hover = i; dirty = true; } lab.style.cursor = i >= 0 ? 'pointer' : 'grab'; tip(e.clientX, e.clientY); }
});
function slide(x0, y0, x1, y1) { const a = onPlane(x0, y0, cam.y), b = onPlane(x1, y1, cam.y); if (a && b) { cam.x += a[0] - b[0]; cam.z += a[1] - b[1]; } bound(); dirty = true; }
const up = e => { const was = drag, many = pts.size > 1; pts.delete(e.pointerId); if (pts.size < 2) pinch = null; drag = null; if (!many && was && was.far <= 4 && !was.turn && e.type === 'pointerup') tap(e.clientX, e.clientY); };
lab.addEventListener('pointerup', up); lab.addEventListener('pointercancel', up); lab.addEventListener('pointerleave', () => { if (hover >= 0) { hover = -1; dirty = true; } tip(); });
lab.addEventListener('wheel', e => { e.preventDefault(); if (!T || HAWK) return; tip(); zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -240, 240) * (e.ctrlKey ? .01 : .0021)), e.clientX, e.clientY); }, { passive: false });
/* a tap opens a district from afar, a block from halfway, a building from near by */
function tap(x, y) { if (!T) return; if (HAWK) { E = eyes(); const p = pick(x, y); if (p) go('task-' + T[p.i][0]); return; } const sign = cam.s < 17 && FAM.find(f => f.at && x > f.at[0] && x < f.at[0] + f.at[2] && y > f.at[1] && y < f.at[1] + f.at[3]); if (sign) return go('family-' + sign.c); const p = pick(x, y); if (p) { const j = JOB[T[p.i][1]]; return go(cam.s < 9 ? 'family-' + FAM[j.f].c : cam.s < 30 ? 'job-' + slug(j) : 'task-' + T[p.i][0]); } const j = JOB.find(j => { const g = onPlane(x, y, upOf(FAM[j.f])); return g && g[0] > j.box[0] && g[0] < j.box[2] && g[1] > j.box[1] && g[1] < j.box[3] + 1.2; }); if (j) go(cam.s < 9 ? 'family-' + FAM[j.f].c : 'job-' + slug(j)); }
function tip(x, y) { const el = $('#tip'); if (x === undefined || hover < 0 || hover === sel) { el.hidden = true; return; } const t = T[hover], j = JOB[t[1]], r = row(hover); el.innerHTML = `<b>${esc(nameOf(hover))}</b><span>${SRC !== 'us' ? esc(headline(hover)) : r ? r.left ? `${sentence(minutes(r.left))} left for a person` : 'No human effort needed' : t[2] === 0 ? 'No result' : t[2] === 1 ? `Partly computer work, about ${t[6]}% of the time. Not tried` : `Needs ${NEEDS[t[5]] || 'more than a computer'}. Not tried`}</span><small>${esc(j.t)}, ${esc(FAM[j.f].s)}</small>`; el.hidden = false; const w = el.offsetWidth, h = el.offsetHeight; el.style.transform = `translate(${x + 16 + w > W ? x - w - 12 : x + 16}px,${y + 18 + h > H ? y - h - 10 : y + 18}px)`; }
const nudge = o => { flight = null; Object.assign(cam, o); bound(); dirty = true; }, step = (dx, dy) => { E = eyes(); slide(W / 2, H / 2, W / 2 - dx, H / 2 - dy); };
lab.addEventListener('keydown', e => { if (HAWK) return; const k = { ArrowLeft: [-90, 0], ArrowRight: [90, 0], ArrowUp: [0, -90], ArrowDown: [0, 90] }[e.key]; if (k) { if (e.shiftKey) nudge({ a: cam.a + k[0] * .0026, p: clamp(tilt(cam.s) + cam.p - k[1] * .0012, .16, 1.5) - tilt(cam.s) }); else step(...k); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoomAt(1.35, W / 2, H / 2); else if (e.key === '-') zoomAt(1 / 1.35, W / 2, H / 2); else if (e.key === '0') go(''); else if (e.key === 'Enter') tap((W + padL - padR) / 2, (H + padT - padB) / 2); });
addEventListener('keydown', e => { if (HAWK) return; if (e.key === '/' && document.activeElement !== $('#q')) { e.preventDefault(); $('#q').focus(); } if (e.key === 'Escape') { if (!$('#hits').hidden) return shut(); if (sel >= 0) go('job-' + slug(JOB[T[sel][1]])); else if (selJob >= 0) go('family-' + FAM[JOB[selJob].f].c); else if (selFam >= 0) go(''); } });
const mid = () => [(W + padL - padR) / 2, (H + padT - padB) / 2]; $('#zin').onclick = () => T && zoomAt(1.7, ...mid()); $('#zout').onclick = () => T && zoomAt(1 / 1.7, ...mid()); $('#zall').onclick = () => T && go(''); $('#left').onclick = () => T && fly({ ...cam, a: cam.a + Math.PI / 4 }, 500); $('#right').onclick = () => T && fly({ ...cam, a: cam.a - Math.PI / 4 }, 500);

/* ---------- search ---------- */
const q = $('#q'), hits = $('#hits'), norm = s => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), HAY = []; const shut = () => { hits.hidden = true; q.setAttribute('aria-expanded', 'false'); }; let at = -1;
function find() {
  const v = norm(q.value); if (v.length < 2 || !T) return shut(); const w = v.split(' '), J = [], K = [], has = s => w.every(x => s.includes(' ' + x)); JOB.forEach((j, k) => { const t = ' ' + norm(j.t); let s = t === ' ' + v ? 9 : t.startsWith(' ' + v) ? 7 : has(t) ? 5 : 0, via = ''; if (!s) for (const a of CITY.titles[k]) if (has(' ' + norm(a))) { s = 3; via = a; break; } if (s) J.push([s + Math.log10(j.emp || 1) / 10, j, via]); }); J.sort((a, b) => b[0] - a[0]);
  if (v.length > 2) for (let i = 0; i < N; i++) { const h = HAY[i] ||= [' ' + norm(row(i, 'e', 0)?.title || ''), ' ' + norm(T[i][11])]; const s = has(h[0]) ? 3 : has(h[1]) ? 1.5 : 0; if (s) K.push([s + (T[i][13] ? 1 : 0), i]); } K.sort((a, b) => b[0] - a[0]);
  const fams = FAM.filter(f => has(' ' + norm(f.s + ' ' + f.l))); at = -1; hits.innerHTML = fams.slice(0, 2).map(f => `<button type="button" role="option" data-go="family-${f.c}"><span>${esc(f.s)}<small>District, ${f.jobs.length} occupations</small></span></button>`).join('') + J.slice(0, 6).map(([, j, via]) => `<button type="button" role="option" data-go="job-${slug(j)}"><span>${esc(j.t)}<small>${via ? esc(via) + ', ' : ''}${esc(FAM[j.f].s)}, ${j.cells.length} tasks</small></span></button>`).join('') + K.slice(0, 12).map(([, i]) => `<button type="button" role="option" data-go="task-${T[i][0]}">${dot(CO[i])}<span>${esc(nameOf(i))}<small>${esc(JOB[T[i][1]].t)}</small></span></button>`).join('') || '<p>Nothing found</p>'; hits.hidden = false; q.setAttribute('aria-expanded', 'true'); hits.scrollTop = 0;
}
q.addEventListener('input', find); q.addEventListener('focus', find); hits.addEventListener('click', e => { if (e.target.closest('button')) { shut(); q.blur(); } }); q.addEventListener('keydown', e => { const L = [...hits.querySelectorAll('button')]; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!L.length) return; at = (at + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L.forEach((b, k) => b.setAttribute('aria-selected', k === at)); L[at].scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter' && L.length) { L[Math.max(0, at)].click(); } }); document.addEventListener('pointerdown', e => { if (!e.target.closest('#find')) shut(); });

/* ---------- start ---------- */
const SIZE = { 'data/tasks.json': 4.64, 'data/city.json': .52, 'data/text-e.json': 4.3, 'data/text-h.json': 8.1 };
async function load(f, say) { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); if (!say || !r.body) return r.json(); const rd = r.body.getReader(), L = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; say(n / 1e6, SIZE[f]); } return JSON.parse(await new Blob(L).text()); }
const texts = l => texts[l] ||= load(`data/text-${l}.json`).then(a => { TEXT[l] = new Map(a.map(x => [x[0], x])); clearText(); if (sel >= 0 && LEVEL === l) taskPanel(sel); dirty = true; }).catch(() => { texts[l] = null; });
function theme() { C = isDark() ? LOOK.dark : LOOK.day; if (T) { key(); if (sel >= 0) taskPanel(sel); else if (selJob >= 0) jobPanel(selJob); else if (selFam >= 0) famPanel(selFam); } dirty = true; }
async function boot() {
  const wait = $('#wait'); try {
    const fonts = Promise.race([Promise.allSettled(['600 48px "Barlow Semi Condensed"', '800 48px "Barlow Semi Condensed"', '500 16px "Inter Tight"', '700 16px "Inter Tight"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 4000))]);
    const [t, c] = await Promise.all([load('data/tasks.json', (a, b) => { wait.textContent = `Building the city: ${a.toFixed(1)} of ${b.toFixed(1)} MB`; }), load('data/city.json'), fonts]); N = t.length; CITY = c; t.forEach((r, i) => BYID.set(r[0], i));
    FAM = c.fam.map((f, i) => ({ i, c: f[0], s: f[1], l: f[2], box: f.slice(3, 7), jobs: [], cells: [] })); JOB = c.jobs.map((j, i) => { const o = { i, c: j[0], t: j[1], f: j[2], box: j.slice(3, 7), zone: j[7], wage: j[8], emp: j[9], d: j[10], of: j[11], cells: [] }; FAM[o.f].jobs.push(o); return o; }); t.forEach((r, i) => { JOB[r[1]].cells.push(i); FAM[JOB[r[1]].f].cells.push(i); });
    T = t; LOT = t.map((_, i) => lot(i)); HB = new Float32Array(N); HT = new Float32Array(N); CO = new Uint8Array(N); C = isDark() ? LOOK.dark : LOOK.day; const S = scene(); if (!initGL($('#gl'), S)) { T = null; wait.innerHTML = `This city needs WebGL 2, which this browser has switched off. The <a href="${SITE}">original map</a> works without it.`; return; }
    settle(); tally(true); sendBoxes(); wait.hidden = true; key(); resize(); Object.assign(cam, home); grow(2600, 1); if (still) tGrow = 1; if (location.hash.length > 1) route(undefined, 0); texts('e');
  } catch (e) { T = null; wait.textContent = 'The city could not be loaded. Please reload the page.'; console.error(e); }
}
$('#gl').addEventListener('webglcontextlost', e => e.preventDefault()); $('#gl').addEventListener('webglcontextrestored', () => { CACHE.clear(); SIDE_ = null; const S = scene(), keep = INST; S.boxes = keep; initGL($('#gl'), S); sendBoxes(); ROADS = null; ground(); dirty = true; });
addEventListener('resize', () => T && resize()); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme); $('#side').addEventListener('toggle', () => { if (T) { pads(); dirty = true; } }, true);
if (innerWidth < 821) $('#more').open = false;
requestAnimationFrame(frame); boot();

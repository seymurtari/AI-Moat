'use strict';
/* Turns the data of https://jagged-frontier-map.netlify.app/ into a city plan.
   usage: node tools/build-city.js <folder with the site's data/*.json> <detail.json from tools/fetch-details.py> <out folder>
   One building per task, one block per occupation, one district per job family. Blocks are two buildings deep, so every building has a street front. */
const fs = require('fs'), path = require('path');
const [src, detail, out] = process.argv.slice(2), read = f => JSON.parse(fs.readFileSync(path.join(src, f + '.json'), 'utf8'));
const M = read('map'), R = read('results'), T = read('team'), O = read('other'), S = read('search'), Q = read('second'), P = read('parts'), J = read('jobs'), D = JSON.parse(fs.readFileSync(detail, 'utf8'));
const N = M.id.length;

/* straight quotes become typographic ones, as on the site */
function curl(s) {
  s = String(s ?? ''); if (!/['"]/.test(s)) return s; s = s.replace(/\\(?=['"])/g, ''); const on = {}, pair = { "'": '‘’', '"': '“”' };
  return s.replace(/['"]/g, (c, k) => {
    const a = s[k - 1] || ' ', b = s[k + 1] || ' ';
    if (c === "'" && /[\p{L}\p{N}]/u.test(a) && /\p{L}/u.test(b)) return '’';
    if (/[\s([{\/—–‘“'"=-]/.test(a) && /\S/.test(b)) { if (c === "'" && /^(\d\d|em|til|tis|twas|n|d)\b/i.test(s.slice(k + 1)) && !/[^\s(]'(?![\p{L}\p{N}])/u.test(s.slice(k + 1))) return '’'; on[c] = 1; return pair[c][0]; }
    if (!on[c] && /[\d½¼¾]/.test(a)) return c;
    on[c] = 0; return pair[c][1];
  });
}

/* ---------- the plan ---------- */
/* a building is .9 wide: PITCH is the step to the next one along the road, DEEP the step between the two rows of a block */
const PITCH = 1.6, DEEP = 2, ROAD = 2.6, ROW = 2 * DEEP + ROAD, ROWS = 12, DEPTH = ROWS * ROW - ROAD, AVE = 11 * ROW - 2 * ROAD, AVENUE = DEPTH - AVE; /* two stacked districts share 11 rows; what is left is the avenue between them */
/* three strips along the island. Along it: from jobs at a computer (downtown) to hands-on jobs (uptown). Across it: from work with people to work with machines */
const STRIPS = [
  [['11'], ['23', '21'], ['25'], 'park', ['29'], ['39', '31']],
  [['13'], ['43'], ['41'], ['27'], ['33'], ['35', '45'], ['51']],
  [['15'], ['17'], ['19'], ['37', '53'], ['49'], ['47']]];
const fam = M.fam.map((f, i) => ({ ...f, i, jobs: [] })), byCode = Object.fromEntries(fam.map(f => [f.c, f])), cells = M.jobs.map(() => []);
M.j.forEach((j, i) => cells[j].push(i)); M.jobs.forEach((j, i) => fam[j.f].jobs.push(i));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const width = j => Math.ceil(cells[j].length / 2) * PITCH;
/* occupations into k rows of about the same length, close to the order of their codes */
function rows(jobs, k) {
  const n = jobs.length, at = jobs.map((_, i) => Math.min(k - 1, Math.floor(i * k / n))), len = Array(k).fill(-ROAD), tot = jobs.reduce((a, j) => a + width(j) + ROAD, 0) / k - ROAD;
  jobs.forEach((j, i) => { len[at[i]] += width(j) + ROAD; });
  const cost = () => { let c = 0; for (const l of len) c += (l - tot) ** 2; return c + 40 * Math.max(0, Math.max(...len) - tot); }, stray = i => .6 * Math.abs(at[i] - (i + .5) * k / n + .5);
  let c = cost(), best = [Infinity, null];
  for (let s = 0, S_ = 60000; s < S_; s++) {
    const temp = 30 * (1 - s / S_) ** 2 + .01, a = Math.floor(rnd() * n), b = rnd() < .5 ? Math.floor(rnd() * n) : -1, ra = at[a], rb = b < 0 ? Math.floor(rnd() * k) : at[b]; if (ra === rb) continue;
    const wa = width(jobs[a]) + ROAD, wb = b < 0 ? 0 : width(jobs[b]) + ROAD, old = stray(a) + (b < 0 ? 0 : stray(b)); if (b < 0 && at.filter(x => x === ra).length < 2) continue;
    len[ra] += wb - wa; len[rb] += wa - wb; at[a] = rb; if (b >= 0) at[b] = ra; const c2 = cost(), d = c2 - c + stray(a) + (b < 0 ? 0 : stray(b)) - old;
    if (d < 0 || rnd() < Math.exp(-d / temp)) { c = c2; const w = Math.max(...len); if (w < best[0] - 1e-6) best = [w, at.slice()]; } else { len[ra] -= wb - wa; len[rb] -= wa - wb; at[a] = ra; if (b >= 0) at[b] = rb; }
  }
  const L = Array.from({ length: k }, () => []); jobs.forEach((j, i) => L[best[1][i]].push(j)); return { w: best[0], L };
}
const X = new Float64Array(N), Z = new Float64Array(N), block = [], lots = [], parks = [], lens = [];
/* the height follows the color: the place in the key, from no human effort needed (0) to no result (5). Tasks that were not tried are empty lots (-1). The taller of a pair stands at the back, so both names can be read */
const tall = i => { const r = R.e[M.id[i]]; return r ? r[8] < .05 ? 0 : r[8] < 15.5 ? 1 : r[8] < 45.5 ? 2 : r[8] < 120.5 ? 3 : 4 : M.k[i] ? -1 : 5; };
function settle(f, L, w, x0, z0) {
  f.box = [x0, z0, x0 + w, z0 + L.length * ROW - ROAD];
  L.forEach((row, r) => {
    const cols = row.reduce((a, j) => a + Math.ceil(cells[j].length / 2), 0), slack = w - row.reduce((a, j) => a + width(j) + ROAD, -ROAD), pitch = PITCH + slack / cols; let x = x0; const z = z0 + r * ROW;
    for (const j of row) {
      const c = [...cells[j]].sort((a, b) => tall(b) - tall(a) || a - b), n = Math.ceil(c.length / 2), back = c.slice(0, n), front = c.slice(n), mix = a => a.map(i => [(Math.imul(i + 1, 2654435761) >>> 0) / 2 ** 32, i]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
      mix(back).forEach((i, k) => { X[i] = x + (k + .5) * pitch; Z[i] = z + .5 * DEEP; });
      const fr = mix(front), gap = fr.length < n ? j % n : -1; for (let k = 0, m = 0; k < n; k++) { if (k === gap) { lots.push([x + (k + .5) * pitch, z + 1.5 * DEEP]); continue; } const i = fr[m++]; X[i] = x + (k + .5) * pitch; Z[i] = z + 1.5 * DEEP; }
      block[j] = [x, z, x + n * pitch, z + 2 * DEEP]; x += n * pitch + ROAD;
    }
  });
}
let z = 0; const plans = STRIPS.map(strip => strip.map(col => {
  if (col === 'park') return col; const F = col.map(c => byCode[c]); if (F.length === 1) { const p = rows(F[0].jobs, ROWS); return { F, P: [p], w: p.w }; }
  let best; for (let k = 2; k < ROWS - 2; k++) { if (k > F[0].jobs.length || ROWS - 1 - k > F[1].jobs.length) continue; const P_ = [rows(F[0].jobs, k), rows(F[1].jobs, ROWS - 1 - k)], w = Math.max(P_[0].w, P_[1].w); if (!best || w < best.w) best = { F, P: P_, w }; } return best;
}));
const lenOf = s => s.reduce((a, c) => a + (c === 'park' ? 0 : c.w) + AVENUE, -AVENUE), full = Math.max(...plans.map(lenOf));
plans.forEach(s => {
  const slack = full - lenOf(s), park = s.includes('park'); let x = 0; lens.push(lenOf(s));
  s.forEach(c => {
    if (c === 'park') { parks.push([x, z, x + slack, z + DEPTH]); x += slack + AVENUE; return; }
    const w = c.w + (park ? 0 : slack / s.length); settle(c.F[0], c.P[0].L, w, x, z); if (c.F[1]) settle(c.F[1], c.P[1].L, w, x, z + c.P[0].L.length * ROW - ROAD + AVENUE); x += w + AVENUE;
  }); z += DEPTH + AVENUE;
});
const cx = full / 2, cz = (z - AVENUE) / 2, r2 = v => Math.round(v * 100) / 100, box = b => [r2(b[0] - cx), r2(b[1] - cz), r2(b[2] - cx), r2(b[3] - cz)];
console.log('strips', lens.map(r2), 'island', r2(full), 'x', r2(2 * cz), 'avenue', r2(AVENUE), 'parks', parks.map(p => r2(p[2] - p[0])));

/* ---------- the records ---------- */
const used = {}; O.u[0].forEach((i, k) => { used[i] = [O.u[1][k], O.u[2][k]]; });
const one = r => r ? [curl(r[2]), r[0], r[8], r[6], r[5], r[7], r[9], r[10]] : 0; /* title, mistakes that matter, minutes left, a person's hours from scratch, minutes of the AI, harmless slips, judges who say nothing is left, minutes to read */
/* after the reviews: mistakes, minutes left, minutes of all the AIs, slips, judges, minutes to read. Work that stayed as it was keeps its grade */
const crew = l => id => { const c = T[l][id], r = R[l][id]; if (!c || !r) return 0; const ai = Math.round((r[5] + c[7]) * 10) / 10; return c[3] == null ? [r[0], r[8], ai, r[7], r[9], r[10]] : [c[1], c[3], ai, c[6], c[4], c[5]]; };
const te = crew('e'), th = crew('h'), sec = r => r ? r.slice(1, 3) : 0; let pk = 0;
const tasks = M.id.map((id, i) => {
  const sp = M.k[i] === 1 ? P[pk++] : null, u = used[i] || [0, -1], share = Math.max(0, O.s.charCodeAt(i) - 96) * 5, no = l => R.not?.[l]?.[id] || 0;
  return [id, M.j[i], M.k[i], r2(X[i] - cx), r2(Z[i] - cz), S.miss[i], sp ? share : 0, O.h[i], O.g[i], u[0], u[1], curl(S.tasks[id]), sp ? sp.map(curl) : 0, one(R.e[id]), one(R.h[id]), te(id), th(id), sec(Q.r[id]), sec(Q.rh[id]), no('e') ? curl(no('e')) : 0, no('h') ? curl(no('h')) : 0];
});
const text = l => Object.entries(D[l]).map(([id, t]) => { const r = R[l][id], v = t.left[1], fix = v[0] !== r[8]; return [+id, curl(t.sum), fix ? 0 : curl(v[1]), curl(t.votes[1].strength), t.mk.filter(m => m[1]).map(m => curl(m[0])), fix ? [] : v[2].map(x => [curl(x[0]), x[1]])]; });
const city = {
  judges: Q.j.map(j => j[0]), others: Q.sum.lvl.none, othersHard: Q.sum.hard.none, fam: fam.map(f => [f.c, f.s, f.l, ...box(f.box)]), rated: O.f,
  jobs: M.jobs.map((j, i) => [j.c, curl(j.t), j.f, ...box(block[i]), j.z || 0, j.w || 0, j.e || 0, curl(J[j.c]?.[0] || ''), J[j.c]?.[1] ? curl(J[j.c][1]) : 0]),
  lots: lots.map(l => [r2(l[0] - cx), r2(l[1] - cz)]), parks: parks.map(box), size: [r2(full), r2(2 * cz)], avenue: r2(AVENUE), road: ROAD, titles: S.titles };
const lines = a => '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]\n', put = (f, s) => { fs.writeFileSync(path.join(out, f), s); console.log(f, (s.length / 1e6).toFixed(2) + ' MB'); };
put('tasks.json', lines(tasks)); put('city.json', JSON.stringify(city).replace(/,(?="(?:fam|jobs|lots|parks|size|titles|rated)":)/g, ',\n')); put('text-e.json', lines(text('e'))); put('text-h.json', lines(text('h')));

/* checks: every task has a place of its own, inside the block of its occupation, inside the district of its family */
const grid = new Set(); let bad = 0; for (let i = 0; i < N; i++) { const b = block[M.j[i]], f = fam[M.jobs[M.j[i]].f].box, k = Math.round(X[i] * 50) + ',' + Math.round(Z[i] * 50); if (grid.has(k) || !(X[i] - .45 >= b[0] - 1e-6 && X[i] + .45 <= b[2] + 1e-6 && Z[i] - .5 >= b[1] - 1e-6 && Z[i] + .5 <= b[3] + 1e-6 && b[0] >= f[0] - 1e-6 && b[2] <= f[2] + 1e-6 && b[1] >= f[1] - 1e-6 && b[3] <= f[3] + 1e-6)) bad++; grid.add(k); }
let near = Infinity; for (const a of fam) for (const b of fam) if (a !== b) { const dx = Math.max(a.box[0] - b.box[2], b.box[0] - a.box[2]), dz = Math.max(a.box[1] - b.box[3], b.box[1] - a.box[3]); near = Math.min(near, Math.max(dx, dz)); }
console.log('buildings', grid.size, 'misplaced', bad, 'narrowest avenue', r2(near));

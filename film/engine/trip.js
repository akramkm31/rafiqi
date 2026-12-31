/* From here to there in Oran: on foot, tram, bus, two lines together, taxi. Everything is worked out in the phone.
   Times are estimates: 4.5 km/h on foot, tram 18 km/h, bus 15 km/h, taxi 24 km/h, plus an average wait. */
import NET from './oran-lines.json';
export const LINES = NET.lines, PLACES = NET.places;
export const dist = (a, b) => Math.hypot((a[0] - b[0]) * 111200, (a[1] - b[1]) * 111200 * Math.cos(35.69 * Math.PI / 180));
const at = s => [s[2], s[3]], foot = m => m * 1.3 / 75, FAR = 1250, HOP = 420, tram = l => l.n === 'Tram', wait = l => tram(l) ? 7 : 10;
LINES.forEach(l => { l.cum = [0]; l.s.forEach((s, i) => { if (i) l.cum[i] = l.cum[i - 1] + dist(at(l.s[i - 1]), at(s)); }); const n = l.s.filter(s => s[4]).length; l.sure = tram(l) || n >= 5 && n / l.s.length >= .7; });
const same = (l, i, j) => i === j || l.s[i][0] === l.s[j][0]; // two stops of one place: walk instead
const ride = (l, i, j) => { const m = Math.abs(l.cum[j] - l.cum[i]); return tram(l) ? m * 1.08 / 300 : m * 1.3 / 250; };
const leg = (l, i, j) => ({ k: tram(l) ? 'tram' : 'bus', l, i, j, from: l.s[i], to: l.s[j], end: l.s[j > i ? l.s.length - 1 : 0], min: ride(l, i, j) }), walk = (a, b, to) => ({ k: 'walk', a, b, to, m: dist(a, b) * 1.3, min: foot(dist(a, b)) }), cab = (a, b, to) => ({ k: 'taxi', a, b, to, m: dist(a, b) * 1.35, min: dist(a, b) * 1.35 / 400 });
/* what a trip "costs" a person: minutes, walking a little heavier, every change heavier, lines only known from lists a little heavier, a taxi heavier too (it costs more) */
const feel = o => o.min + o.walk * .6 + (o.rides - 1) * 7 + o.legs.reduce((s, g) => s + (g.l && !g.l.sure ? 4 : g.k === 'taxi' ? 20 : 0), 0);
const make = legs => { legs = legs.filter(g => g.k !== 'walk' || g.min >= .7); const r = legs.filter(g => g.l), o = { legs, rides: r.length, walk: legs.reduce((s, g) => s + (g.k === 'walk' ? g.min : 0), 0), min: legs.reduce((s, g) => s + g.min + (g.l ? wait(g.l) : g.k === 'taxi' ? 4 : 0), 0) }; o.feel = feel(o); return o; };
const HOPS = []; LINES.forEach((a, x) => a.s.forEach((s, i) => LINES.forEach((b, y) => { if (x !== y) b.s.forEach((z, k) => { const d = dist(at(s), at(z)); if (d < HOP) HOPS.push([x, i, y, k, d]); }); })));
export function plan(O, D) {
  const air = dist(O, D), out = [], onFoot = make([walk(O, D, null)]);
  const start = LINES.map(l => l.s.map(s => dist(O, at(s)))), stop = LINES.map(l => l.s.map(s => dist(at(s), D)));
  /* one line */
  const first = LINES.map((l, x) => l.s.map((_, j) => { let b = null; l.s.forEach((_, i) => { if (same(l, i, j) || start[x][i] > FAR) return; const c = foot(start[x][i]) * 1.6 + ride(l, i, j); if (!b || c < b.c) b = { c, i }; }); return b; }));
  LINES.forEach((l, x) => { let b = null; l.s.forEach((_, j) => { const f = first[x][j]; if (!f || stop[x][j] > FAR) return; const c = f.c + foot(stop[x][j]) * 1.6; if (!b || c < b.c) b = { c, i: f.i, j }; }); if (b) out.push(make([walk(O, at(l.s[b.i]), l.s[b.i]), leg(l, b.i, b.j), walk(at(l.s[b.j]), D, null)])); });
  /* two lines */
  const last = LINES.map((l, y) => l.s.map((_, k) => { let b = null; l.s.forEach((_, j) => { if (same(l, k, j) || stop[y][j] > FAR) return; const c = ride(l, k, j) + foot(stop[y][j]) * 1.6; if (!b || c < b.c) b = { c, j }; }); return b; })), two = {};
  for (const [x, i, y, k, d] of HOPS) { const f = first[x][i], z = last[y][k]; if (!f || !z) continue; const c = f.c + foot(d) * 1.6 + z.c, id = x + '-' + y; if (!two[id] || c < two[id].c) two[id] = { c, x, i: f.i, h: i, y, k, j: z.j }; }
  Object.values(two).forEach(b => { const p = LINES[b.x], q = LINES[b.y]; out.push(make([walk(O, at(p.s[b.i]), p.s[b.i]), leg(p, b.i, b.h), walk(at(p.s[b.h]), at(q.s[b.k]), q.s[b.k]), leg(q, b.k, b.j), walk(at(q.s[b.j]), D, null)])); });
  /* tram, then a short taxi (or the other way round) when no stop is near one end */
  const T = LINES.findIndex(tram), near = a => a.reduce((b, d, i) => d < a[b] ? i : b, 0), i = near(start[T]), j = near(stop[T]), l = LINES[T];
  if (i !== j) { const a = start[T][i], z = stop[T][j]; if (a <= FAR && z > FAR && z < air * .6) out.push(make([walk(O, at(l.s[i]), l.s[i]), leg(l, i, j), cab(at(l.s[j]), D, null)])); if (z <= FAR && a > FAR && a < air * .6) out.push(make([cab(O, at(l.s[i]), l.s[i]), leg(l, i, j), walk(at(l.s[j]), D, null)])); }
  /* keep the good ones: the best with the tram, the best with a bus only, then others that are really different */
  const good = out.filter(o => o.min < onFoot.min || onFoot.min > 40).sort((a, b) => a.feel - b.feel), keep = [], sig = o => o.legs.filter(g => g.l).map(g => g.l.n).join('+');
  const twin = (a, b) => a.rides === b.rides && !a.legs.some(g => g.k === 'taxi') && !b.legs.some(g => g.k === 'taxi') && a.legs.filter(g => g.l).every((g, n) => { const h = b.legs.filter(z => z.l)[n]; return (g.k === h.k) && (g.l === h.l || g.k === 'bus') && dist(at(g.from), at(h.from)) < 220 && dist(at(g.to), at(h.to)) < 220; });
  const line1 = o => o.legs.find(g => g.l)?.l, extra = o => o.rides > 1 && keep.some(k => k.rides > 1 ? line1(k) === line1(o) && !twin(k, o) : k.rides === 1 && k.feel <= o.feel && sig(o).split('+').includes(sig(k)));
  const add = o => { if (!o || keep.includes(o) || extra(o)) return; const t = keep.find(k => twin(k, o)); if (t) { t.legs.filter(g => g.l).forEach((g, n) => { const h = o.legs.filter(z => z.l)[n]; g.or = g.or || []; if (h.l !== g.l && !g.or.some(z => z.l === h.l)) g.or.push(h); }); return; } if (keep.length < 4) keep.push(o); };
  if (good.length) { const top = good[0].feel; add(good[0]); add(good.find(o => o.legs.some(g => g.k === 'tram' && g.min > .4 * o.legs.reduce((n, z) => n + (z.l ? z.min : 0), 0)))); add(good.find(o => o.rides && !o.legs.some(g => g.k === 'tram'))); good.filter(o => o.feel < top * 1.35 + 6).forEach(add); }
  const res = keep.filter(o => o.feel < keep[0].feel * 1.9 + 15); res.push(make([cab(O, D, null)])); if (onFoot.min <= 45) res[onFoot.min <= 15 ? 'unshift' : 'push'](onFoot);
  return { air, list: res };
}

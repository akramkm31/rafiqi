"""python -I film/oran-map.py OSM.json -> public/film/oran-map.json (OSM.json: an Overpass answer, "out geom", for 35.59,-0.76,35.80,-0.47)
Coast, roads, tram track, campuses of Oran from OpenStreetMap, as short numbers: metres / 4 from ORIGIN, x to the east, y to the south.
Roads and tram are edges between junctions, so the same data is drawn and used to find a way."""
import json, sys, math, collections, pathlib
sys.stdout.reconfigure(encoding='utf8')
O = (35.69, -0.61); K = math.cos(math.radians(O[0])); U = 4
xy = lambda la, lo: ((lo - O[1]) * 111200 * K, -(la - O[0]) * 111200)
W, N, E_, S = xy(35.80, -0.76)[0], xy(35.80, 0)[1], xy(35.80, -0.47)[0], xy(35.59, 0)[1]
els = json.load(open(sys.argv[1], encoding='utf8'))['elements']
def simp(p, tol):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; dx, dy = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dy); m, k = 0, 0
    for i in range(1, len(p)-1):
        q = p[i]; d = abs((q[0]-a[0])*dy-(q[1]-a[1])*dx)/L if L else math.hypot(q[0]-a[0], q[1]-a[1])
        if d > m: m, k = d, i
    return simp(p[:k+1], tol)[:-1] + simp(p[k:], tol) if m > tol else [a, b]
def enc(p):
    out, lx, ly = [], 0, 0
    for x, y in p:
        x, y = round(x/U), round(y/U)
        if out and x == lx and y == ly: continue
        out += [x-lx, y-ly] if out else [x, y]; lx, ly = x, y
    return out
geo = lambda e: [xy(g['lat'], g['lon']) for g in e['geometry'] if g]
area = lambda p: abs(sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p))))/2
def join(parts):
    parts = [list(p) for p in parts if len(p) > 1]; done = []
    while parts:
        c = parts.pop(0); more = True
        while more and c[0] != c[-1]:
            more = False
            for i, p in enumerate(parts):
                for q in (p, p[::-1]):
                    if c[-1] == q[0]: c += q[1:]; break
                    if c[0] == q[-1]: c[:0] = q[:-1]; break
                else: continue
                parts.pop(i); more = True; break
        done.append(c)
    return done
tag = lambda e, k: e.get('tags', {}).get(k)
# ---- graph of roads and of tram
C = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3}
ways = [(C[tag(e, 'highway')] if tag(e, 'highway') else 4 if tag(e, 'railway') == 'tram' else 5, e['nodes'], geo(e)) for e in els if e['type'] == 'way' and (tag(e, 'highway') in C or tag(e, 'railway') in ('tram', 'rail'))]
pos, use = {}, collections.defaultdict(list)
for c, n, g in ways:
    assert len(n) == len(g)
    for i, k in enumerate(n): pos[k] = g[i]
seg = []
deg = collections.Counter()
for c, n, g in ways:
    kind = min(c, 3) if c < 4 else c
    for i, k in enumerate(n): deg[(c >= 4 and c, k)] += 1 if i in (0, len(n)-1) else 2
for c, n, g in ways:
    a = 0
    for i in range(1, len(n)):
        if i == len(n)-1 or deg[(c >= 4 and c, n[i])] > 2: seg.append([c, n[a:i+1]]); a = i
# contract chains of the same class
changed = True
while changed:
    changed = False; at = collections.defaultdict(list)
    for s in seg:
        if s: at[(s[0] >= 4 and s[0], s[1][0])].append(s); at[(s[0] >= 4 and s[0], s[1][-1])].append(s)
    dead = set()
    for (kind, k), L in at.items():
        if len(L) != 2 or L[0] is L[1] or L[0][0] != L[1][0] or id(L[0]) in dead or id(L[1]) in dead: continue
        a, b = L; p = a[1] if a[1][-1] == k else a[1][::-1]; q = b[1] if b[1][0] == k else b[1][::-1]
        if p[0] == q[-1]: continue
        a[1] = p + q[1:]; dead.add(id(b)); dead.add(id(a)) ; b.append('x'); changed = True
    seg = [s for s in seg if len(s) == 2]
inb = lambda p: any(W < x < E_ and N < y < S for x, y in p)
ids, edges = {}, []
for c, n in sorted(seg, key=lambda s: -s[0]):
    p = [pos[k] for k in n]
    if not inb(p): continue
    a, b = [ids.setdefault((c if c >= 4 else 0, k), len(ids)) for k in (n[0], n[-1])]
    edges.append([c, a, b, enc(simp(p, 5 if c in (3, 2) else 3))])
# ---- coast: land is on the left of the line, so walking west to east the sea is... checked by eye on the picture
coast = join([geo(e) for e in els if tag(e, 'natural') == 'coastline'])
coast.sort(key=len, reverse=True)
print('coast parts', [(len(c), [round(v) for v in c[0]], [round(v) for v in c[-1]]) for c in coast])
main = coast[0]
if main[0][0] > main[-1][0]: main = main[::-1]
isl = [c for c in coast[1:] if c[0] == c[-1]]
def poly(e): return [geo(e)] if e['type'] == 'way' else join([[xy(g['lat'], g['lon']) for g in m['geometry']] for m in e.get('members', []) if m.get('role') in ('outer', '') and m.get('geometry')])
pick = lambda f, mini, tol: [enc(simp(p[:-1], tol)) for e in els if e['type'] != 'node' and f(e) for p in poly(e) if len(p) > 3 and area(p) > mini and inb(p)]
uni = pick(lambda e: tag(e, 'amenity') == 'university', 8000, 6)
out = dict(o=O, u=U, coast=enc(simp(main, 8)), isl=[enc(simp(c[:-1], 8)) for c in isl], edges=edges,
  pier=[enc(simp(geo(e), 4)) for e in els if e['type'] == 'way' and tag(e, 'man_made') in ('pier', 'breakwater')],
  lake=pick(lambda e: tag(e, 'natural') == 'water', 15000, 10), park=pick(lambda e: tag(e, 'leisure') == 'park', 12000, 8), uni=uni,
  run=[enc(geo(e)) for e in els if tag(e, 'aeroway') == 'runway'])
s = json.dumps(out, separators=(',', ':')); pathlib.Path(__file__).parent.parent.joinpath('public/film/oran-map.json').write_text(s)
import gzip
print(len(s), 'bytes', len(gzip.compress(s.encode())), 'zipped; edges', collections.Counter(e[0] for e in edges), 'nodes', len(ids), 'uni', len(uni), 'lake', len(out['lake']), 'park', len(out['park']))
for e in els:
    if e['type'] == 'node' and tag(e, 'place') in ('suburb', 'town', 'village', 'city'): print((tag(e, 'name:fr') or tag(e, 'name')), '|', tag(e, 'name:ar') or tag(e, 'name'), e['lat'], e['lon'])

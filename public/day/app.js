/* My Rafiqi home page, version 6. Texts and links are in content.js, the app's pages in pages.js, line icons in icons.js,
   the 3D logo, phone and thread in story3d.min.js (source: src/story3d.js). */
{
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  Object.assign(ICONS, { arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', pause: '<path d="M9 6v12M15 6v12"/>', play: '<path d="M8.5 5.5l10 6.5-10 6.5z"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>' });
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
  /* on the app's own address (APP is empty) links stay in this tab; from the test page they open a new one */
  const href = to => to[0] === '#' ? `href="${to}"` : `href="${APP + to}"${APP && ' target="_blank" rel="noopener"'}`;
  const link = ([name, to]) => `<a ${href(to)}>${name}</a>`;
  const digits = t => [...t].map(c => `<span${c === ':' ? ' class="c"' : ''}>${c}</span>`).join('');
  const html = document.documentElement, LANGS = ['en', 'fr', 'ar'], less = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width:1024px)');
  const story = $('#story'), stage = $('.stage'), canvas = $('#three'), clock = $('.clock', stage), veil = $('.veil'), cue = $('#cue'), play = $('#play'), rail = $('.rail', stage), head = $('header'), menu = $('#menu'), burger = $('#burger'), langBtn = $('#lang-btn'), langList = $('#lang-list');
  /* French: the space before : ; ? ! never breaks, so no line starts with a sign */
  const tie = o => { for (const k in o) if (typeof o[k] === 'string') o[k] = o[k].replace(/ (?=[:;?!»])/g, '\u00a0'); else if (o[k] && typeof o[k] === 'object') tie(o[k]); };
  tie(T.fr); HOURS.forEach(h => tie(h.fr));
  let lang = 'fr', rtl = false;
  const KEY = APP ? 'landing-v6-lang' : 'rafiqi.lang', keep = () => { try { localStorage.setItem(KEY, lang); } catch {} };

  /* the font loads in the background, so a slow connection never holds the page back */
  if (APP) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap' }));
  $$('[data-i]').forEach(e => e.innerHTML = icon(e.dataset.i));
  $$('[data-app]').forEach(a => { a.href = APP + a.dataset.app; if (APP) { a.target = '_blank'; a.rel = 'noopener'; } });

  /* ───────── the hours of the day, one real scene each ───────── */
  const shot = (pic, load, near, tall = 60) => `<div class="plate" data-pic="${pic}" ${near ? 'data-near' : ''} style="--tall:${tall}%${near ? `;--near:${near}%` : ''}" aria-hidden="true"><picture><source media="(max-aspect-ratio:${near ? '699/1000' : '11/10'})" ${load ? '' : 'data-'}srcset="/day/img/v6/${pic}-t.webp"><img ${load ? '' : 'data-'}src="/day/img/v6/${pic}.webp" alt=""></picture></div>`;
  $('h2', stage).insertAdjacentHTML('afterend', HOURS.map((h, i) => `<article class="sc hour" id="h${i}">${shot(h.film, 0, h.near, h.tall)}
      <div class="say"><p class="when"><time>${h.time}</time><span></span></p><h3></h3><p class="text"></p><p class="note"></p>
        <div class="go"><a class="btn gold" ${href(h.to)}><span></span><i data-i="arrow">${icon('arrow')}</i></a>${h.also ? `<a class="quiet also" ${href(h.also)}></a>` : ''}</div></div>
      ${h.bare ? '' : '<div class="phone" aria-hidden="true"><img alt="" loading="lazy"></div>'}</article>`).join(''));
  const scenes = $$('.sc', stage), plates = $$('.plate', stage), says = scenes.map(s => $('.say', s)), LAST = scenes.length - 1, TIMES = ['05:59', ...HOURS.map(h => h.time)];
  const screenOf = h => `/day/img/app/${h.screen}-${lang}.webp`;

  /* pictures and videos of a scene load just before they are needed */
  const tall = matchMedia('(max-aspect-ratio:11/10)'), slim = matchMedia('(max-aspect-ratio:699/1000)'), square = () => tall.matches; // tall or almost square window: words below, people and phone above
  let asked = null, inView = true;
  const bring = i => $$('[data-src],[data-srcset]', plates[i] || document.createElement('i')).forEach(m => { if (m.dataset.srcset) m.srcset = m.dataset.srcset; if (m.dataset.src) m.src = m.dataset.src; m.removeAttribute('data-src'); m.removeAttribute('data-srcset'); });
  const wants = () => asked ?? (!less.matches && !navigator.connection?.saveData);
  function film(i, run) {
    const p = plates[i]; if (!p) return; let v = $('video', p); bring(i);
    if (!wants()) { v?.pause(); return; }
    if (!v) { v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', tabIndex: -1 }); v.setAttribute('playsinline', ''); v.onplaying = () => v.classList.add('on'); p.append(v); }
    const u = `/day/img/v6/${p.dataset.pic}${('near' in p.dataset ? slim : tall).matches ? '-t' : ''}.mp4`; if (!v.src.endsWith(u)) { v.classList.remove('on'); v.src = u; }
    if (run && v.paused) v.play().catch(() => {}); else if (!run && !v.paused) v.pause();
  }
  const say = () => { const on = wants(); play.setAttribute('aria-label', T[lang][on ? 'pause' : 'play']); $('i', play).innerHTML = icon(on ? 'pause' : 'play'); };
  play.onclick = () => { asked = !wants(); say(); films(); };

  /* ───────── the stage: scroll moves the clock, the phone and the camera ───────── */
  const LONG = scenes.map((_, i) => i ? i === LAST ? 1.1 : 1.8 : 1.55), part = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
  let tallest = 0, sizes = [], live = false, gl = null, W = 1, H = 1, at = 0, soft = -1, k = 0, t = 0, raf = 0, before = 0, born = 0, mx = 0, my = 0, playing = '';
  const total = LONG.reduce((a, b) => a + b, 0), offset = i => LONG.slice(0, i).reduce((a, b) => a + b, 0);
  const place = i => story.offsetTop + (i ? (offset(i) + LONG[i] * (i === LAST ? .62 : .27)) * H : -$('#strip').offsetHeight);
  const split = p => { p = Math.min(total - 1e-4, Math.max(0, p)); let i = 0; while (i < LAST && p >= LONG[i]) p -= LONG[i++]; return [i, p / LONG[i]]; };
  const tell = m => { const v = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m) % 60).padStart(2, '0'); if (clock.dataset.v !== v) { clock.dataset.v = v; clock.innerHTML = digits(v); } };
  function films() {
    if (!live) { plates.forEach((_, i) => film(i, i ? seen.has(i) : inView)); return; }
    plates.forEach((_, i) => { if (i === k || i === k + 1) film(i, inView && (i === k || t > .5)); else { const v = $('video', plates[i]); if (!v) return; if (!v.paused) v.pause(); if (Math.abs(i - k) > 2 && v.getAttribute('src')) { v.classList.remove('on'); v.removeAttribute('src'); v.load(); } } }); // far films leave the memory
  }
  /* the thin banner above pushes the stage down until it has scrolled away: the lowest things go up by as much */
  let banner = 0; const lift = () => { const u = Math.max(0, banner - scrollY) + 'px'; if (stage.dataset.up !== u) { stage.dataset.up = u; stage.style.setProperty('--up', u); } };
  /* on a phone the shade is only as tall as the words of this hour: the rest of the picture stays clear */
  const fit = () => { stage.classList.toggle('first', !k); if (square()) stage.style.setProperty('--say', sizes[k] + 'px'); };
  function draw(now) {
    raf = 0; if (!live || !inView || document.hidden) return;
    const dt = Math.min(.1, (now - before) / 1000 || .016); before = now;
    at = (scrollY - story.offsetTop) / H; soft = soft < 0 || Math.abs(at - soft) > 2.5 ? at : soft + (at - soft) * (1 - Math.exp(-dt * 9)); if (Math.abs(at - soft) < 2e-4) soft = at;
    lift(); const k0 = k; [k, t] = split(soft); const last = k === LAST; if (k !== k0) fit(); stage.classList.toggle('bare', !!HOURS[k - 1]?.bare);
    /* words of the hour, with the dark side that makes them easy to read */
    const come = k ? part(t, .03, .13) : 1, go = last ? 0 : k ? square() ? part(t, .4, .5) : part(t, .5, .6) : part(t, .1, .22), a = come * (1 - go);
    scenes.forEach((s, i) => { s.classList.toggle('on', i === k); if (i !== k) says[i].style.opacity = ''; });
    says[k].style.opacity = a; says[k].style.translate = `0 ${((1 - ease(come)) * 28 - go * 34).toFixed(1)}px`; says[k].classList.toggle('off', a < .5);
    veil.style.opacity = k ? a : 1 - part(t, .12, .3); cue.style.opacity = k ? 0 : 1 - part(t, .02, .1); cue.classList.toggle('off', k > 0 || t > .06);
    clock.style.opacity = k ? a : 0; clock.style.translate = square() ? says[k].style.translate : ''; if (k) tell(mins(TIMES[k - 1]) + (mins(TIMES[k]) - mins(TIMES[k - 1])) * ease(part(t, .02, .22)));
    const line = k ? k - 1 + (last ? 0 : part(t, .6, 1)) : 0; stage.style.setProperty('--at', line.toFixed(3)); rail.style.opacity = k ? 1 : part(t, .85, 1); stage.style.setProperty('--rail', rail.style.opacity); rail.classList.toggle('off', !k);
    const mark = k * 10 + (last ? 0 : +(t > .8)); if (rail.dataset.m !== String(mark)) { rail.dataset.m = mark; const i = k - 1 + (t > .8 && !last ? 1 : 0); $$('a', rail).forEach((l, j) => { l.classList.toggle('past', j < i); j === i ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); }); }
    /* the 3D part, and the next scene behind the hole in its phone */
    const door = gl.frame({ k, t, last, now, dt, mx, my, pair: HOURS[k - 1]?.pair, bare: HOURS[k - 1]?.bare, drop: tallest - (sizes[k] || 0), intro: (now - born) / 1500 }), next = plates[k + 1];
    plates.forEach((p, i) => { p.classList.toggle('on', i === k || (i === k + 1 && door.opened > 0)); if (i !== k + 1 && p.style.clipPath) p.style.clipPath = p.style.transform = ''; });
    if (next && door.opened > 0) {
      const [x0, y0, x1, y1] = door.box, s = Math.min(1, Math.max((x1 - x0) / W, (y1 - y0) / H)), tx = s < 1 ? (x0 + x1) / 2 - W * s / 2 : 0, ty = s < 1 ? (y0 + y1) / 2 - H * s / 2 : 0;
      next.style.transform = s < 1 ? `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${s.toFixed(4)})` : 'none';
      next.style.clipPath = `polygon(${door.door.map(([x, y]) => `${((x - tx) / s).toFixed(1)}px ${((y - ty) / s).toFixed(1)}px`).join(',')})`;
    }
    const want = `${k}${t > .5}`; if (want !== playing || k !== k0) { playing = want; films(); bring(k + 1); [k, k + 1, k - 1].forEach(skin); for (const i in drawn) if (+i && Math.abs(i - k) > 2 && drawn[i]) { gl.drop(+i); drawn[i] = ''; } }
    raf = requestAnimationFrame(draw);
  }
  const wake = () => { if (live && !raf) { before = performance.now(); raf = requestAnimationFrame(draw); } };

  /* what the phone shows: the real page of the app, in the language of the visitor */
  const drawn = {}, picture = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  /* in a closed frame 3D may not read picture files: a copy written inside a script is used there */
  const free = i => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(i, 0, 0); try { g.getImageData(0, 0, 1, 1); return true; } catch { return false; } };
  let copies; const copy = u => (copies ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'skins.js', onload: ok, onerror: no })))).then(() => picture(SKINS[u]));
  const tries = {};
  async function skin(i) {
    if (!gl || i < 0 || i > LAST || HOURS[i - 1]?.bare) return; const id = i ? HOURS[i - 1].screen + lang : 'home', u = i ? screenOf(HOURS[i - 1]) : '/day/img/v5/icon.webp'; if (drawn[i] === id) return; drawn[i] = id;
    try { let img = copies ? await copy(u) : await picture(u); if (!free(img)) img = await copy(u); if (drawn[i] === id && gl) i ? gl.setPage(i, img, TIMES[i]) : gl.setHome(img, TIMES[1]); }
    catch { drawn[i] = ''; tries[id] = (tries[id] || 0) + 1; if (tries[id] < 3) setTimeout(() => skin(i), 1500); else if (live) { html.classList.add('no3d'); layout(); } } // never an empty phone
  }
  /* once the page is quiet, the other app pages come too: a jump to any hour then finds its page ready */
  const early = () => { if (gl && !navigator.connection?.saveData) HOURS.forEach(h => { if (h.screen) new Image().src = screenOf(h); }); };
  const later = () => (window.requestIdleCallback || (f => setTimeout(f, 1200)))(early, { timeout: 4000 });
  function boot() {
    if (gl || !window.Story3D) return !!gl;
    try { gl = Story3D.start({ canvas, onlost: () => { gl = null; html.classList.add('no3d'); layout(); } }); born = performance.now(); skin(0); skin(1); later(); return true; } catch { return false; }
  }
  stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / W * 2 - 1; my = 1 - e.clientY / H * 2; } });
  /* a link reached with the keyboard brings its hour with it */
  stage.addEventListener('focusin', e => { const i = says.findIndex(s => s.contains(e.target)); if (live && i >= 0 && (i !== k || says[i].classList.contains('off'))) scrollTo({ top: place(i), behavior: 'instant' }); });
  const seen = new Set();
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; films(); wake(); }).observe(stage);
  const looks = new IntersectionObserver(es => { es.forEach(e => { const i = plates.indexOf(e.target); e.isIntersecting ? seen.add(i) : seen.delete(i); if (e.isIntersecting) bring(i); }); if (!live) films(); }, { rootMargin: '30%' });
  plates.slice(1).forEach(p => looks.observe(p));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  [tall, slim].forEach(q => q.addEventListener('change', films));

  /* ───────── the services: one open picture, the others wait beside it ───────── */
  let spot = 0, hover, near = null;
  function unfold(i, follow) {
    spot = i; const all = $$('.place');
    all.forEach((p, k) => { p.classList.toggle('on', k === i); $('button', p).setAttribute('aria-expanded', k === i); });
    if (!follow || wide.matches) return;
    /* on a phone the pictures above close: keep the one that opens in view */
    const s = getComputedStyle(all[i]), shut = parseFloat(s.getPropertyValue('--shut')), open = parseFloat(s.getPropertyValue('--open')), y = $('.places').getBoundingClientRect().top + i * (shut + 10), low = innerHeight - parseFloat(getComputedStyle(html).getPropertyValue('--bar') || 0), up = head.offsetHeight + 12, by = y < up || open > low - up - 12 ? y - up : Math.max(0, y + open + 12 - low);
    if (by) scrollBy({ top: by, behavior: less.matches ? 'instant' : 'smooth' });
  }
  $('.places').addEventListener('click', e => { const b = e.target.closest('.place > button'); if (b) unfold($$('.place').indexOf(b.parentNode), true); });
  /* only a mouse that really moves opens a picture, not one that rests while the page scrolls under it */
  $('.places').addEventListener('pointermove', e => { const p = e.target.closest('.place'); if (e.pointerType !== 'mouse' || !wide.matches || !(e.movementX || e.movementY) || p === near) return; near = p; clearTimeout(hover); if (p && !p.classList.contains('on')) hover = setTimeout(() => unfold($$('.place').indexOf(p)), 110); });
  $('.places').addEventListener('pointerleave', () => { near = null; clearTimeout(hover); });

  /* ───────── texts ───────── */
  const draws = {
    checks: t => t.checks.map(([i, h, p]) => `<div><i>${icon(i)}</i><p><b>${h}</b>${p}</p></div>`),
    trio: t => t.trio.map(([h, p, b, to], i) => `<article><h3>${h}</h3><p>${p}</p><a class="quiet" ${href(to)}><span>${b}</span><i data-i="arrow">${icon('arrow')}</i></a><div class="phone" aria-hidden="true"><img src="/day/img/app/${['ou-aller', 'carte-a-montrer', 'rafiq'][i]}-${lang}.webp" alt="" loading="lazy"></div></article>`),
    faq: t => t.faqList.map(([q, a], i) => `<details${i ? '' : ' open'}><summary><span>${q}</span><i>${icon('plus')}</i></summary><p>${a}</p></details>`),
    cards: t => {
      const all = t.cards.map(([h, p, b], i) => { const [pic, x, y, v, to] = CARDS[i], n = HOURS.find(o => o.to === to)?.[lang].n; return `<article class="place" style="--x:${x}%;--y:${y}%;--v:${v}%"><img src="/day/img/v6/service-${pic}.webp" alt="" width="1365" height="1100" loading="lazy"><button type="button" aria-expanded="false"><span>${h}</span></button><div class="more"><h3>${h}</h3><p>${p}</p>${n ? `<p class="hint">${n}</p>` : ''}<a class="btn" ${href(to)}><span>${b}</span><i data-i="arrow">${icon('arrow')}</i></a></div></article>`; });
      return [0, 4].map(i => `<div class="row">${all.slice(i, i + 4).join('')}</div>`);
    },
    cols: t => t.cols.map(([h, list]) => `<div><h2>${h}</h2><ul>${list.map(x => `<li>${link(x)}</li>`).join('')}</ul></div>`),
    phones: t => t.phones.map(([n, who]) => `<a href="tel:${n}" aria-label="${t.call} ${n}, ${who}"><b>${n}</b><span>${who}</span></a>`),
  };
  const hours = () => `<ol>${HOURS.map((h, i) => `<li><a href="#h${i}"><time>${h.time}</time><span>${h[lang].tag}</span></a></li>`).join('')}</ol>`;
  const lines = h => h.split(/(?<=[.؟]) /).map(x => `<span>${x}</span>`).join(' ');
  function setLang(l) {
    lang = T[l] ? l : 'en'; rtl = lang === 'ar';
    const t = T[lang]; html.lang = lang; html.dir = rtl ? 'rtl' : 'ltr';
    $$('[data-t]').forEach(e => e.textContent = t[e.dataset.t]);
    $$('[data-label]').forEach(e => e.setAttribute('aria-label', t[e.dataset.label]));
    $$('[data-list]').forEach(e => e.innerHTML = draws[e.dataset.list](t).join(''));
    $('#lang-btn .now').textContent = { en: 'English', fr: 'Français', ar: 'العربية' }[lang];
    $('#pages-text').textContent = t.pagesText(PAGES.length); $('#q').placeholder = t.ph;
    menu.innerHTML = t.nav.map(link).join('') + `<a class="in-menu" ${href('/connexion')}>${t.sign}</a>`;
    rail.innerHTML = hours(); delete rail.dataset.m;
    $$('.hour').forEach((el, i) => { const h = HOURS[i][lang], n = $('.note', el), pic = $('.phone img', el); $('.when span', el).textContent = h.tag; $('h3', el).innerHTML = lines(h.h); $('.text', el).textContent = h.p; $('.btn span', el).textContent = h.b; n.hidden = !h.n; n.textContent = h.n || ''; if (h.b2) $('.also', el).textContent = h.b2; if (pic) pic.src = screenOf(HOURS[i]); });
    $$('button[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    kinds(); list(); unfold(spot); layout(); say(); skin(k); skin(k + 1); if (gl) later();
  }

  /* ───────── every page of the app ───────── */
  let kind = 'all';
  const fold = s => s.normalize('NFD').replace(/[̀-ًͯ-ٟ]/g, '').replace(/[أإآ]/g, 'ا').toLowerCase(), q = $('#q');
  const slide = () => { const b = $('.kinds [aria-pressed=true]'), s = $('.slide'); s.style.width = b.offsetWidth + 'px'; s.style.transform = `translateX(${b.offsetLeft}px)`; };
  function kinds() {
    $('.kinds').innerHTML = '<span class="slide"></span>' + Object.entries(T[lang].kinds).map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${n}<small>${k === 'all' ? PAGES.length : PAGES.filter(p => p[2] === k).length}</small></button>`).join('');
  }
  const pageLink = ([id, , st, to]) => to ? (to[0] === '/' ? to : X + '#' + to) : st === 'open' ? X + '#' + id : st === 'student' ? '/connexion' : '';
  function list() {
    const L = LANGS.indexOf(lang), t = T[lang], words = fold(q.value).split(/\s+/).filter(Boolean), asked = words.length > 0 || kind !== 'all';
    const hits = PAGES.filter(p => (kind === 'all' || p[2] === kind) && words.every(w => fold([...p[4], ...p[5], p[6]].join(' ')).includes(w)));
    $('.index').innerHTML = Object.entries(GROUPS).map(([g, names], i) => {
      const rows = hits.filter(p => p[1] === g); if (!rows.length) return '';
      return `<details${asked || innerWidth >= 640 || !i ? ' open' : ''}><summary><h3>${names[L]}</h3><small>${rows.length}</small><i>${icon('chev')}</i></summary><ul>${rows.map(p => {
        const to = pageLink(p), tag = p[2] === 'open' ? '' : `<em class="${p[2]}">${p[2] === 'student' ? icon('lock') : ''}${t.tags[p[2]]}</em>`, in_ = `<b>${p[4][L]}</b>${tag}`;
        return `<li>${to ? `<a ${href(to)}>${in_}</a>` : `<span>${in_}</span>`}</li>`;
      }).join('')}</ul></details>`;
    }).join('');
    $('.none').hidden = hits.length > 0; $('#wipe').hidden = !q.value; $('#count').textContent = asked ? t.found(hits.length) : '';
  }
  q.oninput = list; $('#wipe').onclick = () => { q.value = ''; list(); q.focus(); };
  $('.kinds').onclick = e => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.kind; $$('.kinds button').forEach(x => x.setAttribute('aria-pressed', x === b)); slide(); list(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  $('.index').onclick = e => { if (wide.matches && e.target.closest('summary')) e.preventDefault(); };

  /* ───────── the gold thread of the flat sections ───────── */
  const NS = 'http://www.w3.org/2000/svg';
  const strokes = d => `<path class="s" pathLength="1" d="${d}" transform="translate(0 2.5)"/><path class="t" pathLength="1" d="${d}"/><path class="l" pathLength="1" d="${d}" transform="translate(0 -.8)"/>`;
  const round = (p, r) => {
    let d = 'M' + p[0][0] + ' ' + p[0][1];
    for (let i = 1; i < p.length - 1; i++) {
      const [x, y] = p[i], cut = q => { const L = Math.hypot(q[0] - x, q[1] - y) || 1, k = Math.min(p[i][2] ?? r, L / 2) / L; return [x + (q[0] - x) * k, y + (q[1] - y) * k]; }, a = cut(p[i - 1]), b = cut(p[i + 1]), m = q => [q[0] + (x - q[0]) * .55, q[1] + (y - q[1]) * .55];
      d += `L${a}C${m(a)} ${m(b)} ${b}`;
    }
    return d + 'L' + p.at(-1).slice(0, 2);
  };
  const box = (el, root, W) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(), l = a.left - b.left; return { x: rtl ? W - l - a.width : l, y: a.top - b.top, w: a.width, h: a.height }; };
  const flip = (W, inside) => `<g${rtl ? ` transform="translate(${W} 0) scale(-1 1)"` : ''}>${inside}</g>`;

  function knots() {
    const el = $('.trio'); $('.thread', el)?.remove(); if (!wide.matches) return;
    const W = el.clientWidth, H = el.clientHeight, y = H - 190, r = 26, cols = $$('article', el).map(a => box(a, el, W)), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'thread'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = flip(W, strokes(`M-10 ${y}` + cols.slice(1).map(c => `H${c.x}a${r} ${r} 0 1 0 ${-r} ${-r}a${r} ${r} 0 0 0 ${r} ${r}`).join('') + `H${W + 10}`)); el.prepend(svg);
  }
  /* ───────── layout ───────── */
  function layout() {
    /* the stage needs room and 3D; without them, or with less movement, the scenes stand one under the other */
    live = !less.matches && innerHeight >= 560 && innerWidth >= 300 && !html.classList.contains('no3d') && boot();
    html.classList.toggle('live', live);
    if (live) {
      W = stage.clientWidth; H = stage.offsetHeight; story.style.height = total * H + H + 'px';
      stage.classList.toggle('low', square()); stage.classList.toggle('side', !square()); stage.style.removeProperty('--say');
      sizes = says.map(s => s.offsetHeight); tallest = Math.max(...sizes.slice(1)); if (square()) stage.style.setProperty('--say', tallest + 'px'); // the 3D line is measured on the longest text
      banner = $('#strip').offsetHeight; lift();
      if (!clock.textContent) tell(mins(TIMES[1])); // an empty clock has no height to measure
      const y0 = stage.getBoundingClientRect().top, from = e => e.getBoundingClientRect().top - y0 - (parseFloat(getComputedStyle(e.closest('.say') || e).translate.split(' ')[1]) || 0);
      gl.resize(W, H, rtl, square() ? { first: from($('h1')), words: Math.min(...says.slice(1).filter((_, i) => !HOURS[i].bare).map(s => from($('h3', s)))), clock: from(clock) } : {}); fit(); soft = -1; playing = ''; wake();
    } else { story.style.height = ''; cancelAnimationFrame(raf); raf = 0; plates.forEach(p => { p.style.clipPath = p.style.transform = ''; }); says.forEach(s => { s.style.opacity = s.style.translate = ''; s.classList.remove('off'); }); films(); }
    const small = $('header .small'); if (small) head.style.setProperty('--w', $('span', small).scrollWidth + 34 + 'px');
    leash(); knots(); slide(); follow();
  }
  /* the thread leaves the tassel of the r, turns into the margin and reaches the last line of the footer */
  function leash() {
    const sec = $('footer'), logo = $('.logo', sec), y = box($('.end', sec), sec, sec.clientWidth).y, x1 = sec.clientWidth + 10;
    const W = sec.clientWidth, o = box($('img', logo), sec, W), x = o.x + o.w * (rtl ? .115 : .885), y0 = o.y + o.h * .7, turn = o.y + o.h + (wide.matches ? 8 : 6), side = o.x * (wide.matches ? .5 : .45);
    $('.thread', sec).innerHTML = flip(W, strokes(round([[x, y0], [x, turn], [side, turn], [side, y], [x1, y]], 16)));
  }

  function follow() {
    head.classList.toggle('past', story.getBoundingClientRect().bottom < innerHeight * .5); head.classList.toggle('solid', (live ? story : $('#top')).getBoundingClientRect().bottom < head.offsetHeight + (live ? 96 : 8));
    const mid = innerHeight * .45, cur = ['story', 'services', 'who', 'pages', 'faq'].findLast(id => document.getElementById(id).getBoundingClientRect().top < mid), to = cur === 'story' ? (scrollY > innerHeight ? '#h0' : '') : '#' + cur;
    $$('a', menu).forEach(a => to && a.getAttribute('href') === to ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    wake();
  }
  let tick = 0; addEventListener('scroll', () => { tick ||= requestAnimationFrame(() => { tick = 0; follow(); }); }, { passive: true });
  let W0 = innerWidth, H0 = innerHeight, wait;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (innerWidth === W0 && Math.abs(innerHeight - H0) < 120 && !wide.matches) return; const re = (W0 < 640) !== (innerWidth < 640); W0 = innerWidth; H0 = innerHeight; if (re) list(); layout(); }, 120); });
  less.addEventListener('change', layout);

  addEventListener('story3d', layout);

  /* ───────── menus and links to an hour ───────── */
  const toggle = (b, open) => { b.setAttribute('aria-expanded', open); b === langBtn ? langList.hidden = !open : menu.classList.toggle('open', open); };
  langBtn.onclick = () => toggle(langBtn, langList.hidden);
  burger.onclick = () => toggle(burger, !menu.classList.contains('open'));
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-lang]');
    if (b) { const y = scrollY / html.scrollHeight; setLang(b.dataset.lang); keep(); toggle(langBtn, false); if (langList.contains(b)) langBtn.focus(); else scrollTo({ top: y * html.scrollHeight, behavior: 'instant' }); return; }
    if (!e.target.closest('.lang')) toggle(langBtn, false);
    if (!e.target.closest('#burger') && (!e.target.closest('#menu') || e.target.closest('#menu a'))) toggle(burger, false);
    const a = e.target.closest('a[href^="#"]'); if (!a || !live) return;
    const i = a.hash === '#top' ? 0 : /^#h\d$/.test(a.hash) ? +a.hash.slice(2) + 1 : -1; if (i < 0) return;
    e.preventDefault(); const far = Math.abs(place(i) - scrollY) > H * 3.2; scrollTo({ top: place(i), behavior: far ? 'instant' : 'smooth' }); if (!e.detail) says[i].querySelector('a').focus({ preventScroll: true });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!langList.hidden) { toggle(langBtn, false); langBtn.focus(); } if (menu.classList.contains('open')) { toggle(burger, false); burger.focus(); } } });

  /* the same memory as the app, so a language chosen here is kept there, and the other way round */
  let saved; try { saved = localStorage.getItem(KEY); } catch {}
  const wish = LANGS.find(l => l === new URLSearchParams(location.search).get('lang'));
  setLang(wish || LANGS.find(l => l === saved) || LANGS.find(l => (navigator.language || '').toLowerCase().startsWith(l)) || 'fr'); if (wish) keep();
  document.fonts?.ready.then(() => layout()); document.fonts?.addEventListener?.('loadingdone', () => layout());
  addEventListener('DOMContentLoaded', () => layout());
  window.rafiqi = { go: i => live ? scrollTo({ top: place(i), behavior: 'instant' }) : scenes[i].scrollIntoView({ behavior: 'instant' }), at: (i, u) => scrollTo({ top: story.offsetTop + (offset(i) + LONG[i] * u) * H, behavior: 'instant' }), get state() { return { live, k, t, W, H }; } };
}

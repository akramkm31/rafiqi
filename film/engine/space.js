/* The student's own space: five questions during one day, then a home page made of the answers.
   Which page comes first is decided in src/features/space/rules.ts; the words are in content.ts. */
import { QUESTIONS, SPACE_PAGES, UI, WHY, SAYS, BLANK, faceOf } from '../../src/features/space/content.ts';
import { question, questionsFor, recommend, momentAt } from '../../src/features/space/rules.ts';
import { PAGE } from '../../src/features/hub/registry.ts';
import { WILAYAS } from '../../src/features/assistant/data.ts';
import { q, lang, calm, esc, ic, $, $$, app, video, top, nav, go, roll } from './kit.js';

const KEY = 'rafiqi-preview-space', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const fr = s => (lang === 'fr' ? s.replace(/ ([:;?!»])/g, '\u00a0$1') : s), w = (o, x = '') => fr(o[lang]).replace('{x}', () => x);
const S = { space: {}, ...read() }, keep = more => localStorage.setItem(KEY, JSON.stringify({ space: S.space, city: S.city, at: S.at, known: S.known, ...more }));
/** Answered anything, or asked for the page: the home page is theirs. */
export const mine = () => !!S.ready;
const ease = 'cubic-bezier(.2,.8,.2,1)', small = f => `/film/img/s-${f}.webp`, title = id => fr((PAGE[id] ?? SPACE_PAGES[id]).title?.[lang] ?? SPACE_PAGES[id].title[lang]);
const pic = f => `<img src="${small(f)}" alt="" style="object-position:50% ${faceOf(f)}%">`;
const town = c => (lang === 'ar' ? c.ar : c.fr), city = () => { const c = WILAYAS.find(x => x.id === S.city); return c ? town(c) : S.city?.replace(/^custom:/, '') ?? ''; };
const low = x => (lang === 'ar' ? x : x.charAt(0).toLocaleLowerCase(lang) + x.slice(1)), list = xs => new Intl.ListFormat(lang, { type: 'conjunction' }).format(xs);
const said = (step, v) => { const o = question(step).options.find(x => x.id === v); return o.said ? w(o.said) : low(w(o.label)); };
const wide = () => innerWidth >= 900, flat = () => innerWidth / innerHeight;

/* ───────── the film ───────── */
const WIDE = ['f-home', 'f-etape', 'f-journey', 'f-ou-aller', 'f-guides', 'f-services'];
export const filmName = n => (/-t$/.test(n) ? (flat() < .8 ? n : n.slice(0, -2)) : WIDE.includes(n) && flat() >= 1.2 ? n + '-w' : n);
const filmBox = n => video(filmName(n)).replace('class="film"', `class="film" data-n="${n}" style="--y:${faceOf(n)}%"`);
/** The scene melts into the next one, once its picture is there. */
function filmTo(n) {
  const old = $('.film'); if (!old || old.dataset.n === n) return;
  const box = document.createElement('div'); box.innerHTML = filmBox(n); const next = box.firstElementChild;
  app.prepend(next);
  const img = new Image(); let done = false;
  const melt = () => { if (done) return; done = true; if (calm || !old.animate) return old.remove(); const a = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease', fill: 'forwards' }); a.onfinish = () => old.remove(); setTimeout(() => old.remove(), 900); };
  img.onload = img.onerror = melt; img.src = `/film/img/${filmName(n)}.webp`; setTimeout(melt, 1500);
  $$('.film').forEach(f => { if (f !== next && f !== old) f.remove(); });
  roll();
}
/** A picture goes from where it was touched to its place in the space. */
function fly(from, to) {
  const a = from, b = to?.getBoundingClientRect(); if (calm || !a?.r || !b?.width || !to.animate) return;
  const g = document.createElement('img'); g.src = a.src; g.alt = ''; g.className = 'fly'; g.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;
  document.body.append(g);
  g.animate([{ transform: `translate(${a.r.left - b.left}px,${a.r.top - b.top}px) scale(${a.r.width / b.width},${a.r.height / b.height})`, transformOrigin: '0 0', opacity: 1 }, { transform: 'none', transformOrigin: '0 0', opacity: 1 }], { duration: 650, easing: ease }).onfinish = () => g.remove();
  setTimeout(() => g.remove(), 900);
}
/** The same things in another order: each one slides to its new place. */
function slide(sel, change) {
  const was = new Map($$(sel).map(e => [e.dataset.k, e.getBoundingClientRect()])); change();
  if (calm) return;
  for (const e of $$(sel)) { const a = was.get(e.dataset.k), b = e.getBoundingClientRect(); if (!e.animate) return; if (!a) e.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: ease }); else if (a.left !== b.left || a.top !== b.top) e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 480, easing: ease }); }
}
const live = () => $('#live'), tell = x => { const l = live(); if (l) l.textContent = x; };
const arrow = ic('go', 'flip');

/* ───────── the questions ───────── */
export function ask() {
  const fix = question(q.get('fix')) ? q.get('fix') : '', s = S.space;
  const all = () => questionsFor(s).filter(x => x.id !== 'city' || !S.known);
  const answered = id => (id === 'city' ? !!S.city : Array.isArray(s[id]) ? s[id].length > 0 : !!s[id]);
  // The page is drawn again after a change of language: it goes on from the same question.
  if (!S.at) S.at = fix || (APP.back === '/' && !/[?&](go|chat)=/.test(window.location.search) ? 'open' : 'who');
  let depth = history.state?.ask === S.at ? history.state.n ?? 0 : 0, busy = false;
  history.replaceState({ ...history.state, ask: S.at, n: depth }, '');
  const built = () => recommend(s, momentAt(new Date().getHours()), S.city).filter(x => x.why[0].step !== 'fill' && x.why[0].step !== 'mine').slice(0, wide() ? 5 : 4);

  app.innerHTML = `${filmBox('open-t')}${top()}<main id="ask"></main><aside class="sqs" id="tray"></aside><p class="sr" id="live" role="status"></p>`;
  document.body.classList.add('sp');

  const opening = () => `<div class="mid"><h1 tabindex="-1">${w(UI.open)}</h1><p class="lead">${w(UI.openSub)}</p><button type="button" class="cta" data-do="start">${w(UI.start)}${arrow}</button>
    <p class="links">${APP.who ? '' : `<a href="/connexion">${w(UI.login)}</a><a href="/inscription">${w(UI.create)}</a>`}<button type="button" data-do="none">${w(UI.skipAll)}</button></p><p class="small">${w(UI.private)}</p></div>`;
  const day = at => { const xs = all(), here = xs.findIndex(x => x.id === at); return here < 0 || fix ? '' : `<ol class="walk">${xs.map((x, i) => { const done = i !== here && answered(x.id), in_ = `<i></i><b dir="ltr">${x.hour}</b>`; return `<li class="${i === here ? 'sq-at' : done ? 'done' : ''}"${i === here ? ' aria-current="step"' : ''}>${done ? `<button type="button" data-go="${x.id}" aria-label="${x.hour}, ${esc(w(x.ask))}">${in_}</button>` : `<span>${in_}</span>`}</li>`; }).join('')}</ol>`; };
  const opt = (o, on, rank) => `<button type="button" class="sqo" data-pick="${o.id}" aria-pressed="${on}">${pic(o.film)}<span>${w(o.label)}</span>${rank >= 0 ? `<em>${rank + 1}</em>` : ''}</button>`;
  const answers = st => {
    const v = s[st.id];
    if (st.id === 'city') {
      const main = ['oran', 'alger', 'constantine', 'annaba'];
      return `<div class="sqg sqv">${main.map(id => WILAYAS.find(c => c.id === id)).map(c => `<button type="button" class="sqc" data-pick="${c.id}" aria-pressed="${S.city === c.id}">${town(c)}</button>`).join('')}<label><span class="sr">${w(UI.otherCity)}</span><select id="city"><option value="">${w(UI.otherCity)}</option>${WILAYAS.filter(c => !main.includes(c.id)).sort((a, b) => town(a).localeCompare(town(b), lang)).map(c => `<option value="${c.id}"${S.city === c.id ? ' selected' : ''}>${town(c)}</option>`).join('')}</select>${arrow}</label></div>`;
    }
    if (st.id === 'pace') return `<div class="sqg">${st.options.map(o => `<button type="button" class="sqp" data-pick="${o.id}" aria-pressed="${v === o.id}"><span class="p-${o.id}" aria-hidden="true">${'<u></u>'.repeat(o.id === 'one' ? 2 : 7)}</span>${w(o.label)}</button>`).join('')}</div>`;
    return `<div class="sqg${st.options.length === 6 ? ' six' : ''}">${st.options.map(o => (st.many ? opt(o, !!v?.includes(o.id), v?.indexOf(o.id) ?? -1) : opt(o, v === o.id, -1))).join('')}</div>`;
  };
  const screen = st => `<div class="mid">${day(st.id)}<h1 class="long" tabindex="-1">${w(st.ask)}</h1>${st.hint ? `<p class="sqh">${w(st.hint)}</p>` : ''}${answers(st)}
    <div class="sqf">${depth ? `<button type="button" class="txt" data-do="back">${w(UI.back)}</button>` : ''}<a class="txt" href="#safe">${w(UI.talk)}</a>${st.many && s[st.id]?.length ? `<button type="button" class="cta" data-do="next">${w(UI.next)}${arrow}</button>` : `<button type="button" class="txt" data-do="skip">${w(UI.skip)}</button>`}</div></div>`;
  const tray = () => {
    const el = $('#tray'), ps = built(), n = wide() ? 5 : 4, many = S.at !== 'open' && question(S.at).many && s[S.at]?.length; el.hidden = S.at === 'open'; if (el.hidden) return;
    el.innerHTML = `<p${many ? ' class="sq-off"' : ''}><b>${w(UI.tray)}</b>${ps.length ? '' : w(UI.trayEmpty)}</p><ul>${ps.map(x => `<li data-k="${x.id}"><img src="${small(SPACE_PAGES[x.id].film)}" alt=""><span>${title(x.id)}</span></li>`).join('')}${'<li class="sq-no" aria-hidden="true"></li>'.repeat(n - ps.length)}</ul>${many ? `<button type="button" class="cta go" data-do="next" aria-label="${w(UI.next)}">${arrow}</button>` : ''}`;
  };
  const scene = () => { if (S.at === 'open') return 'open-t'; const st = question(S.at), v = s[st.id]; return st.options.find(o => o.id === (Array.isArray(v) ? v.at(-1) : v))?.film ?? st.film; };
  const draw = moved => {
    const m = $('#ask'); m.className = S.at === 'open' ? 'opening' : ''; m.dataset.at = S.at;
    m.innerHTML = S.at === 'open' ? opening() : screen(question(S.at)); tray(); filmTo(scene());
    if (moved) { scrollTo(0, 0); $('h1').focus({ preventScroll: true }); if (!calm) m.firstElementChild.animate?.([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: ease }); }
    busy = false;
  };
  const to = at => { depth++; S.at = at; history.pushState({ ask: at, n: depth }, ''); keep(); draw(true); };
  const finish = () => { busy = true; tell(w(UI.ready)); delete S.at; keep({ done: true }); };
  const onward = id => {
    // Another kind of person: the question that goes with it has no answer yet.
    if (fix) { const many = s.who === 'helper' ? 'give' : 'worry'; return id === 'who' && !s[many]?.length ? to(many) : finish(); }
    const xs = all(), next = xs[xs.findIndex(x => x.id === id) + 1]; next ? to(next.id) : finish();
  };
  const answer = (btn, v) => {
    const st = question(S.at), before = new Set(built().map(x => x.id)), img = btn?.querySelector('img'), from = img && { src: img.src, r: img.getBoundingClientRect() };
    if (st.id === 'city') S.city = v;
    else if (st.many) { const cur = s[st.id] ?? []; s[st.id] = cur.includes(v) ? cur.filter(x => x !== v) : cur.length < st.many ? [...cur, v] : [...cur.slice(0, -1), v]; if (!s[st.id].length) delete s[st.id]; }
    else { s[st.id] = v; if (st.id === 'pace') delete s.all; }
    const added = built().filter(x => !before.has(x.id)).map(x => x.id), lead = st.options.find(o => o.id === v)?.pages.find(id => added.includes(id));
    if (st.many) { const y = scrollY; keep(); slide('#tray [data-k]', () => draw()); scrollTo(0, y); $(`[data-pick="${v}"]`)?.focus({ preventScroll: true }); } else onward(st.id);
    if (S.at) { if (lead) fly(from, $(`#tray [data-k="${lead}"] img`)); if (added.length) tell(w(UI.added, list(added.map(title)))); }
  };
  const back = () => history.back();

  $('#ask').onchange = e => { if (e.target.id === 'city' && e.target.value) answer(null, e.target.value); };
  app.onclick = e => {
    if (e.target.closest('[data-back]') && depth) { e.preventDefault(); e.stopPropagation(); return back(); }
    // A second quick tap, while the next screen is coming, must not answer the next question.
    const b = e.target.closest('button'); if (!b || busy || (e.detail > 1 && b.dataset.pick)) return;
    const d = b.dataset;
    if (d.pick) return answer(b, d.pick); if (d.go) return to(d.go);
    if (d.do === 'start') to(all()[0].id); else if (d.do === 'none') keep({ none: true }); else if (d.do === 'next') onward(S.at); else if (d.do === 'back') back();
    else if (d.do === 'skip') { if (S.at === 'city') delete S.city; else delete s[S.at]; onward(S.at); }
  };
  onpopstate = e => { const at = e.state?.ask; if (!at || (at !== 'open' && !question(at))) return; depth = e.state.n ?? 0; S.at = at; keep(); draw(true); };
  draw(); $('.film').dataset.n !== scene() && filmTo(scene());
}

/* ───────── the home page made of the answers ───────── */
/** `step` draws the next step of the paperwork, `segs` the line that shows how far it is: both belong to firstdays.js. */
export function spaceHome({ nextStep, segs, mark, T, stepText }) {
  const s = S.space; s.pin ??= []; s.out ??= []; s.add ??= [];
  let moment = momentAt(new Date().getHours()), arranging = false, gone;
  const helper = s.who === 'helper', places = () => recommend(s, moment, S.city), few = () => !(s.all ?? s.pace !== 'one');
  const named = id => title(id) + (id === 'map' && S.city ? ` · ${city()}` : '');
  const reasons = x => [...(x.pinned ? [w(WHY.pinned)] : []), ...x.why.map(y => (y.step === 'city' ? w(WHY.city, esc(city())) : y.step === 'mine' || y.step === 'fill' ? w(WHY[y.step]) : w(y.step === 'worry' && !y.rank ? WHY.worry0 : WHY[y.step], said(y.step, y.opt)))), ...(x.now ? [w(WHY.now)] : [])];
  const reason = x => { if (x.pinned) return w(WHY.pinned); const order = [...(moment === 'evening' ? ['evening'] : []), 'worry', 'give', 'evening', 'who', 'city', 'mine', 'fill']; return reasons({ why: [order.map(k => x.why.find(y => y.step === k)).find(Boolean)] })[0]; };
  const sentence = () => w(helper ? SAYS.helper : SAYS.student).replace(/\{(\w+)\}/g, (_, id) => { const v = s[id]; let x = id === 'city' ? city() || w(BLANK) : !v?.length ? w(BLANK) : Array.isArray(v) ? list(v.map(o => said(id, o))) : said(id, v); if (id === 'who') x = x.charAt(0).toLocaleUpperCase(lang) + x.slice(1); return `<a href="#espace/${id}">${esc(x)}</a>`; });

  /* until the student says whether to keep their answers, that question stays in sight: without a yes they go with the tab */
  const asked = (() => { try { return !!JSON.parse(localStorage.getItem('rafiqi-preview-me')).c.save; } catch { return true; } })(), slot = '<div class="footd"><slot></slot></div>';
  const first = places()[0];
  app.innerHTML = `${filmBox(SPACE_PAGES[first.id].film)}${top()}<main><section class="say"><p class="kick">${APP.who ? esc(T('h.hello', { name: APP.who })) : w({ fr: 'Salam', en: 'Salam', ar: 'سلام' })}</p><h1 class="long" id="h"></h1>${helper ? '' : `<a class="segs" id="pg" href="${go('journey')}"></a>`}</section>
<section class="sheet"><div class="nx" id="nx" aria-live="polite"></div></section>${asked ? '' : slot}
<section class="sqn"><div class="hd"><h2>${w(UI.then)}</h2><button type="button" class="txt" data-do="arrange" aria-pressed="false"></button></div><p class="small">${w(UI.when)}</p><div class="sqt" role="group" aria-label="${w(UI.when)}">${['morning', 'noon', 'evening'].map(m => `<button type="button" data-hour="${m}" aria-pressed="${m === moment}">${w(UI[m])}</button>`).join('')}</div><ul class="sql" id="tiles"></ul><button type="button" class="txt" data-do="more"></button></section>
${asked ? slot : ''}
<section class="heard"><h2>${w(UI.understood)}</h2><p class="says">${sentence()}</p><p class="small">${w(UI.fix)}</p></section>
<section class="talk"><a href="#safe">${ic('ear2')}<span>${T('s.title')}</span>${arrow}</a><a href="${go('sante')}">${ic('hosp')}<span>${title('sante')}</span>${arrow}</a></section></main>${nav()}<dialog class="ax sqd" id="sheet" aria-labelledby="st"></dialog><div class="sqm" id="toast" role="status" hidden></div><p class="sr" id="live" role="status"></p>`;
  document.body.classList.add('f34', 'fd', 'sp');

  const hero = moved => {
    const x = places()[0], st = x.id === 'journey' && nextStep();
    $('#h').textContent = named(x.id); if (!helper) segs();
    $('#nx').innerHTML = `<p>${w(UI.first)}</p><h2>${st ? stepText(st) : w(SPACE_PAGES[x.id].act)}</h2><p class="because">${ic('ok')}<span>${reason(x)}</span></p><div>${st ? `<button type="button" id="ok">${ic('ok')}${T('n.done')}</button><a class="cta" href="${go('etape')}">${T('n.how')}${arrow}</a>` : `<a class="cta sq-one" href="${go(x.id)}">${w(UI.openPage)}${arrow}</a>`}</div>`;
    const ok = $('#ok'); if (ok) ok.onclick = () => { mark(st.id, true); hero(true); ($('#ok') || $('#nx a')).focus({ preventScroll: true }); };
    if (moved && !calm) for (const e of [$('#h'), $('#nx')]) e.animate?.([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: ease });
    const f = SPACE_PAGES[x.id].film; filmTo(f); if (s.film !== f) { s.film = f; keep(); }
  };
  const tiles = () => {
    const rest = places().slice(1), shown = few() && !arranging ? rest.slice(0, 3) : rest;
    const inside = x => `${pic(SPACE_PAGES[x.id].film)}${x.pinned ? `<em>${ic('star')}</em>` : ''}<span>${named(x.id)}<small>${w(SPACE_PAGES[x.id].act)}</small></span>`;
    $('#tiles').innerHTML = shown.map(x => `<li data-k="${x.id}">${arranging ? `<button type="button" class="sqo" data-page="${x.id}">${inside(x)}</button>` : `<a class="sqo" href="${go(x.id)}">${inside(x)}</a>`}</li>`).join('') + (arranging ? `<li data-k="+"><button type="button" class="addt" data-do="add">${ic('plus')}${w(UI.add)}</button></li>` : '');
    $('#tiles').classList.toggle('moving', arranging);
    const a = $('[data-do=arrange]'), m = $('[data-do=more]'); a.textContent = w(arranging ? UI.done : UI.order); a.setAttribute('aria-pressed', arranging); m.textContent = w(few() ? UI.more : UI.less); m.hidden = arranging || rest.length <= 3;
  };
  const redraw = () => { const was = $('#h').textContent; slide('#tiles [data-k]', tiles); if (named(places()[0].id) !== was) hero(true); else hero(); };
  const sheet = $('#sheet'), open = html => { sheet.innerHTML = html; sheet.showModal(); sheet.scrollTop = 0; }, head = x => `<div class="axh"><h2 id="st">${x}</h2><button type="button" class="rnd" data-do="close" aria-label="${w(UI.close)}">${ic('x')}</button></div>`;
  const about = id => { const x = places().find(y => y.id === id); open(`${head(named(id))}<p class="axl">${w(UI.whyHere)}</p><ul class="whys">${reasons(x).map(r => `<li>${ic('ok')}<span>${r}</span></li>`).join('')}</ul><div class="sqa"><button type="button" data-pin="${id}">${ic('star')}${w(x.pinned ? UI.unpin : UI.pin)}</button><button type="button" data-out="${id}">${ic('x')}${w(UI.out)}</button></div>`); };
  const add = () => { const have = places().map(x => x.id); open(`${head(w(UI.add))}<div class="addl">${Object.keys(SPACE_PAGES).filter(id => !have.includes(id)).map(id => `<button type="button" data-addp="${id}">${pic(SPACE_PAGES[id].film)}${title(id)}</button>`).join('')}</div>`); };
  const toast = (text, undo) => { const el = $('#toast'); clearTimeout(gone); el.hidden = false; el.innerHTML = `<span>${text}</span><button type="button">${w(UI.undo)}</button>`; el.querySelector('button').onclick = () => { el.hidden = true; undo(); }; gone = setTimeout(() => { el.hidden = true; }, 7000); };
  app.onclick = e => {
    if (e.target === sheet) return sheet.close();
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.hour) { moment = d.hour; $$('[data-hour]').forEach(x => x.setAttribute('aria-pressed', x === b)); return redraw(); }
    if (d.page) return about(d.page);
    if (d.pin) { s.pin = s.pin.includes(d.pin) ? s.pin.filter(x => x !== d.pin) : [d.pin, ...s.pin]; sheet.close(); keep(); return redraw(); }
    if (d.out) { const was = { pin: s.pin, add: s.add, out: s.out }; s.pin = s.pin.filter(x => x !== d.out); s.add = s.add.filter(x => x !== d.out); s.out = [...s.out, d.out]; sheet.close(); keep(); redraw(); return toast(w(UI.outDone, title(d.out)), () => { Object.assign(s, was); keep(); redraw(); }); }
    if (d.addp) { s.out = s.out.filter(x => x !== d.addp); s.add = [...new Set([...s.add, d.addp])]; sheet.close(); keep(); return redraw(); }
    if (d.do === 'close') sheet.close(); else if (d.do === 'add') add();
    else if (d.do === 'arrange') { arranging = !arranging; slide('#tiles [data-k]', tiles); }
    else if (d.do === 'more') { s.all = few(); keep(); slide('#tiles [data-k]', tiles); }
  };
  hero(); tiles();
}

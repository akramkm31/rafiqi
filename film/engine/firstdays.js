/* The "first days" pages. Steps, wording, guides and the service list are imported from the app itself, so not a word changes. */
import { JOURNEY, td } from '../../src/i18n/copyDash.ts';
import { tc } from '../../src/i18n/copyCare.ts';
import { GUIDES } from '../../src/features/hub/guides.ts';
import { PAGE, PAGES, CATS, searchPages } from '../../src/features/hub/registry.ts';
import APPI from './appicons.json';
import { ALL, q, lang, t, calm, esc, ic, $, $$, on, press, app, film2, top, nav, go, LIVE, out } from './kit.js';
import { ask, mine, spaceHome } from './space.js';

const fr = s => (lang === 'fr' ? s.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : s), T = (k, v) => fr(td(lang, k, v)), C = (k, v) => fr(tc(lang, k, v)), o = x => fr(x[lang]);
const ai = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${APPI[n] || APPI.dots}</svg>`;
const href = id => (ALL.includes(id) ? go(id) : LIVE + id), tab = id => (ALL.includes(id) ? '' : out);
const page = (name, body) => { app.innerHTML = `${film2(name)}${top()}<main>${body}</main>${nav()}`; };
/* what the student has done, kept in this browser like the app keeps it */
const KEY = 'rafiqi-preview-dash', dash = (() => { try { return { done: [], skipped: [], phrase: 0, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { done: [], skipped: [], phrase: 0 }; } })();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(dash)); } catch { } };
const STEPS = JOURNEY.filter(s => APP.foreign || !s.foreignOnly).sort((a, b) => a.week - b.week);
const rest = () => STEPS.filter(s => !dash.done.includes(s.id)), nextStep = () => rest().find(s => !dash.skipped.includes(s.id)) ?? rest()[0];
const mark = (id, v) => { dash.done = v ? [...new Set([...dash.done, id])] : dash.done.filter(x => x !== id); dash.skipped = dash.skipped.filter(x => x !== id); keep(); };
const later = id => { dash.skipped = [...new Set([...dash.skipped, id])]; if (rest().every(s => dash.skipped.includes(s.id))) dash.skipped = [id]; keep(); };
const week = w => (w === 3 ? T('n.week3') : T('n.week', { n: w }));
const how = list => `<ol class="how">${list.map((h, i) => `<li><b aria-hidden="true">${i + 1}</b><span>${fr(h)}</span></li>`).join('')}</ol>`;
const stepUrl = id => go('journey', '&s=' + id);
/* hidden until they open (user, 2026-12-31) */
const HIDE = ['tutorat', 'forum'], SHOWN = PAGES.filter(x => !HIDE.includes(x.id) && (APP.menu !== 'visitor' || !x.student));
/* the marketplace pages of the app */
const MI = { marketplace: 'home', restaurants: 'heart', emploi: 'cap', 'bons-plans': 'star', loisirs: 'flag', evenements: 'globe', linkedin: 'user', 'compte-pro': 'plus', 'mes-demandes': 'doc' };
const MARKET = [['marketplace', '🛍️', ['Marketplace', 'Marketplace', 'السوق']], ['restaurants', '🍽️', ['Restaurants', 'Restaurants', 'المطاعم']], ['bons-plans', '🏷️', ['Offres', 'Offers', 'العروض']], ['emploi', '💼', ['Offres d’emploi', 'Jobs', 'عروض العمل']], ['loisirs', '🎯', ['Activités', 'Activities', 'الأنشطة']], ['evenements', '🎭', ['Culture', 'Culture', 'الثقافة']], ['linkedin', '👤', ['Mon profil LinkedIn', 'My LinkedIn profile', 'ملفي على لينكدإن']], ['compte-pro', '➕', ['Créer un compte pro', 'Create a business account', 'إنشاء حساب مهني']], ['mes-demandes', '📋', ['Mes demandes', 'My requests', 'طلباتي']]];

const lux = () => document.body.style.setProperty('--lux', 1 - rest().length / STEPS.length);
const segs = () => { const n = STEPS.length, done = n - rest().length, b = $('#pg'); b.setAttribute('aria-label', T('h.progress', { done, total: n })); b.innerHTML = `<span aria-hidden="true">${STEPS.map((x, i) => `<i class="${i < done ? 'on' : i === done ? 'at' : ''}"></i>`).join('')}</span><b dir="ltr" aria-hidden="true">${done}/${n}</b>`; lux(); };

export const first = {
  ask,

  /* only what a student needs when opening the app: the next step, six doors, someone to talk to. Each step done brings more light, as in Logement */
  home() {
    if (mine()) return spaceHome({ nextStep, segs, mark, T, stepText: s => fr(s.c[lang].title) });
    const WALL = [['revisions', ['Réviser', 'Revise', 'المراجعة']], ['logement', ['Logement', 'Housing', 'السكن']], ['transport', ['Transport', 'Transport', 'النقل']], ['sante', ['Santé', 'Health', 'الصحة']], ['argent', ['Argent', 'Money', 'المال']], ['manger', ['Manger', 'Food', 'الأكل']]];
    page('home', `<section class="say"><h1 dir="auto">${APP.who ? esc(T('h.hello', { name: APP.who })) : t(['Salam', 'Salam', 'سلام'])}.</h1><a class="segs" id="pg" href="${go('journey')}"></a></section>
<section class="sheet"><div class="nx" id="nx" aria-live="polite"></div></section>
<section class="wall"><h2>${t(['Accès rapide', 'Quick access', 'وصول سريع'])} <a href="${go('services')}">${t(['Tous les services', 'All services', 'كل الخدمات'])}</a></h2><ul>${WALL.map(([id, l]) => `<li><a href="${href(id)}" ${tab(id)}><img src="/film/img/w-${id}.webp" alt="" width="400" height="500"><span>${t(l)}</span></a></li>`).join('')}</ul></section>
<section class="talk"><a href="#safe">${ic('ear2')}<span>${T('s.title')}</span>${ic('go', 'flip')}</a></section>`);
    const draw = moved => {
      const s = nextStep(); segs();
      $('#nx').innerHTML = s ? `<p>${T('n.title')}</p><h2>${fr(s.c[lang].title)}</h2><div><button type="button" id="ok">${ic('ok')}${T('n.done')}</button><a class="cta" href="${go('etape')}">${T('n.how')}${ic('go', 'flip')}</a></div>` : `<h2>${T('n.allDone')}</h2><div class="end"><button type="button" id="reset">${ic('again')}${t(['Recommencer', 'Start again', 'ابدأ من جديد'])}</button><a class="cta" href="${go('journey')}">${T('n.see')}${ic('go', 'flip')}</a></div>`;
      if (moved && !calm) $('#nx').animate?.([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const ok = $('#ok'), r = $('#reset'); if (ok) ok.onclick = () => { mark(s.id, true); draw(1); ($('#ok') || $('#reset')).focus({ preventScroll: true }); }; if (r) r.onclick = () => { dash.done = []; dash.skipped = []; keep(); draw(1); };
    };
    draw();
  },

  /* one step, its three gestures, one button */
  etape() {
    page('etape', `<section class="say"><h1 class="long" id="h"></h1><a class="segs" id="pg" href="${go('journey')}"></a></section><section class="sheet" id="cur" aria-live="polite"></section>`);
    const draw = moved => {
      const s = nextStep(); segs();
      $('#h').textContent = s ? fr(s.c[lang].title) : T('n.allDone');
      $('#cur').innerHTML = s ? `<div class="paper">${how(s.c[lang].how)}<button type="button" class="cta" id="ok">${C('et.done')}${ic('ok')}</button></div><p class="links">${rest().length > 1 ? `<button type="button" id="lt">${C('et.later')}</button>` : ''}<a href="${go('aide')}">${C('et.help')}</a></p>` : `<a class="cta" href="${go('journey')}">${T('n.see')}${ic('go', 'flip')}</a><p class="links"><button type="button" id="reset">${t(['Recommencer', 'Start again', 'ابدأ من جديد'])}</button></p>`;
      if (moved && !calm) for (const e of [$('#h'), $('#cur')]) e.animate?.([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const f = (id, g) => { const b = $(id); if (b) b.onclick = () => { g(); draw(1); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); ($('#ok') || $('#reset')).focus({ preventScroll: true }); }; };
      f('#ok', () => mark(s.id, true)); f('#lt', () => later(s.id)); f('#reset', () => { dash.done = []; dash.skipped = []; keep(); });
    };
    draw();
  },

  /* the checklist of Logement, for the eight papers; one paper opens on its own page */
  journey() {
    const s = JOURNEY.find(x => x.id === q.get('s'));
    if (s) {
      const c = s.c[lang];
      page('journey', `<section class="say"><h1 class="long">${fr(c.title)}</h1><p class="lead">${fr(c.why)}</p></section><section class="sheet">${s.id === 'residence' ? `<p class="note" role="note">${C('dm.confirm')}</p>` : ''}${how(c.how)}<button type="button" class="cta" id="mk"></button><p class="links"><a href="${go('ou-aller')}">${C('ow.title')}</a><a href="${go('aide')}">${C('dm.askHelp')}</a></p></section><section class="wait"><h2>${t(['En cours de vérification', 'Being verified', 'قيد التحقق'])}</h2><p>${[C('dm.docs'), C('dm.delay'), C('dm.link')].join(' · ')}</p><p class="small">${C('dm.source')}</p></section><section><a class="inl" href="${go('journey')}">${ic('back', 'flip')}${C('dm.back')}</a></section>`);
      const draw = () => { const d = dash.done.includes(s.id), b = $('#mk'); b.innerHTML = `${d ? C('dm.marked') : C('dm.mark')}${ic('ok')}`; b.setAttribute('aria-pressed', d); lux(); };
      $('#mk').onclick = () => { mark(s.id, !dash.done.includes(s.id)); draw(); }; draw(); return;
    }
    page('journey', `<section class="say"><h1>${t(['Tes papiers,<br>dans l’ordre.', 'Your papers,<br>in order.', 'وثائقك<br>بالترتيب.'])}</h1><p class="segs" id="pg" role="img"></p></section><section class="sheet papers">${[1, 2, 3].map(w => `<h2>${week(w)}</h2><ul>${STEPS.filter(x => x.week === w).map(x => `<li><button type="button" class="tick" role="checkbox" data-m="${x.id}" aria-label="${T('j.mark')} : ${esc(x.c[lang].title)}">${ic('ok')}</button><a href="${stepUrl(x.id)}"><span>${fr(x.c[lang].title)}</span>${ic('go', 'flip')}</a></li>`).join('')}</ul>`).join('')}<p class="small">${T('j.verify')}</p></section>`);
    const draw = () => { segs(); $$('[data-m]').forEach(b => { const d = dash.done.includes(b.dataset.m); b.setAttribute('aria-checked', d); b.parentElement.classList.toggle('ticked', d); }); };
    $$('[data-m]').forEach(b => b.onclick = () => { mark(b.dataset.m, !dash.done.includes(b.dataset.m)); draw(); }); draw();
  },

  /* six pictures or one word, then the map */
  'ou-aller'() {
    /* the same six topics and map searches as the app */
    const TOPICS = [['residence', ['residence', 'hebergement', 'logement', 'housing', 'سكن', 'اقامة'], 'housing', ['résidence universitaire', 'student residence', 'إقامة جامعية']], ['grant', ['bourse', 'grant', 'منحة'], 'scholarship', ['Direction des œuvres universitaires', 'Direction des œuvres universitaires', 'مديرية الخدمات الجامعية']], ['card', ['carte', 'card', 'بطاقة'], 'card', ['université', 'university', 'جامعة']], ['cert', ['certificat', 'attestation', 'scolarite', 'شهادة'], 'enroll', ['université', 'university', 'جامعة']], ['enroll', ['inscription', 'enrol', 'تسجيل'], 'enroll', ['université', 'university', 'جامعة']], ['health', ['sante', 'medecin', 'health', 'صحة'], 'health', ['pharmacie', 'pharmacy', 'صيدلية']]];
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا');
    page('ou-aller', `<section class="say"><h1>${t(['Tu cherches<br>un bureau&nbsp;?', 'Looking for<br>an office?', 'تبحث عن<br>مكتب؟'])}</h1></section><section class="sheet"><form class="find" role="search"><input id="q" type="search" autocomplete="off" placeholder="${C('ow.ph')}" aria-label="${C('ow.sub')}"><button type="submit" aria-label="${t(['Rechercher', 'Search', 'بحث'])}">${ic('find')}</button></form></section><section class="wall" id="wall"><ul>${TOPICS.map(x => `<li><button type="button" data-t="${x[0]}"><img src="/film/img/t-${x[0]}.webp" alt="" width="400" height="500"><span>${C('ow.t.' + x[0])}</span></button></li>`).join('')}</ul></section><section class="found" id="res" aria-live="polite" hidden></section>`);
    const show = v => {
      const n = norm(v.trim()), W = $('#wall'), R = $('#res'); W.hidden = !!n; R.hidden = !n; if (!n) { R.innerHTML = ''; return; }
      const topic = TOPICS.find(x => x[1].some(k => k.length > 2 && n.includes(norm(k)))), step = topic && JOURNEY.find(s => s.id === topic[2]), what = (topic ? t(topic[3]) : v.trim()) + ', Oran, Algérie';
      R.innerHTML = `<div class="mapbox"><iframe title="${esc(what)}" src="https://maps.google.com/maps?q=${encodeURIComponent(what)}&z=13&hl=${lang}&output=embed" referrerpolicy="no-referrer-when-downgrade"></iframe></div><a class="cta" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(what)}" ${out}>${t(['Itinéraire', 'Directions', 'المسار'])}${ic('go', 'flip')}</a><p>${C('ow.noInfo')}</p><p class="links"><a href="${go('aide')}">${C('ow.ask')}</a>${step ? `<a href="${stepUrl(step.id)}">${C('et.how')}</a>` : ''}<button type="button" id="bk">${t(['Autre bureau', 'Another office', 'مكتب آخر'])}</button></p>`;
      $('#bk').onclick = () => { $('#q').value = ''; show(''); $('#q').focus({ preventScroll: true }); };
    };
    $('.find').onsubmit = e => { e.preventDefault(); show($('#q').value); $('#q').blur(); }; $('#q').oninput = e => { if (!e.target.value) show(''); };
    $$('[data-t]').forEach(b => b.onclick = () => { $('#q').value = tc(lang, 'ow.t.' + b.dataset.t); show($('#q').value); $('.sheet').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); });
  },

  /* two platforms, one at a time, like the two choices of Logement */
  guides() {
    const g = GUIDES.guides, part = g.blocks.map(b => { const [a, z] = b.title[lang].split(/\s*:\s*/); return [a, z[0].toUpperCase() + z.slice(1) + '.']; }), IC = [['cap', 'receipt'], ['home', 'user', 'lock']];
    page('guides', `<section class="say"><h1 id="h"></h1></section><section class="sheet"><div class="seg2" role="group">${part.map((x, i) => `<button type="button" data-w lang="en">${x[0]}</button>`).join('')}</div></section><section class="tips2"><ul id="li"></ul></section><section class="sheet"><a class="cta" href="${go('journey')}">${t(['Mes démarches', 'My paperwork', 'إجراءاتي'])}${ic('go', 'flip')}</a></section><section class="wait"><h2>${t(['En cours de vérification', 'Being verified', 'قيد التحقق'])}</h2><p>${o(g.pending[0])}</p></section>`);
    const tab = k => { press('[data-w]', k); $('#h').textContent = part[k][1]; $('#li').innerHTML = g.blocks[k].items.map((x, i) => `<li>${ic(IC[k][i])}<span>${o(x)}</span></li>`).join(''); }; on('[data-w]', (e, i) => tab(i)); tab(0);
  },

  /* the card itself is the form: write on it, show it */
  'carte-a-montrer'() {
    const K = 'rafiqi-preview-card', s = (() => { try { return JSON.parse(sessionStorage.getItem(K)) || {}; } catch { return {}; } })();
    page('carte-a-montrer', `<section class="say"><h1>${t(['Montre,<br>c’est compris.', 'Show it,<br>they get it.', 'أظهرها<br>ويُفهم عنك.'])}</h1><p class="lead">${C('cm.sub')}</p></section><section class="sheet"><label class="tell write"><span>${C('cm.addr')}</span><textarea id="a" class="arb" dir="rtl" lang="ar" rows="1" placeholder="${C('cm.addrPh')}">${esc(s.a || '')}</textarea></label><button type="button" class="cta" id="full">${C('cm.full')}${ic('big')}</button><details class="who2" ${s.n || s.p ? 'open' : ''}><summary>${ic('plus')}${C('cm.contact')}</summary><div class="formx"><label><span>${C('cm.name')}</span><input id="n" autocomplete="off" value="${esc(s.n || '')}"></label><label><span>${C('cm.phone')}</span><input id="p" type="tel" dir="ltr" autocomplete="off" value="${esc(s.p || '')}"></label></div></details><p class="small" id="hint"></p></section><dialog id="dlg" class="white" aria-label="${C('cm.title')}"></dialog>`);
    const a = $('#a'), D = $('#dlg'), grow = () => { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; };
    const save = () => { Object.assign(s, { a: a.value.trim(), n: $('#n').value.trim(), p: $('#p').value.trim() }); try { sessionStorage.setItem(K, JSON.stringify(s)); } catch { } grow(); $('#hint').textContent = s.a ? C('cm.private') : C('cm.empty'); };
    for (const x of ['#a', '#n', '#p']) $(x).oninput = save; save(); document.fonts?.ready.then(grow);
    $('#full').onclick = () => { if (!s.a) return a.focus(); D.innerHTML = `<button type="button" class="rnd" id="cl" aria-label="${C('cm.close')}">${ic('x')}</button><p class="arb" dir="rtl" lang="ar">${esc(s.a)}</p>${s.p ? `<p class="who">${s.n ? `<span dir="auto">${esc(s.n)}</span> ` : ''}<a href="tel:${esc(s.p.replace(/[^+\d]/g, ''))}" dir="ltr">${esc(s.p)}</a></p>` : ''}<p class="links"><button type="button" id="cp">${C('cm.copy')}</button></p>`; D.showModal(); $('#cl').onclick = () => D.close(); $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(s.a); $('#cp').textContent = C('cm.copied'); } catch { } }; };
  },

  /* nine doors instead of 67 lines; a door opens its short list, and the browser's back button closes it */
  services() {
    const all = [...CATS.map(c => [c.id, o(c.label), SHOWN.filter(x => x.cat === c.id).map(x => ({ h: href(x.id), w: tab(x.id), i: ai(x.icon), n: o(x.title), soon: x.soon }))]), ['market', t(['Tout pour ta vie étudiante', 'Everything for student life', 'كل ما تحتاجه في حياتك الجامعية']), MARKET.map(([id, , l]) => ({ h: href(id), w: tab(id), i: ai(MI[id]), n: t(l) }))]];
    const row = x => `<li><a href="${x.h}" ${x.w}>${x.i}<b>${x.n}</b>${x.soon ? `<em>${t(['Bientôt', 'Soon', 'قريباً'])}</em>` : ''}</a></li>`;
    page('services', `<section class="say"><h1 id="h" tabindex="-1"></h1></section><section class="sheet"><form class="find" role="search"><input id="q" type="search" autocomplete="off" placeholder="${t(['Bourse, taxi, note…', 'Grant, taxi, marks…', 'منحة، طاكسي، علامة…'])}" aria-label="${t(['Rechercher un service', 'Search a service', 'ابحث عن خدمة'])}"><button type="submit" aria-label="${t(['Rechercher', 'Search', 'بحث'])}">${ic('find')}</button></form><p class="sr" role="status" id="n"></p></section><section class="wall duo2" id="wall"><ul>${all.map(([id, l]) => `<li><button type="button" data-c="${id}"><img src="/film/img/c-${id}.webp" alt="" width="520" height="390"><span>${l}</span></button></li>`).join('')}</ul></section><section class="cat" id="list" hidden></section>`);
    const home = t(['Tout est là.', 'It’s all here.', 'كل شيء هنا.']), backTo = `<button type="button" class="inl" id="bk">${ic('back', 'flip')}${t(['Tous les services', 'All services', 'كل الخدمات'])}</button>`;
    const list = (html, title) => { $('#wall').hidden = !!html; $('#list').hidden = !html; $('#list').innerHTML = html ? html + backTo : ''; $('#h').textContent = title; const b = $('#bk'); if (b) b.onclick = () => { $('#q').value = ''; if (history.state?.c) history.back(); else list('', home); }; };
    const cat = id => { const c = all.find(x => x[0] === id); $('#q').value = ''; c ? list(`<ul>${c[2].map(row).join('')}</ul>`, c[1] + '.') : list('', home); };
    const find = () => {
      const v = $('#q').value.trim(); if (!v) return cat(history.state?.c);
      const m = searchPages(v, SHOWN).map(x => ({ h: href(x.id), w: tab(x.id), i: ai(x.icon), n: o(x.title), soon: x.soon })), low = v.toLowerCase(), k = [...m, ...all[8][2].filter((x, i) => MARKET[i][2].some(w => w.toLowerCase().includes(low)))]; $('#n').textContent = k.length;
      list(k.length ? `<ul>${k.map(row).join('')}</ul>` : `<p class="strong">${t(['Aucun service ne correspond.', 'No service matches.', 'لا توجد خدمة مطابقة.'])}</p>`, home);
    };
    $('#q').oninput = find; $('.find').onsubmit = e => { e.preventDefault(); $('#q').blur(); }; onpopstate = () => cat(history.state?.c);
    $$('[data-c]').forEach(b => b.onclick = () => { history.pushState({ c: b.dataset.c }, ''); cat(b.dataset.c); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); $('#h').focus({ preventScroll: true }); }); cat(history.state?.c);
  },
};

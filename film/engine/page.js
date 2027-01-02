/* One page of the app in the chosen design, "Le film": page.html?p=PAGE&l=fr|en|ar */
import { p, lang, t, calm, esc, ic, $, $$, on, press, app, film, top, nav, LIVE, bar, ticks, keepTicks, roll } from './kit.js';
import { daily } from './daily.js';
import { first } from './firstdays.js';
import { studies, SOON, markSoon } from './studies.js';
import { sorties } from './sorties.js';
import { me } from './moi.js';
import { campus } from './campus.js';
import { acces } from './acces.js';
import { mapPage } from './map.js';
import { transport } from './transport.js';
/* ---- the real texts of the app, plus a few new short ones ---- */
const NEED = [['pill', 'Pharmacie la plus proche', 'Nearest pharmacy', 'أقرب صيدلية', 'pharmacie'], ['hosp', 'Hôpital le plus proche', 'Nearest hospital', 'أقرب مستشفى', 'hôpital'], ['hosp', "CHU d'Oran", 'Oran University Hospital', 'المستشفى الجامعي وهران', "CHU d'Oran Dr Benzerdjeb"], ['hosp', 'EHU 1er Novembre', 'EHU 1er Novembre', 'مستشفى أول نوفمبر', 'EHU 1er Novembre 1954'], ['tooth', 'Dentiste', 'Dentist', 'طبيب أسنان', 'dentiste'], ['lab', "Laboratoire d'analyses", 'Medical lab', 'مخبر تحاليل', "laboratoire d'analyses médicales"]];
const HAVE = [['La liste de mes traitements et allergies', 'My medicines and allergies, written down', 'قائمة أدويتي وحساسيتي'], ['Mon groupe sanguin, si je le connais', 'My blood group, if I know it', 'فصيلة دمي إن عرفتها'], ["Ma carte d'étudiant et une pièce d'identité", 'My student card and an ID', 'بطاقة الطالب وبطاقة هوية'], ["Le numéro d'un proche", "A relative's number", 'رقم أحد الأقارب']];
const X = { budget: ['Mon budget', 'My budget', 'ميزانيتي'], sante: ['Santé', 'Health', 'الصحة'],
  hq: ['De quoi as-tu besoin ?', 'What do you need?', 'ماذا تحتاج؟'], left: ['Il te reste', 'You have left', 'المتبقي'], onmap: ['Voir sur la carte', 'See on the map', 'اعرض على الخريطة'],
  have: ['À avoir avec moi', 'To keep with me', 'ما أحمله معي'], warn: ['Information seulement, jamais un avis médical.', 'Information only, never medical advice.', 'معلومات فقط وليست استشارة طبية.'], sos: ['Urgence', 'Emergency', 'طوارئ'], out: ['Dépense', 'Expense', 'مصروف'], inn: ['Revenu', 'Income', 'مدخول'], amount: ['Montant', 'Amount', 'المبلغ'], ex: ['Exemple', 'Example', 'مثال'], clear: ["Effacer l'exemple", 'Clear the example', 'امسح المثال'], remove: ['Retirer', 'Remove', 'احذف'], over: ['Tu dépenses plus que ce qui entre.', 'You spend more than comes in.', 'مصاريفك تتجاوز مداخيلك.'], none: ['Commence par la bourse ou le loyer.', 'Start with your grant or rent.', 'ابدأ بالمنحة أو الإيجار.'], breathe: ['Respire. On regarde ça ensemble.', 'Breathe. We’ll look at it together.', 'تنفّس. سننظر في الأمر معاً.'], city: ['Oran', 'Oran', 'وهران'], back: ['Retour', 'Back', 'رجوع'], month: ['Ce mois', 'This month', 'هذا الشهر'], total: ['RESTE', 'LEFT', 'المتبقي'], ticket: ['Ton ticket', 'Your ticket', 'تذكرتك'], ofcoming: ['de ce qui est entré', 'of what came in', 'مما دخل'] };
const LAB = [['Repas', 'Food', 'أكل'], ['Loyer', 'Rent', 'إيجار'], ['Transport', 'Transport', 'نقل'], ['Téléphone', 'Phone', 'هاتف'], ['Bourse', 'Grant', 'منحة']];
/* ---- state ---- */
const S = { need: 0, have: new Set(), ex: false, amt: '', lab: 0, lines: (() => { try { return JSON.parse(localStorage.getItem('rafiqi-preview-budget')) || []; } catch { return []; } })() };
const keepLines = () => localStorage.setItem('rafiqi-preview-budget', JSON.stringify(S.lines.map(({ l, n, i, id }) => ({ l, n, i, id }))));
const sum = i => S.lines.filter(x => !!x.i === !!i).reduce((a, x) => a + x.n, 0), left = () => sum(1) - sum(0), fmt = n => n.toLocaleString('fr-DZ').replace(/\s/g, '\u202f') + ' ' + (lang === 'ar' ? 'دج' : lang === 'en' ? 'DZD' : 'DA');
const near = () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(NEED[S.need][4] + ', Oran')}`;
let upd = () => { };
for (const i of ticks()) S.have.add(i);
const have = (cls = '') => `<ul class="have ${cls}">${HAVE.map((h, i) => `<li><button type="button" data-h aria-pressed="${S.have.has(i)}"><span class="box">${ic('ok')}</span><span>${t(h)}</span></button></li>`).join('')}</ul>`;
const bindHave = f => on('[data-h]', (e, i) => { S.have.has(i) ? S.have.delete(i) : S.have.add(i); keepTicks(S.have); e.setAttribute('aria-pressed', S.have.has(i)); const n = $('#hn'); if (n) n.textContent = S.have.size + ' / 4'; f?.(i); });
/* money entry shared by the three designs */
const push = (n, i) => { S.amt = ''; S.lines.push({ l: i && S.lab !== 4 ? X.inn : LAB[S.lab], n, i: i ? 1 : 0, fresh: 1 }); };

const A = {
  budget() {
    app.innerHTML = `${film('desk')}${top()}<main><section class="say"><p class="lead">${t(X.left)}</p><h1 id="left" class="num" role="status"></h1><p id="note"></p><div class="meter"><i></i></div></section><section class="sheet"><div class="roll">${LAB.map((x, i) => `<button type="button" data-l aria-pressed="${i === S.lab}">${t(x)}</button>`).join('')}</div><label class="amt"><span>${t(X.amount)} (${lang === 'ar' ? 'دج' : 'DA'})</span><input id="amt" inputmode="numeric" autocomplete="off" placeholder="0" dir="ltr"></label><p class="small" id="am" role="alert"></p><div class="duo"><button class="cta dark" type="button" data-add>${ic('minus')}${t(X.out)}</button><button class="cta" type="button" data-add>${ic('plus')}${t(X.inn)}</button></div></section><section class="lines"><h2>${t(X.month)} <button class="tag" type="button" id="clr"></button></h2><ul id="ul"></ul></section></main>${nav()}`;
    const inp = $('#amt'); on('[data-l]', (e, i) => { S.lab = i; press('[data-l]', i); inp.focus(); });
    on('[data-add]', (e, i) => { const n = Math.floor(+inp.value.replace(/[^\d]/g, '')); $('#am').textContent = n ? '' : t(['Écris d’abord le montant.', 'Write the amount first.', 'اكتب المبلغ أولاً.']); if (!n) return inp.focus(); push(n, i); inp.value = ''; upd(); });
    $('#clr').onclick = () => { S.lines = []; S.ex = false; upd(); };
    let shown = left(); upd = () => { if (upd.on) keepLines(); upd.on = 1; const a = shown, b = left(), t0 = performance.now(); shown = b; const f = n => { if (!$('#left')) return; const k = calm ? 1 : Math.min(1, (n - t0) / 600); $('#left').textContent = fmt(Math.round(a + (b - a) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(f); }; f(t0); const r = sum(1) ? Math.max(0, Math.min(1, b / sum(1))) : 0; $('.meter i').style.transform = `scaleX(${r})`; $('#note').textContent = b < 0 ? t(X.over) : sum(1) ? Math.round(r * 100) + ' % ' + t(X.ofcoming) : t(X.none); document.body.classList.toggle('over', b < 0); $('#clr').hidden = !S.ex; $('#clr').textContent = t(X.ex) + ' · ' + t(X.clear);
      $('#ul').innerHTML = S.lines.slice().reverse().map((x, i) => `<li class="${x.fresh ? 'fresh' : ''}"><span class="bar" style="--w:${Math.min(100, x.n / Math.max(...S.lines.map(y => y.n)) * 100)}%"></span><b>${esc(t(x.l))}</b><span dir="ltr" class="${x.i ? 'plus' : ''}">${x.i ? '+' : '−'} ${fmt(x.n)}</span><button type="button" data-r aria-label="${t(X.remove)} ${esc(t(x.l))}">${ic('x')}</button></li>`).join(''); S.lines.forEach(x => delete x.fresh); on('[data-r]', (e, i) => { S.lines.splice(S.lines.length - 1 - i, 1); upd(); }); }; upd();
  },
  sante() {
    app.innerHTML = `${film('care')}${top()}<main><section class="say"><h1>${t(X.breathe)}</h1></section><section class="sheet"><h2>${t(X.hq)}</h2><div class="needs">${NEED.map((x, i) => `<button type="button" data-n aria-pressed="${i === S.need}">${ic(x[0])}<span>${t(x.slice(1))}</span></button>`).join('')}</div><a class="cta" target="_blank" rel="noopener">${t(X.onmap)}${ic('go', 'flip')}</a><p class="small">${t(X.warn)}</p></section><section class="tips"><h2>${t(X.have)} <span id="hn">${S.have.size} / 4</span></h2>${have()}</section></main>${nav()}`;
    upd = () => { $('.cta').href = near(); }; on('[data-n]', (e, i) => { S.need = i; press('[data-n]', i); upd(); }); bindHave(); upd();
  },
};

({ ...A, ...daily, ...first, ...studies, ...sorties, ...me, ...campus, ...acces, map: mapPage, transport })[p]();
/* a page with real functions keeps the film and the title; the app's own component takes the place of the rest */
if (APP.slot) {
  const m = $('main'), say = $('.say'); for (const e of [...m.children]) if (e !== say) e.remove();
  if (APP.title) { const h = $('h1'); h.textContent = APP.title; h.classList.add('long'); say.querySelectorAll('.lead, .segs').forEach(e => e.remove()); }
  m.insertAdjacentHTML('beforeend', '<div class="slotd"><slot></slot></div>'); $$('dialog').forEach(e => e.remove());
} else if (p !== 'ask' && !$('.footd')) $('main')?.insertAdjacentHTML('beforeend', '<div class="footd"><slot></slot></div>');
bar(); if (SOON.includes(p) && !APP.slot) markSoon();
document.body.classList.add('ready'); roll();

import { bulletNote, bulletsOf, compare, cvText, formatChecks } from './ats.js';
import { bestFit, buildDoc, COLOURS, fileName, LOOKS, unsupported, webLink } from './doc.js';
import { blank, newEdu, newProject, newWork, sample } from './sample.js';
import { ACTIVITY, CERTS, COURSES, dutiesFor, inTense, JOBS, LANGS, skillsFor, WORDS } from './ideas.js';
import { summarise } from './summary.js';
import { liquid } from './bg.js';
import * as ai from './ai.js';

const KEY = 'ezpzresume-v1', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const STEPS = [['you', 'You'], ['job', 'Job'], ['work', 'Work'], ['school', 'School'], ['skills', 'Skills'], ['about', 'About'], ['extras', 'Extras'], ['finish', 'Finish']];

const filled = x => Object.values(x).some(v => v && v !== true);
// Copies only known fields, so an old or edited backup file can't break the page
function shape(from, to) {
  const out = {};
  for (const k in to) {
    const a = to[k], b = from?.[k];
    out[k] = Array.isArray(a) ? a : a && typeof a === 'object' ? shape(b || {}, a) : typeof b === typeof a ? b : a;
  }
  return out;
}
function restore(o) {
  const cv = shape(o, blank()), list = (a, make) => Array.isArray(a) ? a.slice(0, 40).map(x => shape(x, make())) : [], strs = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 80) : [];
  cv.work = list(o.work, newWork).filter(filled); cv.edu = list(o.edu, newEdu).filter(filled); cv.projects = list(o.projects, newProject).filter(filled);
  cv.skills = strs(o.skills); cv.job.extra = strs(o.job?.extra); cv.job.hidden = strs(o.job?.hidden);
  if (![1, 2].includes(cv.opts.pages)) cv.opts.pages = 2;
  if (!LOOKS[cv.opts.look]) cv.opts.look = 'bold';
  if (!COLOURS[cv.opts.colour]) cv.opts.colour = 'indigo';
  if (!['yes', 'no'].includes(cv.worked)) cv.worked = cv.work.length ? 'yes' : '';
  return cv;
}
let cv = blank(), step = '', pdf = null, pages = 0, pdfText = '';
try { const s = localStorage.getItem(KEY); if (s) cv = restore(JSON.parse(s)); } catch { /* storage blocked or damaged: start blank */ }
const ui = { open: { work: -1, projects: -1, edu: -1 }, words: [], blank: '' };
const bot = { state: 'off', progress: 0, text: '', gpu: null, sug: {}, busy: '' };
const blob = liquid($('#bg'));

let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3500); }
let saveWarned = false;
function changed() {
  try { localStorage.setItem(KEY, JSON.stringify(cv)); } catch { if (!saveWarned) { saveWarned = true; toast("This browser won't save your work. Save a backup on the last step."); } }
  clearTimeout(timer); timer = setTimeout(preview, 500); drawSteps();
}
const anything = () => !!(cv.projects.length || cv.langs || cv.certs || cv.me.phone || cv.me.summary || cv.me.name || cv.me.email || cv.job.title || cv.job.ad || cv.skills.length || cv.work.length || cv.edu.length);
const done = { you: () => cv.me.name && cv.me.email && cv.me.phone, job: () => cv.job.title, work: () => cv.work.some(w => w.title && w.org) || cv.projects.some(p => p.name), school: () => cv.edu.some(e => e.course), skills: () => cv.skills.length >= 6, about: () => cv.me.summary.trim().length > 40, extras: () => cv.certs || cv.langs || cv.me.links };
const progress = () => Object.values(done).filter(f => f()).length / 7;

// ---- The PDF ----
let timer, run = 0, libs;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.append(s); });
const load = () => libs ??= (async () => {
  await script('vendor/pdfmake.min.js'); await script('vendor/vfs_fonts.js');
  const js = await import('../vendor/pdf.min.mjs'); js.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  return js;
})().catch(e => { libs = null; throw e; });
async function preview() {
  const me = ++run;
  try {
    const pdfjs = await load(); let doc, file;
    const fit = await bestFit(async d => {
      const f = await window.pdfMake.createPdf(buildDoc(cv, d)).getBlob();
      if (me !== run) return null;
      doc?.destroy(); file = f; doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
      return { pages: doc.numPages };
    }, cv.opts.pages);
    if (!fit) return false;
    const canvases = []; let text = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), vp = page.getViewport({ scale: 2 }), c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i} of your CV`);
      // "print" draws straight away, even when the browser has paused animation
      await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' }).promise;
      const box = document.createElement('div'); box.className = 'page'; box.append(c);
      for (const a of await page.getAnnotations()) if (/^(https?|mailto|tel):/i.test(a.url || '')) { const [x1, y1] = vp.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = vp.convertToViewportPoint(a.rect[2], a.rect[3]), l = document.createElement('a'); l.href = a.url; l.target = '_blank'; l.rel = 'noopener'; l.setAttribute('aria-label', a.url); l.style.cssText = `left:${Math.min(x1, x2) / vp.width * 100}%;top:${Math.min(y1, y2) / vp.height * 100}%;width:${Math.abs(x2 - x1) / vp.width * 100}%;height:${Math.abs(y2 - y1) / vp.height * 100}%`; box.append(l); }
      canvases.push(box);
      for (const it of (await page.getTextContent()).items) text += it.str + (it.hasEOL ? '\n' : '');
      text += '\n';
    }
    const n = doc.numPages; doc.destroy();
    if (me !== run) return false;
    pdf = file; pages = n; pdfText = text.replace(/\n{2,}/g, '\n').trim();
    $('#pages').replaceChildren(...canvases);
    $('#pv-info').textContent = `Your CV so far: ${pages} page${pages > 1 ? 's' : ''}`;
    if (step === 'finish') drawChecks();
    return true;
  } catch (e) { if (me === run) { console.error(e); $('#pv-info').textContent = "Couldn't show your CV. Reload the page to try again."; } return false; }
}

// ---- Building blocks ----
const mark = (ok) => ok ? '<svg viewBox="0 0 26 26" role="img" aria-label="Done"><circle cx="13" cy="13" r="12" fill="var(--ok)"/><path d="m7.500 13.500 4 4 7.500-9" fill="none" stroke="#0a0714" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 26 26" role="img" aria-label="To do"><circle cx="13" cy="13" r="11" fill="none" stroke="var(--todo)" stroke-width="2.500" stroke-dasharray="4 3"/></svg>';
const get = p => p.split('.').reduce((o, k) => o[k], cv);
const set = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, x) => o[x], cv)[l] = v; };
function field(path, label, o = {}) {
  const id = 'f-' + path.replace(/\./g, '-'), at = `id="${id}" data-bind="${path}" ${o.ac ? `autocomplete="${o.ac}"` : 'autocomplete="off"'} ${o.mode ? `inputmode="${o.mode}"` : ''}`;
  return `<label for="${id}">${label}${o.hint ? `<small>${o.hint}</small>` : ''}${o.rows ? `<textarea ${at} rows="${o.rows}">${esc(get(path))}</textarea>` : `<input ${at} type="${o.type || 'text'}" value="${esc(get(path))}">`}<span class="err" role="alert"></span></label>`;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], NOW = new Date().getFullYear();
const datePart = s => [MON.find(m => (s || '').toLowerCase().startsWith(m.toLowerCase())) || '', (/\d{4}/.exec(s || '') || [''])[0]];
function dates(path, label, yearOnly) {
  const [m, y] = datePart(get(path)), id = 'f-' + path.replace(/\./g, '-'), years = Array.from({ length: 60 }, (_, i) => String(NOW + (yearOnly ? 5 : 0) - i));
  if (y && !years.includes(y)) years.push(y);
  const opts = (list, on, first) => `<option value="">${first}</option>` + list.map(x => `<option ${x === on ? 'selected' : ''}>${x}</option>`).join('');
  return `<div class="lab" role="group" aria-label="${label}">${label}<div class="two keep">${yearOnly ? '' : `<select id="${id}-m" data-date="${path}" data-part="m" aria-label="${label} month">${opts(MON, m, 'Month')}</select>`}<select id="${id}-y" data-date="${path}" data-part="y" aria-label="${label} year">${opts(years, y, 'Year')}</select></div></div>`;
}
const chip = (act, value, on, label = value) => `<button class="chip" data-act="${act}" data-v="${esc(value)}" aria-pressed="${!!on}">${esc(label)}</button>`;
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const langList = () => cv.langs.split(',').map(x => x.trim()).filter(Boolean);
const certList = () => bulletsOf(cv.certs), linkList = () => bulletsOf(cv.me.links);
const addForm = (form, label, hint) => `<form class="add" data-form="${form}"><label for="new-${form}">${label}${hint ? `<small>${hint}</small>` : ''}<input id="new-${form}" autocomplete="off"></label><button class="pill ghost">Add</button></form>`;

// "What did you do there?": tap a suggestion or type a line
function duties(k, i, ideas, now) {
  const rows = cv[k][i].bullets ? cv[k][i].bullets.split('\n') : []; if (ui.blank === `${k}.${i}`) rows.push('');
  const have = rows.map(r => r.trim().toLowerCase());
  return `<div class="lab">What did you do there?<small>Tap the ones that are true. You can change the words after.</small></div>
    <div class="chips">${ideas.map(d => inTense(d, now)).map(d => `<button class="chip" data-act="duty" data-k="${k}" data-i="${i}" data-v="${esc(d)}" aria-pressed="${have.includes(d.toLowerCase())}">${esc(d)}</button>`).join('')}</div>
    ${rows.map((r, j) => `<div class="duty"><div><textarea rows="1" id="d-${k}-${i}-${j}" data-duty="${k}.${i}.${j}" aria-label="Thing you did, number ${j + 1}">${esc(r)}</textarea><button class="txt" data-act="unduty" data-k="${k}" data-i="${i}" data-j="${j}" aria-label="Remove number ${j + 1}">✕</button></div><span class="tip">${esc(r.trim() ? bulletNote(r.trim()) : '')}</span></div>`).join('')}
    <button class="txt" data-act="newduty" data-k="${k}" data-i="${i}">+ Write my own</button>`;
}
function entries(k, name, editor) {
  return cv[k].map((x, i) => {
    if (ui.open[k] === i) return `<div class="card">${editor(x, i)}<div class="row" style="margin-top:20px"><button class="pill ghost sm" data-act="close" data-k="${k}">Save this ${name}</button><button class="txt" data-act="del" data-k="${k}" data-i="${i}">Remove</button></div></div>`;
    const a = x.title || x.course || x.name || `Untitled ${name}`, b = [x.org || x.school, [x.start, x.now ? 'now' : x.end].filter(Boolean).join(' to ')].filter(Boolean).join(', ');
    return `<div class="card saved"><span><strong>${esc(a)}</strong><small>${esc(b)}</small></span><button class="txt" data-act="edit" data-k="${k}" data-i="${i}" aria-label="Edit ${esc(a)}">Edit</button></div>`;
  }).join('');
}
const workEditor = (w, i) => `${field(`work.${i}.title`, 'What was your job called?', { hint: 'For example: Cashier' })}${field(`work.${i}.org`, 'Where did you work?', { hint: 'The name of the company or person' })}${field(`work.${i}.place`, 'Which town or city?')}
  <div class="two">${dates(`work.${i}.start`, 'When did you start?')}${w.now ? '' : dates(`work.${i}.end`, 'When did you leave?')}</div><label class="tick"><input type="checkbox" id="now-${i}" data-now="${i}" ${w.now ? 'checked' : ''}>I still work here</label><div data-duties="${i}">${duties('work', i, dutiesFor(w.title), w.now)}</div>`;
const projectEditor = (p, i) => `${field(`projects.${i}.name`, 'What was it?', { hint: 'For example: Volunteer at a soup kitchen, or School soccer captain' })}${duties('projects', i, ACTIVITY, false)}`;
const eduEditor = (e, i) => `<div class="lab">What did you study?<small>Tap one, then change it if you need to.</small></div><div class="chips">${COURSES.map(c => `<button class="chip" data-act="course" data-i="${i}" data-v="${esc(c)}" aria-pressed="${same(e.course, c)}">${esc(c)}</button>`).join('')}</div>
  ${field(`edu.${i}.course`, 'Name on the certificate', { hint: 'For example: Diploma in Marketing' })}${field(`edu.${i}.school`, 'School, college or university')}
  <label class="tick"><input type="checkbox" id="study-${i}" data-study="${i}" ${e.end === 'Present' ? 'checked' : ''}>I'm still studying this</label>${e.end === 'Present' ? '' : dates(`edu.${i}.end`, 'What year did you finish?', true)}${field(`edu.${i}.notes`, 'Good marks or subjects?', { hint: 'Only if you want to show them' })}`;

const THUMB = {"bold":"<rect width=\"48\" height=\"17\" fill=\"var(--c)\"/><path d=\"M6 7h18M6 12h28\" stroke=\"#fff\" stroke-width=\"2.500\"/><path d=\"M6 25h14M6 40h14\" stroke=\"var(--c)\" stroke-width=\"3\"/><path d=\"M6 30h36M6 34h28M6 45h36M6 49h24M6 53h30\" stroke=\"#b4b0c4\" stroke-width=\"2\"/>","modern":"<rect width=\"5\" height=\"62\" fill=\"var(--c)\"/><path d=\"M11 10h20\" stroke=\"var(--c)\" stroke-width=\"4\"/><path d=\"M11 24h12M11 40h12\" stroke=\"var(--c)\" stroke-width=\"3\"/><path d=\"M11 15h26M11 30h31M11 34h24M11 46h31M11 50h20\" stroke=\"#b4b0c4\" stroke-width=\"2\"/>","elegant":"<path d=\"M13 9h22\" stroke=\"var(--c)\" stroke-width=\"4\"/><path d=\"M16 14h16M6 28h36M12 32h24M6 46h36M6 50h28\" stroke=\"#b4b0c4\" stroke-width=\"2\"/><path d=\"M6 19h36\" stroke=\"var(--c)\" stroke-width=\"1.500\"/><path d=\"M18 24h12M18 41h12\" stroke=\"var(--c)\" stroke-width=\"2.500\"/>","simple":"<path d=\"M6 9h20\" stroke=\"var(--c)\" stroke-width=\"3.500\"/><path d=\"M6 14h30M6 26h36M6 30h28M6 42h36M6 46h30M6 50h22\" stroke=\"#b4b0c4\" stroke-width=\"2\"/><path d=\"M6 21h11M6 37h11\" stroke=\"var(--c)\" stroke-width=\"2.500\"/>"};
const IN_APP = /FBAN|FBAV|Instagram|TikTok|musical_ly|Bytedance|LinkedInApp|Snapchat|Twitter|; wv\)/i.test(navigator.userAgent);
// ---- One question per screen ----
const screens = {
  you: () => `<h2 tabindex="-1">Hi! Who are you?</h2><p>Employers use this to contact you.</p>${field('me.name', 'Your full name', { ac: 'name' })}${field('me.phone', 'Your phone number', { type: 'tel', ac: 'tel' })}${field('me.email', 'Your email', { type: 'email', ac: 'email' })}${field('me.location', 'Your town or city', { hint: "You don't need to give your full address", ac: 'address-level2' })}`,
  job: () => `<h2 tabindex="-1">What job do you want?</h2><p>Tap one or type your own.</p><div class="chips">${JOBS.map(j => chip('want', j, same(cv.job.title, j))).join('')}</div>${field('job.title', 'Job title')}
    ${field('job.ad', 'Do you have the job advert?', { rows: 5, hint: "Copy and paste it here and we'll show you which skills it asks for. No advert? Leave it empty." })}${field('job.company', 'Which company is it?', { hint: 'Leave this empty if you want one CV for many jobs' })}`,
  work: () => `<h2 tabindex="-1">Have you had a job before?</h2><p>Part-time, casual and family business work all count.</p><div class="pick"><button class="glass" data-act="worked" data-v="yes" aria-pressed="${cv.worked === 'yes'}">Yes, I have<small>Tell us where you worked</small></button><button class="glass" data-act="worked" data-v="no" aria-pressed="${cv.worked === 'no'}">Not yet<small>That's OK. We'll show other things you've done</small></button></div>
    ${cv.worked === 'yes' || cv.work.length ? `${entries('work', 'job', workEditor)}${ui.open.work < 0 ? '<button class="pill ghost" data-act="add" data-k="work">+ Add another job</button>' : ''}` : ''}
    ${cv.worked === 'no' || cv.projects.length ? `<h3 style="margin-top:22px">Things you've done</h3><p class="help">Volunteering, school projects, sport, church or helping at home.</p>${entries('projects', 'activity', projectEditor)}${ui.open.projects < 0 ? '<button class="pill ghost" data-act="add" data-k="projects">+ Add something I did</button>' : ''}` : cv.worked === 'yes' && ui.open.work < 0 ? '<p style="margin-top:14px"><button class="txt" data-act="add" data-k="projects">+ Add volunteering or a project</button></p>' : ''}`,
  school: () => `<h2 tabindex="-1">Where did you study?</h2><p>Start with your highest or latest one.</p>${entries('edu', 'course', eduEditor)}${ui.open.edu < 0 ? `<button class="pill ghost" data-act="add" data-k="edu">+ Add ${cv.edu.length ? 'another' : 'my school or course'}</button>` : ''}`,
  skills: () => {
    const ad = cv.job.ad.trim() ? compare(cv) : null, asked = ad ? ad.keys : [], has = s => cv.skills.some(x => same(x, s)), cap = s => s[0].toUpperCase() + s.slice(1);
    const ideas = skillsFor(cv.job.title, ...cv.work.map(w => w.title)).filter(s => !asked.some(k => k.forms.some(f => same(f, s)))), shown = [...asked.flatMap(k => [k.name, ...k.forms]), ...ideas], own = cv.skills.filter(s => !shown.some(x => same(x, s)));
    const askedChip = k => { const mine = cv.skills.find(s => [k.name, ...k.forms].some(f => same(f, s))); return chip('skill', mine || cap(k.name), !!mine); };
    return `<h2 tabindex="-1">What are you good at?</h2><p>Tap every skill you really have. Try to pick at least 6. You have <strong>${cv.skills.length}</strong>.</p>
      ${ad?.total ? `<h3>The job advert asks for</h3><div class="chips">${asked.map(askedChip).join('')}</div>` : ''}<h3>${ad?.total ? 'Other useful skills' : 'Ideas for you'}</h3><div class="chips">${ideas.map(s => chip('skill', s, has(s))).join('')}${own.map(s => chip('skill', s, true)).join('')}</div>${addForm('skill', 'Something else?', 'Type a skill, then tap Add')}`;
  },
  about: () => `<h2 tabindex="-1">Tell them about you</h2><p>This short part goes at the top of your CV. We can write it from your answers.</p><h3>Pick up to 3 words that describe you</h3><div class="chips">${WORDS.map(w => chip('word', w, ui.words.includes(w))).join('')}</div><button class="pill solid" data-act="write">${cv.me.summary.trim() ? 'Write it again' : 'Write it for me'}</button><div style="margin-top:26px">${field('me.summary', 'Your summary', { rows: 6, hint: 'Read it and change anything that isn\'t right' })}</div>`,
  extras: () => `<h2 tabindex="-1">Anything else?</h2><p>These are optional. Skip anything you don't have.</p><h3>Languages you speak</h3><div class="chips">${[...new Set([...LANGS, ...langList()])].map(l => chip('lang', l, langList().some(x => same(x, l)))).join('')}</div>${addForm('lang', 'Another language?')}
    <h3>Licences and certificates</h3><div class="chips">${[...new Set([...CERTS, ...certList()])].map(c => chip('cert', c, certList().some(x => same(x, c)))).join('')}</div>${addForm('cert', 'Another one?', 'For example: Code 10 licence')}<h3>Links people can tap</h3>${linkList().length ? `<div class="chips">${linkList().map(l => chip('link', l, true)).join('')}</div>` : ''}${addForm('link', 'Your website, portfolio or LinkedIn', 'For example: linkedin.com/in/yourname')}`,
  finish: () => `<h2 tabindex="-1">${cv.me.name.trim() ? `Well done, ${esc(cv.me.name.trim().split(/\s+/)[0])}!` : 'Your CV'}</h2><p>Pick a look, then tap Download. Your links, email and phone number can be tapped in the PDF.</p>
    <div class="looks" role="group" aria-label="Look" style="--c:${COLOURS[cv.opts.colour]}">${Object.entries(LOOKS).map(([k, n]) => `<button data-act="look" data-v="${k}" aria-pressed="${cv.opts.look === k}"><svg viewBox="0 0 48 62" aria-hidden="true"><rect width="48" height="62" fill="#fff"/>${THUMB[k]}</svg>${n}</button>`).join('')}</div>
    <div class="colours" role="group" aria-label="Colour">${Object.entries(COLOURS).map(([k, v]) => `<button data-act="colour" data-v="${k}" aria-pressed="${cv.opts.colour === k}" aria-label="${k}" style="background:${v}"></button>`).join('')}</div>
    <p class="help">Every look keeps the same simple text underneath, so job sites can still read it. If a job site has trouble, send the Simple one.</p>${IN_APP ? '<p class="card" style="margin-top:22px">You opened this inside another app, and those often block downloads. If nothing happens, open the menu (usually three dots) and choose "Open in browser". Save a backup first if you\'ve typed anything.</p>' : ''}
    <div id="checks" style="margin-top:30px"></div><div id="match"></div>
    <details id="d-ai"><summary>Improve my wording with AI (optional)</summary><div id="ai"></div><div id="points"></div></details>
    <details id="d-opt"><summary>Page size and length</summary><div class="two"><label for="f-pages">Longest it can be<select id="f-pages" data-bind="opts.pages" data-num><option value="1">1 page</option><option value="2">2 pages</option></select></label><label for="f-paper">Paper<select id="f-paper" data-bind="opts.paper"><option value="A4">A4 (most countries)</option><option value="Letter">Letter (USA)</option></select></label></div></details>
    <details id="d-text"><summary>See the words a computer reads from it</summary><pre id="seen" role="region" tabindex="0" aria-label="Words read from your CV"></pre></details>
    <details id="d-copy"><summary>Save a copy to edit later, or start again</summary><p class="help">Your CV is already saved in this browser. A backup file lets you move it to another phone or computer. It holds your personal details, so keep it private.</p><div class="row" style="margin-bottom:18px"><button class="pill ghost sm" data-act="backup">Save a backup</button><button class="pill ghost sm" data-act="open">Open a backup</button><button class="txt" data-act="wipe">Clear everything</button><input type="file" id="file" accept=".json,application/json" hidden></div></details>`,
};
function drawSteps() {
  if (!step) return;
  const i = STEPS.findIndex(s => s[0] === step); $('#where').textContent = `Step ${i + 1} of ${STEPS.length}`;
  $('#steps').innerHTML = STEPS.map(([k, n], j) => `<li><button data-go="${k}" style="--n:${j}" class="${done[k]?.() ? 'done' : ''}" ${k === step ? 'aria-current="step"' : ''} aria-label="${n}${done[k]?.() ? ', filled in' : ''}">${n}</button></li>`).join('');
  blob.set(false, progress());
}
function drawPanel() {
  const open = [...document.querySelectorAll('#panel details[open]')].map(d => d.id);
  $('#panel').innerHTML = (cv.example ? '<div class="card saved"><span><strong>This is an example</strong><small>Sam isn\'t a real person</small></span><button class="pill ghost sm" data-act="own">Make my own</button></div>' : '') + screens[step]();
  for (const id of open) { const d = document.getElementById(id); if (d) d.open = true; }
  fit();
  if (step === 'finish') { $('#f-pages').value = cv.opts.pages; $('#f-paper').value = cv.opts.paper; drawChecks(); drawAi(); drawPoints(); }
}
const fit = () => { if (!CSS.supports('field-sizing', 'content')) for (const t of document.querySelectorAll('.duty textarea')) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; } };
// Redraw after a tap without losing the person's place
function redraw() { const id = document.activeElement?.id, a = document.activeElement?.dataset || {}, key = a.act && `[data-act="${a.act}"]${a.v !== undefined ? `[data-v="${CSS.escape(a.v)}"]` : ''}`; drawPanel(); drawSteps(); (id && document.getElementById(id) || key && $('#panel').querySelector(key))?.focus({ preventScroll: true }); }
function show(name) {
  if (step && step !== name) flushAdds();
  const before = STEPS.findIndex(s => s[0] === step), i = STEPS.findIndex(s => s[0] === name);
  step = i < 0 ? '' : name; $('#home').hidden = !!step; $('#app').hidden = !step; document.body.classList.toggle('at-home', !step); document.body.classList.toggle('at-finish', step === 'finish');
  if (step) film.pause();
  if (!step) { $('#start').textContent = anything() && !cv.example ? 'Carry on with my CV' : 'Make my CV'; blob.set(true, 0); return; }
  closeAll(); tidyLists();
  if (step === 'work' && cv.worked === 'yes' && !cv.work.length) { cv.work.push(newWork()); ui.open.work = 0; }
  drawPanel(); drawSteps();
  const p = $('#panel'); p.classList.remove('in', 'back'); void p.offsetWidth; p.classList.add('in'); p.classList.toggle('back', i < before);
  $('#foot').innerHTML = `${i ? `<button class="pill ghost" data-go="${STEPS[i - 1][0]}">Back</button>` : '<a class="pill ghost" href="#">Back</a>'}${i < STEPS.length - 1 ? `<button class="pill solid" data-go="${STEPS[i + 1][0]}">${step === 'extras' ? 'Finish' : 'Next'}</button>` : '<button class="pill solid" data-act="save-pdf">Download my CV</button>'}`;
  scrollTo({ top: 0, behavior: 'instant' }); if (before >= 0) $('#panel h2').focus({ preventScroll: true });
  if (!pages) preview();
}
const film = $('#film'), parts = [...document.querySelectorAll('#watch [data-t]')];
film.addEventListener('play', () => { $('#play').hidden = true; });
film.addEventListener('ended', () => { film.controls = false; $('#play').lastChild.textContent = 'Watch again'; $('#play').hidden = false; });
film.addEventListener('error', () => { film.controls = false; $('#play').hidden = false; toast('The video didn\'t load. Check your internet and try again.'); });
film.addEventListener('timeupdate', () => { const now = parts.filter(b => +b.dataset.t <= film.currentTime + 0.1).pop(); for (const b of parts) if (b === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
const route = () => { const h = location.hash.slice(1); $('#sheet').open && $('#sheet').close(); if (STEPS.some(s => s[0] === h)) { if (h !== step) show(h); } else { const was = step; show(''); if (h) document.getElementById(h)?.scrollIntoView(); else if (was) scrollTo({ top: 0, behavior: 'instant' }); } };
const go = name => { if (location.hash.slice(1) === name) show(name); else location.hash = name; };

function drawChecks() {
  const el = $('#checks'); if (!el) return;
  const checks = formatChecks(cv, pages, unsupported(cvText(cv) + cv.me.location + cv.me.links)), bad = checks.filter(c => !c.ok), good = checks.filter(c => c.ok), li = c => `<li>${mark(c.ok)}<span>${esc(c.text)}</span>${!c.ok && c.step ? `<button class="txt" data-go="${c.step}" aria-label="Fix: ${esc(c.text)}">Fix</button>` : ''}</li>`;
  const open = $('#d-good')?.open;
  el.innerHTML = `<h3>${bad.length ? `${bad.length} way${bad.length > 1 ? 's' : ''} to make it stronger` : 'Everything looks good'}</h3><div class="meter" role="img" aria-label="${good.length} of ${checks.length} checks done"><i style="width:${good.length / checks.length * 100}%"></i></div>${bad.length ? `<ul class="list">${bad.map(li).join('')}</ul>` : ''}<details id="d-good" ${open ? 'open' : ''}><summary>${good.length} thing${good.length === 1 ? '' : 's'} already done</summary><ul class="list">${good.map(li).join('')}</ul></details>`;
  $('#seen').textContent = pdfText;
  const m = $('#match'); if (!cv.job.ad.trim()) { m.innerHTML = ''; return; }
  const c = compare(cv), mo = $('#d-match')?.open;
  m.innerHTML = `<details id="d-match" ${mo ? 'open' : ''}><summary>You match ${c.matched} of ${c.total} skills in the job advert</summary><ul class="list">${c.reqs.map(r => `<li>${mark(r.state === 'shown')}<span>${esc(r.text)}<small>${[r.nice ? 'Nice to have' : '', { shown: 'On your CV', partly: 'Partly on your CV', missing: 'Not on your CV yet' }[r.state], r.verify ? 'Check that this is true for you' : ''].filter(Boolean).join('. ')}</small></span></li>`).join('')}</ul><p class="help">Only add what's true. <button class="txt" data-go="skills">Change my skills</button></p></details>`;
}
function drawAi() {
  const el = $('#ai'); if (!el) return; const m = ai.MODEL;
  el.innerHTML = bot.gpu === null ? '<p>Checking your device.</p>' : !bot.gpu ? "<p class=\"help\">This device or browser can't run the AI helper. You don't need it: everything else works.</p>"
    : bot.state === 'loading' ? `<div class="meter"><i style="width:${bot.progress * 100}%"></i></div><p role="status">${Math.round(bot.progress * 100)}% ready</p><button class="pill ghost sm" data-act="ai-stop">Cancel</button>`
    : bot.state === 'on' ? `<p>Ready. Nothing changes until you say so.</p><div class="row"><button class="pill solid sm" data-act="ai-points" ${bot.busy ? 'disabled' : ''}>Improve my job points</button><button class="pill ghost sm" data-act="ai-summary" ${bot.busy ? 'disabled' : ''}>Improve my summary</button></div>${bot.busy ? `<p role="status" style="margin-top:14px">${esc(bot.busy)}</p>` : ''}${suggestion('summary')}<p><button class="txt" data-act="ai-remove" ${bot.busy ? 'disabled' : ''}>Delete the AI from this device</button></p>`
    : `<p class="help">The AI runs on your own device, so your CV isn't uploaded. The first time, it downloads about <strong>${m.mb} MB</strong>, so use Wi-Fi, not mobile data.</p>${bot.text ? `<p role="alert">${esc(bot.text)}</p>` : ''}<button class="pill ghost" data-act="ai-on">Turn on the AI helper</button>`;
}
function suggestion(key) {
  const s = bot.sug[key]; if (!s) return '';
  if (s.text) return `<div class="sug"><p><strong>Try this:</strong> ${esc(s.text)}</p><div class="row"><button class="pill solid sm" data-act="use" data-key="${key}">Use this</button><button class="pill ghost sm" data-act="keep" data-key="${key}">Keep mine</button></div></div>`;
  return `<div class="sug"><p style="margin:0">${s.same ? 'Yours is already good.' : s.stuck ? "The AI couldn't make this one better. Try adding a detail, like how many or how often." : `Yours is safer. The AI ${s.refused?.length ? `added something you didn't write (${esc(s.refused.join(', '))})` : 'changed your facts'}, so we threw its version away.`}</p></div>`;
}
function drawPoints() {
  const el = $('#points'); if (!el || bot.state !== 'on') { if (el) el.innerHTML = ''; return; }
  el.innerHTML = `<ul class="list">${cv.work.flatMap((w, i) => bulletsOf(w.bullets).map((b, j) => bot.sug[`${i}:${j}`] ? `<li style="display:block">${esc(b)}${suggestion(`${i}:${j}`)}</li>` : '')).join('')}</ul>`;
}

// ---- Taps ----
const saveFile = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const addSkill = s => { s = s.trim(); if (s && !cv.skills.some(x => same(x, s))) cv.skills.push(s); };
const flip = (list, v) => list.some(x => same(x, v)) ? list.filter(x => !same(x, v)) : [...list, v];
const redrawAi = () => { if (step === 'finish') { drawAi(); drawPoints(); } };
const bulletAt = key => { const [i, j] = key.split(':').map(Number); return { w: cv.work[i], j, text: bulletsOf(cv.work[i]?.bullets || '')[j] }; };
async function think(msg, fn) {
  if (bot.busy) return; bot.busy = msg; redrawAi();
  try { await fn(); } catch (e) { console.error(e); toast('The AI stopped. Please try again.'); if (/lost|device|memory|dispos/i.test(e.message)) { ai.stop(); bot.state = 'off'; bot.text = 'It ran out of memory. Close other tabs and apps, then try again.'; } }
  bot.busy = ''; redrawAi();
}
async function rewrite(key) { const { w, text } = bulletAt(key); if (!text) return; const r = await ai.rewriteBullet(cv, w, text); if (bulletAt(key).text === text) bot.sug[key] = { ...r, from: text }; }
const focusFirst = k => { const e = $(`#panel [data-bind^="${k}.${ui.open[k]}."]`); e?.closest('.card').scrollIntoView({ block: 'start' }); e?.focus({ preventScroll: true }); };
const closeAll = () => { for (const k in ui.open) ui.open[k] = -1; ui.blank = ''; };
// Drops entries nobody filled in
const tidyLists = () => { for (const k of ['work', 'projects', 'edu']) { cv[k].forEach(tidyEntry); cv[k] = cv[k].filter(filled); } };
const tidyEntry = x => { if ('bullets' in x) x.bullets = x.bullets.split('\n').map(s => s.trim()).filter(Boolean).join('\n'); };
let saving = false;
const root = document.documentElement, isLight = () => root.dataset.theme === 'light';
function drawTheme() { const l = isLight(); for (const b of document.querySelectorAll('.mode')) b.setAttribute('aria-label', `Switch to ${l ? 'dark' : 'light'} mode`); $('meta[name=theme-color]').content = l ? '#F3F0FB' : '#07060D'; blob.theme(l); }
let swaps = 0;
const acts = {
  // The new look grows out of the button as one picture, so nothing changes colour before anything else
  theme(d, button) {
    const swap = () => { if (isLight()) delete root.dataset.theme; else root.dataset.theme = 'light'; try { localStorage.setItem('ezpz-theme', isLight() ? 'light' : 'dark'); } catch { /* storage blocked */ } drawTheme(); };
    root.classList.add('swap'); const me = ++swaps, end = () => { if (me === swaps) root.classList.remove('swap'); };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { swap(); setTimeout(end, 50); return; }
    const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(swap);
    vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 600, easing: 'cubic-bezier(.45,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    vt.finished.then(end, end);
  },
  // Plays the video, from a chosen part if one was tapped
  watch(d) { film.controls = true; if (d.t) film.currentTime = +d.t; else if (film.ended) film.currentTime = 0; film.parentNode.scrollIntoView({ block: 'start' }); film.play().catch(() => { $('#play').hidden = false; }); },
  sample() { if (anything() && !cv.example && !confirm('This replaces what you typed with a made-up example. Continue?')) return; cv = { ...sample(), example: true }; bot.sug = {}; ui.words = []; changed(); go('finish'); },
  wipe() { if (!confirm('Delete your CV from this browser? You can\'t undo this.')) return; cv = blank(); bot.sug = {}; ui.words = []; changed(); try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } if (step) go('you'); else show(''); toast('Your details are cleared'); },
  own() { const same = JSON.stringify(cv) === JSON.stringify({ ...sample(), example: true }); if (!same && !confirm('Clear the example and start your own CV?')) return; cv = blank(); bot.sug = {}; ui.words = []; changed(); go('you'); },
  look(d) { cv.opts.look = d.v; changed(); redraw(); },
  colour(d) { cv.opts.colour = d.v; changed(); redraw(); },
  link(d) { cv.me.links = flip(linkList(), d.v).join('\n'); changed(); redraw(); },
  see() { $('#slot2').append($('#pages')); $('#sheet').showModal(); }, unsee() { $('#sheet').close(); },
  want(d) { cv.job.title = d.v; changed(); redraw(); },
  worked(d) { cv.worked = d.v; const k = d.v === 'yes' ? 'work' : 'projects'; tidyLists(); closeAll(); if (!cv[k].length) { cv[k].push(k === 'work' ? newWork() : newProject()); ui.open[k] = 0; } changed(); redraw(); if (ui.open[k] >= 0) focusFirst(k); },
  add(d) { closeAll(); tidyLists(); cv[d.k].push({ work: newWork, edu: newEdu, projects: newProject }[d.k]()); ui.open[d.k] = cv[d.k].length - 1; changed(); redraw(); focusFirst(d.k); },
  edit(d) { ui.blank = ''; ui.open[d.k] = +d.i; redraw(); focusFirst(d.k); },
  close() { closeAll(); tidyLists(); changed(); redraw(); $('#panel h2').focus(); $('#panel').scrollIntoView({ block: 'start' }); },
  del(d) { if (filled(cv[d.k][d.i]) && !confirm('Remove this?')) return; cv[d.k].splice(d.i, 1); closeAll(); bot.sug = {}; changed(); redraw(); },
  duty(d) { const x = cv[d.k][d.i]; x.bullets = flip(x.bullets.split('\n').filter(s => s.trim()), d.v).join('\n'); bot.sug = {}; changed(); redraw(); },
  newduty(d) { const x = cv[d.k][d.i]; tidyEntry(x); ui.blank = `${d.k}.${d.i}`; redraw(); [...document.querySelectorAll('[data-duty]')].at(-1)?.focus(); },
  unduty(d) { const x = cv[d.k][d.i], r = x.bullets ? x.bullets.split('\n') : []; if (+d.j >= r.length) ui.blank = ''; r.splice(d.j, 1); x.bullets = r.join('\n'); bot.sug = {}; changed(); redraw(); },
  course(d) { cv.edu[d.i].course = d.v; changed(); redraw(); },
  skill(d) { cv.skills = flip(cv.skills, d.v); changed(); redraw(); },
  word(d) { if (!ui.words.includes(d.v) && ui.words.length >= 3) return toast('You can pick 3. Tap one to remove it first.'); ui.words = flip(ui.words, d.v); redraw(); },
  write() { if (cv.me.summary.trim() && !confirm('Replace the summary you have now?')) return; cv.me.summary = summarise(cv, ui.words); changed(); redraw(); $('#f-me-summary').scrollIntoView({ block: 'center' }); toast('Done. Please read it and check that it\'s right.'); },
  lang(d) { cv.langs = flip(langList(), d.v).join(', '); changed(); redraw(); },
  cert(d) { cv.certs = flip(certList(), d.v).join('\n'); changed(); redraw(); },
  async 'save-pdf'() { if (saving) return; saving = true; clearTimeout(timer); const ok = await preview(); saving = false; if (ok && pdf) { saveFile(pdf, fileName(cv)); toast('Your CV is downloading'); } else toast("That didn't work. Reload the page and try again."); },
  backup() { saveFile(new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' }), fileName(cv).replace(/\.pdf$/, '-backup.json')); },
  open() { $('#file').click(); },
  async 'ai-on'() {
    bot.state = 'loading'; bot.progress = 0; bot.text = ''; drawAi(); let last = 0;
    try { await ai.load(p => { bot.progress = p; if (Date.now() - last > 300) { last = Date.now(); if (bot.state === 'loading') drawAi(); } }); bot.state = 'on'; toast('The AI helper is ready'); }
    catch (e) { ai.stop(); bot.state = 'off'; if (e.message !== 'Stopped') { console.error(e); bot.text = "It couldn't start. Check your internet and free space, then try again."; } }
    redrawAi();
  },
  'ai-stop'() { ai.stop(); },
  'ai-remove': () => think('Deleting the AI files', async () => { await ai.remove(); ai.stop(); bot.state = 'off'; bot.sug = {}; toast('The AI is deleted from this device'); }),
  'ai-points': () => think('Reading your job points', async () => { const keys = cv.work.flatMap((w, i) => bulletsOf(w.bullets).map((_, j) => `${i}:${j}`)); for (const [n, k] of keys.entries()) { if (bot.sug[k]) continue; bot.busy = `Working on ${n + 1} of ${keys.length}`; redrawAi(); await rewrite(k); } }),
  'ai-summary': () => think('Writing your summary', async () => { bot.sug.summary = await ai.writeSummary(cv); }),
  use(d) {
    const s = bot.sug[d.key]; delete bot.sug[d.key];
    if (d.key === 'summary') cv.me.summary = s.text;
    else { const { w, j, text } = bulletAt(d.key); if (text !== s.from) return redrawAi(); const b = bulletsOf(w.bullets); b[j] = s.text; w.bullets = b.join('\n'); }
    changed(); redrawAi(); toast('Changed');
  },
  keep(d) { delete bot.sug[d.key]; redrawAi(); },
};
document.addEventListener('click', e => {
  if (cv.example && e.target.closest('a[href="#you"]')) { e.preventDefault(); return acts.own(); }
  // On phones the small preview on the last step opens the big one
  if (step === 'finish' && innerWidth <= 860 && e.target.closest('aside .stand')) return acts.see();
  const b = e.target.closest('[data-go],[data-act]'); if (!b || b.disabled) return;
  if (b.dataset.go) go(b.dataset.go); else acts[b.dataset.act](b.dataset, b);
});
$('#sheet').addEventListener('close', () => $('#slot').append($('#pages')));
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.duty) { const [k, i, j] = d.duty.split('.'), r = cv[k][i].bullets ? cv[k][i].bullets.split('\n') : []; if (+j >= r.length) ui.blank = ''; if (t.value.includes('\n')) t.value = t.value.replace(/\s*\n\s*/g, ' '); r[j] = t.value; cv[k][i].bullets = r.join('\n'); fit(); bot.sug = {}; return changed(); }
  if (d.now) {
    const w = cv.work[d.now], was = dutiesFor(w.title); w.now = t.checked;
    // Suggestions already tapped switch between "Served" and "Serve"
    w.bullets = w.bullets.split('\n').map(b => { const m = was.find(x => inTense(x, !w.now) === b); return m ? inTense(m, w.now) : b; }).join('\n');
    changed(); return redraw();
  }
  if (d.study) { cv.edu[d.study].end = t.checked ? 'Present' : ''; changed(); return redraw(); }
  if (d.date) { const p = datePart(get(d.date)), g = t.closest('.two'), m = g.querySelector('[data-part=m]')?.value ?? p[0], y = g.querySelector('[data-part=y]').value; set(d.date, [m, y].filter(Boolean).join(' ')); return changed(); }
  if (!d.bind) return;
  set(d.bind, 'num' in d ? +t.value : t.value); if (d.bind === 'job.ad') { cv.job.hidden = []; cv.job.extra = []; }
  if (/^work\.\d+\.title$/.test(d.bind)) { const i = +d.bind.split('.')[1]; clearTimeout(ideaTimer); ideaTimer = setTimeout(() => { const el = $(`[data-duties="${i}"]`); if (el && !el.contains(document.activeElement)) { el.innerHTML = duties('work', i, dutiesFor(t.value), cv.work[i].now); fit(); } }, 350); }
  changed();
});
let ideaTimer;
// Checks that wait until the person has finished typing. The short wait keeps a tap from missing when the page moves
const later = fn => setTimeout(fn, 250);
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset;
  if (d.duty) return later(() => { t.closest('.duty').querySelector('.tip').textContent = t.value.trim() ? bulletNote(t.value.trim()) : ''; });
  if (d.bind === 'me.email') later(() => t.closest('label').querySelector('.err').textContent = t.value.trim() && !/^\S+@\S+\.\S{2,}$/.test(t.value.trim()) ? 'That doesn\'t look finished. It should look like name@gmail.com' : '');
  if (d.bind === 'me.phone') later(() => t.closest('label').querySelector('.err').textContent = t.value.trim() && (t.value.match(/\d/g) || []).length < 7 ? 'That number looks too short' : '');
  if (t.id !== 'file' || !t.files[0]) return;
  try { const o = JSON.parse(await t.files[0].text()); if (!o?.me || !Array.isArray(o.work)) throw 0; if (anything() && !confirm('Replace what is here with this backup?')) return; cv = restore(o); bot.sug = {}; changed(); show('finish'); toast('Your backup is open'); }
  catch { toast("That file isn't a backup from this site"); }
});
function addValue(f, v) {
  if (f === 'link') { if (!webLink(v)) return false; if (!linkList().some(x => same(x, v))) cv.me.links = [...linkList(), v].join('\n'); }
  else if (f === 'skill') v.split(',').forEach(addSkill); else if (f === 'lang') { if (!langList().some(x => same(x, v))) cv.langs = [...langList(), v].join(', '); } else if (!certList().some(x => same(x, v))) cv.certs = [...certList(), v].join('\n');
  changed(); return true;
}
// Typed something but forgot to tap Add? Keep it.
function flushAdds() { for (const f of document.querySelectorAll('#panel form[data-form]')) { const i = f.querySelector('input'), v = i.value.trim(); i.value = ''; if (v) addValue(f.dataset.form, v); } }
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target.dataset.form, v = e.target.querySelector('input').value.trim(); if (!v) return;
  if (!addValue(f, v)) return toast("That doesn't look like a web address. It should look like mysite.com");
  redraw(); $(`#new-${f}`).focus();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && e.target.matches?.('#panel input[data-bind]')) { e.preventDefault(); const all = [...document.querySelectorAll('#panel [data-bind],#panel select')], next = all[all.indexOf(e.target) + 1]; next ? next.focus() : e.target.blur(); }
  if (e.key === 'Enter' && e.target.dataset?.duty) { e.preventDefault(); const [k, i] = e.target.dataset.duty.split('.'); acts.newduty({ k, i }); }
});
// Cards lean towards the mouse
document.addEventListener('pointermove', e => { const c = e.pointerType === 'mouse' && e.target.closest?.('.tilt'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--x', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(2)); c.style.setProperty('--y', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(2)); }, { passive: true });
document.addEventListener('pointerout', e => { const c = e.target.closest?.('.tilt'); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--x', 0); c.style.setProperty('--y', 0); } });
addEventListener('hashchange', route);
drawTheme();
ai.support().then(s => { bot.gpu = s.ok; redrawAi(); });
route();

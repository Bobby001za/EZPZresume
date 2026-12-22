import { analyseAd, bulletNote, bulletsOf, compare, cvText, formatChecks } from './ats.js';
import { buildDoc, DENSITIES, fileName, unsupported } from './doc.js';
import { blank, newEdu, newProject, newWork, sample } from './sample.js';
import * as ai from './ai.js';

const KEY = 'ezpzresume-v1', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const STEPS = [['job', 'Job ad'], ['details', 'Your details'], ['tailor', 'Tailor'], ['download', 'Download']];

// Copies only known fields, so an old or edited backup file can't break the page
function shape(from, to) {
  if (Array.isArray(to)) return to;
  const out = {};
  for (const k in to) out[k] = to[k] && typeof to[k] === 'object' && !Array.isArray(to[k]) ? shape(from?.[k] || {}, to[k]) : typeof from?.[k] === typeof to[k] && !Array.isArray(to[k]) ? from[k] : to[k];
  return out;
}
function restore(o) {
  const cv = shape(o, blank()), list = (a, make) => Array.isArray(a) ? a.slice(0, 40).map(x => shape(x, make())) : [], strs = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 80) : [];
  cv.work = list(o.work, newWork); cv.edu = list(o.edu, newEdu); cv.projects = list(o.projects, newProject);
  cv.skills = strs(o.skills); cv.job.extra = strs(o.job?.extra); cv.job.hidden = strs(o.job?.hidden);
  if (![1, 2].includes(cv.opts.pages)) cv.opts.pages = 2;
  return cv;
}
let cv = blank(), step = 'job', pdf = null, pages = 0, pdfText = '';
try { const s = localStorage.getItem(KEY); if (s) cv = restore(JSON.parse(s)); } catch { /* storage blocked or damaged: start blank */ }
const bot = { state: 'off', size: 'better', progress: 0, text: '', gpu: null, sug: {}, busy: '' };

let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 4500); }
let saveWarned = false;
function changed() {
  try { localStorage.setItem(KEY, JSON.stringify(cv)); } catch { if (!saveWarned) { saveWarned = true; toast("This browser won't save your work. Use Save a backup before you leave."); } }
  schedule();
}

// ---- Preview: shows the real PDF, not a lookalike ----
let timer, run = 0, libs;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.append(s); });
const load = () => libs ??= (async () => {
  await script('vendor/pdfmake.min.js'); await script('vendor/vfs_fonts.js');
  const js = await import('../vendor/pdf.min.mjs'); js.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  return js;
})().catch(e => { libs = null; throw e; });
function schedule() { clearTimeout(timer); timer = setTimeout(preview, 450); }
async function preview() {
  const me = ++run;
  try {
    const pdfjs = await load(); let doc, blob;
    for (let d = 0; d < DENSITIES.length; d++) {
      blob = await window.pdfMake.createPdf(buildDoc(cv, d)).getBlob();
      if (me !== run) return;
      doc?.destroy(); doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
      if (doc.numPages <= cv.opts.pages) break;
    }
    const canvases = []; let text = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), vp = page.getViewport({ scale: 2 }), c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i} of your CV`);
      await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp }).promise; canvases.push(c);
      for (const it of (await page.getTextContent()).items) text += it.str + (it.hasEOL ? '\n' : '');
      text += '\n';
    }
    if (me !== run) return doc.destroy();
    pdf = blob; pages = doc.numPages; pdfText = text.replace(/\n{2,}/g, '\n').trim(); doc.destroy();
    $('#pages').replaceChildren(...canvases);
    $('#pv-info').textContent = `${pages} page${pages > 1 ? 's' : ''}, ${cv.opts.paper}`;
    if (step === 'download') drawResults();
  } catch (e) { if (me === run) { console.error(e); $('#pv-info').textContent = "Couldn't make the preview. Reload the page to try again."; } }
}

// ---- Panels ----
const ICON = {
  ok: '<svg viewBox="0 0 24 24" role="img" aria-label="Good"><circle cx="12" cy="12" r="11" fill="#0d6699"/><path d="m7 12 4 4 7-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  part: '<svg viewBox="0 0 24 24" role="img" aria-label="Partly"><circle cx="12" cy="12" r="10" fill="none" stroke="#b04400" stroke-width="2.2"/><path d="M12 2a10 10 0 0 0 0 20z" fill="#b04400"/></svg>',
  no: '<svg viewBox="0 0 24 24" role="img" aria-label="To fix"><circle cx="12" cy="12" r="11" fill="#ff7a1a"/><path d="M12 6v7" stroke="#10223a" stroke-width="2.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1.7" fill="#10223a"/></svg>',
};
const get = p => p.split('.').reduce((o, k) => o[k], cv);
const set = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, x) => o[x], cv)[l] = v; };
function field(path, label, o = {}) {
  const id = 'f-' + path.replace(/\./g, '-'), at = `id="${id}" data-bind="${path}" placeholder="${esc(o.ph)}" ${o.ac ? `autocomplete="${o.ac}"` : ''}`;
  return `<label class="${o.full ? 'full' : ''}" for="${id}">${label}${o.hint ? ` <small>${o.hint}</small>` : ''}${o.rows ? `<textarea ${at} rows="${o.rows}">${esc(get(path))}</textarea>` : `<input ${at} type="${o.type || 'text'}" value="${esc(get(path))}">`}</label>`;
}
const nav = () => { const i = STEPS.findIndex(s => s[0] === step), p = STEPS[i - 1], n = STEPS[i + 1]; return `<div class="next">${p ? `<button class="btn ghost" data-go="${p[0]}">Back</button>` : '<span></span>'}${n ? `<button class="btn hot" data-go="${n[0]}">Next: ${n[1]}</button>` : ''}</div>`; };
const top = (key, i, len, name) => `<div class="item-top"><strong>${name} ${i + 1}</strong><span class="icons"><button data-act="up" data-k="${key}" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Move ${name.toLowerCase()} ${i + 1} up">Up</button><button data-act="down" data-k="${key}" data-i="${i}" ${i < len - 1 ? '' : 'disabled'} aria-label="Move ${name.toLowerCase()} ${i + 1} down">Down</button><button data-act="del" data-k="${key}" data-i="${i}" aria-label="Remove ${name.toLowerCase()} ${i + 1}">Remove</button></span></div>`;

const panels = {
  job: () => `<h2 tabindex="-1">Which job is this for?</h2><p>Paste the whole ad. You'll get a list of what it asks for, and you can check your CV against it.</p>
    <div class="grid">${field('job.title', 'Job title', { ph: 'As written in the ad' })}${field('job.company', 'Company')}${field('job.ad', 'Job ad', { rows: 13, full: true, ph: 'Paste the full job ad here' })}</div>
    <div id="found"></div>${nav()}`,
  details: () => `<h2 tabindex="-1">Your details</h2><p>Fill in what you have. Empty sections are left out of the PDF.</p>
    <div class="grid">${field('me.name', 'Full name', { ac: 'name' })}${field('me.headline', 'Headline', { ph: 'The job title you want' })}${field('me.email', 'Email', { type: 'email', ac: 'email' })}${field('me.phone', 'Phone', { type: 'tel', ac: 'tel' })}${field('me.location', 'Town or city', { hint: '(no full address needed)' })}${field('me.links', 'Links', { ph: 'LinkedIn or portfolio' })}
    ${field('me.summary', 'Summary', { rows: 4, full: true, hint: '2 or 3 sentences on who you are and what you bring' })}</div>
    <fieldset><legend>Skills</legend><ul class="chips">${cv.skills.map((s, i) => `<li class="chip"><span>${esc(s)}</span><button data-act="unskill" data-i="${i}" aria-label="Remove ${esc(s)}">✕</button></li>`).join('')}</ul>
      <form data-form="skill" class="row"><label for="new-skill" style="flex:1">Add skills <small>separate with commas</small><input id="new-skill" autocomplete="off"></label><button class="btn sm" style="align-self:end">Add</button></form></fieldset>
    <fieldset><legend>Work experience</legend><p class="hint">Newest first. Volunteering counts too.</p>${cv.work.map((w, i) => `<div class="item">${top('work', i, cv.work.length, 'Job')}<div class="grid">${field(`work.${i}.title`, 'Job title')}${field(`work.${i}.org`, 'Employer')}${field(`work.${i}.place`, 'Place')}<label class="tick"><input type="checkbox" data-bind="work.${i}.now" data-redraw ${w.now ? 'checked' : ''}>I work here now</label>${field(`work.${i}.start`, 'Start', { ph: 'Mar 2022' })}${w.now ? '' : field(`work.${i}.end`, 'End', { ph: 'Aug 2024' })}${field(`work.${i}.bullets`, 'What you did', { rows: 5, full: true, hint: 'one point per line, with numbers where you can', ph: 'Trained 4 new starters on the till' })}</div></div>`).join('')}<button class="btn sm ghost" data-act="add" data-k="work">Add a job</button></fieldset>
    <fieldset><legend>Education</legend>${cv.edu.map((e, i) => `<div class="item">${top('edu', i, cv.edu.length, 'Course')}<div class="grid">${field(`edu.${i}.course`, 'Course or qualification')}${field(`edu.${i}.school`, 'School, college or university')}${field(`edu.${i}.start`, 'Start', { ph: '2019' })}${field(`edu.${i}.end`, 'End', { ph: '2021' })}${field(`edu.${i}.notes`, 'Grade or details', { full: true })}</div></div>`).join('')}<button class="btn sm ghost" data-act="add" data-k="edu">Add a course</button></fieldset>
    <fieldset><legend>Projects</legend><p class="hint">Useful if you have little work history, or for creative and tech jobs.</p>${cv.projects.map((p, i) => `<div class="item">${top('projects', i, cv.projects.length, 'Project')}<div class="grid">${field(`projects.${i}.name`, 'Project name')}${field(`projects.${i}.link`, 'Link')}${field(`projects.${i}.bullets`, 'What you did', { rows: 3, full: true, hint: 'one point per line' })}</div></div>`).join('')}<button class="btn sm ghost" data-act="add" data-k="projects">Add a project</button></fieldset>
    <fieldset><legend>Anything else</legend><div class="grid">${field('certs', 'Certificates and licences', { rows: 3, full: true, hint: 'one per line' })}${field('langs', 'Languages', { full: true, ph: 'English (native), Polish (fluent)' })}</div></fieldset>${nav()}`,
  tailor: () => `<h2 tabindex="-1">Tailor it to the job</h2><div id="match"></div><div id="ai"></div><div id="points"></div>${nav()}`,
  download: () => `<h2 tabindex="-1">Check and download</h2>
    <div class="grid"><label for="f-pages">Length<select id="f-pages" data-bind="opts.pages" data-num><option value="1">1 page</option><option value="2">Up to 2 pages</option></select></label><label for="f-paper">Paper<select id="f-paper" data-bind="opts.paper"><option value="A4">A4</option><option value="Letter">US Letter</option></select></label></div>
    <button class="btn hot" data-act="save-pdf">Download PDF</button><div id="results"></div>
    <fieldset><legend>Keep a copy</legend><p>Save a backup to edit this CV later or on another device. The file holds your personal details, so keep it private.</p><div class="row"><button class="btn sm ghost" data-act="backup">Save a backup</button><button class="btn sm ghost" data-act="open">Open a backup</button><input type="file" id="file" accept=".json,application/json" hidden></div></fieldset>${nav()}`,
};
function drawSteps() { $('#steps').innerHTML = STEPS.map(([k, n]) => `<li><button data-go="${k}" ${k === step ? 'aria-current="step"' : ''}>${n}</button></li>`).join(''); }
function draw(focus) {
  drawSteps(); $('#panel').innerHTML = panels[step]();
  if (step === 'job') drawFound();
  if (step === 'tailor') { drawMatch(); drawAi(); drawPoints(); }
  if (step === 'download') { $('#f-pages').value = cv.opts.pages; $('#f-paper').value = cv.opts.paper; drawResults(); }
  if (focus) { $('#builder').scrollIntoView(); $('#panel h2').focus({ preventScroll: true }); }
}
function drawFound() {
  if (!cv.job.ad.trim()) { $('#found').innerHTML = ''; return; }
  const { reqs, keywords } = analyseAd(cv.job);
  $('#found').innerHTML = `<h3>Found ${reqs.length} requirement${reqs.length === 1 ? '' : 's'} and ${keywords.length} keyword${keywords.length === 1 ? '' : 's'}</h3>` + (keywords.length ? `<ul class="chips">${keywords.map(k => `<li class="chip done"><span>${esc(k.name)}${k.nice ? ' (nice to have)' : ''}</span></li>`).join('')}</ul>` : '<p>Paste more of the ad, especially the part about skills and experience.</p>');
}
function drawMatch() {
  if (!cv.job.ad.trim()) { $('#match').innerHTML = '<p>Add a job ad first and this page will compare it with your CV.</p><button class="btn sm" data-go="job">Add the job ad</button>'; return; }
  const c = compare(cv), miss = c.keys.filter(k => !k.here), here = c.keys.filter(k => k.here), n = { shown: 0, partly: 1, missing: 2 };
  $('#match').innerHTML = `<div class="meter"><span class="big">${c.matched} of ${c.total}</span><div class="bar"><i style="width:${c.total ? c.matched / c.total * 100 : 0}%"></i></div><span></span><span>keywords from the ad are in your CV</span></div>
    ${miss.length ? `<h3>Not in your CV yet</h3><p>Add only what's true. You may be asked about it at interview.</p><ul class="chips">${miss.map(k => `<li class="chip"><span>${esc(k.name)}${k.nice ? ' (nice to have)' : ''}</span><button data-act="hide" data-name="${esc(k.name)}" aria-label="Ignore ${esc(k.name)}">Ignore</button><button class="add" data-act="have" data-name="${esc(k.name)}" aria-label="I have ${esc(k.name)}, add it to my skills">I have this</button></li>`).join('')}</ul>` : c.total ? '<h3>Every keyword is covered</h3>' : ''}
    ${here.length ? `<h3>Already there</h3><ul class="chips">${here.map(k => `<li class="chip done"><span>${esc(k.name)}</span></li>`).join('')}</ul>` : ''}
    ${here.some(k => k.otherWord) ? `<p class="hint">You word these differently from the ad: ${here.filter(k => k.otherWord).map(k => esc(k.name)).join(', ')}. Using the ad's exact words is safer.</p>` : ''}
    <form data-form="keyword" class="row" style="margin-bottom:22px"><label for="new-key" style="flex:1">Did it miss one?<input id="new-key" placeholder="A skill or tool from the ad" autocomplete="off"></label><button class="btn sm ghost" style="align-self:end">Add keyword</button></form>
    ${c.reqs.length ? `<h3>What the ad asks for</h3><ul class="list">${[...c.reqs].sort((a, b) => a.nice - b.nice || n[b.state] - n[a.state]).map(r => `<li>${ICON[{ shown: 'ok', partly: 'part', missing: 'no' }[r.state]]}<span>${esc(r.text)}<small>${[r.nice ? 'Nice to have' : '', { shown: 'Your CV mentions this', partly: 'Your CV covers part of this', missing: 'Not shown in your CV' }[r.state], r.missing.length ? 'Missing: ' + r.missing.map(esc).join(', ') : '', r.verify ? 'Check this one yourself' : ''].filter(Boolean).join('. ')}</small></span></li>`).join('')}</ul>` : ''}`;
}
function drawAi() {
  const el = $('#ai'); if (!el) return;
  const m = ai.MODELS[bot.size];
  const body = bot.gpu === null ? '<p>Checking whether this device can run it.</p>' : !bot.gpu ? "<p>This browser or device can't run the AI helper. Try an up-to-date Chrome, Edge or Safari on a computer. Everything else here works without it.</p>"
    : bot.state === 'loading' ? `<div class="bar"><i style="width:${bot.progress * 100}%"></i></div><p role="status">${Math.round(bot.progress * 100)}% ready. You can keep editing while it sets up.</p><button class="btn sm ghost" data-act="ai-stop">Cancel</button>`
    : bot.state === 'on' ? `<p>Ready. Every suggestion waits for your OK, so nothing changes by itself.</p><div class="row">${[['points', 'Improve my bullet points'], ['summary', 'Write my summary'], ['keywords', 'Look for more keywords']].map(([k, t]) => `<button class="btn sm ${k === 'points' ? 'hot' : 'ghost'}" data-act="ai-${k}" ${bot.busy ? 'disabled' : ''}>${t}</button>`).join('')}</div>${bot.busy ? `<p role="status" style="margin-top:12px">${esc(bot.busy)}</p>` : ''}${suggestion('summary')}<p style="margin:14px 0 0"><button class="x" style="color:#fff;text-align:left" data-act="ai-remove" ${bot.busy ? 'disabled' : ''}>Remove the AI from this device</button></p>`
    : `<p>It rewords your bullet points and drafts your summary on your own device, so your CV isn't uploaded. The first time, it downloads about ${m.mb} MB. Use Wi-Fi.</p>${bot.text ? `<p role="alert">${esc(bot.text)}</p>` : ''}<label for="ai-size">Version<select id="ai-size">${Object.entries(ai.MODELS).map(([k, x]) => `<option value="${k}" ${k === bot.size ? 'selected' : ''}>${x.label} (${x.mb} MB)</option>`).join('')}</select></label><button class="btn hot" data-act="ai-on">Turn on AI help</button>`;
  el.innerHTML = `<div class="ai"><h3>AI writing help (optional)</h3>${body}</div>`;
}
function suggestion(key) {
  const s = bot.sug[key]; if (!s) return '';
  if (s.text) return `<div class="sug" style="color:var(--ink)"><p style="color:inherit"><strong>Suggestion:</strong> ${esc(s.text)}</p><div class="row"><button class="btn sm" data-act="use" data-key="${key}">Use this</button><button class="btn sm ghost" data-act="keep" data-key="${key}">Keep mine</button></div></div>`;
  return `<div class="sug" style="color:var(--ink)"><p style="color:inherit;margin:0">${s.same ? 'The AI had no better version of this one.' : `No suggestion. The AI ${s.refused?.length ? `added something you didn't write (${esc(s.refused.join(', '))})` : "didn't keep to your facts"}, so its version was thrown away.`}</p></div>`;
}
function drawPoints() {
  const el = $('#points'); if (!el) return;
  const rows = cv.work.flatMap((w, i) => bulletsOf(w.bullets).map((b, j) => ({ w, b, key: `${i}:${j}` })));
  el.innerHTML = rows.length ? `<h3>Your bullet points</h3><ul class="list">${rows.map(r => { const note = bulletNote(r.b); return `<li>${ICON[note ? 'no' : 'ok']}<div>${esc(r.b)}<small>${esc([r.w.title, r.w.org].filter(Boolean).join(', '))}</small>${note ? `<span class="warn">${esc(note)}</span>` : ''}${suggestion(r.key)}${bot.state === 'on' && !bot.sug[r.key] ? `<div><button class="x" style="padding:0;text-decoration:underline" data-act="ai-one" data-key="${r.key}" ${bot.busy ? 'disabled' : ''}>Suggest a rewrite</button></div>` : ''}</div></li>`; }).join('')}</ul>` : '';
}
function drawResults() {
  const el = $('#results'); if (!el) return;
  const all = cvText(cv) + [cv.me.location, cv.me.links].join(''), checks = formatChecks(cv, pages, unsupported(all)), bad = checks.filter(c => !c.ok), open = $('#seen')?.open;
  el.innerHTML = `<h3 style="margin-top:26px">${bad.length ? `${bad.length} thing${bad.length > 1 ? 's' : ''} to look at` : 'All checks passed'}</h3><ul class="list">${[...bad, ...checks.filter(c => c.ok)].map(c => `<li>${ICON[c.ok ? 'ok' : 'no']}<span>${esc(c.text)}${!c.ok && c.step ? ` <button class="x" style="text-decoration:underline" data-go="${c.step}">Fix</button>` : ''}</span></li>`).join('')}</ul>
    <details id="seen" ${open ? 'open' : ''}><summary>See the text that software reads from your PDF</summary><pre>${esc(pdfText)}</pre></details>`;
}

// ---- Actions ----
const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const addSkill = s => { s = s.trim(); if (s && !cv.skills.some(x => x.toLowerCase() === s.toLowerCase())) cv.skills.push(s); };
const hasWork = () => !!(cv.me.name || cv.me.email || cv.job.ad || cv.skills.length || cv.work.some(w => w.title || w.bullets));
const redrawAi = () => { if (step === 'tailor') { drawAi(); drawPoints(); } };
const bulletAt = key => { const [i, j] = key.split(':').map(Number); return { w: cv.work[i], j, text: bulletsOf(cv.work[i]?.bullets || '')[j] }; };
async function think(msg, fn) {
  if (bot.busy) return; bot.busy = msg; redrawAi();
  try { await fn(); } catch (e) { console.error(e); toast('The AI stopped: ' + e.message); if (/lost|device|memory|dispos/i.test(e.message)) { ai.stop(); bot.state = 'off'; bot.text = 'It ran out of memory. Try the lighter version.'; } }
  bot.busy = ''; redrawAi();
}
async function rewrite(key) { const { w, text } = bulletAt(key); if (!text) return; const r = await ai.rewriteBullet(cv, w, text); if (bulletAt(key).text === text) bot.sug[key] = { ...r, from: text }; }
const acts = {
  start() {},
  sample() { if (hasWork() && !confirm('Replace what you have entered with a made-up example?')) return; cv = sample(); bot.sug = {}; step = 'tailor'; changed(); draw(true); toast('This is a made-up person. Use Clear my details to start your own.'); },
  wipe() { if (!confirm('Delete your CV from this browser? This cannot be undone unless you saved a backup.')) return; cv = blank(); bot.sug = {}; step = 'job'; changed(); localStorage.removeItem(KEY); draw(true); toast('Your details are cleared.'); },
  add(d) { cv[d.k].push({ work: newWork, edu: newEdu, projects: newProject }[d.k]()); bot.sug = {}; changed(); draw(); $(`[data-bind^="${d.k}.${cv[d.k].length - 1}."]`)?.focus(); },
  del(d) { const x = cv[d.k][d.i]; if (Object.values(x).some(v => v && v !== true) && !confirm('Remove this entry?')) return; cv[d.k].splice(d.i, 1); bot.sug = {}; changed(); draw(); },
  up(d) { const a = cv[d.k], i = +d.i; [a[i - 1], a[i]] = [a[i], a[i - 1]]; bot.sug = {}; changed(); draw(); },
  down(d) { const a = cv[d.k], i = +d.i; [a[i + 1], a[i]] = [a[i], a[i + 1]]; bot.sug = {}; changed(); draw(); },
  unskill(d) { cv.skills.splice(d.i, 1); changed(); draw(); $('#new-skill').focus(); },
  have(d) { addSkill(d.name[0].toUpperCase() + d.name.slice(1)); changed(); drawMatch(); toast(`${d.name} added to your skills.`); },
  hide(d) { cv.job.extra = cv.job.extra.filter(x => x.toLowerCase() !== d.name.toLowerCase()); cv.job.hidden.push(d.name); changed(); drawMatch(); },
  async 'save-pdf'() { clearTimeout(timer); await preview(); if (pdf) { save(pdf, fileName(cv)); toast('Your PDF is downloading.'); } else toast("The PDF couldn't be made. Reload the page and try again."); },
  backup() { save(new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' }), fileName(cv).replace(/\.pdf$/, '-backup.json')); },
  open() { $('#file').click(); },
  async 'ai-on'() {
    bot.state = 'loading'; bot.progress = 0; bot.text = ''; drawAi(); let last = 0;
    try { await ai.load(bot.size, p => { bot.progress = p; if (Date.now() - last > 300) { last = Date.now(); if (step === 'tailor') drawAi(); } }); bot.state = 'on'; toast('AI help is ready.'); }
    catch (e) { ai.stop(); bot.state = 'off'; if (e.message !== 'Stopped') { console.error(e); bot.text = "It couldn't start. Check your connection and free disk space, or try the lighter version."; } }
    redrawAi();
  },
  'ai-stop'() { ai.stop(); },
  'ai-remove': () => think('Removing the AI files', async () => { await ai.remove(bot.size); ai.stop(); bot.state = 'off'; bot.sug = {}; toast('The AI files are deleted from this device.'); }),
  'ai-one': d => think('Rewriting', () => rewrite(d.key)),
  'ai-points': () => think('Rewriting your bullet points', async () => {
    const keys = cv.work.flatMap((w, i) => bulletsOf(w.bullets).map((_, j) => `${i}:${j}`));
    for (const [n, k] of keys.entries()) { if (bot.sug[k]) continue; bot.busy = `Working on ${n + 1} of ${keys.length}`; redrawAi(); await rewrite(k); }
  }),
  'ai-summary': () => think('Writing your summary', async () => { bot.sug.summary = await ai.writeSummary(cv); }),
  'ai-keywords': () => think('Reading the ad', async () => { const k = cv.job.ad.trim() ? await ai.moreKeywords(cv) : []; cv.job.extra.push(...k); if (k.length) changed(); if (step === 'tailor') drawMatch(); toast(k.length ? `Added: ${k.join(', ')}` : 'No more keywords found.'); }),
  use(d) {
    const s = bot.sug[d.key]; delete bot.sug[d.key];
    if (d.key === 'summary') cv.me.summary = s.text;
    else { const { w, j, text } = bulletAt(d.key); if (text !== s.from) { toast('That line has changed, so ask for a new suggestion.'); return redrawAi(); } const b = bulletsOf(w.bullets); b[j] = s.text; w.bullets = b.join('\n'); }
    changed(); drawMatch(); redrawAi();
  },
  keep(d) { delete bot.sug[d.key]; redrawAi(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-act]'); if (!b || b.disabled) return;
  if (b.dataset.go) { step = b.dataset.go; draw(true); } else acts[b.dataset.act](b.dataset);
});
let adTimer;
document.addEventListener('input', e => {
  const t = e.target, p = t.dataset.bind;
  if (t.id === 'ai-size') { bot.size = t.value; return drawAi(); }
  if (!p) return;
  set(p, t.type === 'checkbox' ? t.checked : 'num' in t.dataset ? +t.value : t.value);
  if (p === 'job.ad') { cv.job.hidden = []; cv.job.extra = []; }
  if (p.endsWith('.bullets')) bot.sug = {};
  changed();
  if ('redraw' in t.dataset) { draw(); $(`[data-bind="${p}"]`).focus(); }
  if (step === 'job') { clearTimeout(adTimer); adTimer = setTimeout(() => step === 'job' && drawFound(), 300); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const i = e.target.querySelector('input'), v = i.value.trim(); if (!v) return;
  if (e.target.dataset.form === 'skill') { v.split(/[,\n]/).forEach(addSkill); changed(); draw(); $('#new-skill').focus(); }
  else { cv.job.hidden = cv.job.hidden.filter(x => x.toLowerCase() !== v.toLowerCase()); if (!cv.job.extra.includes(v)) cv.job.extra.push(v); changed(); drawMatch(); $('#new-key').focus(); }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  try { const o = JSON.parse(await e.target.files[0].text()); if (!o?.me || !Array.isArray(o.work)) throw 0; if (hasWork() && !confirm('Replace what is here with this backup?')) return; cv = restore(o); bot.sug = {}; changed(); draw(true); toast('Backup opened.'); }
  catch { toast("That file isn't a backup from this site."); }
});
ai.support().then(s => { bot.gpu = s.ok; redrawAi(); });
draw(); schedule();

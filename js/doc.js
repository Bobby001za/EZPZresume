// Turns the CV into a pdfmake document: one column, real text, standard headings, in one reading order.
// The designs only add colour, lines and spacing around that text, so CV-reading software sees the same words in every look.
import { bulletsOf, compare, tidy } from './ats.js';
import { when } from './dates.js';
export { when };

// From roomy to tight. The page picks the roomiest one that fits, so short CVs still fill the page.
export const DENSITIES = [
  { size: 12, line: 1.36, margin: 54, gap: 19 },
  { size: 11.25, line: 1.28, margin: 52, gap: 15 },
  { size: 10.5, line: 1.22, margin: 50, gap: 11 },
  { size: 10, line: 1.15, margin: 44, gap: 9 },
  { size: 9.5, line: 1.1, margin: 38, gap: 7 },
];
export const LOOKS = { bold: 'Bold', modern: 'Modern', elegant: 'Elegant', simple: 'Simple' };
// All dark enough for white text on top and for headings on white paper
export const COLOURS = { indigo: '#4B2BB5', navy: '#1B3A6B', teal: '#0B6B70', berry: '#A3195B', forest: '#1F6B3A', charcoal: '#2B2B33' };

// Roboto, the PDF font, covers Latin, Greek, Cyrillic and Vietnamese.
const CAN_PRINT = /[\u0020-\u024f\u0300-\u0304\u0306-\u030c\u0323\u0370-\u03ff\u0400-\u052f\u1e00-\u1fff\u2010-\u2027\u2030\u2032\u2033\u2039\u203a\u20a0-\u20bf\u2116\u2122\n]/u;
export const unsupported = s => [...new Set([...tidy(s)].filter(c => !CAN_PRINT.test(c)))];
const clean = s => [...tidy(s)].filter(c => CAN_PRINT.test(c)).join('').replace(/ {2,}/g, ' ').trim();

// Newest first, whatever order they were typed in. Undated entries stay on top while being filled in.
const newest = list => { const k = x => x.now || x.end === 'Present' ? 1e9 : when(x.end) || when(x.start) || 1e9 + 1; return [...list].sort((a, b) => k(b) - k(a) || when(b.start) - when(a.start)); };

export function orderedSkills(cv) {
  // Skills the ad asks for go first
  if (!cv.job.ad.trim()) return cv.skills;
  const keys = compare(cv).keys;
  const rank = s => { const i = keys.findIndex(k => k.forms.some(f => f.toLowerCase() === s.toLowerCase())); return i < 0 ? 999 : i; };
  return cv.skills.map((s, i) => [rank(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}

// ---- Working links. The words stay visible, so nothing is lost when software reads the page or someone prints it ----
export const phoneLink = s => { const d = s.replace(/\(0\)/g, '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, ''); return d.replace('+', '').length >= 7 ? 'tel:' + d : ''; };
export const mailLink = s => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(s) ? 'mailto:' + s : '';
export const webLink = s => { const t = s.trim(); if (/\s/.test(t) || !/^(https?:\/\/)?([\p{L}\p{N}-]+\.)+\p{L}{2,}([/?#:]\S*)?$/iu.test(t)) return ''; try { return new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t).href; } catch { return ''; } };
// Finds web addresses and emails inside a sentence
function linked(text, style) {
  const out = []; let at = 0;
  for (const m of text.matchAll(/(?:https?:\/\/|www\.)[^\s,;<>()]+|[^\s@,;<>()]+@[^\s@,;<>()]+\.[a-z]{2,}/gi)) {
    const raw = m[0].replace(/[.!?:]+$/, ''), link = raw.includes('@') && !/^http/i.test(raw) ? mailLink(raw) : webLink(raw);
    if (!link) continue;
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: raw, link, ...style }); at = m.index + raw.length;
  }
  if (!out.length) return text;
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

export function buildDoc(cv, density = 2) {
  const d = DENSITIES[density], { me, opts } = cv, content = [], look = LOOKS[opts.look] ? opts.look : 'bold', ink = COLOURS[opts.colour] || COLOURS.indigo;
  const c = clean, join = (a, sep) => a.map(c).filter(Boolean).join(sep), plain = look === 'simple';
  const W = (opts.paper === 'Letter' ? 612 : 595.28), wide = W - d.margin * 2, top = d.margin * 0.85, url = { color: ink, decoration: 'underline', decorationColor: ink };
  const centre = look === 'elegant' ? { alignment: 'center' } : {};
  const line = (w, h, colour, m) => ({ canvas: [{ type: 'rect', x: 0, y: 0, w, h, color: colour }], margin: m });
  const head = t => {
    const s = { text: look === 'modern' ? t.toUpperCase() : t, fontSize: d.size + (look === 'modern' ? 0.5 : 2), bold: true, color: ink, headlineLevel: 1, margin: [0, d.gap, 0, plain ? 3 : 2], ...centre };
    if (look === 'modern') s.characterSpacing = 0.6;
    content.push(s);
    if (look === 'bold') content.push(line(wide, 1.2, ink + '', [0, 0, 0, 5]));
    if (look === 'modern') content.push(line(26, 2.4, ink, [0, 0, 0, 5]));
    if (look === 'elegant') content.push(line(wide, 0.6, '#b9b9c2', [0, 0, 0, 5]));
  };
  const points = t => { const b = bulletsOf(t).map(c).filter(Boolean); if (b.length) content.push({ ul: b.map(x => ({ text: linked(x, url), margin: [0, 0, 0, 1.5] })), markerColor: ink, margin: [2, 1, 0, 0] }); };
  const span = (a, b, now) => join([a, now ? 'Present' : b], ' - ');
  const entry = (title, sub, dates, first) => content.push({ text: [{ text: title, bold: true, fontSize: d.size + (plain ? 0 : 0.5) }, ...(dates ? [{ text: '  |  ', color: '#6b6b76' }, { text: dates, color: plain ? '#1b1b1f' : ink }] : [])], margin: [0, first ? 0 : d.gap * 0.6, 0, 0], headlineLevel: 2 },
    ...(sub ? [{ text: linked(sub, url), headlineLevel: 2, ...(plain ? {} : { color: '#4a4a55' }) }] : []));

  // Name and contact details. They're part of the page itself, not a PDF header, which some software skips.
  const on = look === 'bold' ? '#ffffff' : ink, small = { color: look === 'bold' ? '#ffffff' : '#1b1b1f' };
  const hit = look === 'bold' ? { color: '#ffffff', decoration: 'underline', decorationColor: '#ffffff' } : url;
  const contact = [[me.location, ''], [me.phone, phoneLink(c(me.phone))], [me.email, mailLink(c(me.email))], ...bulletsOf(me.links).map(l => [l.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), webLink(c(l))])].map(([t, link]) => [c(t), link]).filter(x => x[0]);
  const firstWeb = contact.findIndex(x => /^http/.test(x[1]));
  const headline = c(me.headline) || c(cv.job.title);
  const intro = [{ text: c(me.name) || 'Your name', fontSize: d.size * (plain ? 2 : 2.8), bold: true, color: on, lineHeight: 1.05, ...centre }];
  if (headline) intro.push({ text: headline, fontSize: d.size + (plain ? 1.5 : 3), margin: [0, 2, 0, 0], ...small, ...centre });
  if (contact.length) intro.push({ text: contact.flatMap(([text, link], i) => [...(i ? [{ text: i === firstWeb ? '\n' : '  |  ' }] : []), link ? { text, link, ...hit } : { text }]), margin: [0, plain ? 3 : 7, 0, 0], ...small, ...centre });
  if (look === 'bold') content.push({ table: { widths: ['*'], body: [[{ stack: intro, fillColor: ink, border: [false, false, false, false], margin: [d.margin, top * 0.8, d.margin, top * 0.7] }]] }, layout: { defaultBorder: false, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 }, margin: [-d.margin, -top, -d.margin, d.gap * 0.4] });
  else content.push(...intro);
  if (look === 'elegant') content.push(line(wide, 1.6, ink, [0, 9, 0, 0]));

  if (c(me.summary)) { head('Professional Summary'); content.push({ text: linked(c(me.summary.replace(/\s+/g, ' ')), url), ...centre }); }
  const skills = orderedSkills(cv).map(c).filter(Boolean);
  if (skills.length) { head('Skills'); content.push({ text: skills.join(', '), ...centre }); }
  const work = newest(cv.work.filter(w => c(w.title) || c(w.org)));
  if (work.length) {
    head('Work Experience');
    work.forEach((w, i) => { entry(c(w.title) || c(w.org), c(w.title) ? join([w.org, w.place], ', ') : c(w.place), span(w.start, w.end, w.now), !i); points(w.bullets); });
  }
  const proj = cv.projects.filter(p => c(p.name));
  if (proj.length) { head(work.length ? 'Projects and Volunteering' : 'Experience and Projects'); proj.forEach((p, i) => { entry(c(p.name), c(p.link), '', !i); points(p.bullets); }); }
  const edu = newest(cv.edu.filter(e => c(e.course) || c(e.school)));
  if (edu.length) {
    head('Education');
    edu.forEach((e, i) => { entry(c(e.course) || c(e.school), c(e.course) ? c(e.school) : '', e.end === 'Present' && !c(e.start) ? 'In progress' : span(e.start, e.end), !i); if (c(e.notes)) content.push({ text: c(e.notes) }); });
  }
  if (bulletsOf(cv.certs).length) { head('Certifications'); points(cv.certs); }
  if (c(cv.langs)) { head('Languages'); content.push({ text: c(cv.langs), ...centre }); }

  return {
    pageSize: opts.paper === 'Letter' ? 'LETTER' : 'A4',
    pageMargins: [d.margin, top, d.margin, top],
    info: { title: `${c(me.name) || 'CV'} - CV`, author: c(me.name) },
    ...(look === 'modern' ? { background: (_, size) => ({ canvas: [{ type: 'rect', x: 0, y: 0, w: 13, h: size.height, color: ink }] }) } : {}),
    // Ligatures off: some readers turn "fi" into one odd character and miss the word.
    defaultStyle: { font: 'Roboto', fontSize: d.size, lineHeight: d.line, color: '#1b1b1f', fontFeatures: { liga: false, clig: false, dlig: false } },
    content,
    // Never leave a heading or job title alone at the foot of a page
    pageBreakBefore: (node, q) => {
      if (!node.headlineLevel) return false;
      const rest = (typeof q?.getFollowingNodesOnPage === 'function') ? q.getFollowingNodesOnPage() : q;
      return Array.isArray(rest) && node.pageNumbers?.length === 1 && node.startPosition.top > 200 && !rest.some(n => !n.headlineLevel && (n.text || n.ul));
    },
  };
}
// Tries the roomiest layout that fits one page, then the tightest that keeps to the longest length allowed.
// make(density) returns { pages, ... }
export async function bestFit(make, most) {
  for (let i = 0; i < DENSITIES.length; i++) {
    const r = await make(i); if (!r || r.pages === 1) return r;
    // Far too long for one page: stop trying the roomy sizes
    if (i === 0 && r.pages > 2) i = 1;
    if (i >= 2 && r.pages <= most) { if (i === 2) { const one = await make(3); if (!one || one.pages === 1) return one; } return i === 2 ? make(2) : r; }
    if (i === DENSITIES.length - 1) return r;
  }
}
export const fileName = cv => [cv.me.name || 'My', 'CV', cv.job.company].map(s => clean(s).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')).filter(Boolean).join('-') + '.pdf';

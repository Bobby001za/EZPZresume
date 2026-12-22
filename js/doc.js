// Turns the CV into a pdfmake document: one column, real text, standard headings.
// No tables, icons, photos, headers or footers, because those are what CV-reading software trips on.
import { bulletsOf, compare, tidy } from './ats.js';

export const DENSITIES = [
  { size: 10.5, line: 1.22, margin: 50, gap: 11 },
  { size: 10, line: 1.15, margin: 44, gap: 9 },
  { size: 9.5, line: 1.1, margin: 38, gap: 7 },
];

// Roboto, the PDF font, covers Latin, Greek, Cyrillic and Vietnamese.
const CAN_PRINT = /[\u0020-\u024f\u0300-\u0304\u0306-\u030c\u0323\u0370-\u03ff\u0400-\u052f\u1e00-\u1fff\u2010-\u2027\u2030\u2032\u2033\u2039\u203a\u20a0-\u20bf\u2116\u2122\n]/u;
export const unsupported = s => [...new Set([...tidy(s)].filter(c => !CAN_PRINT.test(c)))];
const clean = s => [...tidy(s)].filter(c => CAN_PRINT.test(c)).join('').replace(/ {2,}/g, ' ').trim();

// "Mar 2022" or "2022" as a month count, or 0
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function when(s) {
  const y = /\d{4}/.exec(s || ''); if (!y) return 0;
  return +y[0] * 12 + Math.max(0, MONTHS.indexOf(s.trim().slice(0, 3).toLowerCase()));
}
// Newest first, whatever order they were typed in. Undated entries stay on top while being filled in.
const newest = list => { const k = x => x.now || x.end === 'Present' ? 1e9 : when(x.end) || when(x.start) || 1e9 + 1; return [...list].sort((a, b) => k(b) - k(a) || when(b.start) - when(a.start)); };

export function orderedSkills(cv) {
  // Skills the ad asks for go first
  if (!cv.job.ad.trim()) return cv.skills;
  const keys = compare(cv).keys;
  const rank = s => { const i = keys.findIndex(k => k.forms.some(f => f.toLowerCase() === s.toLowerCase())); return i < 0 ? 999 : i; };
  return cv.skills.map((s, i) => [rank(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}

export function buildDoc(cv, density = 0) {
  const d = DENSITIES[density], { me, opts } = cv, content = [];
  const c = clean, join = (a, sep) => a.map(c).filter(Boolean).join(sep);
  const head = t => content.push({ text: t, fontSize: d.size + 1.5, bold: true, color: '#10223a', margin: [0, d.gap, 0, 3], headlineLevel: 1 });
  const points = t => { const b = bulletsOf(t).map(c).filter(Boolean); if (b.length) content.push({ ul: b.map(x => ({ text: x, margin: [0, 0, 0, 1.5] })), margin: [2, 1, 0, 0] }); };
  const span = (a, b, now) => join([a, now ? 'Present' : b], ' - ');
  const entry = (title, sub, dates, first) => content.push({ text: [{ text: title, bold: true }, dates ? `  |  ${dates}` : ''], margin: [0, first ? 0 : d.gap * 0.6, 0, 0], headlineLevel: 2 },
    ...(sub ? [{ text: sub, headlineLevel: 2 }] : []));

  content.push({ text: c(me.name) || 'Your name', fontSize: d.size * 2, bold: true, color: '#10223a', lineHeight: 1.05 });
  const headline = c(me.headline) || c(cv.job.title);
  if (headline) content.push({ text: headline, fontSize: d.size + 1.5, margin: [0, 1, 0, 0] });
  const contact = join([me.location, me.phone, me.email, ...bulletsOf(me.links)], '  |  ');
  if (contact) content.push({ text: contact, margin: [0, 3, 0, 0] });

  if (c(me.summary)) { head('Professional Summary'); content.push({ text: c(me.summary.replace(/\s+/g, ' ')) }); }
  const skills = orderedSkills(cv).map(c).filter(Boolean);
  if (skills.length) { head('Skills'); content.push({ text: skills.join(', ') }); }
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
    edu.forEach((e, i) => { entry(c(e.course) || c(e.school), c(e.course) ? c(e.school) : '', span(e.start, e.end), !i); if (c(e.notes)) content.push({ text: c(e.notes) }); });
  }
  if (bulletsOf(cv.certs).length) { head('Certifications'); points(cv.certs); }
  if (c(cv.langs)) { head('Languages'); content.push({ text: c(cv.langs) }); }

  return {
    pageSize: opts.paper === 'Letter' ? 'LETTER' : 'A4',
    pageMargins: [d.margin, d.margin * 0.85, d.margin, d.margin * 0.85],
    info: { title: `${c(me.name) || 'CV'} - CV`, author: c(me.name) },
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
export const fileName = cv => [cv.me.name || 'My', 'CV', cv.job.company].map(s => clean(s).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')).filter(Boolean).join('-') + '.pdf';

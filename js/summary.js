// Writes a plain summary from the person's own answers. No AI, and nothing they didn't enter.
import { when } from './dates.js';
import { SKILLS } from './skills.js';
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
// "Shop Assistant" becomes "shop assistant", but "IT Technician" keeps its capitals
// "Diploma in Marketing" becomes "a diploma in Marketing"
const course = s => /^(certificate|diploma|degree|short course|high school)\b/i.test(s) ? (/^high/i.test(s) ? '' : 'a ') + s[0].toLowerCase() + s.slice(1) : s;
const an = s => (/^[A-Z]{2,}\b/.test(s) ? /^[AEFHILMNORSX]/ : /^(?!uni|use|euro|one)[aeiou]/i).test(s) ? 'an' : 'a';
const lower = s => s.trim().split(/\s+/).map(w => /^[A-Z][a-z'-]+$/.test(w) ? w.toLowerCase() : w).join(' ');
// "Stock control" becomes "stock control", but "Photoshop" and "After Effects" are names and keep their capitals
const skill = s => SKILLS.some(k => /[A-Z]/.test(k.name) && k.forms.some(f => f.toLowerCase() === s.trim().toLowerCase())) ? s.trim() : lower(s);
const same = (a, b) => { const w = s => s.toLowerCase().match(/[a-z]{4,}/g) || []; return w(a).some(x => w(b).includes(x)); };
export function months(work, today = new Date()) {
  const end = today.getFullYear() * 12 + today.getMonth(), seen = new Set();
  for (const w of work) {
    const a = when(w.start), b = w.now ? end : when(w.end);
    if (!a || !b || b < a || b - a > 720) continue;
    for (let m = a; m < b; m++) seen.add(m);
  }
  return seen.size;
}
export function summarise(cv, words = [], today) {
  const jobs = cv.work.filter(w => w.title.trim()).sort((a, b) => (b.now - a.now) || when(b.end) - when(a.end)), job = jobs[0], m = months(jobs, today), out = [];
  const w = words.map((x, i) => i ? x.toLowerCase() : x), adj = w.filter(x => !/ /.test(x)), after = w.filter(x => / /.test(x)).map(x => x.toLowerCase());
  const lead = adj.length ? list(adj) + ' ' : '', cap = s => s[0].toUpperCase() + s.slice(1);
  const edu = cv.edu.find(e => e.course.trim());
  const skills = cv.skills.slice(0, 4).map(skill), years = m >= 12 ? `${Math.floor(m / 12)} year${m >= 24 ? 's' : ''} of work experience` : '';
  // Changing to a different kind of work: open with what they bring, not with the old job title
  if (job && skills.length && cv.job.title.trim() && !same(job.title, cv.job.title)) {
    out.push(cap(`${adj.length ? `${list(adj)}, with` : 'Brings'} skills in ${list(skills)}.`));
    out.push(`${job.now ? 'Currently' : 'Most recently'} ${an(job.title.trim())} ${lower(job.title)}${job.org.trim() ? ` at ${job.org.trim()}` : ''}${years ? `, with ${years}` : ''}.`); skills.length = 0;
  } else if (job) out.push(cap(`${lead}${lower(job.title)}${years ? ` with ${years}` : ' with work experience'}${job.org.trim() ? `, most recently at ${job.org.trim()}` : ''}.`));
  else if (edu) out.push(cap(`${lead}job seeker ${edu.end === 'Present' ? 'currently studying' : 'who has completed'} ${course(edu.course.trim())}${edu.school.trim() ? ` at ${edu.school.trim()}` : ''}.`));
  else out.push(cap(`${lead}job seeker ready to learn and work hard.`));
  if (after.length) out.push(`Known for being ${list(after)}.`);
  if (skills.length) out.push(`Skills include ${list(skills)}.`);
  if (cv.job.title.trim()) out.push(`Looking for a role as ${an(cv.job.title.trim())} ${lower(cv.job.title)}${cv.job.company.trim() ? ` at ${cv.job.company.trim()}` : ''} and keen to do the job well.`);
  return out.join(' ');
}

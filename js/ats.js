// Reads a job ad, compares it with the CV, and runs the format checks.
// No DOM and no network in here, so it can be tested in Node.
import { when } from './dates.js';
import { SKILLS } from './skills.js';

const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
export const tidy = s => (s || '')
  .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '');
export const bulletsOf = s => lines(tidy(s)).map(l => l.replace(/^(?:[\u2022\u25cf\u25aa\u25e6\u00b7*\u2013\u2014-]\s*)+/, '').trim()).filter(Boolean);

const cache = new Map();
function pattern(term, exact) {
  const key = (exact ? '=' : '') + term;
  if (!cache.has(key)) {
    const body = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]+');
    const plural = /[a-z]$/i.test(term) && !/s$/i.test(term) ? 's?' : '';
    cache.set(key, new RegExp(`(?<![A-Za-z0-9+#.])${body}${plural}(?![A-Za-z0-9+#])`, exact ? '' : 'i'));
  }
  return cache.get(key);
}
export const has = (text, term, exact = false) => !!term.trim() && pattern(term, exact).test(tidy(text));

const known = name => SKILLS.find(s => s.name.toLowerCase() === name.toLowerCase());
const formIn = (text, skill) => skill.forms.find(f => has(text, f, skill.exact));

// Section headings in a job ad
const HEAD = [
  ['nice', /nice[- ]to[- ]have|desirable|preferred|bonus points|it.?s a plus|advantageous/i],
  ['need', /requirement|qualification|what (you.?ll|you will|we) (need|bring|look)|(we.?re|we are) looking for|looking for|about you|who you are|must[- ]have|essential|skills|experience|person spec|your profile|you (will )?have/i],
  ['off', /benefit|we offer|what you.?ll get|perks|about (us|the company)|who we are|how to apply|equal opportunit|diversity|salary|package|our values/i],
  ['do', /responsibilit|duties|what you.?ll (do|be doing)|the role|day[- ]to[- ]day|about the job|job description/i],
];
const CUE = /\b(experience (with|in|of|as|using|working)|\d+\+?\s*(?:-\s*\d+\s*)?years?|knowledge of|understanding of|proficien\w+|familiar\w*|ability to|able to|must (have|be|hold)|required|essential|degree|diploma|GCSE|A-levels?|certificat\w+|licen[cs]e|skilled|strong|excellent|proven|track record|confident|comfortable with|fluent|willing\w*)\b/i;
const NICE = /nice[- ]to[- ]have|desirable|preferred|\ba bonus\b|\ba plus\b|advantage/i;
const OFFER = /\b(we offer|pension|holiday|annual leave|discount|salary|per hour|equal opportunit|apply (now|today|by)|click apply|send your cv)\b/i;

// Splits the ad into lines, tags each with its section, and drops perks and company blurb
function adLines(ad) {
  const out = [];
  let mode = '';
  for (const raw of lines(tidy(ad))) {
    const bullet = /^[\u2022\u25cf\u25aa\u25e6\u00b7*\u2013\u2014-]\s*/.test(raw);
    const line = raw.replace(/^[\u2022\u25cf\u25aa\u25e6\u00b7*\u2013\u2014-]+\s*/, '').trim();
    const words = line.split(/\s+/).length;
    const looksHeading = !bullet && (/:$/.test(line) || (words <= 6 && !/[.,;]$/.test(line) && !/\d/.test(line)));
    if (looksHeading) {
      const h = HEAD.find(([, re]) => re.test(line));
      // "Full time, salary negotiable" is a detail, not a heading
      if (h && (h[0] !== 'off' || /:$/.test(line) || (words <= 4 && !line.includes(',')))) { mode = h[0]; continue; }
      if (/:$/.test(line)) { mode = ''; continue; }
    }
    if (mode !== 'off') out.push({ line, mode, words });
  }
  return out;
}
export const jobText = ad => adLines(ad).map(x => x.line).filter(l => !OFFER.test(l) || CUE.test(l)).join('\n');

export function requirements(ad) {
  const out = [], seen = new Set();
  for (const { line, mode, words } of adLines(ad)) {
    const inList = mode === 'need' || mode === 'nice';
    const parts = inList && words <= 40 ? [line] : line.split(/(?<=[.!?;])\s+/);
    for (const p of parts) {
      const text = p.replace(/[.;,]+$/, '').trim(), n = text.split(/\s+/).length;
      if (n > 45 || text.length < 3 || OFFER.test(text)) continue;
      if (!inList && !(CUE.test(text) && n >= 3)) continue;
      const k = text.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ text, nice: mode === 'nice' || NICE.test(text) });
    }
  }
  return out.slice(0, 40);
}

const NOT_TERMS = new Set(('UK US USA EU CV ID AM PM GBP USD OK TBC FAQ PLC LTD LLC INC ASAP NHS FTE PTO WFH EST GMT BST CEO CTO CFO HR IT ' +
  'We You Our Your The This That If As In For And Or Must Have Experience Strong Good Excellent Ability Knowledge Proven Essential Desirable ' +
  'Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December ' +
  'English London Manchester Birmingham Leeds Bristol Glasgow Edinburgh Cardiff Belfast Liverpool England Scotland Wales Ireland Britain Europe').split(' ').map(x => x.toLowerCase()));

export function analyseAd(job) {
  const ad = jobText(job.ad), reqs = requirements(job.ad), reqText = reqs.map(r => r.text).join('\n');
  const hide = new Set((job.hidden || []).map(x => x.toLowerCase()));
  const found = new Map();
  const add = (name, forms, exact, weight, nice) => {
    const k = name.toLowerCase();
    if (!hide.has(k) && !found.has(k)) found.set(k, { name, forms, exact, weight, nice });
  };
  for (const x of job.extra || []) { const s = known(x); add(x, s ? [x, ...s.forms] : [x], false, 3, false); }
  for (const s of SKILLS) {
    const f = formIn(ad, s);
    if (!f) continue;
    const inReq = reqs.filter(r => formIn(r.text, s));
    // Use the ad's own wording: that is the spelling a recruiter will search for.
    const shown = f.toLowerCase() === f && s.name.toLowerCase() !== s.name ? s.name : f;
    add(shown, [f, ...s.forms], s.exact, inReq.length ? 3 : 1, inReq.length > 0 && inReq.every(r => r.nice));
  }
  // Tools and certificates the list above doesn't know: acronyms and mid-sentence proper names
  const company = tidy(job.company).toLowerCase(), title = tidy(job.title).toLowerCase();
  const names = [
    ...reqText.matchAll(/(?<![A-Za-z0-9])[A-Z][A-Z0-9&/+-]{1,7}(?![A-Za-z0-9])/g),
    ...reqText.matchAll(/(?<=[a-z,(/] )[A-Z][A-Za-z0-9.+#]*[A-Za-z0-9+#](?: [A-Z][A-Za-z0-9.+#]*[A-Za-z0-9+#]){0,2}/g),
  ].map(m => m[0].replace(/[-/&]+$/, ''));
  for (const n of names) {
    const l = n.toLowerCase();
    if (n.length < 2 || l.split(' ').every(w => NOT_TERMS.has(w)) || (company && company.includes(l)) || title.includes(l)) continue;
    if ([...found.values()].some(k => k.forms.some(f => has(f, n) || has(n, f)))) continue;
    if (SKILLS.some(s => s.forms.some(f => f.toLowerCase() === l))) continue;
    add(n, [n], false, 2, false);
  }
  const keywords = [...found.values()].sort((a, b) => (a.nice - b.nice) || b.weight - a.weight).slice(0, 40);
  return { reqs, keywords };
}

export function cvText(cv) {
  const { me } = cv, out = [me.name, me.headline, me.summary, ...cv.skills];
  for (const w of cv.work) out.push(w.title, w.org, ...bulletsOf(w.bullets));
  for (const p of cv.projects) out.push(p.name, ...bulletsOf(p.bullets));
  for (const e of cv.edu) out.push(e.course, e.school, e.notes);
  out.push(...bulletsOf(cv.certs), cv.langs);
  return tidy(out.filter(Boolean).join('\n'));
}

const STOP = new Set(('a an and or the of to in on for with at by from as is are be been being will would can could should must have has had your you our we us they their it its this that these those any all other such ' +
  'experience experienced knowledge ability able strong good excellent proven required essential desirable preferred skills skill understanding using use work working plus least minimum ideally similar relevant role within across including well high level years year who what how not etc both more than about also willing willingness confident comfortable familiar familiarity').split(' '));
const stem = w => w.replace(/(ations?|ingly|ings?|ments?|ers?|ies|ed|es|s|e|y)$/, '');
const tokens = s => tidy(s).toLowerCase().match(/[a-z0-9+#]+/g)?.filter(w => w.length > 2 && !STOP.has(w)).map(stem) || [];

export function compare(cv) {
  const { reqs, keywords } = analyseAd(cv.job), text = cvText(cv), bag = new Set(tokens(text));
  const inCv = k => k.forms.some(f => has(text, f, k.exact));
  const keys = keywords.map(k => {
    const here = inCv(k);
    return { ...k, here, otherWord: here && !has(text, k.name, k.exact) };
  });
  const list = reqs.map(r => {
    const ks = keys.filter(k => k.forms.some(f => has(r.text, f, k.exact)));
    const t = tokens(r.text), overlap = t.length ? t.filter(x => bag.has(x)).length / t.length : 0;
    const hit = ks.filter(k => k.here).length;
    let state = 'missing';
    if (ks.length ? hit === ks.length : overlap >= 0.6) state = 'shown';
    else if (hit || overlap >= 0.3) state = 'partly';
    // Years, degrees and licences can't be proved by a word match, so the person checks them.
    const verify = /\b\d+\+?\s*(?:-\s*\d+\s*)?years?\b|degree|diploma|GCSE|A-level|licen[cs]e|right to work|DBS/i.test(r.text);
    return { ...r, state, verify, missing: ks.filter(k => !k.here).map(k => k.name) };
  });
  return { keys, reqs: list, matched: keys.filter(k => k.here).length, total: keys.length };
}

const VERBS = new Set(('achieved acted adapted addressed administered advised analysed analyzed answered applied arranged assembled assessed assisted audited automated balanced booked boosted briefed budgeted built calculated cared carried cashed checked cleaned closed coached collaborated collected communicated completed composed conducted configured converted cooked coordinated created cut dealt decreased delivered demonstrated deployed designed developed devised diagnosed directed distributed documented doubled drafted drove earned edited educated enabled encouraged enforced engineered ensured established evaluated exceeded expanded filed fixed followed forecast founded gained generated greeted grew guided handled headed helped hired hosted identified implemented improved increased influenced initiated inspected installed introduced investigated kept launched led liaised listened loaded logged maintained managed marketed measured mentored met migrated modelled modeled monitored moved negotiated offered opened operated optimised optimized ordered organised organized oversaw packed participated performed persuaded picked planned prepared presented prevented priced prioritised prioritized processed produced programmed promoted proposed provided published raised ran ranked reached received reconciled recorded recruited redesigned reduced refactored repaired replaced replenished reported represented researched resolved responded restocked restructured reviewed revised saved scheduled secured selected served set shaped shipped simplified sold solved sourced staffed started streamlined strengthened studied supervised supplied supported taught tested tracked trained transformed translated treated trimmed tripled troubleshot tutored unloaded updated upgraded used volunteered welcomed won worked wrote took gave brought chose spoke caught held paid put sent swept sorted fed made won hit rose set drew welcomed greeted washed patrolled controlled watched counted captured explained looked responded replied demonstrated captained flew taught sewed grew').split(' '));
const NOW_VERB = /^(greet|take|keep|deal|cook|follow|store|solve|record|capture|book|order|deliver|load|unload|collect|count|use|control|patrol|watch|respond|wash|iron|restock|look|repair|wear|move|build|fix|set|post|reply|track|meet|explain|demonstrate|captain|balance|pack|fill|make|organise|raise|enter|call|cut|drive|ship|speak|sort|achieve|act|administer|advise|analy[sz]e|answer|arrange|assist|audit|build|care|check|clean|coach|collaborate|communicate|conduct|coordinate|create|deliver|design|develop|direct|drive|edit|ensure|evaluate|generate|guide|handle|help|identify|implement|improve|increase|install|lead|liaise|maintain|manage|mentor|monitor|negotiate|operate|organi[sz]e|oversee|pack|pick|plan|prepare|present|process|produce|provide|recruit|reduce|repair|report|research|resolve|review|run|schedule|sell|serve|solve|supervise|support|teach|test|train|translate|troubleshoot|update|welcome|work|write)s?$/;
const WEAK = /^(responsible for|duties included?|worked on|tasked with|in charge of|was |i )/i;
// "Take orders" is present; "Cut hair" and "Set tables" could be either
export const isPresent = b => NOW_VERB.test((b.match(/^[A-Za-z-]+/) || [''])[0].toLowerCase()) && !/^(cut|put|set|read|cast|cost|hit|let|shut|split|spread)\b/i.test(b);
export function bulletNote(b) {
  const first = (b.match(/^[A-Za-z-]+/) || [''])[0].toLowerCase();
  const weak = b.match(WEAK);
  if (weak) return `Starts with "${weak[0].trim()}". Start with what you did instead, like "Managed" or "Built".`;
  if (!VERBS.has(first) && !/ed$/.test(first) && !NOW_VERB.test(first)) return 'Try starting with a doing word, like "Served", "Helped" or "Built".';
  if (b.split(/\s+/).length > 35) return 'Over 35 words. Split it into two points.';
  if (b.split(/\s+/).length < 4) return 'Very short. Add what the result was.';
  return '';
}

const DATE = /^((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? \d{4}|\d{1,2}\/\d{4}|\d{4})$/i;
export function formatChecks(cv, pages, unsupported = []) {
  const { me, job, work, edu, skills, opts } = cv, out = [];
  const check = (ok, good, fix, step) => out.push({ ok: !!ok, text: ok ? good : fix, step });
  check(me.name.trim(), 'Your name is at the top', 'Add your full name', 'you');
  check(/^\S+@\S+\.\S{2,}$/.test(me.email.trim()), 'Your email looks right', 'Add an email address that works', 'you');
  check((me.phone.match(/\d/g) || []).length >= 7, 'Your phone number is there', 'Add your phone number', 'you');
  check(me.location.trim(), 'Your town is there', 'Add your town or city', 'you');
  const title = job.title.trim();
  if (title) check(has([me.headline || title, me.summary, ...work.map(w => w.title)].join('\n'), title), `"${title}" is on your CV`, `Mention "${title}" on your CV`, 'job');
  else check(false, '', 'Say which job you want', 'job');
  const sw = me.summary.trim().split(/\s+/).filter(Boolean).length;
  check(sw >= 20 && sw <= 90, 'Your summary is a good length', !sw ? 'Add a short summary. We can write it for you' : sw < 20 ? 'Your summary is very short. Add a sentence' : 'Your summary is long. Keep it under 90 words', 'about');
  check(skills.length >= 6, `You have ${skills.length} skills`, skills.length ? `Add ${6 - skills.length} more skill${skills.length < 5 ? 's' : ''}` : 'Add at least 6 skills', 'skills');
  const jobs = work.filter(w => w.title || w.org), all = jobs.flatMap(w => bulletsOf(w.bullets));
  if (jobs.length) {
    check(jobs.every(w => w.title.trim() && w.org.trim()), 'Every job has a title and a workplace', 'One of your jobs is missing its title or workplace', 'work');
    const dates = jobs.flatMap(w => [w.start, w.now ? '2024' : w.end]);
    check(dates.every(d => DATE.test(d.trim())), 'Your job dates are filled in', 'Fill in the start and end dates of your jobs', 'work');
    if (jobs.some(w => !w.now && when(w.start) && when(w.end) && when(w.end) < when(w.start) && /[a-z]/i.test(w.start) === /[a-z]/i.test(w.end))) check(false, '', 'One of your jobs ends before it starts. Check the dates', 'work');
    check(jobs.every(w => bulletsOf(w.bullets).length >= 2), 'Each job says what you did', 'Add at least two things you did in each job', 'work');
    const n = all.filter(b => bulletNote(b)).length;
    if (all.length) check(!n, 'Your job points are worded well', `${n} of your job points could be worded better`, 'work');
    if (all.length) check(all.some(b => /\d/.test(b)), 'You used real numbers', 'Add a real number if you can, like how many customers you served a day', 'work');
  } else check(cv.projects.some(p => p.name) || edu.some(e => e.course), 'You have experience or education listed', 'Add a job, an activity or your schooling', 'work');
  if (unsupported.length) check(false, '', `These characters can't be printed and will be left out: ${unsupported.slice(0, 12).join(' ')}`, '');
  if (pages) check(pages <= opts.pages, `It fits on ${pages} page${pages > 1 ? 's' : ''}`, `It's ${pages} pages long. Shorten your oldest jobs`, 'work');
  return out;
}

// Anything in an AI rewrite that the person never wrote: numbers, or skills from the list.
const NUMWORD = /\b(two|three|four|five|six|seven|eight|nine|ten|dozens?|hundreds?|thousands?|millions?|double[ds]?|tripled?|half)\b/gi;
// "Handled complaints" may become "complaint handling": same fact, so these words are fine to add
const PLAIN = new Set(['handling', 'management', 'service', 'support', 'team'].map(stem));
export function invented(rewrite, source) {
  const src = tidy(source).toLowerCase(), bag = new Set(tokens(source)), out = [];
  const nums = s => (s.match(/\d[\d,.]*\d|\d/g) || []).map(x => x.replace(/,/g, ''));
  const have = new Set(nums(src));
  for (const n of nums(tidy(rewrite))) if (!have.has(n)) out.push(n);
  for (const w of tidy(rewrite).match(NUMWORD) || []) if (!src.includes(w.toLowerCase())) out.push(w);
  for (const s of SKILLS) { const f = formIn(rewrite, s); if (f && !formIn(source, s) && !tokens(f).every(t => bag.has(t) || PLAIN.has(t))) out.push(f); }
  return [...new Set(out)];
}

// Words that make a job sound bigger than it was. Fine if the person used them, not if the AI did.
const BIG = /\b(manag\w*|led|leads?|leading|direct(?:s|ed|ing)?|supervis\w*|overs(?:aw|ee\w*)|head(?:ed|s|ing)|coordinat\w*|co-ordinat\w*|spearhead\w*|achiev\w*|train(?:s|ed|ing)?|launch\w*|increas\w*|boost\w*|improv\w*|expert\w*|exceptional\w*|excel(?:led|s|lent)|success\w*|flawless\w*|seamless\w*|efficient\w*|effective\w*|optimi[sz]\w*|streamlin\w*|all|every|entire|sole\w*|senior|certified|qualified|professional\w*)\b/gi;
const HELPED = /\b(help\w*|assist(?!ant)\w*|support\w*)\b/i;
export function inflated(rewrite, source) {
  const src = tidy(source).toLowerCase(), have = new Set((src.match(/[a-z]+/g) || []).map(stem));
  const out = (tidy(rewrite).match(BIG) || []).filter(w => !have.has(stem(w.toLowerCase())) && !src.includes(w.toLowerCase()));
  // "Helped with cooking" must not become "Cooked"
  if (HELPED.test(source) && !HELPED.test(rewrite)) out.push('without saying you helped');
  return [...new Set(out)];
}
// How much of what the person said is still there, from 0 to 1. Everyday words count as the same: "gave people food" and "served customers food".
const SAME = [['people', 'customers', 'guests', 'clients', 'visitors', 'person'], ['gave', 'give', 'served', 'serve'], ['make', 'made', 'create', 'created', 'design', 'designed'], ['kids', 'kid', 'children', 'child'], ['talk', 'talked', 'speak', 'spoke', 'discuss', 'discussed'], ['walk', 'walked', 'patrol', 'patrolled'], ['write', 'writing', 'wrote', 'record', 'recorded'], ['wash', 'washed', 'laundry'], ['phone', 'phones', 'calls', 'call', 'telephone'], ['fix', 'fixed', 'repair', 'repaired'], ['everything', 'site', 'premises'], ['dates', 'expiry']].map(g => new Set(g.map(stem)));
const FILLER = new Set('working worked work was were did doing does things thing stuff see also some what they want there them that this around okay job responsible duties charge lot lots every got get one'.split(' ').map(stem));
export function kept(rewrite, source) {
  const now = new Set(tokens(rewrite)), was = [...new Set(tokens(source))].filter(t => !FILLER.has(t));
  return was.length ? was.filter(t => now.has(t) || SAME.some(g => g.has(t) && [...g].some(x => now.has(x)))).length / was.length : 1;
}

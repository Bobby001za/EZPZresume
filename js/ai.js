// A small free model (Qwen2.5, Apache 2.0) that runs on the visitor's own graphics chip.
// CV text is never sent anywhere: only the model files are downloaded.
import { bulletsOf, cvText, compare, has, invented, jobText, tidy } from './ats.js';

export const MODELS = {
  better: { id: 'Qwen2.5-1.5B-Instruct', mb: 880, label: 'Better writing' },
  light: { id: 'Qwen2.5-0.5B-Instruct', mb: 290, label: 'Lighter, for older machines' },
};
let worker, seq = 0, onProgress = () => {};
const waiting = new Map();
function call(type, data = {}) {
  if (!worker) {
    worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: m }) => {
      if (m.progress !== undefined) return onProgress(m.progress, m.text);
      const w = waiting.get(m.id); waiting.delete(m.id);
      if (w) m.error ? w[1](new Error(m.error)) : w[0](m.result);
    };
    worker.onerror = e => { for (const w of waiting.values()) w[1](new Error(e.message || 'The AI stopped')); waiting.clear(); worker = null; };
  }
  return new Promise((ok, no) => { const id = ++seq; waiting.set(id, [ok, no]); worker.postMessage({ id, type, ...data }); });
}
export async function support() {
  try { const a = await navigator.gpu?.requestAdapter(); return a ? { ok: true, f16: a.features.has('shader-f16') } : { ok: false }; } catch { return { ok: false }; }
}
const full = async size => `${MODELS[size].id}-${(await support()).f16 ? 'q4f16_1' : 'q4f32_1'}-MLC`;
export async function load(size, progress) { onProgress = progress; await call('load', { model: await full(size) }); }
export const remove = async size => call('remove', { model: await full(size) });
export function stop() { worker?.terminate(); worker = null; for (const w of waiting.values()) w[1](new Error('Stopped')); waiting.clear(); }

const ask = (system, user, max, temperature) => call('chat', { max, temperature, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] });
const oneLine = s => tidy(s).trim().split('\n').map(x => x.trim()).filter(Boolean).pop()?.replace(/^(?:[-*\u2022]\s*|(?:rewritten|bullet|answer|output)[^:]{0,20}:\s*)/i, '').replace(/^"|"$/g, '').replace(/\*\*/g, '').replace(/\.$/, '').trim() || '';

// Returns { text } or { refused: [what it made up] } or { same: true }
export async function rewriteBullet(cv, job, bullet) {
  const wording = compare(cv).keys.filter(k => k.here && has(bullet, k.forms.find(f => has(bullet, f)) || '\u0000')).map(k => k.name);
  const system = `You edit one bullet point from a CV. Rewrite it so it:
- starts with a strong action verb in the ${job.now ? 'present' : 'past'} tense, never "Responsible for"
- is one clear sentence of 8 to 25 words
- keeps every fact and number, and adds nothing new: no new numbers, tools, results or claims
- does not use "I" or "my"
Reply with the rewritten bullet only.`;
  const user = `Example
Bullet: Was responsible for the stock room and making sure deliveries were put away
Rewritten: ${job.now ? 'Manage' : 'Managed'} the stock room and ${job.now ? 'put' : 'put'} away deliveries

Job: ${job.title}${wording.length ? `\nKeep these words: ${wording.join(', ')}` : ''}
Bullet: ${bullet}
Rewritten:`;
  let bad = [];
  for (const t of [0.3, 0.7]) {
    const text = oneLine(await ask(system, user, 90, t));
    bad = invented(text, bullet);
    const lost = (bullet.match(/\d+/g) || []).filter(n => !text.includes(n));
    if (text && !bad.length && !lost.length && text.split(/\s+/).length <= 35) return text.toLowerCase() === bullet.toLowerCase() ? { same: true } : { text };
  }
  return { refused: bad };
}
export async function writeSummary(cv) {
  const jobs = cv.work.filter(w => w.title).map(w => `${w.title} at ${w.org}, ${w.start} to ${w.now ? 'now' : w.end}: ${bulletsOf(w.bullets).slice(0, 3).join('; ')}`);
  const facts = [`Target job: ${cv.job.title || cv.me.headline}`, ...jobs, ...cv.edu.filter(e => e.course).map(e => `Education: ${e.course}`), `Skills: ${cv.skills.join(', ')}`, cv.me.summary && `Current summary: ${cv.me.summary}`].filter(Boolean).join('\n');
  const system = `You write the short summary at the top of a CV. Use only the facts given. Write 2 or 3 plain sentences, 35 to 60 words in total. Do not use "I", "my" or the person's name. Do not add numbers, years, tools or achievements that are not in the facts. Reply with the summary only.`;
  let bad = [];
  for (const t of [0.3, 0.7]) {
    const text = tidy(await ask(system, facts, 160, t)).replace(/^(summary|professional summary):\s*/i, '').replace(/\s+/g, ' ').replace(/^"|"$/g, '').trim();
    bad = invented(text, cvText(cv) + '\n' + facts);
    if (text.length > 60 && !bad.length) return { text };
  }
  return { refused: bad };
}
// Only keeps terms that really are in the ad and weren't already found
export async function moreKeywords(cv) {
  const ad = jobText(cv.job.ad), out = await ask('List the skills, tools, certificates and knowledge a job ad asks for. Copy the exact words from the ad, 1 to 4 words each, separated by commas. Leave out benefits, company names and places. Reply with the list only.', ad.slice(0, 5000), 180, 0.2);
  const keys = compare(cv).keys, hidden = (cv.job.hidden || []).map(x => x.toLowerCase());
  return [...new Set(out.split(/[,\n;]/).map(x => x.replace(/^[\s\d.*-]+|[\s.*]+$/g, '')))].filter(x =>
    x.length > 2 && x.split(' ').length <= 4 && has(ad, x) && !hidden.includes(x.toLowerCase()) && !keys.some(k => k.forms.some(f => has(x, f) || has(f, x)))).slice(0, 10);
}

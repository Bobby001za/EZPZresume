// A small free model (Qwen2.5, Apache 2.0) that runs on the visitor's own graphics chip.
// CV text is never sent anywhere: only the model files are downloaded.
import { bulletNote, cvText, inflated, invented, isPresent, kept, tidy } from './ats.js';
import { summarise } from './summary.js';

// The 0.5B size was tried too, but it changed people's facts too often to be useful.
export const MODEL = { id: 'Qwen2.5-1.5B-Instruct', mb: 880 };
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
const full = async () => `${MODEL.id}-${(await support()).f16 ? 'q4f16_1' : 'q4f32_1'}-MLC`;
export async function load(progress) { onProgress = progress; await call('load', { model: await full() }); }
export const remove = async () => call('remove', { model: await full() });
export function stop() { worker?.terminate(); worker = null; for (const w of waiting.values()) w[1](new Error('Stopped')); waiting.clear(); }

const ask = (system, turns, max, temperature) => call('chat', { max, temperature, messages: [{ role: 'system', content: system }, ...turns.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }))] });
const strip = s => tidy(s).replace(/\*\*/g, '').replace(/^(?:[-*\u2022]\s*|(?:rewritten|bullet|answer|output|summary|professional summary)[^:]{0,20}:\s*)+/i, '').replace(/^"|"$/g, '').trim();
const TRIES = [0.2, 0.6, 0.9];

// Worked examples teach a small model far better than rules do
const SHOW = [
  ['was doing the phones and taking messages', 'Answered phone calls and took messages', 'Answer phone calls and take messages'],
  ['helped the plumber carry his tools', 'Helped the plumber carry tools to each job', 'Help the plumber carry tools to each job'],
  ['responsible for counting stock on fridays', 'Counted stock every Friday', 'Count stock every Friday'],
  ['i use to drive the van and drop off 30 parcels a day', 'Drove the van and delivered 30 parcels a day', 'Drive the van and deliver 30 parcels a day'],
  ['making sure the storeroom is neat', 'Kept the storeroom neat and tidy', 'Keep the storeroom neat and tidy'],
];
// Returns { text } or { refused: [what it made up] } or { same: true }
export async function rewriteBullet(cv, job, bullet) {
  const system = `You fix one line from a CV. Correct the spelling and grammar and make it clear and simple. Start with a ${job.now ? 'present tense verb, like "Serve"' : 'past tense verb, like "Served"'}. Keep every fact and number. If they helped, say they helped. Never make the job sound bigger than it was and never add anything new. Reply with the new line only.`;
  const turns = [...SHOW.flatMap(([a, was, now]) => [a, job.now ? now : was]), bullet];
  let bad = [], same = false;
  for (const t of TRIES) {
    const text = strip((await ask(system, turns, 70, t)).trim().split('\n')[0]).replace(/\.$/, ''), wrong = [...invented(text, bullet), ...inflated(text, bullet)];
    const lost = (bullet.match(/\d+/g) || []).filter(n => !text.includes(n));
    if (text === bullet.trim().replace(/\.$/, '')) { same = true; continue; }
    const tense = !/^(\w+ing|\w+[^s]s|used to)\b/i.test(text) && (job.now ? !/^\w+ed\b/i.test(text) || /^(need|feed)/i.test(text) : !isPresent(text));
    if (!wrong.length && !lost.length && tense && !bulletNote(text) && !/\b(I|my|me)\b/.test(text) && kept(text, bullet) >= 0.5 && text.split(/\s+/).length <= Math.max(14, bullet.split(/\s+/).length * 2)) return { text };
    if (wrong.length) bad = wrong;
  }
  return bad.length ? { refused: bad } : same && !bulletNote(bullet) ? { same: true } : { stuck: true };
}
// Polishes a true draft instead of writing from nothing, so it can't mix up the job they have with the job they want
export async function writeSummary(cv) {
  const draft = cv.me.summary.trim() || summarise(cv), want = cv.job.title.trim();
  const system = 'You improve the short summary at the top of a CV. Fix mistakes and make it flow well in 2 or 3 simple sentences. Keep every fact. Never add anything new. Do not use "I" or "my". Reply with the summary only.';
  const turns = ['Friendly and patient tutor with 2 years of work experience, most recently at Bright Minds. Skills include maths, lesson planning and first aid. Looking for a role as a teacher and keen to do the job well.',
    'Friendly and patient tutor with 2 years of work experience, most recently at Bright Minds. Brings skills in maths, lesson planning and first aid, and is now looking for a role as a teacher.', draft];
  let bad = [];
  for (const t of TRIES) {
    const text = strip(await ask(system, turns, 170, t)).replace(/\s+/g, ' '), wrong = [...invented(text, cvText(cv) + '\n' + draft), ...inflated(text, draft)];
    if (text === draft) return { same: true };
    if (!wrong.length && text.length > 60 && text.length < draft.length * 1.5 && !/\b(I|my|me)\b/.test(text) && kept(text, draft) >= 0.75 && (!want || !draft.toLowerCase().includes(want.toLowerCase()) || text.toLowerCase().includes(want.toLowerCase()))) return { text };
    if (wrong.length) bad = wrong;
  }
  return bad.length ? { refused: bad } : { stuck: true };
}

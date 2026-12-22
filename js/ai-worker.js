// Runs the model off the main thread so the page stays responsive.
import { CreateMLCEngine, deleteModelAllInfoInCache, hasModelInCache } from '../vendor/web-llm.js';
let engine;
const jobs = {
  async load({ model }) { engine = await CreateMLCEngine(model, { initProgressCallback: p => postMessage({ progress: p.progress, text: p.text }) }); },
  async chat({ messages, max, temperature }) {
    await engine.resetChat();
    const r = await engine.chat.completions.create({ messages, max_tokens: max, temperature, top_p: 0.9 });
    return r.choices[0].message.content || '';
  },
  cached: ({ model }) => hasModelInCache(model),
  async remove({ model }) { if (engine) await engine.unload(); engine = null; await deleteModelAllInfoInCache(model); },
};
onmessage = async ({ data }) => {
  try { postMessage({ id: data.id, result: await jobs[data.type](data) }); }
  catch (e) { postMessage({ id: data.id, error: String(e?.message || e) }); }
};

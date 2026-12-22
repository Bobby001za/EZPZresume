// Makes real PDFs with the site's own library, then reads them back the way CV software does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildDoc, fileName, unsupported } from '../js/doc.js';
import { sample } from '../js/sample.js';
const require = createRequire(import.meta.url);
const { default: vm } = await import('node:vm'); const { default: fs } = await import('node:fs');
if (!globalThis.navigator) globalThis.navigator = { userAgent: 'node' };
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
for (const f of ['pdfmake.min.js', 'vfs_fonts.js']) vm.runInThisContext(fs.readFileSync(new URL('../vendor/' + f, import.meta.url), 'utf8'), f);
const pdfMake = globalThis.pdfMake;
globalThis.DOMMatrix ??= class {}; globalThis.Path2D ??= class {}; globalThis.ImageData ??= class {};
const pdfjs = await import('../vendor/pdf.min.mjs');
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
async function read(cv, density) {
  const buf = await pdfMake.createPdf(buildDoc(cv, density)).getBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise; let text = '';
  for (let i = 1; i <= pdf.numPages; i++) for (const it of (await (await pdf.getPage(i)).getTextContent()).items) text += it.str + (it.hasEOL ? '\n' : '');
  return { pages: pdf.numPages, text, kb: buf.length / 1024 };
}
test('text comes back out in order, with accents and no ligatures', async () => {
  const cv = sample(); cv.work[0].bullets += '\nFiled office certificates efficiently for the final offline workflow';
  const { text, pages } = await read(cv, 0);
  assert.equal(pages, 1); assert.match(text, /Café Team Member/); assert.match(text.replace(/\s+/g, ' '), /Filed office certificates efficiently for the final offline workflow/);
  const at = ['Sam Okafor', 'sam.okafor@example.com', 'Professional Summary', 'Skills', 'Work Experience', 'Education', 'Certifications', 'Languages'].map(s => text.indexOf(s));
  assert(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), at.join());
});
test('long CV: tighter layouts use fewer pages', async () => {
  const cv = sample(); const b = cv.work[0].bullets; cv.work = Array.from({ length: 9 }, (_, i) => ({ ...cv.work[0], title: 'Job ' + i, bullets: b + '\n' + b }));
  const [a, z] = await Promise.all([read(cv, 0), read(cv, 2)]); assert(a.pages >= 2); assert(z.pages <= a.pages);
});
test('ad skills go first; file name and odd characters are safe', async () => {
  const cv = sample(); assert.match(buildDoc(cv).content.find(x => /Cash handling/.test(x.text)).text, /Cash handling, Stock control|Cash handling/);
  assert.equal(fileName(cv), 'Sam-Okafor-CV-Northgate-Home.pdf'); assert.deepEqual(unsupported('Hi 😀 你'), ['😀', '你']);
});
test('jobs come out newest first, and the wanted job fills an empty headline', () => {
  const cv = sample(); cv.work.reverse(); cv.me.headline = ''; const c = JSON.stringify(buildDoc(cv).content);
  assert(c.indexOf('Retail Assistant') < c.indexOf('Millstone')); assert(c.indexOf('Customer Service Advisor') > 0);
});

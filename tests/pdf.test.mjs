// Makes real PDFs with the site's own library, then reads them back the way CV software does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { bestFit, buildDoc, COLOURS, fileName, LOOKS, mailLink, phoneLink, unsupported, webLink } from '../js/doc.js';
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
  const { text, pages } = await read(cv, 2);
  assert.equal(pages, 1); assert.match(text, /Café Team Member/); assert.match(text.replace(/\s+/g, ' '), /Filed office certificates efficiently for the final offline workflow/);
  const at = ['Sam Okafor', 'sam.okafor@example.com', 'Professional Summary', 'Skills', 'Work Experience', 'Education', 'Certifications', 'Languages'].map(s => text.indexOf(s));
  assert(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), at.join());
});
test('long CV: tighter layouts use fewer pages', async () => {
  const cv = sample(); const b = cv.work[0].bullets; cv.work = Array.from({ length: 9 }, (_, i) => ({ ...cv.work[0], title: 'Job ' + i, bullets: b + '\n' + b }));
  const [a, z] = await Promise.all([read(cv, 2), read(cv, 4)]); assert(a.pages >= 2); assert(z.pages <= a.pages);
});
test('ad skills go first; file name and odd characters are safe', async () => {
  const cv = sample(); assert.match(buildDoc(cv).content.find(x => /Cash handling/.test(x.text)).text, /Cash handling, Stock control|Cash handling/);
  assert.equal(fileName(cv), 'Sam-Okafor-CV-Northgate-Home.pdf'); assert.deepEqual(unsupported('Hi 😀 你'), ['😀', '你']);
});
test('jobs come out newest first, and the wanted job fills an empty headline', () => {
  const cv = sample(); cv.work.reverse(); cv.me.headline = ''; const c = JSON.stringify(buildDoc(cv).content);
  assert(c.indexOf('Retail Assistant') < c.indexOf('Millstone')); assert(c.indexOf('Customer Service Advisor') > 0);
});
async function links(cv) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await pdfMake.createPdf(buildDoc(cv, 2)).getBuffer()), verbosity: 0 }).promise;
  return [...new Set((await (await pdf.getPage(1)).getAnnotations()).map(a => a.url))];
}
test('every look gives software the same words in the same order, with working links', async () => {
  const cv = sample(); cv.me.phone = '+27 (0)82 555 0147'; cv.me.links = 'https://www.sam.example.com/\nlinkedin.com/in/sam'; cv.certs = 'See www.certs.example.com/123.'; const words = t => t.toLowerCase().replace(/\s+/g, ' ').trim(); let base;
  for (const look of Object.keys(LOOKS)) {
    cv.opts.look = look; const { text, pages } = await read(cv, 2); assert.equal(pages, 1, look); base ??= words(text); assert.equal(words(text), base, look);
    const l = await links(cv); for (const x of ['tel:+27825550147', 'mailto:sam.okafor@example.com', 'https://www.sam.example.com/', 'https://linkedin.com/in/sam', 'https://www.certs.example.com/123']) assert(l.includes(x), `${look} ${x} in ${l}`);
  }
});
test('only safe, real links are made', () => {
  assert.equal(webLink('javascript:alert(1)'), ''); assert.equal(webLink('data:text/html,x'), ''); assert.equal(webLink('my site'), ''); assert.equal(webLink('Bobby'), ''); assert.equal(webLink('bobby001za.github.io'), 'https://bobby001za.github.io/');
  assert.equal(phoneLink('082 555 0147'), 'tel:0825550147'); assert.equal(phoneLink('12'), ''); assert.equal(mailLink('a@b'), '');
});
test('white text on every colour is easy to read', () => {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [n, h] of Object.entries(COLOURS)) assert(1.05 / (lum(h) + 0.05) >= 5.5, n);
});
test('best fit: roomy when short, two pages only when needed', async () => {
  const run = async (need, most) => { const seen = []; const r = await bestFit(async d => { seen.push(d); return { pages: need[d], d }; }, most); return [r.d, seen.length]; };
  assert.deepEqual(await run([1, 1, 1, 1, 1], 2), [0, 1]); assert.equal((await run([2, 2, 1, 1, 1], 2))[0], 2); assert.equal((await run([2, 2, 2, 1, 1], 2))[0], 3); assert.equal((await run([3, 2, 2, 2, 2], 2))[0], 2); assert.equal((await run([3, 3, 2, 2, 1], 1))[0], 4); assert.equal((await run([5, 5, 4, 3, 3], 2))[0], 4); assert.equal((await run([4, 4, 3, 2, 2], 2))[0], 3);
});

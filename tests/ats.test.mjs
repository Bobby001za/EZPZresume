import test from 'node:test';
import assert from 'node:assert/strict';
import { jobText, has, requirements, analyseAd, compare, formatChecks, invented, bulletNote, bulletsOf } from '../js/ats.js';
import { sample, blank } from '../js/sample.js';

test('word matching respects boundaries, plurals and symbols', () => {
  assert(has('Built REST APIs', 'REST API')); assert(!has('JavaScript', 'Java')); assert(has('C++ and C#', 'C++')); assert(has('uses C#.', 'C#'));
  assert(has('fast paced', 'fast-paced')); assert(!has('digital', 'Git')); assert(has('Node.js, React', 'Node.js'));
});
test('finds requirements, marks nice-to-haves, skips benefits', () => {
  const r = requirements(sample().job.ad), t = r.map(x => x.text).join('\n');
  assert.match(t, /complaint handling/); assert.match(t, /working under pressure/); assert.doesNotMatch(t, /holiday|discount/);
  assert(r.find(x => /Zendesk/.test(x.text)).nice); assert(!r.find(x => /Excel/.test(x.text)).nice);
});
test('reads an ad written as paragraphs', () => {
  const r = requirements('We are a small team in York. You must have a driving licence. Experience with Python and SQL is essential. We offer a pension. Lunch is free.');
  assert.deepEqual(r.map(x => x.text), ['You must have a driving licence', 'Experience with Python and SQL is essential']);
});
test('keywords: known skills, unknown tools, no company name, no verb "excel"', () => {
  const k = analyseAd(sample().job).keywords.map(x => x.name);
  for (const w of ['Zendesk', 'GDPR', 'CRM', 'complaint handling']) assert(k.includes(w), w + ' in ' + k);
  assert(!k.some(x => /Northgate/.test(x)));
  assert(!analyseAd({ ...sample().job, ad: 'You must excel in a team' }).keywords.some(x => x.name === 'Excel'));
});
test('hidden and extra keywords are honoured', () => {
  const k = analyseAd({ ...sample().job, hidden: ['GDPR'], extra: ['Dog grooming'] }).keywords.map(x => x.name);
  assert(!k.includes('GDPR')); assert(k.includes('Dog grooming'));
});
test('comparison moves when a skill is added', () => {
  const cv = sample(), a = compare(cv); cv.skills.push('Zendesk'); const b = compare(cv);
  assert.equal(b.matched, a.matched + 1); assert.equal(b.total, a.total);
  assert.equal(b.reqs.find(r => /Zendesk/.test(r.text)).state, 'shown');
});
test('years of experience always need the person to check', () => assert(compare(sample()).reqs.find(r => /1 year/.test(r.text)).verify));
test('invented facts are caught', () => {
  assert.deepEqual(invented('Cut complaints by 30%', 'Handled complaints'), ['30']);
  assert(invented('Used Salesforce to help customers', 'Helped customers').includes('Salesforce'));
  assert.deepEqual(invented('Served 80 customers daily', 'Serve around 80 customers a day'), []);
  assert.deepEqual(invented('Led complaint handling at the desk', 'Responsible for complaints at the desk'), []);
  assert(invented('Doubled output', 'Raised output').length);
});
test('bullet notes and cleaning', () => {
  assert.match(bulletNote('Responsible for complaints and returns'), /Starts with/);
  assert.equal(bulletNote('Trained 4 new starters on the till'), ''); assert.equal(bulletNote('Took orders and payments during lunch'), ''); assert.equal(bulletNote('Serve around 80 customers a day'), '');
  assert.deepEqual(bulletsOf('• One\n - Two\n\n* Three'), ['One', 'Two', 'Three']);
});
test('blank CV does not crash', () => { compare(blank()); assert(formatChecks(blank(), 1).some(c => !c.ok)); });
test('perks are not read as skills, and a salary line does not hide the rest', () => {
  assert.doesNotMatch(jobText(sample().job.ad), /staff discount/); assert.match(jobText(sample().job.ad), /live chat/);
  const k = analyseAd({ ...sample().job, ad: 'Full time, salary negotiable\nYou must have experience with Python.\nBenefits:\n- Free Excel training' }).keywords.map(x => x.name);
  assert.deepEqual(k, ['Python']);
});
import { dutiesFor, inTense, skillsFor, JOBS } from '../js/ideas.js';
import { months, summarise } from '../js/summary.js';
test('every tappable suggestion reads well in both tenses and passes our own wording check', () => {
  for (const j of [...JOBS, 'Chef', 'Nurse', 'Teacher', 'Web Developer', 'Social Media Manager', 'Sales Rep', 'Warehouse Picker', 'Shift Supervisor', 'Astronaut'])
    for (const d of dutiesFor(j)) for (const now of [true, false]) { const t = inTense(d, now); assert.doesNotMatch(t, /[{}/]/); assert.equal(bulletNote(t).replace(/^Very short.*/, ''), '', j + ': ' + t); }
  assert(skillsFor('Cashier').includes('Cash handling'));
});
test('summary uses only what was entered', () => {
  const cv = sample(), t = summarise(cv, ['Reliable', 'Friendly', 'Calm under pressure'], new Date(2026, 11, 22));
  assert.match(t, /^Reliable and friendly, with skills in customer service, cash handling, stock control and Excel\. Currently a retail assistant at Harbour Homeware, with 5 years of work experience\. Known for being calm under pressure\./);
  assert.deepEqual(invented(t.replace('5 years', ''), JSON.stringify(cv)), []);
  assert.equal(months([{ start: 'Jan 2020', end: 'Jan 2021' }, { start: 'Jun 2020', end: 'Jan 2021' }]), 12);
  const b = blank(); b.job.title = 'IT Technician'; b.edu = [{ course: 'Matric / Grade 12', school: 'Hill High', start: '', end: '2024', notes: '' }];
  assert.match(summarise(b, []), /^Job seeker who has completed Matric \/ Grade 12 at Hill High\. Looking for a role as an IT technician/);
});

test('job titles get the right suggestions', async () => {
  const { skillsFor } = await import('../js/ideas.js');
  for (const [title, skill] of [['Security Officer', 'Access control'], ['Office Administrator', 'Data entry'], ['Forklift Driver', 'Forklift'], ['Truck Driver', 'Route planning'], ['Workshop Mechanic', 'Maintenance'], ['Shop Assistant', 'Point of sale'], ['Storeman', 'Stock control'], ['Nurse', 'Patient care'], ['Teacher', 'Lesson planning'], ['IT Technician', 'Maintenance']])
    assert.ok(skillsFor(title).slice(0, 8).includes(skill), `${title} should suggest ${skill}, got ${skillsFor(title).slice(0, 4)}`);
});
test('our own suggestions pass our own checks', async () => {
  const { ACTIVITY, dutiesFor, inTense } = await import('../js/ideas.js');
  for (const t of ['Cashier', 'Waiter', 'Chef', 'Call Centre Agent', 'Receptionist', 'Driver', 'Warehouse Picker', 'Security Guard', 'Cleaner', 'Nanny', 'Caregiver', 'Builder', 'Graphic Designer', 'Web Developer', 'Marketing Assistant', 'Sales Rep', 'Supervisor', 'Zookeeper'])
    for (const d of [...dutiesFor(t), ...ACTIVITY]) for (const now of [true, false]) assert.equal(bulletNote(inTense(d, now)), '', `${t}: ${inTense(d, now)}`);
});
test('a job that ends before it starts is noticed', () => {
  const cv = sample(); cv.work[1].start = 'May 2023'; cv.work[1].end = 'Sep 2021';
  assert.ok(formatChecks(cv, 1).some(c => !c.ok && /ends before/.test(c.text)));
  assert.ok(!formatChecks(sample(), 1).some(c => /ends before/.test(c.text)));
});
test('summary grammar', async () => {
  const { summarise } = await import('../js/summary.js'), cv = blank(), S = t => { cv.job.title = t; return summarise(cv); };
  assert.match(S('HR Assistant'), /as an HR/); assert.match(S('UX Designer'), /as a UX/); assert.match(S('Electrician'), /as an electrician/); assert.match(S('Cashier'), /as a cashier/);
  cv.edu = [{ course: 'Diploma in Marketing', school: 'DUT', start: '', end: '2024', notes: '' }]; assert.match(summarise(cv), /completed a diploma in Marketing at DUT/);
});
test('AI exaggeration and lost facts are caught', async () => {
  const { inflated, kept } = await import('../js/ats.js');
  // Things the real model wrote
  for (const [a, b] of [['Led cooking efforts', 'helped with cooking'], ['Cooked meals', 'helped with cooking'], ['Directed orders and served food', 'took orders and gave people food'], ['Manage the till and assist customers', 'I was working at the till and helping people'], ['Managed 12-hour shifts', 'I did 12 hour shifts']]) assert(inflated(a, b).length, a);
  for (const [a, b] of [['Helped with cooking and meal preparation', 'helped with cooking'], ['Managed a team of 5', 'manage 5 people'], ['Checked people at the gate and recorded their names', 'checking people at the gate and writing there names down'], ['Assisted customers at the till', 'helping people at the till']]) assert.deepEqual(inflated(a, b), [], a);
  assert(kept('Helped customers', 'I was working at the till and helping people') < 0.7); assert(kept('Create and publish videos', 'did video edits for tiktok, one got 17000 views') < 0.5);
  assert(kept('Took orders and served customers food', 'took orders and gave people food') >= 0.9);
});
test('changing careers: summary opens with skills and keeps product names', async () => {
  const { summarise } = await import('../js/summary.js'), cv = blank(); cv.job.title = 'Graphic Designer'; cv.skills = ['Graphic design', 'Photoshop', 'After Effects', 'Video editing']; cv.work = [{ title: 'Finance Clerk', org: 'Example Fuels', place: '', start: 'Jan 2025', end: '', now: true, bullets: '' }];
  assert.equal(summarise(cv, ['Organised', 'Creative'], new Date(2026, 11, 1)), 'Organised and creative, with skills in graphic design, Photoshop, After Effects and video editing. Currently a finance clerk at Example Fuels, with 1 year of work experience. Looking for a role as a graphic designer and keen to do the job well.');
});

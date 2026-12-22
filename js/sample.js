export const blank = () => ({
  v: 1,
  job: { title: '', company: '', ad: '', extra: [], hidden: [] },
  me: { name: '', headline: '', email: '', phone: '', location: '', links: '', summary: '' },
  skills: [], worked: '', work: [], projects: [], edu: [], certs: '', langs: '',
  opts: { paper: 'A4', pages: 2, look: 'bold', colour: 'indigo' }, example: false,
});
export const newWork = () => ({ title: '', org: '', place: '', start: '', end: '', now: false, bullets: '' });
export const newEdu = () => ({ course: '', school: '', start: '', end: '', notes: '' });
export const newProject = () => ({ name: '', link: '', bullets: '' });

// Made-up person and employer
export const sample = () => ({
  v: 1,
  job: {
    title: 'Customer Service Advisor', company: 'Northgate Home', extra: [], hidden: [],
    ad: `Customer Service Advisor
Northgate Home is looking for a Customer Service Advisor to join our busy support team.

What you'll do:
- Answer customer questions by phone, email and live chat
- Log every contact in our CRM and follow up until it is resolved
- Work with the warehouse to track late deliveries

What you'll need:
- At least 1 year of experience in customer service
- Excellent communication skills, written and spoken
- Confident with Excel and Microsoft Outlook
- Experience with complaint handling
- Good attention to detail and time management
- Able to stay calm when working under pressure

Nice to have:
- Experience using Zendesk
- Knowledge of GDPR

What we offer:
- 25 days holiday and a staff discount`,
  },
  me: {
    name: 'Sam Okafor', headline: 'Customer Service Advisor', email: 'sam.okafor@example.com', phone: '07700 900123', location: 'Leeds', links: '',
    summary: 'Friendly and organised retail assistant with three years of customer service experience in a busy homeware shop. Used to solving problems face to face and by phone, and to keeping accurate records at the till and in the stock room.',
  },
  worked: 'yes',
  skills: ['Customer service', 'Cash handling', 'Stock control', 'Excel', 'Teamwork', 'Time management'],
  work: [
    { title: 'Retail Assistant', org: 'Harbour Homeware', place: 'Leeds', start: 'Jun 2023', end: '', now: true, bullets: 'Serve around 80 customers a day on the shop floor and at the till\nHandle complaints and returns at the service desk\nTrain new starters on the till and returns process' },
    { title: 'Café Team Member', org: 'Millstone Café', place: 'Leeds', start: 'Sep 2021', end: 'May 2023', now: false, bullets: 'Took orders and payments during lunch rushes of up to 60 people\nChecked deliveries against order sheets and reported missing items' },
  ],
  projects: [],
  edu: [{ course: 'BTEC Level 3 in Business', school: 'Leeds City College', start: '2019', end: '2021', notes: 'Grade: Distinction' }],
  certs: 'Level 2 Food Hygiene and Safety (2021)', langs: 'English, French',
  opts: { paper: 'A4', pages: 2, look: 'bold', colour: 'indigo' },
});

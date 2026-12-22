// Suggestions people can tap, picked by job title. Add a job type by copying a block.
// {past/present} is chosen by whether the person still works there.
const ROLES = [
  [/cashier|\btill\b|retail|\bshop\b|\bstore\b|sales assistant|merchandis/i,
    ['Customer service', 'Cash handling', 'Point of sale', 'Stock control', 'Teamwork', 'Attention to detail', 'Communication skills', 'Visual merchandising'],
    ['{Served/Serve} customers and {answered/answer} their questions', '{Handled/Handle} cash and card payments at the till', '{Packed/Pack} shelves and {checked/check} expiry dates', '{Balanced/Balance} the till at the end of each shift', '{Helped/Help} with stock counts and deliveries', '{Handled/Handle} returns and customer complaints']],
  [/wait(er|ress|ron)|barista|bar(tender|man| staff)|hospitality|host(ess)?\b|restaurant|front of house/i,
    ['Customer service', 'Table service', 'Cash handling', 'Food safety', 'Working under pressure', 'Teamwork', 'Communication skills', 'Upselling'],
    ['{Took/Take} orders and {served/serve} food and drinks', '{Greeted/Greet} guests and {showed/show} them to their tables', '{Handled/Handle} bills, cash and card payments', '{Prepared/Prepare} hot and cold drinks', '{Kept/Keep} tables and work areas clean', '{Dealt/Deal} with complaints calmly and politely']],
  [/chef|cook|kitchen|baker|catering/i,
    ['Food preparation', 'Food safety', 'Stock control', 'Working under pressure', 'Teamwork', 'Time management', 'Cleaning', 'Attention to detail'],
    ['{Prepared/Prepare} ingredients before each service', '{Cooked/Cook} dishes to the restaurant\'s recipes', '{Followed/Follow} food safety and hygiene rules', '{Checked/Check} and {stored/store} deliveries', '{Cleaned/Clean} the kitchen and equipment after each shift', '{Trained/Train} new kitchen staff']],
  [/call cent|contact cent|customer (service|care|support)|telesales|help ?desk agent/i,
    ['Customer service', 'Communication skills', 'Complaint handling', 'Data entry', 'CRM', 'Problem solving', 'Typing', 'Working under pressure'],
    ['{Answered/Answer} customer calls, emails and messages', '{Solved/Solve} customer problems on the first contact where possible', '{Recorded/Record} every contact on the computer system', '{Handled/Handle} complaints calmly and {followed/follow} them up', '{Explained/Explain} products and services to customers', '{Worked/Work} towards daily call targets']],
  [/admin|reception|secretar|\boffice\b|clerk|data (entry|captur)|personal assistant|\bPA\b/i,
    ['Administration', 'Data entry', 'Microsoft Office', 'Excel', 'Filing', 'Diary management', 'Telephone manner', 'Attention to detail', 'Organisation'],
    ['{Answered/Answer} calls and emails and {took/take} messages', '{Welcomed/Welcome} visitors at the front desk', '{Captured/Capture} information on the computer and {checked/check} it for mistakes', '{Organised/Organise} files so documents {were/are} easy to find', '{Booked/Book} meetings and {managed/manage} diaries', '{Ordered/Order} office supplies before they {ran/run} out']],
  [/(?<!forklift )driver|delivery|courier|truck/i,
    ['Driving licence', 'Delivery driving', 'Time management', 'Customer service', 'Vehicle checks', 'Route planning', 'Health and safety', 'Record keeping'],
    ['{Delivered/Deliver} goods to customers on time', '{Checked/Check} the vehicle before every trip', '{Planned/Plan} routes to save time and fuel', '{Loaded/Load} and {unloaded/unload} goods safely', '{Collected/Collect} signatures and payments', '{Kept/Keep} trip and fuel records']],
  [/warehouse|picker|packer|forklift|\bstock|logistic|storeman|dispatch/i,
    ['Picking and packing', 'Stock control', 'Manual handling', 'Forklift', 'Health and safety', 'Attention to detail', 'Teamwork', 'Order fulfilment'],
    ['{Picked/Pick} and {packed/pack} orders', '{Loaded/Load} and {unloaded/unload} trucks', '{Checked/Check} deliveries against order sheets', '{Counted/Count} stock and {reported/report} missing items', '{Kept/Keep} the warehouse clean and safe', '{Used/Use} a scanner to track stock']],
  [/security|guard|patrol/i,
    ['Security', 'Access control', 'CCTV', 'Report writing', 'First aid', 'Communication skills', 'Attention to detail', 'Shift work'],
    ['{Controlled/Control} access at the entrance and {checked/check} visitors in', '{Patrolled/Patrol} the site and {reported/report} anything unusual', '{Watched/Watch} CCTV cameras and {reported/report} problems', '{Wrote/Write} daily incident reports', '{Responded/Respond} to alarms and emergencies', '{Worked/Work} day and night shifts']],
  [/clean|domestic|housekeep|janitor|laundry/i,
    ['Cleaning', 'Housekeeping', 'Time management', 'Attention to detail', 'Health and safety', 'Laundry and ironing', 'Working alone', 'Organisation'],
    ['{Cleaned/Clean} rooms, floors and bathrooms to a high standard', '{Washed/Wash} and {ironed/iron} clothes and linen', '{Used/Use} cleaning products safely', '{Restocked/Restock} cleaning supplies when they {ran/run} low', '{Reported/Report} repairs and damage', '{Looked/Look} after keys and private spaces responsibly']],
  [/child|nanny|au pair|teach|tutor|creche|daycare|educator|school assistant/i,
    ['Childcare', 'Safeguarding', 'First aid', 'Lesson planning', 'Communication skills', 'Patience', 'Classroom management', 'Creativity'],
    ['{Looked/Look} after children and {kept/keep} them safe', '{Planned/Plan} fun and educational activities', '{Helped/Help} children with homework and reading', '{Prepared/Prepare} lessons and learning materials', '{Kept/Keep} parents informed about progress', '{Prepared/Prepare} meals and snacks']],
  [/care ?(r|giver|worker|assistant)|nurs|health|patient|home.based/i,
    ['Patient care', 'Personal care', 'First aid', 'Infection control', 'Record keeping', 'Communication skills', 'Medication administration', 'Teamwork'],
    ['{Helped/Help} patients with washing, dressing and meals', '{Recorded/Record} care notes and {reported/report} changes', '{Followed/Follow} infection control and safety rules', '{Checked/Check} blood pressure and temperature', '{Supported/Support} patients and their families', '{Worked/Work} with nurses and doctors as part of a team']],
  [/construct|general (work|labour)|labour|builder|bricklay|paint(er|ing)|plumb|electric|weld|carpent|handyman|maintenance|mechanic|technician|artisan/i,
    ['Health and safety', 'Construction', 'Maintenance', 'Hand and power tools', 'Manual handling', 'Troubleshooting', 'Teamwork', 'Quality control'],
    ['{Used/Use} hand and power tools safely', '{Followed/Follow} safety rules and {wore/wear} protective equipment', '{Repaired/Repair} faults and {tested/test} the work', '{Prepared/Prepare} the site and {moved/move} materials', '{Worked/Work} from plans and instructions', '{Cleaned/Clean} up and {looked/look} after equipment']],
  [/design|motion|animat|video|editor|3d|photograph|artist|creative/i,
    ['Graphic design', 'Photoshop', 'Illustrator', 'After Effects', 'Premiere Pro', 'Figma', 'Blender', 'Motion graphics', 'Video editing', 'Creativity'],
    ['{Designed/Design} graphics for social media, print and web', '{Edited/Edit} videos from first cut to final export', '{Created/Create} motion graphics and animations', '{Worked/Work} with clients from brief to final files', '{Kept/Keep} designs true to the brand', '{Managed/Manage} several projects and deadlines at once']],
  [/develop|software|program|web|\bIT\b|computer|support tech|data anal|(network|systems?|data) engineer/i,
    ['JavaScript', 'HTML', 'CSS', 'Python', 'SQL', 'Git', 'Technical support', 'Troubleshooting', 'Problem solving'],
    ['{Built/Build} and {tested/test} new features', '{Fixed/Fix} bugs and {improved/improve} existing code', '{Helped/Help} users solve computer problems', '{Set/Set} up computers, printers and accounts', '{Wrote/Write} clear documentation for users', '{Worked/Work} with a team to plan and deliver projects']],
  [/market|social media|content|brand|\bSEO\b/i,
    ['Digital marketing', 'Social media', 'Content creation', 'Copywriting', 'Canva', 'Google Analytics', 'Email marketing', 'Campaign management'],
    ['{Planned/Plan} and {posted/post} content on social media', '{Wrote/Write} posts, captions and emails', '{Replied/Reply} to comments and messages', '{Tracked/Track} results and {reported/report} on them', '{Helped/Help} plan campaigns and events', '{Created/Create} graphics and short videos']],
  [/sales|rep\b|agent|account manager|business develop/i,
    ['Sales', 'Customer service', 'Negotiation', 'Lead generation', 'CRM', 'Sales targets', 'Relationship building', 'Communication skills'],
    ['{Met/Meet} new customers and {explained/explain} products', '{Worked/Work} towards monthly sales targets', '{Built/Build} long-term relationships with customers', '{Prepared/Prepare} quotes and {followed/follow} them up', '{Kept/Keep} customer records up to date', '{Demonstrated/Demonstrate} products to customers']],
  [/manager|supervisor|team lead|foreman/i,
    ['Leadership', 'Team management', 'Problem solving', 'Budgeting', 'Training delivery', 'Recruitment', 'Communication skills', 'Time management'],
    ['{Led/Lead} a team and {planned/plan} their shifts', '{Trained/Train} and {supported/support} new staff', '{Checked/Check} the quality of the team\'s work', '{Managed/Manage} budgets and {ordered/order} stock', '{Handled/Handle} customer complaints calmly', '{Reported/Report} results to senior management']],
];
const ANY = [null, ['Communication skills', 'Teamwork', 'Time management', 'Problem solving', 'Customer service', 'Attention to detail', 'Organisation', 'Microsoft Office'],
  ['{Helped/Help} customers and {answered/answer} their questions', '{Worked/Work} as part of a team to finish work on time', '{Followed/Follow} health and safety rules', '{Kept/Keep} records up to date', '{Trained/Train} new team members', '{Solved/Solve} problems as they came up']];
export const ACTIVITY = ['{Organised/Organise} events and activities', '{Helped/Help} raise money for a good cause', '{Worked/Work} in a team to finish a project on time', '{Looked/Look} after younger children', '{Helped/Help} customers in a family business', '{Captained/Captain} a sports team'];
const find = title => ROLES.find(r => r[0].test(title || '')) || ANY;
export const inTense = (s, now) => s.replace(/\{([^/}]+)\/([^}]+)\}/g, (_, past, present) => now ? present : past);
export const dutiesFor = title => find(title)[2];
export const skillsFor = (...titles) => [...new Set([...titles.filter(Boolean).flatMap(t => find(t)[1]), ...ANY[1]])].slice(0, 14);
export const JOBS = ['Cashier', 'Waiter', 'Driver', 'Receptionist', 'Security Guard', 'Cleaner', 'Call Centre Agent', 'General Worker', 'Graphic Designer'];
export const COURSES = ['Matric / Grade 12', 'High school', 'Certificate', 'Diploma', 'Degree', 'Short course'];
export const CERTS = ["Driver's licence", 'First aid certificate', 'Computer literacy certificate', 'Forklift licence', 'Food safety certificate'];
export const LANGS = ['English', 'Afrikaans', 'isiZulu', 'isiXhosa', 'Sesotho', 'Setswana', 'Sepedi', 'Portuguese', 'French'];
export const WORDS = ['Reliable', 'Friendly', 'Hard-working', 'Organised', 'Creative', 'Patient', 'Honest', 'Calm under pressure', 'Quick to learn', 'Motivated'];

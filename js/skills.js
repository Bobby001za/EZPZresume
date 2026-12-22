// Skills and keywords the job-ad reader knows.
// "Shown name|other spelling|other spelling". A leading "=" means match capitals exactly,
// for words that are also ordinary English ("Excel", "Go", "Word").
export const SKILLS = `
customer service|customer care|client service
customer experience
cash handling|till work|till operation
point of sale|POS systems|EPOS
stock control|stock management|inventory management|inventory control
stock replenishment|shelf stacking|stock rotation
visual merchandising|merchandising
upselling|up-selling|cross-selling
sales targets
sales
retail
complaint handling|handling complaints|complaints handling
food safety|food hygiene
food preparation|food prep
HACCP
barista
bartending
waiting staff|table service
housekeeping
front of house
kitchen
hospitality
event planning|event management|events management
warehouse
picking and packing|pick and pack|picking|packing
forklift|forklift licence|FLT licence|forklift truck
order fulfilment|order fulfillment
logistics
supply chain
procurement|purchasing
delivery driving|delivery driver
driving licence|driver's license|driver's licence|driving license|drivers license
manual handling
health and safety|health & safety
risk assessment|risk assessments
first aid
safeguarding
DBS check|DBS
personal care
care plans|care planning
medication administration|administering medication
dementia care|dementia
patient care
infection control
support work|support worker
childcare
early years|EYFS
special educational needs|SEND|SEN
lesson planning
classroom management
teaching
tutoring
mentoring
coaching
curriculum development
administration|administrative support|admin support
data entry
diary management|calendar management
minute taking|taking minutes
filing
reception
telephone manner|phone manner
typing
record keeping|record-keeping
document management
Microsoft Office|MS Office|Office 365|Microsoft 365
=Excel|Microsoft Excel|MS Excel
Microsoft Word|MS Word
PowerPoint
=Outlook|Microsoft Outlook
Google Workspace|G Suite|Google Docs|Google Sheets
SharePoint
Microsoft Teams|MS Teams
pivot tables
VLOOKUP
bookkeeping
accounts payable|purchase ledger
accounts receivable|sales ledger
credit control
payroll
invoicing
bank reconciliation|reconciliations|reconciliation
budgeting|budget management
forecasting
financial reporting
financial modelling|financial modeling
VAT returns|VAT
auditing|audit
month end|month-end close
QuickBooks
Xero
=Sage
SAP
AAT
ACCA
CIMA
compliance
GDPR|data protection
recruitment
onboarding
employee relations
human resources
training delivery|staff training
marketing
digital marketing
social media|social media management
content creation|content writing
copywriting
email marketing
SEO|search engine optimisation|search engine optimization
PPC|pay per click|paid search
Google Ads|AdWords
Google Analytics|GA4
brand management
market research
campaign management
WordPress
Shopify
HubSpot
Mailchimp
Salesforce
CRM|customer relationship management
account management
business development
lead generation
negotiation
cold calling
telesales
graphic design
Photoshop
Illustrator|Adobe Illustrator
InDesign
Premiere Pro
After Effects
DaVinci Resolve
video editing
motion graphics
animation
3D modelling|3D modeling
Blender
Maya|Autodesk Maya
Cinema 4D
Unreal Engine
=Unity
photography
Canva
Figma
UX design|user experience
UI design|user interface design
user research
wireframing|wireframes
prototyping
Adobe Creative Suite|Adobe Creative Cloud|Creative Suite
AutoCAD
SolidWorks
Revit
project management
project coordination
programme management|program management
stakeholder management|stakeholder engagement
change management
risk management
process improvement|continuous improvement
quality assurance
quality control
PRINCE2
Agile
Scrum
Kanban
Lean|lean manufacturing
Six Sigma
Jira
Confluence
Trello
Asana
data analysis|data analytics|analysing data|analyzing data
data visualisation|data visualization
reporting
statistics
SQL
Power BI
Tableau
Python
=R programming
SPSS
machine learning
artificial intelligence
data engineering
ETL
Snowflake
Databricks
Spark|Apache Spark
JavaScript|JS
TypeScript
HTML|HTML5
CSS|CSS3
React|React.js|ReactJS
Angular
Vue|Vue.js
Node.js|NodeJS
Next.js
PHP
Laravel
Java
Kotlin
=Swift
C#|C sharp
C++
.NET|ASP.NET
=Golang
=Rust
Ruby on Rails|Ruby
Django
Flask
REST APIs|REST API|RESTful
GraphQL
PostgreSQL|Postgres
MySQL
MongoDB
Redis
Git
GitHub
CI/CD|continuous integration
Docker
Kubernetes
Terraform
AWS|Amazon Web Services
Azure|Microsoft Azure
Google Cloud|GCP
Linux
Windows Server
Active Directory
networking
TCP/IP
cyber security|cybersecurity|information security
penetration testing
help desk|helpdesk|service desk
technical support|IT support
troubleshooting|fault finding|fault-finding
hardware
unit testing|automated testing
software development
web development
mobile development
system administration
ITIL
CompTIA
construction
CSCS card|CSCS
carpentry|joinery
plumbing
plastering
painting and decorating
electrical installation|electrical installations
18th Edition
welding
machine operation|machine operator
CNC
preventive maintenance|planned maintenance
maintenance
cleaning
COSHH
security
SIA licence|SIA license
CCTV
communication skills|communication|communicator
written communication
teamwork|team work|team player|working in a team
leadership
team management|people management|line management|managing a team
supervising|supervision|supervisory
problem solving|problem-solving
time management
organisation|organisational skills|organizational skills|organised|organized
attention to detail|detail oriented|detail-oriented
multitasking|multi-tasking
prioritisation|prioritising|prioritizing|prioritise
decision making|decision-making
adaptability|adaptable|flexibility
initiative|self-motivated|self motivated
working under pressure|work under pressure|fast-paced|fast paced
numeracy|numerate
literacy
presentation skills|presenting
relationship building|building relationships
critical thinking
creativity
shift work|working shifts
bilingual
`.trim().split('\n').map(l => {
  const exact = l.startsWith('=');
  const forms = (exact ? l.slice(1) : l).split('|');
  return { name: forms[0], forms, exact };
});

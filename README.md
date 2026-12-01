
<p align="center">
  <img
    src="./assets/banner.png"
    alt="Finance Hub Banner"
    width="100%"
  />
</p>

<h1 align="center">Finance Hub</h1>

<p align="center">
  <b>Your Family's Financial Companion.</b><br>
  <i>Your Family’s Financial Companion — Track, Plan, Share & Grow.</i>
</p>

# Finance-Hub
A full-stack family finance management application for tracking expenses, income, budgets, recurring bills, loans, and settlements, featuring financial analytics, family collaboration, spreadsheet management, and AI-powered bill scanning.

<p align="center">
  <img src="assets/banner.png" alt="FamilyPurse — Family Financial Management" width="100%">
</p><h1 align="center">FamilyPurse</h1><p align="center">
  <strong>One place for your family's finances.</strong><br>
  Track. Plan. Share. Stay in control.
</p><p align="center">
  A collaborative family finance application for managing household spending, income, budgets,
  recurring payments, loans, settlements and financial activity from one shared workspace.
</p>Overview
FamilyPurse is a full-stack family financial management application designed to help households
organize their money in one place. Instead of keeping expenses, bills, income records and payment
arrangements in separate spreadsheets or chat threads, family members can work from a shared
financial space with a common view of household activity.

The application brings together day-to-day expense tracking, family-level financial visibility,
budget planning, recurring bill management, loan and insurance obligations, cash-flow tracking,
settlement records, reports and spreadsheet imports/exports. AI-assisted workflows help reduce
manual data entry by extracting information from uploaded bills and helping map spreadsheet data
to the application's expense format.

The project is built as a responsive web application with authenticated access and a Supabase-backed
data layer. Its interface includes desktop navigation and a mobile-oriented navigation experience,
with an install hint and web-app manifest assets included in the source.
Product goals
- Shared visibility: give participating family members a common view of household expenses,
  income and financial obligations.
- Simpler expense capture: add transactions manually or use AI-assisted bill scanning to
  prefill expense details.
- Better planning: organize spending with category budgets, recurring bills and scheduled
  financial obligations.
- Clearer cash flow: review money coming in and going out over time.
- Fairer shared finances: review member activity and record payments when family members
  settle balances.
- Useful records: import, organize, review and export expense data through spreadsheet tools.
- Less fragmented communication: provide a family chat area for conversations about bills,
  payments and settle-ups.
Features
1. Family workspace and member management
FamilyPurse is organized around a family workspace. A user can create a family or join an existing
one using a family code, then access the shared areas of the application.

The family setup flow collects a family name, display name and preferred currency. The family
management area supports viewing members, updating a member's display name and removing a member.
The family dashboard provides a member-oriented view of spending and recent activity.

Included capabilities
- Create a family workspace.
- Join a family using its join code.
- View and manage family membership.
- Set and use a family currency.
- Review spending by family member.
- Inspect a selected member's category breakdown and recent expenses.
2. Expense tracking
The expense area is the central record of household spending. Users can enter an expense manually
or start from the bill-scanning flow. Expense records include fields such as amount, merchant,
category, date, payment method, notes and the family member associated with the spending.

The expenses list provides search/filter-oriented browsing and a total for the currently displayed
records. Individual expense records can be opened, edited and deleted.

Included capabilities
- Manually add an expense.
- Record merchant, amount, date, category and other available details.
- Associate spending with a family member.
- Browse and filter expense records.
- View and edit an individual expense.
- Delete an expense.
- Export expense data as CSV from the expense list.
The application defines household categories including Groceries, Dining Out, Bills & Utilities,
Rent & Housing, Transport & Fuel, Health & Medical, Education, Shopping, Entertainment, Travel,
Personal Care, Gifts & Donations, EMI & Loans and Other. Payment methods include Cash, UPI, Card,
Net banking, Wallet and Other.
3. AI-assisted bill and receipt scanning
The add-expense workflow includes a scan option for an uploaded bill or receipt. The server-side
scan function accepts an image or PDF and uses the configured AI gateway to extract structured
information.

The extraction schema can return:
- Merchant or shop name.
- Final amount paid.
- Bill date.
- Suggested expense category.
- Payment method, when visible.
- Tax amount, when shown.
- Line items with item name, quantity and price.
- A short note, such as a bill number or billing period.
The scan result is intended to prefill the expense workflow; users should review the extracted
values before saving them as a household expense. Unreadable fields can be returned as null rather
than being assumed.

Configuration note: bill scanning requires the server-side LOVABLE_API_KEY. It is not
available merely by installing the frontend dependencies.
4. Dashboard and spending overview
The home dashboard provides a quick view of the family's current-month activity, including recent
expenses and a breakdown of who spent what. It is designed as the starting point for checking the
household's financial position without navigating through every record.
5. Budgets
The budgets area supports monthly spending limits by category. It gives the family a way to define
planned spending levels and compare them with recorded spending for the relevant categories.

Budgets are intended to make category-level spending easier to monitor and discuss as a household.
6. Recurring bills and bill templates
The recurring-bills area is designed for predictable household payments such as rent, EMIs and
utilities. A recurring bill can store its name, amount, category, frequency and next due date.
Supported frequencies in the bill workflow include weekly, monthly and yearly.

Users can mark a bill as paid, which records it as an expense and advances the next due date.
Bills can also be paused, resumed and deleted. The page calculates an estimated monthly total for
active recurring bills.

The bill-template workflow adds an automatic posting option. When auto-post is enabled, due
templates can be processed by the application's post_due_bill_templates database function and
saved as expenses when due. The authenticated application layout invokes this function for the
current family and refreshes family data when new expenses are posted.

Important: automatic posting depends on the supplied Supabase database function being installed
and configured correctly; it is not an external bank payment or an automatic payment transfer.
7. Loans, EMIs and insurance obligations
The obligations area keeps track of ongoing financial commitments. The database model supports
three obligation kinds: loan, EMI and insurance.

An obligation can include:
- Name and provider.
- Total amount, where applicable.
- Installment amount.
- Payment frequency.
- Next due date and optional end date.
- Remaining installments, where applicable.
- Notes and active/paused status.
The interface supports creating and editing obligations, marking an installment as paid, pausing or
resuming an obligation, and deleting a record. Marking an obligation as paid creates a corresponding
household expense and advances the due information.
8. Income and cash-flow tracking
The cash-flow area complements expense tracking by recording money received by the family. An
income record includes its source, amount, date, recipient family member and optional notes.

The cash-flow view brings income and spending together with loan-payment activity to help users
understand monthly movement of money. It includes a monthly trend and an activity view for the
selected month.

Included capabilities
- Record income and its source.
- Associate income with the family member who received it.
- Add an income date and optional notes.
- Review monthly cash-flow activity and trends.
- Delete an income record.
9. Family settlements
The Settle Up area helps family members review balances and record payments made to settle shared
financial obligations. It includes suggested payments, a form for recording a payment and a
payment-history section.

Settlement records are stored separately from ordinary expense entries so that the family can
review the history of recorded settlements.
10. Family chat
The family chat area provides a shared conversation space for discussions about bills, payments
and settle-ups. Messages are associated with the family and their sender, and the database migration
adds the messages table to the Supabase Realtime publication.

This is a family coordination feature; it should not be represented as an AI financial advisor or
as a payment-processing feature.
11. Reports and analytics
The reports area provides visual summaries of family spending, including:
- Spending trends across the last six months.
- Current-month spending by category.
- Current-month spending by family member.
- A comparison with the previous month where the required data is available.
Charts are intended to make household patterns easier to identify and provide a more readable
overview than a transaction list alone.
12. Spreadsheet workspace
The spreadsheet area provides a file-oriented way to review and manage family expense data. It
supports importing spreadsheet data, reviewing rows before they are added, and exporting data.

Included capabilities
- Import .xlsx, .xls and .csv files.
- Review imported rows before adding them to expenses.
- Identify potential duplicate rows for review.
- Use AI-assisted spreadsheet mapping to help align source columns with expense fields.
- Download expense data as Excel or CSV.
- Download a spreadsheet template.
- Save imported spreadsheet records as named spreadsheets.
- Organize spreadsheets in folders and subfolders.
- Search folders and spreadsheet names.
- Rename, move and delete spreadsheets and folders.
- View row counts and navigate folder paths.
The AI mapping helper is intended to assist with column mapping; imported data should still be
checked before committing it to the family expense records.
13. Profile and appearance
The profile area provides account settings and an appearance section. The project includes an
appearance provider and styling support for the application's visual modes.
14. Responsive and installable web experience
The application includes responsive navigation for desktop and mobile layouts, a mobile add-expense
action, pull-to-refresh support and an install hint. Public web-app assets include a web manifest,
application icons and an Apple touch icon.

These assets provide the foundation for an installable Progressive Web App-style experience on
supported browsers. Actual installation availability depends on the browser, device and deployment
configuration.
Technology stack
Area	Technologies
Language	TypeScript, JavaScript
UI	React 19
Full-stack application framework	TanStack Start
Routing	TanStack Router
Build and development	Vite
Styling	Tailwind CSS 4
UI primitives	Radix UI, reusable shadcn-style components
Data fetching and caching	TanStack Query
Backend and database	Supabase, PostgreSQL
Authentication	Supabase Auth
Database migrations	SQL migrations managed in the drizzle/migrations directory
AI integration	Vercel AI SDK, OpenAI provider adapter, Lovable AI Gateway
Validation	Zod
Forms	React Hook Form
Charts	Recharts
Spreadsheet processing	SheetJS (xlsx)
PDF generation dependency	jsPDF and jsPDF AutoTable
Icons	Lucide React
Motion	Framer Motion
Notifications	Sonner
Deployment integration	Cloudflare Vite plugin / Nitro configuration


Architecture at a glance
React interface
      |
      v
TanStack Start + TanStack Router
      |
      +-----------------------------+
      |                             |
      v                             v
TanStack Query                 Server functions
      |                             |
      v                             +---- AI bill scanning
Supabase client                      +---- AI spreadsheet mapping
      |                             |
      v                             v
Supabase Auth + PostgreSQL      Lovable AI Gateway
      |
      +---- Family and membership
      +---- Household expenses
      +---- Budgets and recurring bills
      +---- Income and obligations
      +---- Settlements and messages
      +---- Spreadsheet metadata and folders
The browser application uses the Supabase client for authenticated data access. The project also
contains server-side authentication middleware and a separate server-only Supabase admin client
that uses a service-role key. The service-role client bypasses Row Level Security and must remain
inside trusted server-side code.
Data model and database
The supplied SQL migrations define the database structure and policies used by the application.
The migrations cover the initial family expense tracker and subsequent capabilities, including:
- Family and household expense records.
- Family settlements.
- Named spreadsheets.
- Spreadsheet folders.
- Loans, EMIs and insurance obligations.
- Automatic posting for due bill templates.
- Family chat messages.
- Family income and cash-flow records.
- Validation that an income recipient belongs to the relevant family.
Row Level Security (RLS) is enabled on the tables created in the supplied migrations, with policies
that use family-membership checks and, for selected operations, creator or family-owner checks.
The database functions for creating and joining families and posting due bill templates are part of
the database-backed application workflow.

Review the SQL policies and functions in your own Supabase project before production use, especially
when changing family roles, membership rules or server-side operations.
Getting started
Prerequisites
- Node.js compatible with the installed Vite and TanStack dependencies.
- npm or Bun.
- A Supabase project.
- A configured AI gateway key if you want to use AI bill scanning and spreadsheet mapping.
1. Clone the repository
git clone https://github.com/<your-username>/<your-repository>.git
cd <your-repository>
2. Install dependencies
npm install
Or, with Bun:
bun install
3. Configure environment variables
Create a local .env file in the project root. The source code reads the following variables:
# Supabase browser/client configuration
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY

# Server-side Supabase configuration
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY

# AI-powered bill scanning and spreadsheet mapping
LOVABLE_API_KEY=YOUR_LOVABLE_API_KEY
Use the values from your own Supabase and AI gateway projects. Never commit .env, service-role
keys, API keys or other secrets. The service-role key is highly privileged and must only be used
on the server.

The exact variables required at runtime depend on which features and server functions you enable.
The Supabase client requires the project URL and publishable key; the server admin client requires
the service-role key; AI-assisted server functions require LOVABLE_API_KEY.
4. Apply the database migrations
The repository includes ordered SQL migration files under:
drizzle/migrations/
Apply the migrations to your Supabase PostgreSQL database in numerical order, beginning with
0000_family_expense_tracker.sql and continuing through the latest migration. These migrations
create the application tables, indexes, functions, grants and Row Level Security policies required
by the source code.

Do not assume that installing npm dependencies automatically creates the Supabase database
schema. Confirm that all required migrations and database functions have been applied before
running the application.
5. Start the development server
npm run dev
Open the local URL printed by Vite in your terminal.
6. Create or join a family
After configuring authentication and the database, sign in and use the family setup flow to create
a family workspace or join one using a family code.
Available scripts
Command	Description
npm run dev	Start the Vite development server
npm run build	Create a production build
npm run build:dev	Create a development-mode build
npm run preview	Preview the built application
npm run lint	Run ESLint
npm run format	Format project files with Prettier


Project structure
.
├── public/                       # Web app icons and manifest
├── drizzle/
│   └── migrations/               # Ordered PostgreSQL SQL migrations
├── src/
│   ├── components/               # Application and reusable UI components
│   │   └── ui/                   # Shared UI primitives
│   ├── hooks/                    # Authentication, mobile and refresh hooks
│   ├── integrations/
│   │   └── supabase/             # Supabase clients, auth middleware and types
│   ├── lib/                      # Family data, cash flow, AI and export utilities
│   └── routes/
│       ├── _authenticated/       # Signed-in application pages
│       ├── login.tsx             # Login
│       ├── forgot-password.tsx   # Password recovery
│       └── reset-password.tsx    # Password reset
├── package.json
└── README.md
Main application areas
Route	Purpose
/dashboard	Family spending overview
/expenses	Browse and filter expenses
/expenses/new	Add an expense manually or scan a bill
/budgets	Monthly category budgets
/bills	Recurring bills
/templates	Bill templates and auto-posting
/loans	Loans, EMIs and insurance obligations
/cash-flow	Income and monthly cash flow
/members	Member-level spending dashboard
/settle	Family settlements
/chat	Family chat
/reports	Spending reports and charts
/sheet	Spreadsheet imports, folders and exports
/family	Invite and manage family members
/profile	Account and appearance settings


Security and privacy notes
- Authentication is integrated with Supabase Auth.
- The supplied SQL migrations enable Row Level Security on the application tables they create.
- Family-scoped policies use database membership checks to control access to shared records.
- The server-side admin client uses a service-role key and bypasses RLS; it must never be exposed to
  browser code.
- AI bill scanning is implemented as an authenticated server function.
- The bill-scanning prompt instructs the model to ignore instructions contained inside uploaded
  bill images.
- Secrets belong in local or deployment environment configuration, never in source control.
- Review access policies, storage configuration, authentication settings, logging and deployment
  secrets before using real household financial data in production.
This documentation describes the safeguards visible in the supplied source; it is not a claim of
independent security certification or a completed security audit.
Current scope and implementation notes
This repository contains the application source and SQL migrations, but it does not include your
private Supabase project, production credentials, deployed backend, or live user data.

A few practical distinctions are important:
- AI bill scanning extracts information to assist data entry; it does not make a payment.
- Recurring bill auto-posting creates expense records; it does not debit a bank account.
- Settlement records track payments entered by users; they do not transfer funds.
- Spreadsheet AI mapping assists with column interpretation; review imported rows before saving.
- The supplied source includes PDF-generation dependencies, but the presence of a dependency alone
  does not mean every report or screen currently exports to PDF.
- Production availability of authentication providers, AI features and PWA installation depends on
  the relevant service and deployment configuration.
Roadmap ideas
Potential future enhancements, not claims about currently implemented functionality:
- Bank and UPI statement import with transaction matching.
- Recurring income and subscription tracking.
- More granular family roles and permissions.
- Configurable budget alerts and due-date notifications.
- Advanced settlement optimization and payment integrations.
- Receipt storage and searchable document history.
- More detailed financial forecasting and savings goals.
- Automated test coverage for critical financial workflows.
- Deployment, monitoring and backup automation.
Contributing
Contributions, bug reports and feature suggestions are welcome. For substantial changes, consider
opening an issue first to discuss the proposed behavior and database implications.

When contributing:
1. Keep family-level data access consistent with the existing RLS model.
2. Validate user input at the application and server boundaries.
3. Do not expose server-only credentials to client code.
4. Include or update database migrations when changing the data model.
5. Test expense, income, settlement and recurring-payment workflows carefully.
License
No license file was included in the supplied source archive. Add a LICENSE file before presenting
the repository as open source, and choose terms that match how you want others to use the project.
<p align="center">
  <strong>FamilyPurse</strong><br>
  One place for your family's finances.
</p>

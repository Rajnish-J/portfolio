/* Every build on the site. The order here is the order of /builds, and the numbers come from it.
   A project with a `parent` is a product of that one: it is listed under it and keeps its own page.
   /builds shows only the title and `summary`; everything else is for the project's own page, where
   a section without data is not drawn. */

export type Point = { title?: string; text: string }

export type Project = {
  slug: string
  category: 'personal' | 'professional'
  parent?: string
  title: string
  kind: string
  // three or four lines, for the lists
  summary: string
  // one line, for the home page and the Outcome section
  impact: string
  // the few names worth showing in a list
  stack: string[]
  facts?: { label: string; value: string }[]
  links?: { label: string; href: string }[]
  motto?: string
  overview: string[]
  problem?: string[]
  audience?: Point[]
  features?: Point[]
  contributions: Point[]
  highlights?: Point[]
  outcome?: string[]
  takeaways?: string[]
  techStack?: { area: string; items: string[] }[]
}

export const projects: Project[] = [
  {
    slug: 'harness',
    category: 'personal',
    title: 'Harness — AI Coding-Agent Platform',
    kind: 'Personal — AI coding-agent platform',
    summary:
      'A full-stack AI coding-agent platform built from scratch to understand production agent systems end-to-end — a provider-agnostic LLM core, sandboxed tools, and a visual multi-agent workflow builder.',
    impact:
      'A working multi-surface agent platform — chat, visual workflow builder, MCP tools, and a credentials vault — built solo to understand how production coding-agent systems are engineered.',
    stack: ['Python', 'FastAPI', 'TypeScript', 'Next.js', 'PostgreSQL', 'Docker', 'LangGraph'],
    facts: [
      { label: 'Role', value: 'Solo developer, full stack' },
      { label: 'Type', value: 'Personal project' },
      { label: 'Timeline', value: 'August 2026 – Present' },
      { label: 'Platform', value: 'Web' },
    ],
    overview: [
      "Designed and independently built Harness to understand production agent systems end-to-end. A Python/FastAPI backend owns the agent's decide → act → observe loop, tool execution, and safety guardrails, communicating with a Next.js/TypeScript frontend over a streamed HTTP boundary.",
      'Built to learn by doing — several AI coding-agent harnesses already exist in the market, but building one from scratch was the most direct way to understand how large AI platforms engineer these systems under the hood.',
    ],
    contributions: [
      {
        text: "Built a provider-agnostic LLM abstraction (Anthropic/OpenAI) that keeps each provider's native tool-calling shape instead of a translated common format.",
      },
      {
        text: 'Built a sandboxed tool layer for file, git, shell, and search operations, and a visual workflow builder (LangGraph DAG engine + React Flow canvas) checkpointed to PostgreSQL via Drizzle ORM.',
      },
      {
        text: 'Added Model Context Protocol support for external tool servers and an AES-256-GCM encrypted credentials vault for third-party integrations.',
      },
      {
        text: 'Currently building project-level isolation: cloning a GitHub repo into a managed workspace and provisioning a per-project Docker container for reproducible agent-run shell commands, with automatic fallback to host execution.',
      },
    ],
  },
  {
    slug: 'task-tracker',
    category: 'personal',
    title: 'Task Tracker',
    kind: 'Personal — tasks, money and health in one workspace',
    summary:
      'One workspace for tasks, money and health, with team boards, an AI assistant and a companion Android app. It began as a customizable Kanban board and grew into a full product, taken from idea to deployment on my own.',
    impact:
      'A live product on web and Android, with one login for project boards, personal finance and health tracking.',
    stack: ['Next.js 16', 'React Native', 'TypeScript', 'PostgreSQL', 'AI SDK', 'Playwright'],
    facts: [
      { label: 'Role', value: 'Solo developer, full stack' },
      { label: 'Type', value: 'Personal project' },
      { label: 'Timeline', value: 'June 2026 – December 2026' },
      { label: 'Platform', value: 'Responsive web and Android' },
    ],
    links: [
      { label: 'Visit it live', href: 'https://task-tracker-gray-mu.vercel.app' },
      { label: 'View the code', href: 'https://github.com/Rajnish-J/Task-Tracker' },
    ],
    motto: 'One workspace for your tasks, money and health.',
    overview: [
      'Task Tracker brings project boards, personal finance and health tracking into one application with one login. It has team workspaces, two personal trackers, an AI assistant and an Android app.',
    ],
    problem: [
      'Everyday planning is usually scattered: tasks in one app, expenses in a spreadsheet, meals and workouts somewhere else. I built Task Tracker to put them in one place, with a consistent interface and settings that follow the user across devices.',
    ],
    audience: [
      {
        title: 'Individuals',
        text: 'People who want to manage their work, spending and health together.',
      },
      { title: 'Small teams', text: 'Groups that need shared boards with controlled access.' },
    ],
    features: [
      {
        title: 'Tasks',
        text: 'Sections, projects and custom Kanban columns, with priorities, tags, due dates and checklists. Dashboard and timeline views show the wider picture.',
      },
      {
        title: 'Teams',
        text: 'Invite members and control what each person can do, across the whole team or for a single project.',
      },
      {
        title: 'Finance',
        text: 'Income, expenses and transfers across accounts, with budgets, recurring payments and reports. Balances carry forward each month, and existing Excel records can be imported.',
      },
      {
        title: 'Health',
        text: 'Meals, water, steps, workouts and weight against personal targets, supported by a dataset of over 5,000 Indian foods.',
      },
      {
        title: 'AI assistant',
        text: 'Create, find and update tasks in plain language. Large deletions wait for the user’s confirmation.',
      },
      {
        title: 'Android app',
        text: 'A companion React Native app covering all three modules and the assistant, with local reminders for tasks, payments and water.',
      },
    ],
    contributions: [
      {
        title: 'Design and API',
        text: 'Designed the data model, the interface and the versioned REST API used by the Android app.',
      },
      {
        title: 'Web and Android',
        text: 'Built the web app, and an Android app that shares its types and validation rules.',
      },
      {
        title: 'AI assistant',
        text: 'Developed the assistant with 15 workspace actions and a backup model from a second provider.',
      },
      {
        title: 'Security',
        text: 'Google and email sign-in, database row-level security, and AES-256-GCM field encryption with a separate key for each user or team.',
      },
      {
        title: 'Quality',
        text: 'Wrote more than 1,300 automated tests and set up CI checks for every pull request.',
      },
    ],
    highlights: [
      {
        title: 'Accurate money',
        text: 'Amounts are stored as whole paise, never decimals. Balances are calculated from the transactions, so a stored total can never fall out of step.',
      },
      {
        title: 'A dependable assistant',
        text: 'Early testing showed that replies could be lost and that the assistant was offered the wrong tools for 17 of 24 everyday phrases. I moved replies to server-side saved turns and replaced the guesswork with a fixed set of tools.',
      },
      {
        title: 'Reliable health history',
        text: 'Each food entry keeps its own copy of the nutrition values, so later catalog edits never change past records.',
      },
    ],
    techStack: [
      {
        area: 'Web',
        items: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS', 'shadcn/ui'],
      },
      { area: 'Mobile', items: ['React Native', 'Expo'] },
      { area: 'Data and auth', items: ['PostgreSQL (Neon)', 'Drizzle ORM', 'Better Auth'] },
      { area: 'AI', items: ['Vercel AI SDK', 'Groq', 'Gemini'] },
      {
        area: 'Quality and delivery',
        items: ['Vitest', 'Jest', 'Playwright', 'GitHub Actions', 'Vercel'],
      },
    ],
  },
  {
    slug: 'hospify',
    category: 'personal',
    title: 'Hospify — Hospital Management System',
    kind: 'Personal — my first full-stack project',
    summary:
      'A web application that lets patients book and manage hospital appointments online. I built it during my training to learn how a complete application fits together, from database to API to user interface.',
    impact:
      'My first end-to-end application, and the foundation for the projects that followed: APIs, a user interface, a relational database and containers.',
    stack: ['Java 17', 'Spring Boot', 'React', 'MySQL', 'Docker', 'Kubernetes'],
    facts: [
      { label: 'Role', value: 'Solo developer' },
      { label: 'Type', value: 'Training project' },
      { label: 'Timeline', value: 'September 2024 – February 2025' },
      { label: 'Platform', value: 'Web, designed for desktop' },
    ],
    links: [
      {
        label: 'Backend code',
        href: 'https://github.com/Rajnish-J/Hospify-TrainingProject-Backend',
      },
      {
        label: 'Frontend code',
        href: 'https://github.com/Rajnish-J/Hospify-TrainingProject-Frontend',
      },
      {
        label: 'Frontend image',
        href: 'https://hub.docker.com/r/rajnish7102/hospify-reactapp',
      },
      { label: 'Backend image', href: 'https://hub.docker.com/r/rajnish7102/spring-deploy' },
    ],
    motto: 'A great place to receive care.',
    overview: [
      'Hospify is where I moved from studying concepts to building something that works end to end. Patients can handle their own bookings, from checking a date to downloading their appointment history.',
    ],
    problem: [
      'Booking a hospital visit often means phone calls, waiting, and not knowing whether a day is already full. Hospify puts that process in one place, under the patient’s control.',
    ],
    audience: [
      {
        title: 'Patients',
        text: 'People who want to manage their own bookings without depending on a front desk.',
      },
    ],
    features: [
      { title: 'Accounts', text: 'Sign up, log in and manage a personal profile.' },
      { title: 'Availability', text: 'Check whether a date is available before booking.' },
      {
        title: 'Appointments',
        text: 'Choose a doctor, then book, reschedule or cancel an appointment.',
      },
      { title: 'Search', text: 'Find appointments by date or date range.' },
      { title: 'Export', text: 'Download appointment history as PDF, Excel or CSV.' },
    ],
    contributions: [
      {
        title: 'Data model',
        text: 'Designed the relationships between patients, doctors, appointments and hospitals.',
      },
      {
        title: 'Backend',
        text: 'Developed the REST APIs in Spring Boot using a layered structure.',
      },
      { title: 'Frontend', text: 'Built the React interface and connected it to the backend.' },
      {
        title: 'Validation',
        text: 'Wrote validation and custom error handling for patient and booking details.',
      },
      {
        title: 'Containers',
        text: 'Containerised both applications with Docker and wrote the Kubernetes deployment files.',
      },
    ],
    highlights: [
      {
        title: 'Structuring a backend',
        text: 'Separating controllers, services, business logic and data access made the code easier to change and debug.',
      },
      {
        title: 'Working with relational data',
        text: 'I learned to map relationships with JPA and write custom queries.',
      },
      {
        title: 'Connecting both sides',
        text: 'Handling CORS, API responses and shared state with React Context showed me how the frontend and backend depend on each other.',
      },
      {
        title: 'Validating twice',
        text: 'Checks in the browser help the user, while checks on the server protect the data.',
      },
      {
        title: 'Beyond “it works on my machine”',
        text: 'Docker and Kubernetes gave me my first look at how software is packaged and deployed.',
      },
    ],
    takeaways: [
      'Build in small steps. The project began as a backend with one table, then grew into APIs, a user interface and containers.',
      'Feedback improves the work. Review rounds led me to rework validations, queries and screens.',
      'Getting stuck is part of learning. Login and state updates took several attempts, and taught me to debug patiently.',
      'I can now see what I would improve: password hashing, token-based authentication, automated tests and a mobile-first layout.',
    ],
    techStack: [
      { area: 'Frontend', items: ['React', 'React Bootstrap'] },
      { area: 'Backend', items: ['Java 17', 'Spring Boot', 'Spring Data JPA'] },
      { area: 'Data', items: ['MySQL'] },
      { area: 'Delivery', items: ['Docker', 'Kubernetes'] },
    ],
  },
  {
    slug: 'infragenie',
    category: 'professional',
    title: 'InfraGenie',
    kind: 'Office work — enterprise cloud governance platform',
    summary:
      'The enterprise platform where a company requests, approves, builds and governs its cloud infrastructure. Employees describe what they need in a guided form or an AI chat, and the platform team provisions it through Terraform or Azure DevOps.',
    impact:
      'Cut organizational cloud spend by ~70% and access-provisioning turnaround by ~80%, with one place to see who can do what.',
    stack: ['Next.js 16', 'TypeScript', 'PostgreSQL', 'AI SDK', 'Terraform', 'Azure DevOps'],
    facts: [
      { label: 'Role', value: 'Full-stack developer' },
      { label: 'Type', value: 'Enterprise platform, Synergech' },
      { label: 'Timeline', value: 'December 2025 – December 2026' },
      { label: 'Platform', value: 'Responsive web' },
    ],
    motto: 'Make infrastructure self-service, and keep the platform team in control.',
    overview: [
      'InfraGenie gives a company one place to ask for cloud infrastructure, get it approved, have it built and keep track of it afterwards. Each request goes to the right approvers, and the platform team provisions it from the same workspace.',
      'It is the main product of its family. Infra0, the public SaaS edition, grew from the same foundation.',
    ],
    problem: [
      'Cloud requests usually travel through email, chat messages and tickets, so details are easy to miss and approvals are hard to trace. Costs, licences, devices and access live in separate portals. InfraGenie brings them into one picture.',
    ],
    audience: [
      { title: 'Employees', text: 'Request resources and access, and follow progress.' },
      {
        title: 'Platform and DevOps engineers',
        text: 'Review, provision and maintain infrastructure.',
      },
      { title: 'Managers', text: 'Approve requests and watch budgets.' },
      { title: 'Administrators', text: 'Control roles, permissions and organizations.' },
    ],
    features: [
      {
        title: 'Guided requests',
        text: 'Infrastructure requests with approval policies, risk levels and a work queue.',
      },
      {
        title: 'AI chat',
        text: 'Specialist agents for tickets, cost, devices, licences and access groups.',
      },
      {
        title: 'Terraform workspaces',
        text: 'An editor, terminal and version control in the browser, with a registry of reusable modules.',
      },
      {
        title: 'Cost and drift',
        text: 'Cost analysis, drift reports and licence visibility.',
      },
      {
        title: 'Access packages',
        text: 'Time-limited access with approvals and an audit trail.',
      },
    ],
    contributions: [
      {
        title: 'Role-based access control',
        text: 'My largest piece of work: clear roles and a catalog of fine-grained permissions, managed from one screen. The server checks the same permission the interface uses to show or hide a button.',
      },
      {
        title: 'Self-service access',
        text: 'A My Access page where people see their role and projects and can request more, with reviewer approval and time-limited access packages.',
      },
      {
        title: 'Multi-organization support',
        text: 'An organization switcher, an onboarding wizard, and scoping of projects, tickets, AI chats and activity to the active organization.',
      },
      {
        title: 'AI agent permissions',
        text: 'Separate permissions for each specialist agent, applied in the chat, the agent picker and the delegation between agents.',
      },
      {
        title: 'Smarter request forms',
        text: 'Suggestions drawn from project data, live Azure lists and naming conventions. Routine values are filled in, and anything that grants access stays a human choice.',
      },
      {
        title: 'Quality and release',
        text: 'Introduced end-to-end testing with Playwright, unit tests for business rules, and pipeline checks that let the team preview permission changes before applying them.',
      },
    ],
    highlights: [
      {
        title: 'Permissions without disruption',
        text: 'New permissions were matched to the roles that could already perform each action, so everyone kept their access from day one. Changes can be previewed, and an administrator’s own edits are always kept.',
      },
      {
        title: 'Tenancy, built in layers',
        text: 'Support for several organizations went in step by step: the database first, then shared guards, then one feature area at a time. That kept a large change easy to review.',
      },
      {
        title: 'One path from interface to database',
        text: 'Components call services, services call thin API routes, and every route checks session, permission and organization in the same way.',
      },
      {
        title: 'Agents follow the same rules',
        text: 'An orchestrator delegates to specialist agents, each with its own tools and the same access rules as the rest of the product.',
      },
    ],
    outcome: [
      'Cut organizational cloud and billing spend by ~70% and reduced access-provisioning turnaround by ~80%.',
      'The permission screen became the single source of truth for who can see and do what, and new features now have a standard way to answer three questions: who is asking, what they are allowed to do, and which organization they are in.',
    ],
    takeaways: [
      'Hiding a button is not security. The server has to enforce the same rule.',
      'A safe migration path matters as much as the new design.',
      'AI agents need the same access rules as buttons and APIs.',
      'Automation should fill in the routine parts and leave access decisions to people.',
    ],
    techStack: [
      {
        area: 'Frontend',
        items: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS', 'shadcn/ui', 'Zustand'],
      },
      {
        area: 'Backend',
        items: ['Bun', 'WebSockets', 'PostgreSQL', 'Drizzle ORM', 'Better Auth'],
      },
      { area: 'AI', items: ['Vercel AI SDK', 'Multi-agent orchestration'] },
      { area: 'Infrastructure', items: ['Terraform', 'Docker', 'NGINX', 'Azure DevOps'] },
      { area: 'Quality', items: ['Playwright', 'Vitest'] },
    ],
  },
  {
    slug: 'infra0',
    category: 'professional',
    parent: 'infragenie',
    title: 'Infra0',
    kind: 'Office work — public SaaS platform',
    summary:
      'The public SaaS edition of InfraGenie, open to anyone. Describe your cloud infrastructure in plain English, and an AI agent writes the Terraform, validates it, and helps you plan and deploy it from one browser workspace.',
    impact:
      'Grew from an empty repository into a multi-cloud product with an AI workspace, team controls and paid plans.',
    stack: ['Next.js 16', 'TypeScript', 'AI SDK', 'Monaco Editor', 'OpenTofu', 'Docker'],
    facts: [
      { label: 'Role', value: 'Full-stack developer, from week one' },
      { label: 'Type', value: 'Public SaaS product, Synergech' },
      { label: 'Timeline', value: 'December 2025 – July 2026' },
      { label: 'Platform', value: 'Responsive web' },
    ],
    links: [{ label: 'Visit Infra0', href: 'https://home.infra0.ai' }],
    motto: 'Go from an idea to deployable infrastructure in one workspace.',
    overview: [
      'Infra0 is an AI-powered Infrastructure as Code platform for Terraform and OpenTofu. The editor, terminal, chat and version control share one browser workspace, so a user can go from a sentence to a deployment without leaving it.',
    ],
    problem: [
      'Terraform is powerful but slow to learn. Engineers move between documentation, an editor, a terminal, a cloud console and a Git provider, and teams often rewrite the same modules. Infra0 puts the whole path in one place.',
    ],
    audience: [
      { title: 'Individual developers', text: 'Learning Terraform, or getting faster at it.' },
      {
        title: 'DevOps and cloud engineers',
        text: 'Working across Azure, AWS and Google Cloud.',
      },
      { title: 'Teams', text: 'Needing shared projects, roles and approved modules.' },
    ],
    features: [
      {
        title: 'An AI agent that does the work',
        text: 'It reads and writes files, runs Terraform and creates pull requests.',
      },
      {
        title: 'Three AI modes',
        text: 'Agent mode completes multi-step work, Direct mode answers quickly without tools, and Manual mode asks for approval before each tool runs.',
      },
      {
        title: 'A full workspace',
        text: 'A code editor with live terminal output, and GitHub and Azure DevOps integration.',
      },
      {
        title: 'Safer infrastructure',
        text: 'A module registry, drift detection, cost estimates and security scanning.',
      },
      {
        title: 'Built for teams',
        text: 'Projects, groups, roles and activity history, with individual, team and enterprise plans.',
      },
    ],
    contributions: [
      {
        title: 'Product foundation',
        text: 'Set up the application in its first week and built the first sign-in page, dashboard, projects, tickets, credentials, activity stream and settings, then connected them to real APIs.',
      },
      {
        title: 'AI chat experience',
        text: 'Speech-to-text prompts, a view of token usage, context limits, and a stop button that works from interface to server.',
      },
      {
        title: 'Access control',
        text: 'The original role-based access system for projects, workspaces, chat, terminal, modules and navigation.',
      },
      {
        title: 'Teams and modules',
        text: 'Organizations and groups, connected to the module registry so teams control who uses which modules.',
      },
      {
        title: 'Insight and onboarding',
        text: 'Token usage dashboards, activity logs with CSV export, subscription plan screens and the first guided product tour.',
      },
      {
        title: 'Testing',
        text: 'Introduced Playwright, covering the main user journeys and mobile layouts.',
      },
    ],
    highlights: [
      {
        title: 'Stopping an AI response properly',
        text: 'Hiding the text is not enough, because the model keeps running and using tokens. I added server-side tracking of active requests and a dedicated stop endpoint, so cancelling in the browser also ends the work on the server.',
      },
    ],
    outcome: [
      'Infra0 grew from an empty repository into a multi-cloud product with an AI workspace, team controls and paid plans. The same foundation went on to support the enterprise platform, InfraGenie.',
    ],
    takeaways: [
      'Early structure pays off. Modular components made later features quicker to add.',
      'AI products need clear controls: stop, limits, approvals and visible usage.',
      'Permissions are easier to design early than to add later.',
      'Owning a feature from database to interface leads to better decisions at each layer.',
    ],
    techStack: [
      {
        area: 'Frontend',
        items: ['Next.js 16', 'React 19', 'TypeScript', 'Monaco Editor', 'xterm.js'],
      },
      { area: 'Backend', items: ['Bun', 'WebSockets', 'PostgreSQL', 'Drizzle ORM'] },
      { area: 'AI', items: ['Vercel AI SDK'] },
      { area: 'Infrastructure', items: ['Terraform', 'OpenTofu', 'Docker'] },
      { area: 'Quality', items: ['Playwright'] },
    ],
  },
  {
    slug: 'infra-landing',
    category: 'professional',
    parent: 'infra0',
    title: 'Infra0 Landing Page',
    kind: 'Office work — product website',
    summary:
      'The first public website for Infra0. It explains an AI-powered cloud platform to both engineers and non-specialists, and guides visitors to sign up, read the documentation or contact the team.',
    impact: 'Gave Infra0 its first public website, and a base the wider team continued to develop.',
    stack: ['Next.js 15', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'Motion'],
    facts: [
      { label: 'Role', value: 'Frontend developer' },
      { label: 'Type', value: 'Product website, Synergech' },
      { label: 'Timeline', value: 'February – July 2026' },
      { label: 'Platform', value: 'Desktop and mobile browsers' },
    ],
    motto: 'Ideate. Prompt. Deploy.',
    overview: [
      'Infra0 turns plain-English prompts into Terraform that users can review and deploy to AWS, Azure or Google Cloud from the browser. I built the first version of the website that introduces it to the public.',
    ],
    problem: [
      'Setting up cloud infrastructure usually takes specialist knowledge, local tooling and several disconnected products. The website had to make a technical product clear to everyone who might need it.',
    ],
    audience: [
      { title: 'Engineers', text: 'DevOps, cloud and platform engineers.' },
      { title: 'Startups and developers', text: 'Teams without Terraform expertise.' },
      { title: 'Enterprises', text: 'Organizations that need access control and compliance.' },
    ],
    contributions: [
      {
        title: 'The initial site',
        text: 'Adapted a commercial template into a branded product website with home, pricing, about, FAQ and contact pages.',
      },
      {
        title: 'Feature showcase',
        text: 'A scroll-based section with screenshots, product videos and a full-screen image viewer.',
      },
      {
        title: 'Product storytelling',
        text: 'A hero demo video and a moving strip of integration logos.',
      },
      {
        title: 'The Infra0 rebrand',
        text: 'Delivered across the logo, navigation, page content, metadata and product links.',
      },
      {
        title: 'Light and dark modes',
        text: 'Integrated both, with an animated transition between them.',
      },
    ],
    highlights: [
      {
        title: 'Content apart from layout',
        text: 'Page copy lives in typed content files, separate from the interface components, so text can change without touching the layout.',
      },
      {
        title: 'No server to run',
        text: 'The site is exported as static files and deployed to Azure Static Web Apps, so it needs no application server.',
      },
    ],
    techStack: [
      {
        area: 'Frontend',
        items: ['Next.js 15', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'Radix UI'],
      },
      { area: 'Content and motion', items: ['MDX', 'Motion'] },
      { area: 'Delivery', items: ['Azure Static Web Apps', 'Azure DevOps'] },
    ],
  },
  {
    slug: 'infra-docs',
    category: 'professional',
    parent: 'infra0',
    title: 'InfraDocs',
    kind: 'Office work — documentation portal',
    summary:
      'A documentation portal that brings onboarding, how-to guides and API references for the InfraGenie platform into one browsable website, so new users can get started on their own.',
    impact:
      'Established the content structure, navigation and reading experience that were later brought into the main product.',
    stack: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS'],
    facts: [
      { label: 'Role', value: 'Frontend developer' },
      { label: 'Type', value: 'Documentation portal, Synergech' },
      { label: 'Status', value: 'Prototype, now part of InfraGenie' },
      { label: 'Platform', value: 'Web, desktop first' },
    ],
    motto: 'One clear place to learn, set up and integrate.',
    overview: [
      'InfraDocs collects everything a new user needs in three sections: Getting Started, Guides and API Reference. I built it to explore how the platform could offer a simple, self-service way to learn.',
    ],
    problem: [
      'Infrastructure platforms involve many concepts: cloud credentials, Terraform modules, deployments, state, access control and APIs. Organised documentation lets new users find answers without waiting for someone else.',
    ],
    audience: [
      {
        title: 'DevOps, cloud and platform engineers',
        text: 'Using the platform day to day.',
      },
      { title: 'Developers', text: 'Integrating through the REST API and webhooks.' },
      { title: 'New team members', text: 'Learning how everything fits together.' },
    ],
    features: [
      {
        title: 'Guided onboarding',
        text: 'An introduction, setup instructions and a quick start guide.',
      },
      {
        title: 'Practical guides',
        text: 'Infrastructure setup, reusable modules, and best practices for security, state and cost.',
      },
      { title: 'Developer reference', text: 'REST API, webhooks and authentication.' },
      {
        title: 'Easy navigation',
        text: 'A collapsible sidebar, active-page highlighting and breadcrumbs.',
      },
      {
        title: 'Comfortable reading',
        text: 'A light and dark theme that remembers the reader’s choice.',
      },
    ],
    contributions: [
      {
        title: 'Interface',
        text: 'Designed and built the portal, from layout and navigation to the article pages.',
      },
      {
        title: 'Data-driven content',
        text: 'One structured JSON file powers the sidebar, overview page, articles and breadcrumbs.',
      },
      {
        title: 'One route for every article',
        text: 'A new page needs only a content entry, and no new page component.',
      },
      {
        title: 'Reusable components',
        text: 'Typed React components for the navbar, sidebar and theme provider.',
      },
    ],
    highlights: [
      {
        title: 'Documentation that can grow',
        text: 'Separating content from presentation means articles can be added or reorganised in one place, while the navigation and page design stay consistent.',
      },
    ],
    outcome: [
      'InfraDocs began as a standalone application. Its features were then moved into InfraGenie itself, bringing the documentation closer to the product it supports.',
    ],
    techStack: [
      {
        area: 'Frontend',
        items: [
          'Next.js 16 (App Router)',
          'React 19',
          'TypeScript',
          'Tailwind CSS',
          'Lucide Icons',
        ],
      },
    ],
  },
  {
    slug: 'claude-code-marketplace',
    category: 'professional',
    title: 'Claude Code Analytics & Marketplace',
    kind: 'Office work — AI adoption analytics and governance',
    summary:
      'One platform to understand and govern how an organization uses Claude Code: usage, cost and seat allocation, plus a marketplace of skills and agents that teams can download for the framework they are starting with.',
    impact:
      'Gave leadership real-time visibility into AI-tool adoption, and gave teams one place to reuse skills and agents.',
    stack: ['Next.js 16', 'TypeScript', 'PostgreSQL', 'Azure AI Foundry', 'MCP', 'Grafana'],
    facts: [
      { label: 'Role', value: 'Lead contributor, full stack' },
      { label: 'Type', value: 'Internal product, Synergech' },
      { label: 'Platform', value: 'Responsive web' },
    ],
    motto: 'Make AI-assisted development measurable, reusable and safe.',
    overview: [
      'The platform helps engineering teams understand how they use Claude Code: what gets done, where people need support and what it costs. It also manages seats, and keeps the organization’s own skills and agents in one marketplace.',
      'Two products grew out of it: Orka, which runs those agents as workflows, and a VS Code extension that brings the same work into the editor.',
    ],
    problem: [
      'AI tools spread quickly, but it was hard to see whether they improved results or to connect their cost to people and outcomes. Useful prompts, skills and agents stayed with the individuals who wrote them.',
    ],
    audience: [
      {
        title: 'Engineering managers',
        text: 'Team health, coaching priorities and comparisons.',
      },
      {
        title: 'Developers',
        text: 'Personal analytics, learning suggestions, and reusable skills and agents.',
      },
      { title: 'Administrators', text: 'User access, Claude seats, return on investment.' },
    ],
    features: [
      {
        title: 'Marketplace by framework',
        text: 'Skills and agents are mapped to frameworks. A team starting a proof of concept with FastAPI and React picks that stack, downloads the matching set as a zip, and starts with the organization’s best practices in place.',
      },
      {
        title: 'Team analytics',
        text: 'Claude Code reports become dashboards for outcomes, work patterns and response times, with member profiles and side-by-side comparison.',
      },
      {
        title: 'Cost, seats and value',
        text: 'Token use and cost by person and model, seat management, and an ROI dashboard with a savings calculator.',
      },
      {
        title: 'AI Coach',
        text: 'Practice scores, context health, skill recommendations, learning cards and achievements turn usage data into practical advice.',
      },
      {
        title: 'AI chat assistant',
        text: 'Answers questions about analytics, workflows, skills and the marketplace.',
      },
      {
        title: 'Skills and agents library',
        text: 'Create, categorise, version and fork them, generate new ones with AI, or group them into projects with per-user access.',
      },
    ],
    contributions: [
      {
        title: 'Analytics',
        text: 'Built the report and token parsing, and many of the dashboards.',
      },
      {
        title: 'Skills and agents libraries',
        text: 'Delivered the database, APIs and interface end to end.',
      },
      {
        title: 'AI Coach and chat',
        text: 'Built the scoring, recommendations, achievements and saved conversations.',
      },
      {
        title: 'AI integrations',
        text: 'Created one interface for OpenAI, Azure OpenAI and Anthropic, and connected Azure AI Foundry agents and remote MCP servers.',
      },
      {
        title: 'Access control',
        text: 'Implemented role-based permissions across pages and APIs.',
      },
    ],
    highlights: [
      {
        title: 'Free to change AI provider',
        text: 'A shared model interface lets teams switch providers without rewriting what is built on top of it.',
      },
      {
        title: 'Connecting external tools safely',
        text: 'New MCP tools start disabled, are treated as able to make changes, and require approval.',
      },
    ],
    outcome: [
      'What began as a reporting dashboard became a single platform where teams can measure AI use, improve their habits and share what works. Leadership can see adoption in real time and allocate seats from data.',
    ],
    takeaways: [
      'Usage data helps people only when it turns into advice they can act on.',
      'Sharing skills by framework gives a new project a head start.',
      'Building useful agents takes more than connecting a model. Clear permissions and visible costs matter just as much.',
    ],
    techStack: [
      {
        area: 'Frontend',
        items: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS', 'shadcn/ui', 'Zustand'],
      },
      { area: 'Visualisation', items: ['Recharts', 'Grafana'] },
      {
        area: 'Backend',
        items: ['Next.js API routes', 'Drizzle ORM', 'PostgreSQL (Neon)', 'Better Auth'],
      },
      {
        area: 'AI',
        items: ['OpenAI', 'Azure OpenAI', 'Anthropic', 'Azure AI Foundry', 'MCP'],
      },
      { area: 'Infrastructure', items: ['Azure App Service', 'Azure Pipelines', 'Docker'] },
    ],
  },
  {
    slug: 'agent-workflow-orchestration',
    category: 'professional',
    parent: 'claude-code-marketplace',
    title: 'Orka — Workflow Orchestration',
    kind: 'Office work — agent workflow builder',
    summary:
      'The workflow module of the Claude Code platform. Teams take skills and agents from the marketplace, connect them on a drag-and-drop canvas, and run them as supervised workflows with people approving the important steps.',
    impact:
      'Lets teams run multi-step agent work end to end, with human approval and a full history of every run.',
    stack: ['Next.js 16', 'TypeScript', 'React Flow', 'PostgreSQL', 'Azure AI Foundry'],
    facts: [
      { label: 'Role', value: 'Lead contributor, full stack' },
      { label: 'Type', value: 'Internal product, Synergech' },
      { label: 'Platform', value: 'Responsive web' },
    ],
    overview: [
      'Orka lets teams design, run and supervise AI agents across software delivery and business processes. A workflow is drawn on a canvas, and each step can be an agent, a condition, a loop, a question or an approval.',
    ],
    problem: [
      'Agents worked as separate tools, each useful on its own. Orka gives them a common process, an approval step and an audit trail.',
    ],
    features: [
      {
        title: 'Visual builder',
        text: 'A drag-and-drop canvas with agent, condition, loop, variable, question, plan and approval nodes, and matching YAML and code views.',
      },
      {
        title: 'Run history',
        text: 'Every step with its inputs, outputs, tokens and cost.',
      },
      {
        title: 'Azure DevOps integration',
        text: 'Runs can start from a work item, and workflows can be pushed to a repository.',
      },
      {
        title: 'Developer workspace',
        text: 'A Docker-based VS Code environment where agents edit files while users review line-by-line changes and create checkpoints.',
      },
      {
        title: 'Plan-first delivery',
        text: 'A ready-made flow: story, quality check, plan, human approval, implementation, review, tests and release sign-off.',
      },
      {
        title: 'SDLC and business agents',
        text: 'A governed software delivery pipeline, and a library of agents for business tasks such as classification, extraction and compliance.',
      },
    ],
    contributions: [
      {
        title: 'Workflow engine',
        text: 'Built the canvas and the TypeScript engine that runs it, including branching, loops, pause and resume.',
      },
      {
        title: 'Reliability',
        text: 'Added a database-backed run queue with worker heartbeats and automatic recovery.',
      },
      {
        title: 'Human oversight',
        text: 'Built plan approval, release sign-off and approval for sensitive tool calls.',
      },
      {
        title: 'Safety controls',
        text: 'Tool permissions, secret redaction, audit logs, and limits on steps, time, tokens and cost.',
      },
      {
        title: 'Developer integrations',
        text: 'Connected Azure DevOps, GitHub and the VS Code workspace.',
      },
    ],
    highlights: [
      {
        title: 'Keeping agents under control',
        text: 'Agents handle the reasoning, while ordinary code controls step order, permissions and budgets. That makes runs easier to predict and inspect.',
      },
      {
        title: 'Handling long-running work',
        text: 'A run can outlast a web request or wait hours for a person. Runs live in a background queue and save their progress, so they can pause and continue.',
      },
    ],
    takeaways: [
      'Let models reason, and let ordinary code decide the order, the limits and the permissions.',
      'Saved progress and well-placed human decisions are what make agents dependable.',
    ],
    techStack: [
      { area: 'Frontend', items: ['Next.js 16', 'React 19', 'TypeScript', 'React Flow'] },
      { area: 'Backend', items: ['Next.js API routes', 'Drizzle ORM', 'PostgreSQL (Neon)'] },
      {
        area: 'AI',
        items: ['OpenAI', 'Azure OpenAI', 'Anthropic', 'Azure AI Foundry', 'MCP'],
      },
      { area: 'Infrastructure', items: ['Docker', 'Azure DevOps', 'GitHub'] },
    ],
  },
  {
    slug: 'vscode-agent-extension',
    category: 'professional',
    parent: 'claude-code-marketplace',
    title: 'VS Code Extension — SDLC Agent Governance',
    kind: 'Office work — agent workflows in the editor',
    summary:
      'Agent workflows inside VS Code, for developers who prefer their own Claude Code, Copilot or Codex. They sign in with GitHub and find the same projects and workflows they have in the web app.',
    impact:
      'Reduces context-switching by bringing governed agent workflows into the editor, in step with the web app.',
    stack: ['VS Code Extension API', 'TypeScript', 'LangGraph', 'FastAPI', 'MCP'],
    facts: [
      { label: 'Role', value: 'Lead developer, full stack' },
      { label: 'Type', value: 'Internal product, Synergech' },
      { label: 'Timeline', value: 'June 2026 – Present' },
      { label: 'Platform', value: 'VS Code extension and web' },
    ],
    motto: 'Let AI agents do the work, and keep people in control.',
    overview: [
      'The platform connects AI coding assistants to a governed workflow that takes a user story through planning, implementation, testing and review, with people approving the important steps.',
      'The extension and the web app share one backend, so a change made in one appears in the other.',
    ],
    problem: [
      'Development teams now use several AI coding assistants, and each works on its own. This gives them a shared process, a record of what changed and why, and project knowledge that carries over between sessions.',
    ],
    audience: [
      {
        title: 'Developers',
        text: 'Run stories and tasks with their preferred assistant inside VS Code.',
      },
      {
        title: 'Project owners and team leads',
        text: 'Design workflows, approve plans and track progress.',
      },
      { title: 'Administrators', text: 'Manage projects, access and Git connections.' },
    ],
    features: [
      {
        title: 'Choice of assistant',
        text: 'Each step can run in a different tool, such as planning in Claude Code and implementing in Copilot.',
      },
      {
        title: 'Approval and quality gates',
        text: 'People approve or reject plans, and a gate can stop a run that falls short.',
      },
      {
        title: 'Live run monitoring',
        text: 'Progress, tool calls, code changes and evaluation results in one place.',
      },
      {
        title: 'Project memory',
        text: 'Decisions and context are saved and reused in later runs.',
      },
      {
        title: 'Specialist chat assistants',
        text: 'Help with stories, workflows, agents and repositories, asking before they change existing data.',
      },
      {
        title: 'Connected delivery',
        text: 'GitHub, Azure Repos and Azure DevOps work items, with in-browser code viewing and editing.',
      },
    ],
    contributions: [
      {
        title: 'Most of the platform',
        text: 'From the first VS Code extension to the current web app, API and orchestration service.',
      },
      {
        title: 'Architecture',
        text: 'Designed the monorepo, with shared contracts and workflow models across the clients and API.',
      },
      {
        title: 'Workflow engine',
        text: 'Developed the Python and LangGraph engine that runs multi-step workflows and resumes from checkpoints.',
      },
      {
        title: 'Assistant integration',
        text: 'Built the link that hands workflow steps to AI assistants through a local MCP server.',
      },
      {
        title: 'Access, memory and monitoring',
        text: 'Implemented role-based access, project memory, repository sync, the workflow editor and live run monitoring.',
      },
      {
        title: 'Delivery',
        text: 'Set up an Azure DevOps pipeline that type-checks, lints, tests and packages the extension.',
      },
    ],
    techStack: [
      {
        area: 'Frontend',
        items: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'React Flow', 'Monaco Editor'],
      },
      {
        area: 'Backend',
        items: ['Fastify', 'Python', 'FastAPI', 'LangGraph', 'PostgreSQL', 'pgvector'],
      },
      {
        area: 'AI and cloud',
        items: ['Azure OpenAI', 'Azure AI Foundry', 'Vercel AI SDK', 'MCP'],
      },
      { area: 'Delivery', items: ['VS Code Extension API', 'Docker', 'Azure Pipelines'] },
    ],
  },
  {
    slug: 'autonomous-testing-platform',
    category: 'professional',
    title: 'ATG — Autonomous Testing Platform',
    kind: 'Office work — AI-powered test automation',
    summary:
      'Helps QA teams test web applications without writing automation scripts. A tester describes the steps in plain English, and the platform generates the browser code, runs it in a real browser and reports whether each step worked.',
    impact:
      'The API testing proof of concept showed a complete path from crawled page data to a finished test report.',
    stack: ['Python', 'FastAPI', 'LangGraph', 'OpenAI', 'Playwright', 'React'],
    facts: [
      { label: 'Role', value: 'API testing proof of concept' },
      { label: 'Type', value: 'Team project, Synergech' },
      { label: 'Timeline', value: 'February – April 2025' },
      { label: 'Platform', value: 'Desktop web' },
    ],
    motto: 'Describe the test, and let AI do the scripting.',
    overview: [
      'A tester provides the application’s address, test steps in plain English and the test data. ATG turns them into browser automation, runs it, and checks a screenshot after each step.',
    ],
    problem: [
      'Automated UI testing usually needs people who can write and maintain scripts, manual regression testing is slow, and API checks are often handled separately. ATG brings this work into one AI-assisted workflow.',
    ],
    audience: [
      { title: 'QA engineers and manual testers', text: 'Automate tests without scripting.' },
      { title: 'Developers and project teams', text: 'See what failed, and why.' },
    ],
    features: [
      {
        title: 'Plain-English UI testing',
        text: 'Steps such as “Click Add Customer” become executable Playwright code.',
      },
      {
        title: 'AI visual validation',
        text: 'A vision-capable model checks a screenshot after each step and explains its verdict.',
      },
      {
        title: 'Script reuse',
        text: 'Generated scripts are cached, so repeated steps can skip regeneration.',
      },
      {
        title: 'Test evidence',
        text: 'Screenshots, video recordings and step-level results support debugging.',
      },
    ],
    contributions: [
      {
        title: 'My part',
        text: 'I built the proof of concept for the API testing module: a standalone FastAPI service that turns web page crawl data into structured API test cases.',
      },
      {
        title: 'AI workflow',
        text: 'Designed a five-stage LangGraph pipeline: context summary, test generation, validation, execution and reporting.',
      },
      {
        title: 'Test generation',
        text: 'Built a rule-based generator that infers HTTP methods and creates headers, request bodies and assertions, including unauthorized-access tests.',
      },
      {
        title: 'Validation',
        text: 'Added a stage that completes partial test cases and adds endpoint-specific checks.',
      },
      {
        title: 'Reporting',
        text: 'Created PDF reports with pass and fail totals, response times and color-coded results.',
      },
    ],
    highlights: [
      {
        title: 'Works without the model',
        text: 'If the AI service is unavailable, the module switches to rule-based summaries.',
      },
      {
        title: 'Keeps large runs going',
        text: 'Each page is processed separately, so one page never holds up the rest.',
      },
    ],
    outcome: [
      'The proof of concept demonstrated an end-to-end path from crawled page data to a finished test report. Its execution stage used simulated responses, so the team could evaluate the full workflow before connecting it to live APIs.',
    ],
    takeaways: [
      'Combine AI with predictable rules, using each where it fits best.',
      'Design for the moment an external service does not answer.',
    ],
    techStack: [
      {
        area: 'My module',
        items: ['Python', 'FastAPI', 'LangGraph', 'OpenAI API', 'Pydantic', 'ReportLab'],
      },
      {
        area: 'Wider platform',
        items: [
          'React',
          'Tailwind CSS',
          'Playwright',
          'LangChain',
          'Azure OpenAI',
          'ChromaDB',
          'SQLAlchemy',
          'Azure Blob Storage',
        ],
      },
    ],
  },
  {
    slug: 'riskguard-ai',
    category: 'professional',
    title: 'RiskGuard AI',
    kind: 'Office work — AI-assisted underwriting (client project)',
    summary:
      'An underwriting assistant for a reinsurance company. It turns unstructured documents into structured data, researches the applicant on the web, and checks both against the client’s own rules, so the underwriter can decide with the evidence in front of them.',
    impact:
      'Reduced typical review time from up to 2 days to as little as ~15 minutes, with edge cases capped at ~1 hour — a reduction of roughly 90–98%.',
    stack: ['React', 'Python', 'FastAPI', 'Azure AI Foundry', 'Azure AI Search', 'PostgreSQL'],
    facts: [
      { label: 'Role', value: 'UI/UX design and deep research' },
      { label: 'Type', value: 'Client project, Synergech' },
      { label: 'Involvement', value: 'First half of the project' },
      { label: 'Platform', value: 'Web' },
    ],
    motto: 'The research is automated. The decision stays human.',
    overview: [
      'Reinsurance applications arrive as PDFs, spreadsheets and many other documents. RiskGuard AI reads them, cross-checks what they say against public information, and presents the findings for review. It began as a proof of concept named Underwriter AI, and was renamed at the client’s request.',
    ],
    problem: [
      'Underwriters reviewed applicant documents and researched each company by hand, taking from half a day to over two days per case. When a trucking company asks for cover, for example, someone has to confirm that the company is what its documents say it is.',
    ],
    audience: [
      {
        title: 'Underwriters',
        text: 'Review the evidence for each case and make the final decision.',
      },
    ],
    features: [
      {
        title: 'Documents to data',
        text: 'OCR, embeddings and language models turn PDFs and spreadsheets into structured data.',
      },
      {
        title: 'Deep research',
        text: 'The system searches the web for the applicant and compares what it finds with the original documents.',
      },
      {
        title: 'Rule evaluation',
        text: 'Each case is checked against rules provided by the client.',
      },
      {
        title: 'Evidence, not a verdict',
        text: 'The result is a checklist of findings, never a single yes or no. The underwriter makes the call.',
      },
    ],
    contributions: [
      {
        title: 'UI and UX',
        text: 'Designed the entire interface for the application.',
      },
      {
        title: 'Deep research algorithm',
        text: 'Worked on the research that looks up the applicant company on the web and cross-checks it against the source documents.',
      },
    ],
    highlights: [
      {
        title: 'Trust through cross-checking',
        text: 'The client’s documents are the original source, and web research is compared against them, so a mismatch is visible to the reviewer.',
      },
      {
        title: 'A person in the loop',
        text: 'Findings are grouped by rule, so an underwriter can see what was checked and focus on what needs judgement.',
      },
    ],
    techStack: [
      { area: 'Frontend', items: ['React.js'] },
      { area: 'Backend', items: ['Python', 'FastAPI', 'PostgreSQL'] },
      {
        area: 'AI',
        items: ['Azure AI Foundry', 'Azure AI Search', 'Azure Content Understanding'],
      },
    ],
  },
]

export const mainProjects = projects.filter((project) => !project.parent)

export const childrenOf = (slug: string) => projects.filter((project) => project.parent === slug)

/* everything that came out of a project, each product followed by its own */
export const familyOf = (slug: string): Project[] =>
  childrenOf(slug).flatMap((child) => [child, ...familyOf(child.slug)])

export const parentOf = (project: Project) =>
  projects.find((candidate) => candidate.slug === project.parent)

export const numberOf = (project: Project) =>
  String(mainProjects.indexOf(project) + 1).padStart(2, '0')

/* The home page mixes office and personal work, because phones show only the first three. A main
   project that is missing here comes last. */
const homeOrder = [
  'infragenie',
  'harness',
  'claude-code-marketplace',
  'task-tracker',
  'riskguard-ai',
  'hospify',
  'autonomous-testing-platform',
]
const homeRank = ({ slug }: Project) =>
  homeOrder.includes(slug) ? homeOrder.indexOf(slug) : homeOrder.length

export const homeProjects = [...mainProjects].sort((a, b) => homeRank(a) - homeRank(b))

const factOf = (project: Project, label: string) =>
  project.facts?.find((fact) => fact.label === label)?.value

/* What a list needs of a project. The lists run in the browser, so they are handed this and not the
   whole text of every page. */
export const toCard = (project: Project) => ({
  slug: project.slug,
  category: project.category,
  number: numberOf(project),
  title: project.title,
  kind: project.kind,
  summary: project.summary,
  impact: project.impact,
  stack: project.stack,
  timeline: factOf(project, 'Timeline'),
  role: factOf(project, 'Role'),
  family: familyOf(project.slug).map((member) => ({
    slug: member.slug,
    title: member.title,
    kind: member.kind,
    timeline: factOf(member, 'Timeline'),
  })),
})
export type ProjectCard = ReturnType<typeof toCard>

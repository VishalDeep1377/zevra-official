
# ZEVRA | Technology & Innovation Ecosystem

<p align="center">
  <strong>Explore. Learn. Research. Build. Create. Collaborate.</strong>
</p>

<p align="center">
  A connected technology ecosystem designed to bring artificial intelligence, education, research, software development, creativity, automation, and community together.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Public%20Website-9BAF9D?style=for-the-badge" alt="Platform" />
  <img src="https://img.shields.io/badge/Framework-Next.js%2015-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/Language-TypeScript-3178C6?style=for-the-badge&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Status-In%20Development-C49A61?style=for-the-badge" alt="Development status" />
</p>

<p align="center">
  <a href="#-overview">Overview</a> •
  <a href="#-ecosystem">Ecosystem</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-roadmap">Roadmap</a> •
  <a href="./docs/README.md"><strong>📚 Documentation & Progress</strong></a>
</p>

> 📖 **Developer Documentation**: Explore the complete [**Progress & Roadmap**](./docs/PROGRESS_AND_ROADMAP.md), [**Technical Architecture**](./docs/ARCHITECTURE.md), and [**Deployment Guide**](./docs/DEPLOYMENT_GUIDE.md).

---

## 01. Overview

**ZEVRA** is a technology and innovation ecosystem concept built around one central idea: making technology, artificial intelligence, learning, and building more connected and accessible.

Instead of treating AI discovery, education, development, research, creative work, and collaboration as separate experiences, ZEVRA aims to bring them together through one connected platform.

The long-term vision is to create an environment where people can:

- Discover useful AI tools and technologies.
- Learn new skills through structured and personalized learning.
- Research information and work with data.
- Build software products and experiments.
- Create digital content and creative assets.
- Automate repetitive workflows.
- Connect with developers, creators, learners, and innovators.

The current repository contains the **public-facing website foundation** for this ecosystem.

> **Project status:** The public website structure and frontend foundation are implemented. The complete ecosystem, including its proposed AI-powered services, backend infrastructure, user accounts, and automation capabilities, is still part of the development roadmap.

---

## 02. Vision & Mission

### Vision

To build a connected technology ecosystem where knowledge, intelligence, creativity, and innovation work together.

### Mission

To reduce the gap between discovering technology and using it to create something meaningful.

### Core principles

| Principle | Meaning |
|---|---|
| Accessibility | Make technology easier to discover and understand. |
| Learning | Encourage continuous learning and practical development. |
| Innovation | Support experimentation and original ideas. |
| Intelligence | Use AI responsibly to improve workflows. |
| Collaboration | Connect people and ideas through community. |
| Transparency | Communicate platform capabilities honestly. |

---

## 03. The ZEVRA Ecosystem

ZEVRA is organized into eight interconnected divisions.

These divisions represent the planned ecosystem structure. Their descriptions explain the intended direction of the platform and should not be interpreted as confirmation that every feature is currently available.

### 1. Intelligence

**The AI command center**

A planned environment for interacting with AI models and using intelligent assistance for everyday and advanced tasks.

Proposed capabilities:

- AI-powered conversations.
- Multi-model AI access.
- PDF and document intelligence.
- Image understanding.
- Code assistance.
- Document and presentation generation.
- Research and task planning.
- Project-based AI workspaces.
- Voice-based interactions.
- Response verification and model comparison.

### 2. Discovery

**Explore the world of AI tools**

A planned discovery hub for finding, understanding, and comparing AI tools and technologies.

Proposed capabilities:

- AI tools and models directory.
- Natural-language search.
- Free and open-source filters.
- Pricing and usage information.
- Alternative tool recommendations.
- Bookmarks and collections.
- Tool compatibility comparison.
- Privacy and reliability information.
- AI tool recommendations based on user needs.

### 3. Academy

**Learn. Practice. Improve.**

A planned learning environment focused on structured education and practical skill development.

Proposed capabilities:

- Personalized learning roadmaps.
- AI-powered tutoring.
- Skill assessments.
- Interactive lessons.
- Coding practice.
- Revision and flashcards.
- Project-based learning.
- Adaptive learning recommendations.
- Progress tracking.
- Interview preparation.

### 4. Build

**Turn ideas into working products**

A planned AI-assisted software development environment.

Proposed capabilities:

- AI project planning.
- Requirement generation.
- Architecture assistance.
- Browser-based code editor.
- Code debugging and explanation.
- Live project preview.
- File explorer.
- GitHub integration.
- API testing.
- Database schema generation.
- Version history.
- Approval-based AI code changes.

### 5. Create

**Transform ideas into creative work**

A planned creative studio for generating and managing digital content.

Proposed capabilities:

- AI image generation and editing.
- Background removal.
- Logo and poster creation.
- Social media content.
- Presentation generation.
- Resume creation.
- Translation and transcription.
- Brand asset management.
- Content variations and resizing.
- Creative project workflows.

### 6. Research

**Turn information into knowledge**

A planned research and data intelligence environment.

Proposed capabilities:

- Web and academic research.
- Research paper exploration.
- PDF analysis.
- Source citations.
- CSV and Excel analysis.
- Data cleaning.
- Statistical analysis.
- Charts and visualizations.
- Talk to Your Data workflows.
- Research knowledge vault.

### 7. Automation

**Make repetitive work intelligent**

A planned workflow and AI agent environment.

Proposed capabilities:

- Visual workflow builder.
- AI-powered workflow steps.
- Triggers and scheduled execution.
- Conditions and branching.
- API and webhook integrations.
- Document processing.
- Execution history.
- Error handling and retries.
- Permission-aware AI agents.

### 8. Community

**Connect people. Share ideas. Build together.**

A planned space for learners, developers, creators, and innovators.

Proposed capabilities:

- Member profiles.
- Project showcases.
- Community discussions.
- Questions and answers.
- Team formation.
- Mentorship.
- Events and hackathons.
- Collaboration opportunities.
- Build in Public.
- Career and project networking.

---

## 04. Technology Stack

The current public website uses the following technologies.

| Technology | Purpose |
|---|---|
| Next.js 15 | React framework and application routing |
| React 19 | Component-based user interface |
| TypeScript | Type-safe development |
| CSS | Styling, layouts, responsive design, and design tokens |
| Lucide React | Interface icons |
| Zod | Schema validation dependency for future data workflows |
| ESLint 9 | Code quality and linting |
| Node.js | JavaScript runtime |
| npm | Package and dependency management |

### Why Next.js?

Next.js provides a strong foundation for a modern public website through:

- File-system-based routing.
- Server-rendered React pages.
- Metadata and SEO support.
- Layout-based application structure.
- Static and dynamic route support.
- A scalable foundation for future backend integration.

### Why TypeScript?

TypeScript improves development reliability through:

- Static type checking.
- Better editor support.
- Easier refactoring.
- Clearer component contracts.
- Improved maintainability.

---

## 05. System Architecture

The current implementation follows a component-based frontend architecture using the Next.js App Router.

### High-level architecture

```mermaid
flowchart TD
    A["Visitor"] --> B["ZEVRA Public Website"]
    B --> C["Next.js App Router"]

    C --> D["Application Layout"]
    D --> E["Site Header"]
    D --> F["Page Content"]
    D --> G["Site Footer"]

    F --> H["Homepage"]
    F --> I["Divisions"]
    F --> J["Projects"]
    F --> K["Events"]
    F --> L["About"]
    F --> M["Team"]
    F --> N["Join"]
    F --> O["Contact"]
    F --> P["Legal Pages"]

    I --> Q["Division Configuration"]
    H --> R["Reusable UI Components"]

    C --> S["Metadata and SEO"]
    S --> T["Sitemap"]
    S --> U["Robots Configuration"]
```

### Architecture layers

| Layer | Responsibility |
|---|---|
| App Router | Handles public routes and page rendering. |
| Layout | Provides shared navigation, footer, and page structure. |
| Components | Contains reusable interface elements. |
| Configuration | Stores site information, navigation, and division content. |
| Styling | Defines visual tokens, responsive layouts, and interface styles. |
| SEO | Provides metadata, sitemap, and robots configuration. |

### Current architecture boundaries

The current repository is a frontend foundation.

The following are not yet implemented as connected production services:

- Authentication and user sessions.
- Production database.
- Admin dashboard.
- AI model integrations.
- Payment processing.
- Email delivery.
- Workflow execution engine.
- User-specific dashboards.
- Production file storage.

These should be introduced as separate application layers as the ecosystem develops.

---

## 06. Project Structure

The current project follows this structure:

```text
zevra-public-starter/
│
├── public/
│   └── (Approved brand assets to be added)
│
├── docs/
│   └── DESIGN-SYSTEM.md
│
├── src/
│   │
│   ├── app/
│   │   ├── about/
│   │   │   └── page.tsx
│   │   │
│   │   ├── contact/
│   │   │   └── page.tsx
│   │   │
│   │   ├── divisions/
│   │   │   ├── [slug]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   │
│   │   ├── events/
│   │   │   └── page.tsx
│   │   │
│   │   ├── join/
│   │   │   └── page.tsx
│   │   │
│   │   ├── privacy-policy/
│   │   │   └── page.tsx
│   │   │
│   │   ├── projects/
│   │   │   └── page.tsx
│   │   │
│   │   ├── team/
│   │   │   └── page.tsx
│   │   │
│   │   ├── terms/
│   │   │   └── page.tsx
│   │   │
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── not-found.tsx
│   │   ├── page.tsx
│   │   ├── robots.ts
│   │   └── sitemap.ts
│   │
│   ├── components/
│   │   ├── division-card.tsx
│   │   ├── empty-state.tsx
│   │   ├── section-heading.tsx
│   │   ├── site-footer.tsx
│   │   ├── site-header.tsx
│   │   └── wordmark.tsx
│   │
│   └── config/
│       ├── divisions.ts
│       ├── navigation.ts
│       └── site.ts
│
├── .env.example
├── .gitignore
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── README.md
└── tsconfig.json
```

### Important directories

**`src/app/`**

Contains the application routes and page-level layouts.

**`src/components/`**

Contains reusable UI components shared across the website.

**`src/config/`**

Contains centralized configuration for website information, navigation, and ecosystem divisions.

**`docs/`**

Contains project documentation and design specifications.

**`public/`**

Reserved for static assets such as the approved logo, favicon, and other brand resources.

---

## 07. Public Website Routes

The current public website includes the following routes:

| Route | Purpose |
|---|---|
| `/` | Homepage and ecosystem introduction |
| `/about` | About ZEVRA and its vision |
| `/divisions` | Overview of all eight divisions |
| `/divisions/[slug]` | Individual division information |
| `/projects` | Project showcase page |
| `/events` | Events and activities page |
| `/team` | Team information page |
| `/join` | Joining and participation information |
| `/contact` | Contact information |
| `/privacy-policy` | Privacy policy draft |
| `/terms` | Terms and conditions draft |

The division detail pages use a dynamic route so that division content can be managed centrally.

---

## 08. Design System

ZEVRA uses a dark, editorial visual direction.

The interface is designed to feel focused, modern, professional, and technology-oriented without relying on excessive visual effects.

### Design characteristics

- Dark graphite backgrounds.
- Restrained forest and sage accents.
- Clear typographic hierarchy.
- Manrope and DM Mono typography.
- Structured layouts and spacing.
- Subtle borders and separators.
- Minimal geometric visual elements.
- Square-cornered interface controls.
- Responsive page structure.
- Consistent reusable components.

### Design philosophy

The design prioritizes clarity over decoration.

The website avoids:

- Excessive gradients.
- Unnecessary animation.
- Fake statistics and testimonials.
- Generic stock imagery.
- Overcrowded layouts.
- Decorative effects that reduce readability.

For detailed design decisions, refer to:

`docs/DESIGN-SYSTEM.md`

---

## 09. Installation & Local Development

### Prerequisites

Install the following before starting:

| Requirement | Version |
|---|---|
| Node.js | 20.9 or later |
| npm | Included with Node.js |
| Git | Recommended |
| Code editor | VS Code recommended |

### Step 1: Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with the actual repository URL.

### Step 2: Open the project

```bash
cd zevra-public-starter
```

### Step 3: Install dependencies

```bash
npm install
```

### Step 4: Configure environment variables

Create a `.env.local` file in the project root.

Example:

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

For local development, this is the only currently documented environment variable.

Do not add secret API keys to variables prefixed with `NEXT_PUBLIC_`, because those values can be exposed to the browser.

### Step 5: Start the development server

```bash
npm run dev
```

### Step 6: Open the website

Visit:

```text
http://localhost:3000
```

The development server supports hot reloading, so changes to the application can be viewed during development.

---

## 10. Available Commands

| Command | Description |
|---|---|
| `npm install` | Installs project dependencies |
| `npm run dev` | Starts the local development server |
| `npm run build` | Creates a production build |
| `npm run start` | Starts the production server |
| `npm run lint` | Runs ESLint checks |

Before deployment, run:

```bash
npm run lint
npm run build
```

Resolve reported errors before publishing.

---

## 11. Configuration

### Site configuration

File:

`src/config/site.ts`

This file contains centralized website information, including:

- Website name.
- Website description.
- Base URL.
- Contact email.

The current contact email is a placeholder:

```text
hello@zevra.example
```

Replace it with an approved, working contact address before production.

### Navigation configuration

File:

`src/config/navigation.ts`

Contains the primary navigation links displayed in the website header.

### Division configuration

File:

`src/config/divisions.ts`

Contains the centralized information used to display the eight ecosystem divisions.

This approach helps maintain consistent content across the division overview and individual division pages.

---

## 12. SEO & Accessibility

The current foundation includes several SEO and accessibility features.

### SEO

- Next.js metadata configuration.
- Default website title and description.
- Open Graph metadata.
- Metadata base URL configuration.
- Sitemap generation.
- Robots configuration.
- Semantic page structure.

### Accessibility

- Semantic HTML structure.
- Main content landmark.
- Skip-to-content link.
- Structured headings.
- Reusable navigation elements.

Further accessibility testing is required before production.

Recommended future checks include:

- Keyboard navigation.
- Screen reader testing.
- Color contrast validation.
- Form label and error validation.
- Focus visibility.
- Responsive zoom testing.

---

## 13. Current Implementation Status

This section describes the actual scope of the current repository.

| Area | Current status |
|---|---|
| Homepage | Implemented |
| Public navigation | Implemented |
| Footer | Implemented |
| Eight division overview | Implemented |
| Dynamic division detail pages | Implemented |
| About page | Implemented |
| Projects page | Structure implemented |
| Events page | Structure implemented |
| Team page | Structure implemented |
| Join page | Structure implemented |
| Contact page | Structure implemented |
| Privacy policy | Draft placeholder |
| Terms and conditions | Draft placeholder |
| Responsive styling | Frontend foundation implemented |
| SEO metadata | Foundation implemented |
| Sitemap and robots | Implemented |
| Approved brand logo | Pending integration |
| Favicon | Pending |
| Backend | Not implemented |
| Database | Not connected |
| Authentication | Not implemented |
| Admin dashboard | Not implemented |
| AI integrations | Not implemented |
| Email delivery | Not connected |
| Payment system | Not implemented |
| Production deployment | Pending |

**Important:** Empty project, event, and team sections are intentional. Real information should be added only after it has been verified.

---

## 14. Planned Backend Architecture

The following architecture is a future development proposal, not part of the current implementation.

A possible architecture for the next development phase:

```mermaid
flowchart TD
    A["ZEVRA Web Application"] --> B["Application API Layer"]

    B --> C["Authentication"]
    B --> D["Business Logic"]
    B --> E["AI Integration Layer"]

    D --> F["Database"]
    D --> G["File Storage"]
    D --> H["Email Service"]

    E --> I["AI Model Providers"]
    E --> J["AI Agents"]
    E --> K["External APIs"]

    F --> L["User Data"]
    F --> M["Projects and Content"]
    F --> N["Learning Progress"]

    D --> O["Admin Dashboard"]
```

### Potential backend technologies

These are candidates for evaluation, not confirmed dependencies:

| Technology | Potential responsibility |
|---|---|
| Supabase | Authentication, PostgreSQL database, and storage |
| Resend | Transactional email delivery |
| AI provider APIs | Language and multimodal AI capabilities |
| GitHub API | Repository and developer workflow integration |
| Cloud hosting | Production deployment |
| Payment provider | Future subscription and payment workflows |

Technology choices should be finalized after defining the security, scalability, cost, and operational requirements of each feature.

### Backend development priorities

1. Define the database schema.
2. Design authentication and authorization.
3. Establish API contracts.
4. Implement secure form handling.
5. Add administrative content management.
6. Configure storage and email delivery.
7. Integrate AI services with usage controls.
8. Add logging, monitoring, and error handling.

---

## 15. Security & Privacy Principles

Security must be considered before connecting real user data or external services.

Planned requirements include:

- Server-side validation.
- Secure authentication.
- Role-based authorization.
- Database access policies.
- Environment variable protection.
- API rate limiting.
- Spam protection.
- Input sanitization.
- Secure file upload handling.
- Error and activity logging.
- Privacy-conscious data collection.

Never commit the following to a public repository:

- API keys.
- Database passwords.
- Authentication secrets.
- Private tokens.
- Production credentials.
- User personal information.

Use environment variables and secure hosting configuration for sensitive values.

---

## 16. Production Readiness Checklist

The current website is a development foundation, not a production-ready launch.

Before public launch, complete the following:

### Brand identity

- [ ] Integrate the approved ZEVRA logo.
- [ ] Add favicon and application icons.
- [ ] Confirm brand typography and colors.
- [ ] Add approved visual assets.

### Website quality

- [ ] Test all public routes.
- [ ] Test mobile and tablet layouts.
- [ ] Check navigation and internal links.
- [ ] Test keyboard accessibility.
- [ ] Validate metadata and social previews.
- [ ] Run ESLint.
- [ ] Run a production build.

### Legal and communication

- [ ] Replace the placeholder contact email.
- [ ] Prepare an accurate Privacy Policy.
- [ ] Prepare Terms and Conditions.
- [ ] Review cookie and data collection requirements.
- [ ] Verify all public claims and descriptions.

### Infrastructure

- [ ] Configure the custom domain.
- [ ] Configure HTTPS.
- [ ] Set production environment variables.
- [ ] Configure hosting.
- [ ] Set up monitoring and error reporting.
- [ ] Configure backups where applicable.

### Backend and platform

- [ ] Implement authentication if required.
- [ ] Connect the production database.
- [ ] Implement secure APIs.
- [ ] Add admin access controls.
- [ ] Connect email delivery.
- [ ] Add rate limiting and spam protection.
- [ ] Test permissions and data security.

---

## 17. Development Roadmap

The project can be developed in the following phases.

| Phase | Focus | Goal |
|---|---|---|
| Phase 1 | Public website | Complete the public-facing website |
| Phase 2 | Brand identity | Integrate approved logo, favicon, and assets |
| Phase 3 | Backend foundation | Database, authentication, and APIs |
| Phase 4 | Content management | Admin dashboard and content workflows |
| Phase 5 | Community foundation | Profiles, projects, and collaboration |
| Phase 6 | Intelligence | AI assistant and model integrations |
| Phase 7 | Academy and Discovery | Learning and AI tool discovery |
| Phase 8 | Build and Create | Development and creative workspaces |
| Phase 9 | Research and Automation | Data intelligence and workflow tools |
| Phase 10 | Production | Security, testing, optimization, and launch |

The order may change after technical planning and validation.

---

## 18. Contribution Guidelines

Contributions should maintain the project's architecture, visual consistency, and code quality.

### Development guidelines

1. Use TypeScript for application code.
2. Prefer reusable components.
3. Keep configuration separate from page presentation.
4. Follow the existing design system.
5. Use meaningful component and variable names.
6. Avoid unnecessary dependencies.
7. Validate user input before processing it.
8. Do not introduce fabricated content or statistics.
9. Test affected routes before submitting changes.
10. Keep documentation updated.

### Suggested workflow

```bash
git checkout -b feature/your-feature-name

# Make your changes

npm run lint
npm run build

git add .
git commit -m "feat: describe your change"
git push origin feature/your-feature-name
```

Create a pull request after reviewing your changes.

---

## 19. Project Documentation

Additional implementation documentation:

| Document | Description |
|---|---|
| `README.md` | Project overview, setup, architecture, and roadmap |
| `docs/DESIGN-SYSTEM.md` | Visual design and implementation specifications |

Keep these documents updated whenever the project's architecture or design direction changes.

---

## 20. Project Status & Disclaimer

ZEVRA is being developed as a connected technology ecosystem.

The current repository represents its public website foundation and initial frontend architecture.

The eight divisions describe the broader product vision. Features listed as proposed are not guaranteed to be available until they have been implemented, tested, and officially released.

Project information, technologies, and development plans may evolve as implementation progresses.

---

## 21. License

No open-source license has been specified in this repository yet.

Until a license is added, the source code should not be assumed to be available for unrestricted reuse, redistribution, or commercial use.

---

<p align="center">
  <strong>ZEVRA</strong>
  <br />
  <em>Explore ideas. Build possibilities.</em>
  <br /><br />
  Built with curiosity, technology, and a vision for what comes next.
</p>

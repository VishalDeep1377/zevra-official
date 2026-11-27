export type PillarKey =
  | 'intelligence'
  | 'discovery'
  | 'learning'
  | 'development'
  | 'creativity'
  | 'research'
  | 'automation'
  | 'community';

export interface PillarSubModule {
  title: string;
  description: string;
  status: 'Active Shell' | 'Ready for Integration' | 'Planned';
}

export interface PillarDefinition {
  number: string;
  key: PillarKey;
  name: string;
  subtitle: string;
  route: string;
  accent: string;
  description: string;
  subModules: PillarSubModule[];
}

export const PILLARS: PillarDefinition[] = [
  {
    number: '01',
    key: 'intelligence',
    name: 'Intelligence',
    subtitle: 'AI Command Center',
    route: '/dashboard/intelligence',
    accent: '#4f8cff',
    description:
      'Unified multi-model AI workspace for reasoning, document intelligence, code synthesis, and project-scoped conversations.',
    subModules: [
      {
        title: 'Multi-Model Chat & Reasoning',
        description: 'Run side-by-side prompts across frontier LLMs with workspace context memory.',
        status: 'Active Shell',
      },
      {
        title: 'PDF & Document Intelligence',
        description: 'Upload research papers, specs, and notes for grounded Q&A and summaries.',
        status: 'Ready for Integration',
      },
      {
        title: 'Prompt & Context Workspaces',
        description: 'Share system instructions and pinned files across all 8 ZEVRA pillars.',
        status: 'Active Shell',
      },
      {
        title: 'Voice & Multimodal Briefs',
        description: 'Convert voice memos and diagrams into structured tasks and docs.',
        status: 'Planned',
      },
    ],
  },
  {
    number: '02',
    key: 'discovery',
    name: 'Discovery',
    subtitle: 'AI Tools & Models',
    route: '/dashboard/discovery',
    accent: '#38bdf8',
    description:
      'Curated radar of open-weight models, developer SDKs, benchmarks, and vetted AI tools.',
    subModules: [
      {
        title: 'Model & Benchmark Directory',
        description: 'Compare latency, context length, licensing, and coding/reasoning scores.',
        status: 'Active Shell',
      },
      {
        title: 'Tool Stack Recommender',
        description: 'Find tested libraries and APIs tailored to your active ZEVRA workspace.',
        status: 'Ready for Integration',
      },
      {
        title: 'Weekly AI Changelog',
        description: 'Curated release notes and breaking changes from the AI ecosystem.',
        status: 'Active Shell',
      },
    ],
  },
  {
    number: '03',
    key: 'learning',
    name: 'Learning',
    subtitle: 'AI Academy',
    route: '/dashboard/learning',
    accent: '#f2b84b',
    description:
      'Structured learning tracks, interactive labs, and club workshops from fundamentals to production ML.',
    subModules: [
      {
        title: 'Guided Engineering Tracks',
        description: 'Step-by-step paths in PyTorch, LLM engineering, and full-stack Next.js.',
        status: 'Active Shell',
      },
      {
        title: 'Workshop & Lab Archive',
        description: 'Replay slides, starter repos, and recorded club tech talks.',
        status: 'Ready for Integration',
      },
      {
        title: 'Skill Checkpoints & Badges',
        description: 'Earn verified ZEVRA milestones linked to your member portfolio.',
        status: 'Planned',
      },
    ],
  },
  {
    number: '04',
    key: 'development',
    name: 'Development',
    subtitle: 'Code Studio & Builder',
    route: '/dashboard/development',
    accent: '#60a5fa',
    description:
      'Ship full-stack apps, architecture blueprints, and hackathon prototypes inside a shared team workflow.',
    subModules: [
      {
        title: 'Project Blueprints & Templates',
        description: 'Bootstrap Next.js, Supabase, and Python AI services with club standards.',
        status: 'Active Shell',
      },
      {
        title: 'Code Review & Architecture Lab',
        description: 'Request peer reviews, schema audits, and deployment readiness checks.',
        status: 'Ready for Integration',
      },
      {
        title: 'Hackathon Sprint Board',
        description: 'Coordinate milestones, PRs, and demo deployments with teammates.',
        status: 'Active Shell',
      },
    ],
  },
  {
    number: '05',
    key: 'creativity',
    name: 'Creativity',
    subtitle: 'Creative Studio',
    route: '/dashboard/creativity',
    accent: '#f472b6',
    description:
      'Design systems, WebGL shaders, interactive motion assets, and brand media tooling.',
    subModules: [
      {
        title: 'Shader & Motion Sandbox',
        description: 'Experiment with GLSL shaders, interactive canvases, and brand visuals.',
        status: 'Active Shell',
      },
      {
        title: 'Brand Kit & Asset Vault',
        description: 'Access ZEVRA typography, color tokens, logos, and event media templates.',
        status: 'Ready for Integration',
      },
      {
        title: 'Generative Media Workflows',
        description: 'Create cohesive visual assets for hackathons and club showcases.',
        status: 'Planned',
      },
    ],
  },
  {
    number: '06',
    key: 'research',
    name: 'Research',
    subtitle: 'Research & Data Lab',
    route: '/dashboard/research',
    accent: '#a78bfa',
    description:
      'Literature synthesis, experiment tracking, dataset curation, and reproducible technical papers.',
    subModules: [
      {
        title: 'Paper Reading & Synthesis',
        description: 'Organize arXiv notes, citations, and implementation breakdowns.',
        status: 'Active Shell',
      },
      {
        title: 'Experiment & Eval Logs',
        description: 'Track hyperparameters, dataset splits, and evaluation metrics.',
        status: 'Ready for Integration',
      },
      {
        title: 'Dataset Registry',
        description: 'Catalog cleaned club datasets with schema documentation and licensing.',
        status: 'Planned',
      },
    ],
  },
  {
    number: '07',
    key: 'automation',
    name: 'Automation',
    subtitle: 'Agent & Workflow Studio',
    route: '/dashboard/automation',
    accent: '#22d3ee',
    description:
      'Orchestrate multi-step AI agents, scheduled triggers, webhooks, and repetitive engineering workflows.',
    subModules: [
      {
        title: 'Visual Workflow Builder',
        description: 'Chain LLM steps, Supabase queries, and HTTP webhooks safely.',
        status: 'Active Shell',
      },
      {
        title: 'Scheduled Cron & Event Triggers',
        description: 'Run recurring digests, repo monitors, and notification pipelines.',
        status: 'Ready for Integration',
      },
      {
        title: 'Execution Logs & Guardrails',
        description: 'Inspect run traces, token budgets, and rate-limit telemetry.',
        status: 'Active Shell',
      },
    ],
  },
  {
    number: '08',
    key: 'community',
    name: 'Community',
    subtitle: 'People, Projects & Careers',
    route: '/dashboard/community',
    accent: '#34d399',
    description:
      'Connect with SRMIST builders, join project squads, RSVP to club events, and showcase shipped work.',
    subModules: [
      {
        title: 'Member Directory & Squads',
        description: 'Find teammates across AI, full-stack, research, and design tracks.',
        status: 'Active Shell',
      },
      {
        title: 'Club Events & Hackathons',
        description: 'RSVP to upcoming sessions, seminars, and demo days.',
        status: 'Ready for Integration',
      },
      {
        title: 'Project Showcase & Careers',
        description: 'Publish shipped builds to your public portfolio and explore opportunities.',
        status: 'Active Shell',
      },
    ],
  },
];

export function getPillarByKey(key: PillarKey): PillarDefinition {
  const found = PILLARS.find((p) => p.key === key);
  if (!found) {
    throw new Error(`Unknown pillar key: ${key}`);
  }
  return found;
}

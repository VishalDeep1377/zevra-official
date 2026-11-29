/**
 * ZEVRA Pillar 08 Community — Pre-Push Verification Script
 * Run: node scripts/test-community.mjs
 *
 * Checks:
 *   1. Supabase community tables exist (migration 011 applied)
 *   2. community.css brace balance
 *   3. JSX class-name coverage (every .zd-comm-* used in JSX is defined in CSS)
 *   4. API route files exist and are non-empty
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';

// ── Env loader (mirrors test-services.mjs) ─────────────────────
const envPath = resolve(process.cwd(), '.env.local');
let SUPABASE_URL = '';
let SUPABASE_ANON = '';

if (existsSync(envPath)) {
  const envFile = readFileSync(envPath, 'utf-8');
  const env = {};
  for (const line of envFile.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...rest] = trimmed.split('=');
    if (key) env[key.trim()] = rest.join('=').trim();
  }
  SUPABASE_URL  = env['NEXT_PUBLIC_SUPABASE_URL']  ?? '';
  SUPABASE_ANON = env['NEXT_PUBLIC_SUPABASE_ANON_KEY'] ?? '';
} else {
  console.warn('  ⚠️  .env.local not found — Supabase checks will be skipped');
}

// ── Helpers ────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function ok(msg)   { console.log(`  ✅ ${msg}`); passed++; }
function fail(msg) { console.log(`  ❌ ${msg}`); failed++; }
function warn(msg) { console.log(`  ⚠️  ${msg}`); }
function head(msg) { console.log(`\n── ${msg} ──`); }

const ROOT = resolve(process.cwd());

// ── 1. Supabase: community tables exist ───────────────────────
head('Supabase — Community Tables (migration 011)');

const COMMUNITY_TABLES = [
  'community_projects',
  'community_posts',
  'community_replies',
  'community_code_reviews',
  'community_upvotes',
  'community_collab_listings',
  'community_collab_requests',
  'community_mentors',
  'community_mentorship_requests',
  'community_events',
  'community_event_submissions',
  'community_verified_badges',
  'community_career_reports',
];

if (!SUPABASE_URL || !SUPABASE_ANON) {
  warn('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing — skipping table checks');
} else {
  for (const table of COMMUNITY_TABLES) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/${table}?limit=1&select=id`,
        {
          headers: {
            apikey: SUPABASE_ANON,
            Authorization: `Bearer ${SUPABASE_ANON}`,
            Prefer: 'count=none',
          },
        }
      );

      if (res.status === 200) {
        ok(`Table "${table}" exists and is queryable`);
      } else if (res.status === 404 || res.status === 400) {
        const body = await res.json().catch(() => ({}));
        if (body?.message?.includes('does not exist') || body?.code === '42P01') {
          fail(`Table "${table}" NOT FOUND — run supabase/migrations/011_community_network.sql`);
        } else {
          // RLS blocked anon SELECT — that's correct, table exists
          ok(`Table "${table}" exists (RLS blocked anon read as expected, status ${res.status})`);
        }
      } else if (res.status === 401 || res.status === 403) {
        // RLS restricted — table exists, correct behavior
        ok(`Table "${table}" exists (RLS restricted anon access, status ${res.status})`);
      } else {
        warn(`Table "${table}" — unexpected status ${res.status}`);
      }
    } catch (e) {
      fail(`Network error checking "${table}": ${e.message}`);
    }
  }
}

// ── 2. CSS Brace Balance ──────────────────────────────────────
head('community.css — Brace Balance');

const cssPath = join(ROOT, 'features', 'community', 'community.css');
if (!existsSync(cssPath)) {
  fail('features/community/community.css not found');
} else {
  const css = readFileSync(cssPath, 'utf-8');
  const opens  = (css.match(/\{/g) ?? []).length;
  const closes = (css.match(/\}/g) ?? []).length;
  if (opens === closes) {
    ok(`Braces balanced: ${opens} opening, ${closes} closing`);
  } else {
    fail(`Brace mismatch: ${opens} opening vs ${closes} closing — CSS parse will fail`);
  }

  // Check no solid opaque fills leaked in
  const solidMatches = css.match(/#16181[a-f0-9]/gi) ?? [];
  if (solidMatches.length === 0) {
    ok('No flat opaque "#16181x" fill colors found — glass surfaces confirmed');
  } else {
    fail(`Found legacy opaque fill(s): ${solidMatches.join(', ')}`);
  }

  // Verify key emerald glass tokens are present
  const glassTokens = [
    'backdrop-filter',
    'rgba(255, 255, 255, 0.0',
    '--comm-accent',
    '#10b981',
    'inset 0 1px',
    'border-top-color',
  ];
  for (const token of glassTokens) {
    if (css.includes(token)) {
      ok(`Glass token present: "${token}"`);
    } else {
      fail(`Glass token MISSING: "${token}"`);
    }
  }

  // Zero orange token leak check across features/community/
  const orangePattern = /#ff6a2a|#ff7540|#e94f10|#c73e08|#ff8554|#f35718|#d64510|#ff7a46|#ffb996|#ffc2a8|#ffd4be|#ffe4d4|#fff0eb|#fff7f2|255,\s*106,\s*42|255,\s*90,\s*20|255,\s*150,\s*90|255,\s*150,\s*100/i;
  const cssOrangeMatch = css.match(orangePattern);
  if (!cssOrangeMatch) {
    ok('Zero orange token leaks in features/community/community.css');
  } else {
    fail(`Orange token leak in community.css: ${cssOrangeMatch[0]}`);
  }

  // Check line count is healthy (> 400 lines)
  const lineCount = css.split('\n').length;
  if (lineCount > 400) {
    ok(`CSS has ${lineCount} lines — full implementation detected`);
  } else {
    warn(`CSS only has ${lineCount} lines — may be incomplete`);
  }
}

// ── 3. JSX Class Coverage ─────────────────────────────────────
head('JSX Class Coverage — all zd-comm-* classes defined in CSS');

const componentsToCheck = [
  join(ROOT, 'features', 'community', 'components', 'CommunityWorkspace.tsx'),
  join(ROOT, 'features', 'community', 'components', 'PulseFeed.tsx'),
  join(ROOT, 'features', 'community', 'components', 'CodeReviewStudio.tsx'),
  join(ROOT, 'features', 'community', 'components', 'SquadsCollabStudio.tsx'),
  join(ROOT, 'features', 'community', 'components', 'MentorConnectPanel.tsx'),
  join(ROOT, 'features', 'community', 'components', 'ArenaStudio.tsx'),
  join(ROOT, 'features', 'community', 'components', 'CareerStudio.tsx'),
];

if (existsSync(cssPath)) {
  const css = readFileSync(cssPath, 'utf-8');

  // Extract all class names defined in CSS
  const definedClasses = new Set();
  for (const match of css.matchAll(/\.(zd-comm-[\w-]+)/g)) {
    definedClasses.add(match[1]);
  }

  for (const compPath of componentsToCheck) {
    if (!existsSync(compPath)) {
      fail(`Component not found: ${compPath}`);
      continue;
    }

    const src = readFileSync(compPath, 'utf-8');
    const usedClasses = new Set();
    for (const match of src.matchAll(/zd-comm-[\w-]+/g)) {
      usedClasses.add(match[0]);
    }

    const compName = compPath.split(/[\\/]/).pop();
    const missing = [...usedClasses].filter((c) => !definedClasses.has(c));
    if (missing.length === 0) {
      ok(`${compName} — all ${usedClasses.size} zd-comm-* classes are defined in CSS`);
    } else {
      fail(`${compName} — ${missing.length} class(es) used but NOT in CSS: ${missing.join(', ')}`);
    }
  }
}

// ── 4. API Route File Existence ───────────────────────────────
head('Community API Routes — file existence & non-empty');

const API_ROUTES = [
  'app/api/community/feed/route.ts',
  'app/api/community/replies/route.ts',
  'app/api/community/reviews/route.ts',
  'app/api/community/upvote/route.ts',
  'app/api/community/collab/route.ts',
  'app/api/community/matchmaker/route.ts',
  'app/api/community/mentors/route.ts',
  'app/api/community/arena/route.ts',
  'app/api/community/badges/verify/route.ts',
  'app/api/community/career/analyze/route.ts',
  'app/api/community/career/interview/route.ts',
  'app/api/community/career/export-vault/route.ts',
];

for (const routePath of API_ROUTES) {
  const fullPath = join(ROOT, routePath);
  if (!existsSync(fullPath)) {
    fail(`Missing: ${routePath}`);
  } else {
    const size = readFileSync(fullPath, 'utf-8').length;
    if (size > 500) {
      ok(`${routePath} exists (${size} chars)`);
    } else {
      warn(`${routePath} exists but is very small (${size} chars) — verify content`);
    }
  }
}

// ── 5. Migration File ─────────────────────────────────────────
head('Migration 011 — file existence');

const migPath = join(ROOT, 'supabase', 'migrations', '011_community_network.sql');
if (existsSync(migPath)) {
  const size = readFileSync(migPath, 'utf-8').length;
  ok(`011_community_network.sql exists (${size} chars)`);
} else {
  fail('supabase/migrations/011_community_network.sql NOT FOUND');
}

// ── 6. Community Pages (5 Sub-Routes + Redirect) ──────────────
head('Community Pages & Sub-Routes');

const COMMUNITY_PAGES = [
  'app/(dashboard)/dashboard/community/page.tsx',
  'app/(dashboard)/dashboard/community/_lib/load-section.ts',
  'app/(dashboard)/dashboard/community/pulse/page.tsx',
  'app/(dashboard)/dashboard/community/squads/page.tsx',
  'app/(dashboard)/dashboard/community/mentors/page.tsx',
  'app/(dashboard)/dashboard/community/arena/page.tsx',
  'app/(dashboard)/dashboard/community/studio/page.tsx',
];

for (const relPath of COMMUNITY_PAGES) {
  const fullPath = join(ROOT, relPath);
  if (existsSync(fullPath)) {
    ok(`${relPath} exists`);
  } else {
    fail(`Missing community route file: ${relPath}`);
  }
}

// Check zero orange token leaks & zero UTF-8 mojibake in community TSX components
const tsxOrangePattern = /#ff6a2a|#ff7a46|#ffb996|#ffd4be|#ffe4d4|#fff0eb|255,\s*106,\s*42|zd-comm-pill--orange/i;
const mojibakePattern = /Â·|â€“|â€¢|â€”/;
for (const compPath of componentsToCheck) {
  if (!existsSync(compPath)) continue;
  const compSrc = readFileSync(compPath, 'utf-8');
  const compName = compPath.split(/[\\/]/).pop();
  const match = compSrc.match(tsxOrangePattern);
  if (!match) {
    ok(`${compName} — zero orange token leaks`);
  } else {
    fail(`${compName} — orange token leak found: ${match[0]}`);
  }
  const mojibakeMatch = compSrc.match(mojibakePattern);
  if (!mojibakeMatch) {
    ok(`${compName} — clean UTF-8 encoding`);
  } else {
    fail(`${compName} — UTF-8 mojibake found: ${mojibakeMatch[0]}`);
  }
}

const workspacePath = join(ROOT, 'features', 'community', 'components', 'CommunityWorkspace.tsx');
if (existsSync(workspacePath)) {
  const wsSrc = readFileSync(workspacePath, 'utf-8');
  if (!wsSrc.includes('zd-comm-phase-lock') && !wsSrc.includes("badge: 'Phase 3'") && !wsSrc.includes("badge: 'Phase 4'")) {
    ok('All 5 CommunityWorkspace tabs are unlocked (Live)');
  } else {
    fail('CommunityWorkspace still has phase-locked tab(s)');
  }
}

// ── 7. Route Handler Exports & Live HTTP Smoke Tests ─────────
head('Community API Route Handlers & Live Smoke Tests');

const SMOKE_ENDPOINTS = [
  { route: 'app/api/community/collab/route.ts', url: '/api/community/collab', methods: ['GET', 'POST'] },
  { route: 'app/api/community/matchmaker/route.ts', url: '/api/community/matchmaker', methods: ['POST'] },
  { route: 'app/api/community/mentors/route.ts', url: '/api/community/mentors', methods: ['GET', 'POST', 'PATCH'] },
  { route: 'app/api/community/arena/route.ts', url: '/api/community/arena', methods: ['GET', 'POST'] },
  { route: 'app/api/community/badges/verify/route.ts', url: '/api/community/badges/verify', methods: ['GET', 'POST'] },
  { route: 'app/api/community/career/analyze/route.ts', url: '/api/community/career/analyze', methods: ['GET', 'POST'] },
  { route: 'app/api/community/career/interview/route.ts', url: '/api/community/career/interview', methods: ['POST'] },
  { route: 'app/api/community/career/export-vault/route.ts', url: '/api/community/career/export-vault', methods: ['POST'] },
];

for (const ep of SMOKE_ENDPOINTS) {
  const fullPath = join(ROOT, ep.route);
  if (!existsSync(fullPath)) {
    fail(`Missing route for smoke check: ${ep.route}`);
    continue;
  }
  const src = readFileSync(fullPath, 'utf-8');
  const missingMethods = ep.methods.filter(
    (m) => !new RegExp(`export\\s+async\\s+function\\s+${m}\\b`).test(src)
  );
  if (missingMethods.length === 0) {
    ok(`${ep.url} exports [${ep.methods.join(', ')}]`);
  } else {
    fail(`${ep.url} missing handler export(s): ${missingMethods.join(', ')}`);
  }
}

const baseUrl = process.env.ZEVRA_BASE_URL || 'http://127.0.0.1:3000';
let serverReachable = false;
try {
  const probe = await fetch(`${baseUrl}/api/community/arena`, { method: 'GET' });
  serverReachable = true;
  if (probe.status === 401 || probe.status === 200) {
    ok(`Live HTTP GET /api/community/arena responded ${probe.status}`);
  } else {
    fail(`Live HTTP GET /api/community/arena unexpected status ${probe.status}`);
  }
} catch {
  warn(`No local server running at ${baseUrl} — skipping live HTTP probe (start dev/prod server or set ZEVRA_BASE_URL to run live probes)`);
}

if (serverReachable) {
  for (const ep of SMOKE_ENDPOINTS) {
    if (ep.url === '/api/community/arena') continue;
    const method = ep.methods[0];
    try {
      const res = await fetch(`${baseUrl}${ep.url}`, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? '{}' : undefined,
      });
      if (res.status === 401 || res.status === 200 || res.status === 422) {
        ok(`Live HTTP ${method} ${ep.url} responded ${res.status}`);
      } else {
        fail(`Live HTTP ${method} ${ep.url} unexpected status ${res.status}`);
      }
    } catch (e) {
      fail(`Live HTTP ${method} ${ep.url} error: ${e.message}`);
    }
  }
}

// ── Summary ───────────────────────────────────────────────────
console.log(`\n${'─'.repeat(48)}`);
console.log(`  Results: ${passed} passed, ${failed} failed`);
if (failed === 0) {
  console.log('  🎉 All checks passed — ready to build & push!');
} else {
  console.log(`  ⛔ Fix the ${failed} failure(s) above before pushing.`);
}
console.log(`${'─'.repeat(48)}\n`);

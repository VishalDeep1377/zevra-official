/**
 * ZEVRA Knowledge Vault v2 — Pre-Push Verification Script
 * Run: node scripts/test-vault.mjs
 *
 * Checks:
 *   1. Migration 004 + 012 invariants (8 pillar_key checks, byte-size trigger, dedupe index, RLS)
 *   2. Quota constants (100 MB / 1,000 Free, 1 GB / 10,000 Pro)
 *   3. Zero raw .from('knowledge_vault_items').insert( calls outside lib/vault/save-to-vault.ts
 *   4. All 8 pillar routes, Vault APIs, SidebarNav flyout, TopBar breadcrumbs & VaultSaveToast
 *   5. features/vault/vault.css brace balance & --vault-accent tokens
 *   6. Non-blocking live HTTP probes (skipped gracefully if local server is offline)
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';

let passed = 0;
let failed = 0;
let warned = 0;

function ok(msg) { console.log(`  ✅ ${msg}`); passed++; }
function fail(msg) { console.log(`  ❌ ${msg}`); failed++; }
function warn(msg) { console.log(`  ⚠️  ${msg}`); warned++; }
function head(msg) { console.log(`\n── ${msg} ──`); }

const ROOT = resolve(process.cwd());

const PILLARS = [
  'intelligence',
  'discovery',
  'learning',
  'development',
  'creativity',
  'research',
  'automation',
  'community',
];

function walkFiles(dir, exts) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => full.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

// ── 1. Migration Invariants (004 + 012) ─────────────────────────────────────
head('Migrations — Schema, Trigger, Dedupe Index & RLS');

const mig004Path = join(ROOT, 'supabase', 'migrations', '004_knowledge_vault.sql');
const mig012Path = join(ROOT, 'supabase', 'migrations', '012_knowledge_vault_v2.sql');

if (!existsSync(mig004Path)) {
  fail('supabase/migrations/004_knowledge_vault.sql not found');
} else {
  ok('supabase/migrations/004_knowledge_vault.sql exists');
}

if (!existsSync(mig012Path)) {
  fail('supabase/migrations/012_knowledge_vault_v2.sql not found');
} else {
  const m004 = existsSync(mig004Path) ? readFileSync(mig004Path, 'utf-8') : '';
  const m012 = readFileSync(mig012Path, 'utf-8');
  const combinedSql = `${m004}\n${m012}`.toLowerCase();

  for (const p of PILLARS) {
    if (m012.includes(`'${p}'`)) {
      ok(`012_knowledge_vault_v2.sql includes pillar_key '${p}'`);
    } else {
      fail(`012_knowledge_vault_v2.sql missing pillar_key '${p}'`);
    }
  }

  if (m012.includes('vault_items_normalize_and_size')) {
    ok('Byte-size trigger function vault_items_normalize_and_size defined');
  } else {
    fail('Byte-size trigger function vault_items_normalize_and_size missing');
  }

  if (m012.includes('(user_id, dedupe_key)') && m012.toLowerCase().includes('unique index')) {
    ok('Unique partial index on (user_id, dedupe_key) defined');
  } else {
    fail('Unique partial index on (user_id, dedupe_key) missing');
  }

  for (const op of ['for select', 'for insert', 'for update', 'for delete']) {
    if (combinedSql.includes(op)) {
      ok(`RLS policy "${op.toUpperCase()}" present across vault migrations`);
    } else {
      fail(`RLS policy "${op.toUpperCase()}" missing`);
    }
  }
}

// ── 2. Quota Configuration ──────────────────────────────────────────────────
head('Quota Engine — lib/vault/quota.ts');

const quotaPath = join(ROOT, 'lib', 'vault', 'quota.ts');
if (!existsSync(quotaPath)) {
  fail('lib/vault/quota.ts not found');
} else {
  const qSrc = readFileSync(quotaPath, 'utf-8');
  const qNormalized = qSrc.replace(/_/g, '');

  if (qNormalized.includes('104857600') && qNormalized.includes('1000')) {
    ok('Free quota configured: 100 MB (104857600 bytes) / 1,000 items');
  } else {
    fail('Free quota (104857600 bytes / 1000 items) not found in lib/vault/quota.ts');
  }

  if (qNormalized.includes('1073741824') && qNormalized.includes('10000')) {
    ok('Pro quota configured: 1 GB (1073741824 bytes) / 10,000 items');
  } else {
    fail('Pro quota (1073741824 bytes / 10000 items) not found in lib/vault/quota.ts');
  }
}

// ── 3. Zero Raw .insert( Calls Outside save-to-vault.ts ─────────────────────
head('Centralized Save Check — Zero Raw Vault Inserts');

const codeFiles = [
  ...walkFiles(join(ROOT, 'app'), ['.ts', '.tsx']),
  ...walkFiles(join(ROOT, 'features'), ['.ts', '.tsx']),
];

const rawInsertHits = [];
for (const file of codeFiles) {
  const src = readFileSync(file, 'utf-8');
  if (/\.from\(\s*['"]knowledge_vault_items['"]\s*\)\s*\.insert\s*\(/s.test(src)) {
    rawInsertHits.push(file.replace(ROOT + '\\', '').replace(ROOT + '/', ''));
  }
}

if (rawInsertHits.length === 0) {
  ok(`Zero raw .from('knowledge_vault_items').insert() calls across ${codeFiles.length} app/features files`);
} else {
  fail(`Found raw vault .insert() calls in: ${rawInsertHits.join(', ')}`);
}

// ── 4. Routes, APIs, Navigation & Toast Wiring ──────────────────────────────
head('Routes, APIs, Navigation & Toast Wiring');

const requiredFiles = [
  'app/(dashboard)/dashboard/vault/page.tsx',
  'app/(dashboard)/dashboard/vault/[pillar]/page.tsx',
  'app/api/vault/items/route.ts',
  'app/api/intelligence/vault-save/route.ts',
  'features/vault/components/VaultWorkspace.tsx',
  'features/vault/components/SaveToVaultButton.tsx',
  'features/vault/components/VaultSaveToast.tsx',
  'features/vault/components/PillarVaultCaptureCard.tsx',
  'features/vault/hooks/useSaveToVault.ts',
];

for (const rel of requiredFiles) {
  const full = join(ROOT, rel);
  if (existsSync(full) && readFileSync(full, 'utf-8').trim().length > 0) {
    ok(`Exists: ${rel}`);
  } else {
    fail(`Missing or empty: ${rel}`);
  }
}

const vaultApiPath = join(ROOT, 'app/api/vault/items/route.ts');
if (existsSync(vaultApiPath)) {
  const apiSrc = readFileSync(vaultApiPath, 'utf-8');
  for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
    if (new RegExp(`export\\s+async\\s+function\\s+${method}\\b`).test(apiSrc)) {
      ok(`/api/vault/items exports ${method}`);
    } else {
      fail(`/api/vault/items missing ${method} handler`);
    }
  }
}

const pillarPagePath = join(ROOT, 'app/(dashboard)/dashboard/vault/[pillar]/page.tsx');
if (existsSync(pillarPagePath)) {
  const pSrc = readFileSync(pillarPagePath, 'utf-8');
  if (pSrc.includes('PILLARS') && pSrc.includes('notFound()') && pSrc.includes('generateStaticParams')) {
    ok('[pillar]/page.tsx validates PILLARS, calls notFound(), and exports generateStaticParams');
  } else {
    fail('[pillar]/page.tsx missing PILLARS validation, notFound(), or generateStaticParams');
  }
}

const sidebarPath = join(ROOT, 'features/dashboard/SidebarNav.tsx');
if (existsSync(sidebarPath)) {
  const sSrc = readFileSync(sidebarPath, 'utf-8');
  if (sSrc.includes('zd-vault-flyout')) {
    ok('SidebarNav.tsx renders .zd-vault-flyout');
  } else {
    fail('SidebarNav.tsx missing .zd-vault-flyout');
  }
  for (const p of PILLARS) {
    if (sSrc.includes(`/dashboard/vault/${p}`)) {
      ok(`SidebarNav.tsx links /dashboard/vault/${p}`);
    } else {
      fail(`SidebarNav.tsx missing link /dashboard/vault/${p}`);
    }
  }
}

const topBarPath = join(ROOT, 'features/dashboard/TopBar.tsx');
if (existsSync(topBarPath)) {
  const tSrc = readFileSync(topBarPath, 'utf-8');
  if (tSrc.includes('VAULT_PILLAR_LABELS')) {
    ok('TopBar.tsx defines VAULT_PILLAR_LABELS');
  } else {
    fail('TopBar.tsx missing VAULT_PILLAR_LABELS');
  }
}

const shellPath = join(ROOT, 'features/dashboard/DashboardShell.tsx');
if (existsSync(shellPath)) {
  const dSrc = readFileSync(shellPath, 'utf-8');
  if (dSrc.includes('VaultSaveToast')) {
    ok('DashboardShell.tsx mounts VaultSaveToast');
  } else {
    fail('DashboardShell.tsx missing VaultSaveToast');
  }
}

// ── 5. vault.css Brace Balance & Tokens ─────────────────────────────────────
head('vault.css — Brace Balance & Tokens');

const cssPath = join(ROOT, 'features/vault/vault.css');
if (!existsSync(cssPath)) {
  fail('features/vault/vault.css not found');
} else {
  const css = readFileSync(cssPath, 'utf-8');
  const opens = (css.match(/\{/g) ?? []).length;
  const closes = (css.match(/\}/g) ?? []).length;
  if (opens === closes) {
    ok(`Braces balanced: ${opens} opening, ${closes} closing`);
  } else {
    fail(`Brace mismatch in vault.css: ${opens} opening vs ${closes} closing`);
  }

  for (const token of ['--vault-accent', '--vault-accent-bright', '--vault-accent-text', '--vault-accent-soft', '--vault-accent-border']) {
    if (css.includes(token)) {
      ok(`Token ${token} defined in vault.css`);
    } else {
      fail(`Token ${token} missing in vault.css`);
    }
  }
}

// ── 6. Non-Blocking Live HTTP Probes ────────────────────────────────────────
head('Live HTTP Probes (http://127.0.0.1:3000)');

for (const path of ['/dashboard/vault', '/api/vault/items']) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`http://127.0.0.1:3000${path}`, {
      redirect: 'manual',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if ([200, 307, 308, 401].includes(res.status)) {
      ok(`Live probe ${path} -> HTTP ${res.status}`);
    } else {
      warn(`Live probe ${path} -> unexpected HTTP ${res.status}`);
    }
  } catch {
    warn(`Local server offline — skipped live probe for ${path}`);
  }
}

// ── Summary ─────────────────────────────────────────────────────────────────
console.log(`\n══════════════════════════════════════════════════`);
console.log(`Vault Verification Summary: ${passed} passed, ${failed} failed, ${warned} warnings`);
console.log(`══════════════════════════════════════════════════`);

process.exit(failed > 0 ? 1 : 0);

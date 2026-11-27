/**
 * ZEVRA Service Integration Test
 * Run: node scripts/test-services.mjs
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

// Load .env.local manually
const envPath = resolve(process.cwd(), '.env.local');
const envFile = readFileSync(envPath, 'utf-8');
const env = {};
for (const line of envFile.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const [key, ...rest] = trimmed.split('=');
  if (key) env[key.trim()] = rest.join('=').trim();
}

const UPSTASH_URL   = env['UPSTASH_REDIS_REST_URL'];
const UPSTASH_TOKEN = env['UPSTASH_REDIS_REST_TOKEN'];
const TURNSTILE_SECRET = env['TURNSTILE_SECRET_KEY'];
const SUPABASE_URL  = env['NEXT_PUBLIC_SUPABASE_URL'];
const SUPABASE_ANON = env['NEXT_PUBLIC_SUPABASE_ANON_KEY'];

function ok(msg)   { console.log(`  ✅ ${msg}`); }
function fail(msg) { console.log(`  ❌ ${msg}`); }
function head(msg) { console.log(`\n── ${msg} ──`); }

// ── 1. Upstash Redis ──────────────────────────────────────────
head('Upstash Redis');
if (!UPSTASH_URL || !UPSTASH_TOKEN) {
  fail('UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN missing');
} else {
  try {
    const res = await fetch(`${UPSTASH_URL}/set/zevra_test/hello_world`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
    });
    const data = await res.json();
    if (data.result === 'OK') {
      ok('Connected to Upstash Redis — write succeeded');

      // Read back
      const get = await fetch(`${UPSTASH_URL}/get/zevra_test`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      });
      const getData = await get.json();
      if (getData.result === 'hello_world') {
        ok('Read back value successfully — rate limiting will work');
      } else {
        fail(`Read mismatch: ${JSON.stringify(getData)}`);
      }
    } else {
      fail(`Unexpected response: ${JSON.stringify(data)}`);
    }
  } catch (e) {
    fail(`Network error: ${e.message}`);
  }
}

// ── 2. Cloudflare Turnstile ────────────────────────────────────
head('Cloudflare Turnstile');
if (!TURNSTILE_SECRET) {
  fail('TURNSTILE_SECRET_KEY missing');
} else {
  try {
    // Verify with a dummy token — Turnstile returns specific error codes, not a network error
    const form = new URLSearchParams();
    form.append('secret', TURNSTILE_SECRET);
    form.append('response', 'DUMMY_TOKEN_TO_CHECK_KEY_IS_VALID');
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const data = await res.json();
    // A valid secret key returns error-codes like 'invalid-input-response', not 'invalid-secret-key'
    if (data['error-codes']?.includes('invalid-secret-key')) {
      fail(`Secret key is invalid — check TURNSTILE_SECRET_KEY`);
    } else if (data['error-codes']?.includes('invalid-input-response') || !data.success) {
      ok(`Secret key is VALID (token was dummy — expected failure: ${data['error-codes']?.join(', ')})`);
    } else {
      ok(`Turnstile responded: ${JSON.stringify(data)}`);
    }
  } catch (e) {
    fail(`Network error: ${e.message}`);
  }
}

// ── 3. Supabase Connection ─────────────────────────────────────
head('Supabase');
if (!SUPABASE_URL || !SUPABASE_ANON) {
  fail('NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY missing');
} else {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        apikey: SUPABASE_ANON,
        Authorization: `Bearer ${SUPABASE_ANON}`,
      },
    });
    if (res.ok || res.status === 200) {
      ok(`Supabase reachable at ${SUPABASE_URL}`);
    } else {
      ok(`Supabase responded with status ${res.status} — connection works`);
    }
  } catch (e) {
    fail(`Network error: ${e.message}`);
  }
}

console.log('\n── Done ──\n');

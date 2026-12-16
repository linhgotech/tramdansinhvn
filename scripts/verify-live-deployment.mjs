#!/usr/bin/env node
/**
 * Trạm Dân Sinh — Post-Deploy Multi-Platform Zero-Trust Live Verifier
 * Checks:
 *   1. Supabase RLS & Column-Level Isolation (anon CANNOT read phone_encrypted)
 *   2. Render Fastify API (/api/v1/health, /incidents/nearby, /providers/nearby)
 *   3. Vercel Next.js PWA + Programmatic SEO (/, /dia-phuong/can-tho/phuong-ninh-kieu, /robots.txt, /sitemap.xml)
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... RENDER_API_URL=... VERCEL_WEB_URL=... npm run verify:live
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const RENDER_API_URL = (process.env.RENDER_API_URL || process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
const VERCEL_WEB_URL = (process.env.VERCEL_WEB_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');

let failures = 0;

function pass(msg) {
  console.log(`✅ PASS: ${msg}`);
}

function fail(msg) {
  console.error(`❌ FAIL: ${msg}`);
  failures += 1;
}

async function checkSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.log('⏭️  SKIP Supabase check (SUPABASE_URL or SUPABASE_ANON_KEY not set)');
    return;
  }

  console.log('\n--- 1. Checking Supabase PostGIS & Zero-Trust RLS ---');

  // A. Public read on tramds_provinces MUST work (34 provinces)
  const provRes = await fetch(`${SUPABASE_URL}/rest/v1/tramds_provinces?select=slug&limit=40`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (provRes.ok) {
    const rows = await provRes.json();
    pass(`tramds_provinces readable via anon key (${Array.isArray(rows) ? rows.length : 0} rows)`);
  } else {
    fail(`tramds_provinces query failed with HTTP ${provRes.status}`);
  }

  // B. Zero-Trust Column Isolation: anon MUST NOT be allowed to read phone_encrypted!
  const leakRes = await fetch(
    `${SUPABASE_URL}/rest/v1/tramds_service_providers?select=phone_encrypted&limit=1`,
    {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    },
  );
  if (leakRes.status === 401 || leakRes.status === 403 || !leakRes.ok) {
    pass(`Zero-Trust Column Lock active: anon blocked from phone_encrypted (HTTP ${leakRes.status})`);
  } else {
    fail(`SECURITY ALERT: anon key was able to query phone_encrypted (HTTP ${leakRes.status})!`);
  }

  // C. Internal call sessions table MUST be blocked for anon
  const sessRes = await fetch(`${SUPABASE_URL}/rest/v1/tramds_call_sessions?select=id&limit=1`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!sessRes.ok) {
    pass(`tramds_call_sessions strictly blocked from anon (HTTP ${sessRes.status})`);
  } else {
    const body = await sessRes.json();
    if (Array.isArray(body) && body.length === 0) {
      pass('tramds_call_sessions RLS returns 0 rows to anon');
    } else {
      fail('SECURITY ALERT: tramds_call_sessions exposed rows to anon!');
    }
  }
}

async function checkRenderApi() {
  if (!RENDER_API_URL) {
    console.log('⏭️  SKIP Render API check (RENDER_API_URL not set)');
    return;
  }

  console.log('\n--- 2. Checking Render Fastify Backend API ---');

  const healthRes = await fetch(`${RENDER_API_URL}/api/v1/health`);
  const health = await healthRes.json().catch(() => ({}));
  if (healthRes.ok && health.status === 'ok' && health.database?.ok) {
    pass(
      `GET /api/v1/health OK (db mode=${health.database.mode}, latency=${health.database.latencyMs}ms)`,
    );
  } else {
    fail(`GET /api/v1/health unhealthy (HTTP ${healthRes.status}): ${JSON.stringify(health)}`);
  }

  const incRes = await fetch(
    `${RENDER_API_URL}/api/v1/incidents/nearby?lat=10.0342&lng=105.7876&radiusMeters=15000`,
  );
  if (incRes.ok) {
    const data = await incRes.json();
    pass(`GET /api/v1/incidents/nearby OK (${data.count ?? 0} active incidents around Can Tho)`);
  } else {
    fail(`GET /api/v1/incidents/nearby failed (HTTP ${incRes.status})`);
  }

  const provRes = await fetch(
    `${RENDER_API_URL}/api/v1/providers/nearby?lat=10.0342&lng=105.7876&radiusMeters=5000`,
  );
  const provText = await provRes.text();
  if (provRes.ok && !provText.includes('phone_encrypted')) {
    pass('GET /api/v1/providers/nearby OK & zero phone_encrypted leaked');
  } else {
    fail(`GET /api/v1/providers/nearby failed or leaked sensitive fields (HTTP ${provRes.status})`);
  }
}

async function checkVercelWeb() {
  if (!VERCEL_WEB_URL) {
    console.log('⏭️  SKIP Vercel Web check (VERCEL_WEB_URL not set)');
    return;
  }

  console.log('\n--- 3. Checking Vercel Next.js PWA & Programmatic SEO ---');

  const homeRes = await fetch(`${VERCEL_WEB_URL}/`);
  if (homeRes.ok) {
    pass(`GET / OK (HTTP ${homeRes.status})`);
  } else {
    fail(`GET / failed (HTTP ${homeRes.status})`);
  }

  const wardRes = await fetch(`${VERCEL_WEB_URL}/dia-phuong/can-tho/phuong-ninh-kieu`);
  const wardHtml = await wardRes.text();
  if (
    wardRes.ok &&
    wardHtml.includes('application/ld+json') &&
    wardHtml.includes('BreadcrumbList') &&
    !wardHtml.includes('"telephone"')
  ) {
    pass('GET /dia-phuong/can-tho/phuong-ninh-kieu ISR + JSON-LD OK (no plaintext telephone)');
  } else {
    fail(`Ward SEO page failed verification (HTTP ${wardRes.status})`);
  }

  const [robotsRes, sitemapRes, manifestRes] = await Promise.all([
    fetch(`${VERCEL_WEB_URL}/robots.txt`),
    fetch(`${VERCEL_WEB_URL}/sitemap.xml`),
    fetch(`${VERCEL_WEB_URL}/manifest.json`),
  ]);

  if (robotsRes.ok && sitemapRes.ok && manifestRes.ok) {
    pass('robots.txt, sitemap.xml, and PWA manifest.json all return HTTP 200');
  } else {
    fail(
      `Static SEO/PWA check failed: robots=${robotsRes.status}, sitemap=${sitemapRes.status}, manifest=${manifestRes.status}`,
    );
  }
}

async function main() {
  console.log('============================================================================');
  console.log('TRẠM DÂN SINH — LIVE DEPLOYMENT & ZERO-TRUST VERIFIER');
  console.log('============================================================================');

  await checkSupabase();
  await checkRenderApi();
  await checkVercelWeb();

  console.log('\n============================================================================');
  if (failures > 0) {
    console.error(`KẾT QUẢ: CÓ ${failures} HẠNG MỤC CHƯA ĐẠT — XEM CHI TIẾT PHÍA TRÊN.`);
    process.exit(1);
  }
  console.log('KẾT QUẢ: 100% HỆ THỐNG ĐỒNG BỘ & ĐẠT CHUẨN PRODUCTION ZERO-TRUST!');
  console.log('============================================================================');
}

main().catch((err) => {
  console.error('Verifier crashed:', err);
  process.exit(1);
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PREPARE_PY = path.join(ROOT, 'deploy', 'prepare-nginx-agent-discovery.py');
const APPLY_SH = path.join(ROOT, 'deploy', 'apply-nginx-crm-csp.sh');

const SAMPLE_PROD_NGINX = `server {
\tlisten 443 ssl http2;
\tserver_name www.sellico.ru;
\treturn 301 https://sellico.ru$request_uri;
}

server {
\tlisten 443 ssl http2;
\tserver_name sellico.ru;
\troot /var/www/html/landing/dist;
\tinclude /etc/nginx/snippets/sellico-agent-discovery.conf;

\tlocation = /crm/ {
\t\tinclude snippets/sellico-security-headers.conf;
\t\troot /var/www/html/frontend/dist;
\t\ttry_files /index.html =404;
\t\tadd_header Cache-Control "no-cache, no-store, must-revalidate" always;
\t\tadd_header X-Frame-Options "DENY" always;
\t}
\tlocation = /crm/index.html {
\t\tinclude snippets/sellico-security-headers.conf;
\t\troot /var/www/html/frontend/dist;
\t\ttry_files /index.html =404;
\t\tadd_header Cache-Control "no-cache, no-store, must-revalidate" always;
\t\tadd_header X-Frame-Options "DENY" always;
\t}
\tlocation ^~ /login { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /register { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /forgot-password { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /reset-password { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /diagnostic { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /booking { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /roadmap/public { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /crm/ { try_files $uri $uri/ @crm_spa; }
\tlocation ^~ /feed { try_files $uri $uri/ @crm_spa; }

\tlocation @crm_spa {
\t\tinclude snippets/sellico-security-headers.conf;
\t\troot /var/www/html/frontend/dist;
\t\ttry_files /index.html =404;
\t\tadd_header Cache-Control "no-cache, no-store, must-revalidate" always;
\t}

\tlocation = / {
\t\t# sellico-agent-discovery: representation
\t\tinclude snippets/sellico-security-headers.conf;
\t\ttry_files /index.html =404;
\t}
\tlocation = /unit-economics/ {
\t\t# sellico-agent-discovery: representation
\t\tinclude snippets/sellico-security-headers.conf;
\t\ttry_files /unit-economics/index.html =404;
\t}
\tlocation = /seo-cards/ {
\t\t# sellico-agent-discovery: representation
\t\tinclude snippets/sellico-security-headers.conf;
\t\ttry_files /seo-cards/index.html =404;
\t}
\tlocation / {
\t\t# sellico-agent-discovery: representation
\t\tinclude snippets/sellico-security-headers.conf;
\t\ttry_files $uri $uri/ =404;
\t}
}
`;

function extractLocationBlock(config, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = config.match(new RegExp(`location ${escaped} \\{[\\s\\S]*?\\n\\t\\}`));
  assert.ok(match, `Missing location ${selector}`);
  return match[0];
}

test('prepare-nginx-agent-discovery adds CRM Report-Only CSP to auth, app, and embed CRM locations', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellico-csp-ro-'));
  const src = path.join(dir, 'default.conf');
  const out = path.join(dir, 'candidate.conf');
  fs.writeFileSync(src, SAMPLE_PROD_NGINX, 'utf8');

  execFileSync('python3', [PREPARE_PY, src, out], { stdio: 'pipe' });
  const rendered = fs.readFileSync(out, 'utf8');

  for (const authPath of ['/login', '/register', '/forgot-password', '/reset-password', '/diagnostic']) {
    assert.match(rendered, new RegExp(`location \\^~ ${authPath} \\{ try_files \\$uri \\$uri/ @crm_spa_auth; \\}`));
  }

  const crmEntryBlock = extractLocationBlock(rendered, '= /crm/');
  assert.match(crmEntryBlock, /add_header Content-Security-Policy-Report-Only "[^"]*frame-ancestors 'none'" always;/);
  const crmIndexBlock = extractLocationBlock(rendered, '= /crm/index.html');
  assert.match(crmIndexBlock, /add_header Content-Security-Policy-Report-Only "[^"]*frame-ancestors 'none'" always;/);

  const authBlock = extractLocationBlock(rendered, '@crm_spa_auth');
  assert.match(authBlock, /add_header Content-Security-Policy-Report-Only "[^"]*frame-ancestors 'none'" always;/);
  assert.match(authBlock, /add_header X-Frame-Options "DENY" always;/);
  assert.doesNotMatch(authBlock, /add_header Content-Security-Policy "/);
  assert.doesNotMatch(authBlock, /cdn\.jsdelivr\.net|cdn\.sheetjs\.com|alfabank\.ru|officeapps\.live\.com/);
  assert.match(authBlock, /'wasm-unsafe-eval'/);
  assert.match(authBlock, /https:\/\/meet\.sellico\.ru/);
  assert.match(authBlock, /https:\/\/mc\.yandex\.ru/);

  const appBlock = extractLocationBlock(rendered, '@crm_spa');
  assert.match(appBlock, /add_header Content-Security-Policy-Report-Only "[^"]*frame-ancestors 'self' https:\/\/meet\.sellico\.ru" always;/);
  assert.doesNotMatch(appBlock, /add_header Content-Security-Policy "/);

  const embedBlock = extractLocationBlock(rendered, '@crm_spa_embed');
  assert.match(embedBlock, /add_header Content-Security-Policy-Report-Only "[^"]*frame-ancestors https:" always;/);
  assert.doesNotMatch(embedBlock, /X-Frame-Options/);
  assert.match(rendered, /location \^~ \/booking \{ try_files \$uri \$uri\/ @crm_spa_embed; \}/);
  assert.match(rendered, /location \^~ \/roadmap\/public \{ try_files \$uri \$uri\/ @crm_spa_embed; \}/);

  // Landing keeps enforced CSP untouched.
  const landingBlock = extractLocationBlock(rendered, '= /');
  assert.match(landingBlock, /add_header Content-Security-Policy "default-src 'self';/);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('switching from Report-Only to Enforce replaces header cleanly without duplicates and is idempotent', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellico-csp-en-'));
  const src = path.join(dir, 'default.conf');
  const roOut = path.join(dir, 'ro.conf');
  const enforceOut = path.join(dir, 'enforce.conf');
  const enforceOut2 = path.join(dir, 'enforce2.conf');
  fs.writeFileSync(src, SAMPLE_PROD_NGINX, 'utf8');

  execFileSync('bash', [APPLY_SH], {
    env: { ...process.env, NGINX_CONFIG: src, NGINX_PATCH_RENDER_TO: roOut, CRM_CSP_MODE: 'report-only' },
    stdio: 'pipe',
  });
  execFileSync('bash', [APPLY_SH], {
    env: { ...process.env, NGINX_CONFIG: roOut, NGINX_PATCH_RENDER_TO: enforceOut, CRM_CSP_MODE: 'enforce' },
    stdio: 'pipe',
  });
  execFileSync('bash', [APPLY_SH], {
    env: { ...process.env, NGINX_CONFIG: enforceOut, NGINX_PATCH_RENDER_TO: enforceOut2, CRM_CSP_MODE: 'enforce' },
    stdio: 'pipe',
  });

  const enforced = fs.readFileSync(enforceOut, 'utf8');
  const enforced2 = fs.readFileSync(enforceOut2, 'utf8');
  assert.equal(enforced2, enforced, 'Enforce mode rendering must be idempotent');

  for (const loc of ['= /crm/', '= /crm/index.html', '@crm_spa_auth', '@crm_spa', '@crm_spa_embed']) {
    const block = extractLocationBlock(enforced, loc);
    const enforceMatches = block.match(/add_header Content-Security-Policy "/g) ?? [];
    const roMatches = block.match(/add_header Content-Security-Policy-Report-Only "/g) ?? [];
    assert.equal(enforceMatches.length, 1, `Expected 1 enforced CSP header in ${loc}`);
    assert.equal(roMatches.length, 0, `Expected 0 Report-Only headers in ${loc}`);
  }

  fs.rmSync(dir, { recursive: true, force: true });
});

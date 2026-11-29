#!/usr/bin/env node
/**
 * Idempotently fixes DNS security records for sellico.ru via Timeweb Cloud DNS API v1:
 *   1. Removes duplicate conflicting `_dmarc` TXT records (`v=DMARC1; p=none;`)
 *   2. Ensures a single `_dmarc` TXT record: `v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@sellico.ru;`
 *   3. Ensures CAA record: `0 issue "letsencrypt.org"`
 *   4. Prints DNSSEC DS delegation parameters for the .RU registrar
 *
 * Usage:
 *   node deploy/fix-timeweb-dns-security.mjs --dry-run
 *   TIMEWEB_TOKEN="<token>" node deploy/fix-timeweb-dns-security.mjs
 */

import { pathToFileURL } from 'node:url';
import { DNSSEC_DS_RECORD } from './publish-timeweb-dns-aid.mjs';

const DOMAIN = process.env.DNS_DOMAIN || 'sellico.ru';
const DMARC_RUA = process.env.DMARC_RUA || `mailto:dmarc@${DOMAIN}`;
const DMARC_VALUE = `v=DMARC1; p=quarantine; pct=100; rua=${DMARC_RUA};`;
const CAA_VALUE = '0 issue "letsencrypt.org"';
const API_BASE = `https://api.timeweb.cloud/api/v1/domains/${encodeURIComponent(DOMAIN)}/dns-records`;
const DRY_RUN = process.argv.includes('--dry-run');
const TOKEN = process.env.TIMEWEB_TOKEN || '';

async function main() {
  if (DRY_RUN) {
    console.log(`DNS security dry-run for ${DOMAIN} (${API_BASE}):\n`);
    console.log(`  [TXT] _dmarc.${DOMAIN} -> keep single record: ${DMARC_VALUE}`);
    console.log(`        (delete any duplicate conflicting _dmarc TXT records such as p=none)`);
    console.log(`  [CAA] ${DOMAIN} -> ${CAA_VALUE}`);
    console.log('\nRegistrar (.RU / ТЦИ) DNSSEC DS delegation parameters:');
    console.log(`  Key Tag: ${DNSSEC_DS_RECORD.keyTag} | Alg: ${DNSSEC_DS_RECORD.algorithm} (ECDSAP256SHA256) | Digest Type: ${DNSSEC_DS_RECORD.digestType} (SHA-256)`);
    console.log(`  Digest:  ${DNSSEC_DS_RECORD.digest}`);
    return;
  }

  if (!TOKEN) {
    console.error('Missing TIMEWEB_TOKEN environment variable. Run with --dry-run to preview changes.');
    process.exit(1);
  }

  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const listRes = await fetch(`${API_BASE}?limit=200`, { headers });
  if (!listRes.ok) {
    throw new Error(`Failed to fetch DNS records: HTTP ${listRes.status} ${await listRes.text()}`);
  }
  const listJson = await listRes.json();
  const existing = Array.isArray(listJson.dns_records) ? listJson.dns_records : [];

  const dmarcRecords = existing.filter(
    (item) =>
      String(item.type || '').toUpperCase() === 'TXT' &&
      String(item.data?.subdomain || item.subdomain || '').toLowerCase() === '_dmarc',
  );

  if (dmarcRecords.length === 0) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers,
      body: JSON.stringify({ subdomain: '_dmarc', type: 'TXT', value: DMARC_VALUE }),
    });
    if (!res.ok) throw new Error(`POST _dmarc failed: HTTP ${res.status} ${await res.text()}`);
    console.log(`[ok] created TXT _dmarc.${DOMAIN}`);
  } else {
    const [primary, ...duplicates] = dmarcRecords;
    const primaryVal = String(primary.data?.value || '').replace(/^"|"$/g, '');
    if (primaryVal !== DMARC_VALUE) {
      const res = await fetch(`${API_BASE}/${primary.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ subdomain: '_dmarc', type: 'TXT', value: DMARC_VALUE }),
      });
      if (!res.ok) throw new Error(`PATCH _dmarc (${primary.id}) failed: HTTP ${res.status} ${await res.text()}`);
      console.log(`[ok] updated TXT _dmarc.${DOMAIN} (id=${primary.id})`);
    } else {
      console.log(`[skip] TXT _dmarc.${DOMAIN} (id=${primary.id}) already up to date`);
    }
    for (const dup of duplicates) {
      const res = await fetch(`${API_BASE}/${dup.id}`, { method: 'DELETE', headers });
      if (!res.ok) throw new Error(`DELETE duplicate _dmarc (${dup.id}) failed: HTTP ${res.status} ${await res.text()}`);
      console.log(`[ok] deleted duplicate TXT _dmarc.${DOMAIN} (id=${dup.id})`);
    }
  }

  const caaExists = existing.some(
    (item) =>
      String(item.type || '').toUpperCase() === 'CAA' &&
      String(item.data?.value || '').toLowerCase().includes('letsencrypt.org'),
  );
  if (caaExists) {
    console.log(`[skip] CAA letsencrypt.org already present on ${DOMAIN}`);
  } else {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'CAA', value: CAA_VALUE }),
    });
    if (!res.ok) {
      console.error(`[warn] POST CAA returned HTTP ${res.status}: ${await res.text()}`);
      console.error(`       Add manually in Timeweb DNS panel: CAA @ 0 issue "letsencrypt.org"`);
    } else {
      console.log(`[ok] created CAA ${DOMAIN} -> ${CAA_VALUE}`);
    }
  }

  console.log('\nVerify DNS propagation in 1-5 minutes:');
  console.log(`  dig +short TXT _dmarc.${DOMAIN}`);
  console.log(`  dig +short CAA ${DOMAIN}`);
  console.log('\nRegistrar (.RU / ТЦИ) DNSSEC DS delegation (manual step at domain registrar):');
  console.log(`  Key Tag: ${DNSSEC_DS_RECORD.keyTag} | Alg: ${DNSSEC_DS_RECORD.algorithm} | Digest Type: ${DNSSEC_DS_RECORD.digestType}`);
  console.log(`  Digest:  ${DNSSEC_DS_RECORD.digest}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}

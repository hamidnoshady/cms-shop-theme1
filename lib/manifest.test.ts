import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/**
 * The manifest is the contract with the CMS. CI runs this file with `npm test`,
 * and the CMS validates the same declaration again at sync; a theme without a
 * valid `showcase.dataset` gets no automatic demo.
 */
const manifest = JSON.parse(
  readFileSync(path.join(process.cwd(), 'eshobe.theme.json'), 'utf8'),
) as {
  contractVersion?: number;
  key?: string;
  name?: string;
  siteTypes?: string[];
  showcase?: { dataset?: string };
  deployment?: { strategy?: string; registryProvider?: string };
  build?: { healthCheckPath?: string };
};

const DATASETS: Record<string, string> = {
  architecture: 'portfolio',
  business: 'business',
  portfolio: 'portfolio',
  retail: 'store',
  'cafe-menu': 'store',
};

test('manifest has the core identity and contract version', () => {
  assert.equal(manifest.contractVersion, 1);
  assert.ok(manifest.key);
  assert.ok(manifest.name);
});

test('manifest declares a deployable Docker/registry build', () => {
  assert.equal(manifest.build?.healthCheckPath?.startsWith('/'), true);
  assert.equal(manifest.deployment?.strategy, 'registry_image');
  assert.equal(manifest.deployment?.registryProvider, 'ghcr');
});

test('showcase.dataset names an active dataset whose site type the theme supports', () => {
  const key = manifest.showcase?.dataset;
  assert.ok(key, 'showcase.dataset is required');
  const siteType = DATASETS[key];
  assert.ok(siteType, `unknown showcase.dataset: ${key}`);
  assert.ok(
    manifest.siteTypes?.includes(siteType),
    `showcase.dataset ${key} requires siteTypes to include ${siteType}`,
  );
});

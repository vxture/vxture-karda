import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { collectBaseline, compatibilityProblems, validateCoverage } from './audit-refactor-baseline.mjs';

function fixture() {
  return {
    manifest: {
      navigation: { groups: 1, items: 1 }, surfaces: [],
      capabilities: [{ id: 'keep', label: 'Keep', status: 'source', targetBatch: 'B1',
        preservation: 'Retain identity and published history.', navigationKeys: ['home'],
        pages: ['page.tsx'], routes: ['route.ts'], implementation: ['service.ts'],
        tests: ['service.test.ts'], tables: ['kb.release'] }],
    },
    navigation: [{ items: [{ key: 'home' }] }],
    tables: new Set(['kb.release']),
    files: new Set(['page.tsx', 'route.ts', 'service.ts', 'service.test.ts']),
  };
}

function validate(f) { return validateCoverage(f.manifest, f.navigation, f.tables, f.files); }
function compatibilityFixture() {
  return { contracts: { review: { mode: 'explicit-owner-confirmation' } },
    navigation: [{ key: 'home', href: '/knowledge' }],
    database: { tables: ['kb.release'] },
    routes: [{ file: 'route.ts', methods: ['GET', 'POST'] }],
    fileDigests: [{ file: 'service.ts', sha256: 'original' }] };
}

test('current product satisfies preserved navigation, tables, routes and pure contracts', async () => {
  const current = await collectBaseline();
  const baseline = JSON.parse(await readFile(new URL('../../docs/70-workplan/261-b0-refactor-baseline-20261231.json', import.meta.url), 'utf8'));
  assert.deepEqual(compatibilityProblems(current, baseline), []);
  assert.equal(current.counts.navigationItems, 20);
  assert.equal(current.counts.baselineTables, 155);
  assert.equal(current.contracts.review.ownerConfirmation.reviewMode, 'owner_confirmation');
  assert.equal(current.contracts.review.implicitSelfReview.ok, false);
  assert.equal(current.contracts.supply.forgedIdentityDenied.ok, false);
  assert.equal(current.evidence.productionDataRead, false);
});

test('a navigation entry cannot silently disappear or escape capability ownership', () => {
  const f = fixture();
  assert.deepEqual(validate(f), []);
  f.navigation[0].items[0].key = 'unmapped';
  assert.ok(validate(f).includes('unmapped_navigation:unmapped'));
  assert.ok(validate(f).includes('removed_navigation:home'));
});

test('two capabilities cannot claim the same menu entry', () => {
  const f = fixture();
  f.manifest.capabilities.push({ ...structuredClone(f.manifest.capabilities[0]), id: 'other' });
  assert.ok(validate(f).includes('duplicate_navigation:home'));
});

test('missing implementation or regression evidence blocks the inventory', () => {
  const f = fixture();
  f.files.delete('service.ts');
  f.files.delete('service.test.ts');
  assert.ok(validate(f).includes('missing_file:keep:service.ts'));
  assert.ok(validate(f).includes('missing_file:keep:service.test.ts'));
});

test('a mapped release table cannot silently be removed', () => {
  const f = fixture();
  f.tables.clear();
  assert.ok(validate(f).includes('missing_table:keep:kb.release'));
  const before = compatibilityFixture(), after = structuredClone(before);
  after.database.tables = [];
  assert.ok(compatibilityProblems(after, before).includes('baseline_table_removed:kb.release'));
});

test('removing an HTTP verb or an old route needs an explicit compatibility review', () => {
  const before = compatibilityFixture(), after = structuredClone(before);
  after.routes[0].methods = ['GET'];
  assert.ok(compatibilityProblems(after, before).includes('baseline_method_removed:route.ts:POST'));
  after.routes = [];
  assert.ok(compatibilityProblems(after, before).includes('baseline_route_removed:route.ts'));
});

test('a permission or navigation behavior change cannot hide behind a file move', () => {
  const before = compatibilityFixture(), after = structuredClone(before);
  after.contracts.review.mode = 'implicit-self-review';
  after.navigation[0].href = '/replacement';
  assert.ok(compatibilityProblems(after, before).includes('contract_snapshot_changed'));
  assert.ok(compatibilityProblems(after, before).includes('navigation_contract_changed'));
});

test('implementation edits are allowed when the preserved contracts still match', () => {
  const before = compatibilityFixture(), after = structuredClone(before);
  after.fileDigests[0].sha256 = 'refactored';
  assert.deepEqual(compatibilityProblems(after, before), []);
});

test('old platform adapters can be replaced by FW without becoming permanent product contracts', () => {
  const before = compatibilityFixture(), after = structuredClone(before);
  before.routes[0].ownership = 'fw-migration';
  after.routes = [];
  assert.deepEqual(compatibilityProblems(after, before), []);
});

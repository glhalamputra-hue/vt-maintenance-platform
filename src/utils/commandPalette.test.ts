import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommandItems, filterCommandItems } from './commandPalette.ts';

test('buildCommandItems enforces role access rules and defaults to Professional skin without Bangboo Squad', () => {
  const adminItems = buildCommandItems('Admin', false);
  const vendorItems = buildCommandItems('Vendor', true);

  assert.ok(adminItems.some((i) => i.id === 'nav-users'));
  assert.ok(adminItems.some((i) => i.id === 'nav-cc-create'));
  assert.ok(adminItems.some((i) => i.actionId === 'switch-skin' && i.label === 'Ganti ke Skin ZZZ'));
  assert.ok(adminItems.some((i) => i.actionId === 'toggle-theme' && i.label === 'Ganti ke Dark Mode'));
  assert.equal(adminItems.some((i) => i.category === 'Bangboo Squad'), false);

  assert.equal(vendorItems.some((i) => i.id === 'nav-users'), false);
  assert.equal(vendorItems.some((i) => i.id === 'nav-cc-create'), false);
  assert.ok(vendorItems.some((i) => i.actionId === 'toggle-theme' && i.label === 'Ganti ke Light Mode'));
  assert.equal(vendorItems.some((i) => i.actionId === 'bangboo-rally'), false);
});

test('buildCommandItems in ZZZ skin includes Bangboo Squad and Profesional switch command', () => {
  const zzzItems = buildCommandItems('Admin', true, 'zzz');
  assert.ok(zzzItems.some((i) => i.actionId === 'switch-skin' && i.label === 'Ganti ke Skin Profesional'));
  assert.ok(zzzItems.some((i) => i.actionId === 'toggle-theme' && i.label === 'Ganti ke ZZZ Light Mode'));
  assert.ok(zzzItems.some((i) => i.actionId === 'bangboo-rally'));
});

test('filterCommandItems ranks exact matches and supports multi-word queries', () => {
  const proItems = buildCommandItems('Admin', false, 'professional');
  const pmMatches = filterCommandItems(proItems, 'pm schedule');
  assert.ok(pmMatches.length > 0);
  assert.equal(pmMatches[0].id, 'nav-pm-schedule');

  const skinMatches = filterCommandItems(proItems, 'skin zzz');
  assert.ok(skinMatches.length > 0);
  assert.equal(skinMatches[0].actionId, 'switch-skin');

  const zzzItems = buildCommandItems('Admin', true, 'zzz');
  const rallyMatches = filterCommandItems(zzzItems, 'bangboo rally');
  assert.equal(rallyMatches[0].actionId, 'bangboo-rally');

  const noMatches = filterCommandItems(proItems, 'xyznonexistent');
  assert.equal(noMatches.length, 0);
});

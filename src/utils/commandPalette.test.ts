import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommandItems, filterCommandItems } from './commandPalette.ts';

test('buildCommandItems enforces role access rules and defaults to ZZZ skin with Bangboo Squad', () => {
  const adminItems = buildCommandItems('Admin', true);
  const vendorItems = buildCommandItems('Vendor', false);

  assert.ok(adminItems.some((i) => i.id === 'nav-users'));
  assert.ok(adminItems.some((i) => i.id === 'nav-cc-create'));
  assert.ok(adminItems.some((i) => i.actionId === 'switch-skin' && i.label === 'Ganti ke Skin Profesional'));
  assert.ok(adminItems.some((i) => i.actionId === 'toggle-theme' && i.label === 'Ganti ke ZZZ Light Mode'));
  assert.ok(adminItems.some((i) => i.category === 'Bangboo Squad'));

  assert.equal(vendorItems.some((i) => i.id === 'nav-users'), false);
  assert.equal(vendorItems.some((i) => i.id === 'nav-cc-create'), false);
  assert.ok(vendorItems.some((i) => i.actionId === 'toggle-theme' && i.label === 'Ganti ke ZZZ Dark Mode'));
  assert.ok(vendorItems.some((i) => i.actionId === 'bangboo-rally'));
});

test('buildCommandItems in Professional skin hides Bangboo Squad and offers ZZZ switch command', () => {
  const proItems = buildCommandItems('Admin', false, 'professional');
  assert.ok(proItems.some((i) => i.actionId === 'switch-skin' && i.label === 'Ganti ke Skin ZZZ'));
  assert.ok(proItems.some((i) => i.actionId === 'toggle-theme' && i.label === 'Ganti ke Dark Mode'));
  assert.equal(proItems.some((i) => i.category === 'Bangboo Squad'), false);
});

test('filterCommandItems ranks exact matches and supports multi-word queries', () => {
  const zzzItems = buildCommandItems('Admin', true, 'zzz');
  const pmMatches = filterCommandItems(zzzItems, 'pm schedule');
  assert.ok(pmMatches.length > 0);
  assert.equal(pmMatches[0].id, 'nav-pm-schedule');

  const rallyMatches = filterCommandItems(zzzItems, 'bangboo rally');
  assert.equal(rallyMatches[0].actionId, 'bangboo-rally');

  const proItems = buildCommandItems('Admin', false, 'professional');
  const skinMatches = filterCommandItems(proItems, 'skin zzz');
  assert.ok(skinMatches.length > 0);
  assert.equal(skinMatches[0].actionId, 'switch-skin');

  const noMatches = filterCommandItems(zzzItems, 'xyznonexistent');
  assert.equal(noMatches.length, 0);
});

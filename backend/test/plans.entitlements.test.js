import test from 'node:test';
import assert from 'node:assert/strict';
import { getActiveEventLimit, getEntitlements, PLAN_IDS, PLAN_CATALOG } from '../src/config/plans.js';

test('free user gets free entitlements', () => {
  const ent = getEntitlements({ plan: 'free' }, null);
  assert.equal(ent.plan, PLAN_IDS.FREE);
  assert.equal(ent.limits.maxActiveEvents, 10);
  assert.equal(ent.limits.maxPhotosPerEvent, 5);
  assert.equal(ent.limits.maxGuestbookMessages, 10);
  assert.equal(ent.features.removeBranding, false);
  assert.equal(getActiveEventLimit(ent, 0), 10);
  assert.equal(getActiveEventLimit(ent, 2), 50);
});

test('pro active', () => {
  const ent = getEntitlements({ plan: 'pro', proUntil: new Date(Date.now() + 86400000) }, null);
  assert.equal(ent.plan, PLAN_IDS.PRO);
  assert.equal(ent.features.customQr, true);
  assert.equal(ent.limits.maxPhotosPerEvent, 50);
  assert.equal(ent.features.removeBranding, false);
  assert.equal(getActiveEventLimit(ent, 3), 50);
});

test('event pass grants 20 active events per pass', () => {
  assert.equal(PLAN_CATALOG[PLAN_IDS.EVENT_PASS].limits.maxActiveEventsPerPass, 20);
  const ent = getEntitlements({ plan: 'free' }, { plan: 'event_pass', premiumUntil: new Date(Date.now() + 86400000) });
  assert.equal(ent.limits.maxPhotosPerEvent, 20);
});

test('pro expired in grace', () => {
  const ent = getEntitlements({ plan: 'pro', proUntil: new Date(Date.now() - 5 * 86400000) }, null);
  assert.equal(ent.plan, PLAN_IDS.PRO);
  assert.equal(ent.inGrace, true);
});

test('pro expired after grace', () => {
  const ent = getEntitlements({ plan: 'pro', proUntil: new Date(Date.now() - 40 * 86400000) }, null);
  assert.equal(ent.plan, PLAN_IDS.FREE);
});

test('event pass active', () => {
  const ent = getEntitlements({ plan: 'free' }, { plan: 'event_pass', premiumUntil: new Date(Date.now() + 86400000) });
  assert.equal(ent.plan, PLAN_IDS.EVENT_PASS);
});

test('event pass expired', () => {
  const ent = getEntitlements({ plan: 'free' }, { plan: 'event_pass', premiumUntil: new Date(Date.now() - 40 * 86400000) });
  assert.equal(ent.plan, PLAN_IDS.FREE);
});

test('legacy event keeps features', () => {
  const ent = getEntitlements({ plan: 'free' }, { legacy: true });
  assert.equal(ent.plan, PLAN_IDS.LEGACY);
  assert.equal(ent.features.removeBranding, true);
});

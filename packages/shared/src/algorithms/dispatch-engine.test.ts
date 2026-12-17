import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildQuickPricePresets,
  computeDispatchScore,
  DISPATCH_CATEGORIES,
  evaluatePriceShield,
  haversineMeters,
  isWithinVietnamBounds,
  QUICK_EMERGENCY_CATEGORIES,
  recalculateProviderMetrics,
  TRAMDS_TABLES,
  VIETNAM_34_PROVINCES,
} from '../index.js';

describe('V3.0 Reverse Voice-Dispatch Algorithms & Invariants', () => {
  it('computes exact weighted DispatchScore and prioritizes Contextual Memory preferred provider', () => {
    const closeTrusted = computeDispatchScore({
      distanceMeters: 400,
      maxRadiusMeters: 2000,
      trustScore: 95,
      acceptanceRate: 0.94,
      medianEtaMin: 8,
    });
    const farLower = computeDispatchScore({
      distanceMeters: 1850,
      maxRadiusMeters: 2000,
      trustScore: 72,
      acceptanceRate: 0.65,
      medianEtaMin: 22,
    });
    assert.ok(closeTrusted > farLower, 'Closer high-trust provider must rank higher');

    const preferredBoosted = computeDispatchScore({
      distanceMeters: 1600,
      maxRadiusMeters: 2000,
      trustScore: 88,
      acceptanceRate: 0.9,
      medianEtaMin: 12,
      isPreferredProvider: true,
    });
    assert.ok(
      preferredBoosted > closeTrusted,
      'Contextual Memory preferred provider must receive priority boost in Wave 1',
    );
  });

  it('evaluates Price Shield ranges accurately and generates 3 1-tap presets', () => {
    const within = evaluatePriceShield(110_000, 50_000, 180_000);
    assert.equal(within.isWithinShield, true);
    assert.equal(within.relation, 'within');

    const above = evaluatePriceShield(260_000, 50_000, 180_000);
    assert.equal(above.isWithinShield, false);
    assert.equal(above.relation, 'above');

    const presets = buildQuickPricePresets(50_000, 180_000);
    assert.equal(presets.length, 3);
    assert.equal(presets[0], 50_000);
    assert.equal(presets[2], 180_000);
  });

  it('recalculates provider metrics and severely penalizes price dishonesty', () => {
    const clean = recalculateProviderMetrics({
      isVerified: true,
      cccdVerified: true,
      ratings: [5, 5, 5, 4],
      dishonestPriceCount: 0,
      acceptedJobs: 19,
      totalBidsSent: 20,
      etaSamplesMin: [8, 10, 12],
    });
    assert.ok(clean.trustScore >= 90);
    assert.equal(clean.medianEtaMin, 10);

    const dishonest = recalculateProviderMetrics({
      isVerified: true,
      cccdVerified: true,
      ratings: [5, 1, 1],
      dishonestPriceCount: 2,
      acceptedJobs: 10,
      totalBidsSent: 20,
      etaSamplesMin: [20, 25],
    });
    assert.ok(dishonest.trustScore < 55, 'Dishonest pricing must drop trust score dramatically');
  });

  it('enforces 100% tramds_ prefix across all 9 tables, 6 categories, 4 emergency chips & Vietnam geo', () => {
    const tableNames = Object.values(TRAMDS_TABLES);
    assert.equal(tableNames.length, 9);
    for (const t of tableNames) {
      assert.ok(t.startsWith('tramds_'), `Table ${t} must have tramds_ prefix`);
    }
    assert.equal(DISPATCH_CATEGORIES.length, 6);
    assert.equal(QUICK_EMERGENCY_CATEGORIES.length, 4);
    assert.equal(VIETNAM_34_PROVINCES.length, 34);
    assert.equal(isWithinVietnamBounds(10.0342, 105.7876), true);
    assert.equal(isWithinVietnamBounds(48.8566, 2.3522), false);
    assert.ok(haversineMeters(10.0342, 105.7876, 10.0442, 105.7876) > 1000);
  });
});

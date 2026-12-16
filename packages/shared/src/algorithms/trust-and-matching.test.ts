import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateDistanceMeters,
  computeStationMatchRank,
  computeStationTrustScore,
  evaluateProgressiveSlotFilling,
  isWithinVietnamBounds,
} from './trust-and-matching.js';
import { STATION_CATEGORIES } from '../constants/categories.js';
import { TOTAL_NATIONAL_WARDS, VIETNAM_34_PROVINCES } from '../constants/provinces.js';
import { TRAMDS_TABLES } from '../constants/tables.js';

describe('V2.0 Trust Score Engine (0..100 & Monitoring Tiers)', () => {
  it('scores verified Tier-1 mature station with positive reviews >= 85 and marks cold', () => {
    const res = computeStationTrustScore({
      tier: 'verified_anchor',
      helpfulReviewsCount: 28,
      totalReviewsCount: 30,
      answeredCount: 29,
      severeReportsCount: 0,
      minorReportsCount: 0,
      recentBadReports14d: 0,
      ageDays: 120,
    });
    assert.equal(res.adminVerificationPoints, 40);
    assert.equal(res.sourceMaturityPoints, 10);
    assert.ok(res.trustScore >= 90);
    assert.equal(res.monitoringTier, 'cold');
    assert.equal(res.recommendedStatus, 'active');
  });

  it('penalizes bad reports (overcharging/scam) up to -50 and escalates to hot monitoring', () => {
    const res = computeStationTrustScore({
      tier: 'verified_anchor',
      helpfulReviewsCount: 2,
      totalReviewsCount: 5,
      answeredCount: 3,
      severeReportsCount: 2,
      minorReportsCount: 1,
      recentBadReports14d: 2,
      ageDays: 45,
    });
    assert.equal(res.badReportPenalty, 50);
    assert.ok(res.trustScore < 40);
    assert.equal(res.monitoringTier, 'hot');
  });

  it('demotes community_listed station with severe bad reports to monitoring status (<35)', () => {
    const res = computeStationTrustScore({
      tier: 'community_listed',
      helpfulReviewsCount: 0,
      totalReviewsCount: 3,
      answeredCount: 1,
      severeReportsCount: 2,
      minorReportsCount: 0,
      recentBadReports14d: 2,
      ageDays: 10,
    });
    assert.ok(res.trustScore < 35);
    assert.equal(res.recommendedStatus, 'monitoring');
    assert.equal(res.monitoringTier, 'hot');
  });
});

describe('V2.0 Multi-Factor Station Matching & Progressive Slot-Filling', () => {
  it('ranks Tier-1 On-Duty anchor above closer Tier-2 community listing', () => {
    const tier1OnDuty = computeStationMatchRank({
      tier: 'verified_anchor',
      isOnDuty: true,
      isLateNight: true,
      trustScore: 92,
      distanceMeters: 1200,
      serviceRadiusMeters: 5000,
      urgency: 'emergency',
      isNightHour: true,
    });
    const tier2Closer = computeStationMatchRank({
      tier: 'community_listed',
      isOnDuty: false,
      isLateNight: false,
      trustScore: 45,
      distanceMeters: 250,
      serviceRadiusMeters: 3000,
      urgency: 'emergency',
      isNightHour: true,
    });
    assert.ok(tier1OnDuty > tier2Closer + 400);
  });

  it('returns immediate results (0 questions) for pharmacy & asks max 2 questions for vehicle rescue', () => {
    const pharmacy = evaluateProgressiveSlotFilling({
      category: 'night_pharmacy',
      slots: {},
    });
    assert.equal(pharmacy.needsClarification, false);
    assert.equal(pharmacy.questions.length, 0);

    const rescueMissing = evaluateProgressiveSlotFilling({
      category: 'vehicle_rescue',
      slots: {},
    });
    assert.equal(rescueMissing.needsClarification, true);
    assert.equal(rescueMissing.questions.length, 2);

    const rescueFilled = evaluateProgressiveSlotFilling({
      category: 'vehicle_rescue',
      slots: { vehicle_type: 'Xe tay ga', issue_detail: 'Bể bánh / Vá vỏ' },
    });
    assert.equal(rescueFilled.needsClarification, false);
  });

  it('enforces 6 core categories, 34 provinces / 3321 wards, Vietnam bounds & 100% tramds_ tables', () => {
    assert.equal(STATION_CATEGORIES.length, 6);
    assert.equal(VIETNAM_34_PROVINCES.length, 34);
    assert.equal(TOTAL_NATIONAL_WARDS, 3321);
    assert.equal(Object.values(TRAMDS_TABLES).length, 10);
    for (const table of Object.values(TRAMDS_TABLES)) {
      assert.ok(table.startsWith('tramds_'), `Table ${table} must use tramds_ prefix`);
    }
    assert.equal(isWithinVietnamBounds(10.0342, 105.7876), true);
    assert.equal(isWithinVietnamBounds(0, 0), false);
    assert.ok(calculateDistanceMeters(10.0342, 105.7876, 10.0398, 105.7712) > 1500);
  });
});

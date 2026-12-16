import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyConsensusVote,
  calculateDecayedConfidence,
  calculateDistanceMeters,
  classifyIoTWaterSeverity,
  computePartnerLeadScore,
  getInitialIncidentScore,
  isWithinVietnamBounds,
} from './decay.js';
import { TOTAL_NATIONAL_WARDS, VIETNAM_34_PROVINCES } from '../constants/provinces.js';
import { TRAMDS_TABLES } from '../constants/tables.js';

describe('Spatial-Temporal Decay Confidence Score', () => {
  it('halves confidence score after exactly one half-life (90 mins for level-2 flood)', () => {
    const start = new Date('2026-10-15T10:00:00Z');
    const after90Mins = new Date('2026-10-15T11:30:00Z');
    const score = calculateDecayedConfidence({
      baseConfidence: 80,
      lastConfirmedAt: start,
      now: after90Mins,
      category: 'flood',
      severity: 2,
    });
    assert.equal(score, 40);
  });

  it('gives full spatial weight (1.0) within 150m and low weight (0.15) beyond 2km', () => {
    const now = new Date('2026-10-15T10:00:00Z');
    const nearVote = applyConsensusVote({
      baseConfidence: 50,
      lastConfirmedAt: now,
      now,
      category: 'flood',
      severity: 2,
      voteType: 'confirm',
      distanceMeters: 80,
    });
    assert.equal(nearVote.weight, 1.0);
    assert.equal(nearVote.newConfidence, 68);
    assert.equal(nearVote.shouldExtendExpiry, true);

    const farVote = applyConsensusVote({
      baseConfidence: 50,
      lastConfirmedAt: now,
      now,
      category: 'flood',
      severity: 2,
      voteType: 'confirm',
      distanceMeters: 4500,
    });
    assert.equal(farVote.weight, 0.15);
    assert.equal(farVote.newConfidence, 52.7);
  });

  it('auto-resolves incident when resolved vote drops confidence below 25', () => {
    const now = new Date('2026-10-15T10:00:00Z');
    const result = applyConsensusVote({
      baseConfidence: 42,
      lastConfirmedAt: now,
      now,
      category: 'flood',
      severity: 1,
      voteType: 'resolved',
      distanceMeters: 60,
    });
    assert.equal(result.newConfidence, 14);
    assert.equal(result.nextStatus, 'resolved');
  });

  it('initializes IoT sensor incidents at 98 and photo community reports at 65', () => {
    assert.equal(getInitialIncidentScore('iot_sensor', false).baseConfidence, 98);
    assert.equal(getInitialIncidentScore('community', true).baseConfidence, 65);
    assert.equal(getInitialIncidentScore('community', false).baseConfidence, 50);
  });
});

describe('Geospatial, IoT, Prefix & Lead Scoring invariants', () => {
  it('validates Can Tho coordinates inside Vietnam bounds and rejects spoofed coordinates', () => {
    assert.equal(isWithinVietnamBounds(10.0342, 105.7876), true);
    assert.equal(isWithinVietnamBounds(37.7749, -122.4194), false);
    const dist = calculateDistanceMeters(10.0342, 105.7876, 10.045, 105.775);
    assert.ok(dist > 1500 && dist < 2100);
  });

  it('classifies IoT water depth accurately into levels 0..3', () => {
    assert.equal(classifyIoTWaterSeverity(5), 0);
    assert.equal(classifyIoTWaterSeverity(12), 1);
    assert.equal(classifyIoTWaterSeverity(24), 2);
    assert.equal(classifyIoTWaterSeverity(42), 3);
  });

  it('enforces tramds_ prefix on 100% of table constants and 34 provinces / 3321 wards', () => {
    for (const tableName of Object.values(TRAMDS_TABLES)) {
      assert.ok(tableName.startsWith('tramds_'), `Table ${tableName} must start with tramds_`);
    }
    assert.equal(VIETNAM_34_PROVINCES.length, 34);
    assert.equal(TOTAL_NATIONAL_WARDS, 3321);
  });

  it('scores Can Tho urgent flood-rescue provider as HOT lead', () => {
    const scored = computePartnerLeadScore({
      leadType: 'provider',
      provinceSlug: 'can-tho',
      serviceCategory: 'flood_rescue',
      hasPhysicalShop: true,
      yearsExperience: 5,
      responseSpeedMins: 15,
      hasTransparentPricingNote: true,
    });
    assert.equal(scored.score, 100);
    assert.equal(scored.tier, 'hot');
  });
});

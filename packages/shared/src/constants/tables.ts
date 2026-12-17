/**
 * MANDATORY DATABASE ISOLATION RULE (V3.0):
 * 100% of PostgreSQL tables, RPCs, indexes, and enums MUST begin with `tramds_`.
 */
export const TRAMDS_TABLES = {
  PROFILES: 'tramds_profiles',
  LOCATIONS: 'tramds_locations',
  PROVIDERS: 'tramds_providers',
  PRICE_SHIELDS: 'tramds_price_shields',
  DISPATCHES: 'tramds_dispatches',
  DISPATCH_BIDS: 'tramds_dispatch_bids',
  REVIEWS: 'tramds_reviews',
  DEMAND_GAPS: 'tramds_demand_gaps',
  SECURITY_DISPUTES: 'tramds_security_disputes',
} as const;

export type TramdsTableName = (typeof TRAMDS_TABLES)[keyof typeof TRAMDS_TABLES];

export const TRAMDS_RPCS = {
  FIND_WAVE_PROVIDERS: 'tramds_find_wave_providers',
  ACCEPT_BID: 'tramds_accept_bid',
  RECALCULATE_PROVIDER_METRICS: 'tramds_recalculate_provider_metrics',
  CLEANUP_EXPIRED: 'tramds_cleanup_expired',
} as const;

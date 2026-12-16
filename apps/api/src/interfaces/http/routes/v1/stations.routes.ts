import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  CreateStationClaimSchema,
  CreateStationReviewSchema,
  MatchStationsQuerySchema,
  RevealPhoneSchema,
} from '@tram-dan-sinh/shared';
import type { StationService } from '../../../../application/services/station.service.js';

const IdParamSchema = z.object({ id: z.string().uuid('ID Trạm không hợp lệ') });

export async function registerStationRoutes(
  app: FastifyInstance,
  stationService: StationService,
): Promise<void> {
  // Public PostGIS 2-tier matching read endpoint (never returns phone_encrypted)
  app.get('/stations/nearby', async (req, reply) => {
    const query = MatchStationsQuerySchema.parse(req.query);
    const stations = await stationService.matchNearby(query);
    return reply
      .header('Cache-Control', 'public, max-age=20, s-maxage=45, stale-while-revalidate=90')
      .send({ data: stations, count: stations.length });
  });

  // Protected Anti-Scrape Phone Unlock -> Creates Verified Call Session
  app.post(
    '/stations/:id/reveal-phone',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
        },
      },
    },
    async (req, reply) => {
      const { id } = IdParamSchema.parse(req.params);
      const input = RevealPhoneSchema.parse(req.body);
      const result = await stationService.revealPhone(id, input, req.ip);
      return reply
        .header('Cache-Control', 'no-store')
        .status(200)
        .send({ data: result });
    },
  );

  // Verified Call-to-Review -> Recalculates Trust Score & Auto-Hot Monitoring
  app.post(
    '/stations/:id/reviews',
    {
      config: {
        rateLimit: {
          max: 12,
          timeWindow: '1 hour',
        },
      },
    },
    async (req, reply) => {
      const { id } = IdParamSchema.parse(req.params);
      const input = CreateStationReviewSchema.parse(req.body);
      const outcome = await stationService.submitVerifiedReview(id, input);
      return reply.status(201).send({ data: outcome });
    },
  );

  // Tier 2 -> Tier 1 Conversion Funnel: "Tôi là chủ cơ sở này" (Claim Station)
  app.post(
    '/stations/:id/claim',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: '1 hour',
        },
      },
    },
    async (req, reply) => {
      const { id } = IdParamSchema.parse(req.params);
      const input = CreateStationClaimSchema.parse(req.body);
      const outcome = await stationService.submitStationClaim(id, input);
      return reply.status(201).send({ data: outcome });
    },
  );
}

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  CreateReviewSchema,
  NearbyProvidersQuerySchema,
  RevealPhoneSchema,
} from '@tram-dan-sinh/shared';
import type { ProviderService } from '../../../../application/services/provider.service.js';

const IdParamSchema = z.object({ id: z.string().uuid('ID đối tác không hợp lệ') });

export async function registerProviderRoutes(
  app: FastifyInstance,
  providerService: ProviderService,
): Promise<void> {
  app.get('/providers/nearby', async (req, reply) => {
    const query = NearbyProvidersQuerySchema.parse(req.query);
    const providers = await providerService.listNearby(query);
    return reply
      .header('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120')
      .send({ data: providers, count: providers.length });
  });

  app.get('/providers/:id/reviews', async (req, reply) => {
    const { id } = IdParamSchema.parse(req.params);
    const reviews = await providerService.listReviews(id);
    return reply
      .header('Cache-Control', 'public, max-age=30, s-maxage=60')
      .send({ data: reviews, count: reviews.length });
  });

  app.post(
    '/providers/:id/reveal-phone',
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
      const result = await providerService.revealPhone(id, input, req.ip);
      return reply
        .header('Cache-Control', 'no-store')
        .status(200)
        .send({ data: result });
    },
  );

  app.post(
    '/providers/:id/reviews',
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
      const input = CreateReviewSchema.parse(req.body);
      const review = await providerService.submitVerifiedReview(id, input);
      return reply.status(201).send({ data: review });
    },
  );
}

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { CreatePartnerLeadSchema, TRAMDS_STORAGE } from '@tram-dan-sinh/shared';
import type { TramdsRepository } from '../../../../domain/repository.js';
import type { PartnerLeadService } from '../../../../application/services/partner.service.js';
import { AppError } from '../../../../domain/errors.js';
import { timingSafeEqualHex } from '../../../../infrastructure/crypto/phone-cipher.js';

const WardSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  provinceSlug: z.string().trim().max(80).optional(),
});

export async function registerSystemRoutes(
  app: FastifyInstance,
  deps: {
    repo: TramdsRepository;
    partnerLeadService: PartnerLeadService;
    cronSecret: string;
  },
): Promise<void> {
  // Keep-Alive & Readiness Health Check (used by Render & GitHub Actions Cron)
  app.get('/health', async (_req, reply) => {
    const db = await deps.repo.pingHealth();
    const statusCode = db.ok ? 200 : 503;
    return reply
      .header('Cache-Control', 'no-store')
      .status(statusCode)
      .send({
        status: db.ok ? 'ok' : 'degraded',
        service: 'tram-dan-sinh-api',
        database: db,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
  });

  // Daily TTL Auto-Purge Cron (03:00 UTC+7 via GitHub Actions)
  app.post(
    '/cron/purge-expired',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
        },
      },
    },
    async (req, reply) => {
      const headerSecret =
        (req.headers['x-cron-secret'] as string | undefined) ??
        (req.headers.authorization?.startsWith('Bearer ')
          ? req.headers.authorization.slice(7).trim()
          : undefined);

      if (!headerSecret || !timingSafeEqualHex(headerSecret, deps.cronSecret)) {
        throw new AppError(401, 'UNAUTHORIZED_CRON', 'Khóa xác thực Cron không hợp lệ.');
      }

      const result = await deps.repo.purgeExpiredIncidentImages(TRAMDS_STORAGE.TTL_DAYS);
      return reply.status(200).send({
        data: result,
        ttlDays: TRAMDS_STORAGE.TTL_DAYS,
        executedAt: new Date().toISOString(),
      });
    },
  );

  // Agent 3 Partner / Station Chief Lead Registration with Automated Lead Scoring
  app.post(
    '/partners/leads',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: '1 hour',
        },
      },
    },
    async (req, reply) => {
      const input = CreatePartnerLeadSchema.parse(req.body);
      const result = await deps.partnerLeadService.submitLead(input);
      return reply.status(201).send({ data: result });
    },
  );

  // Ward & Legacy Merged Address Search
  app.get('/wards/search', async (req, reply) => {
    const query = WardSearchQuerySchema.parse(req.query);
    const wards = await deps.repo.searchWards(query.q, query.provinceSlug);
    return reply
      .header('Cache-Control', 'public, max-age=300, s-maxage=900')
      .send({ data: wards, count: wards.length });
  });
}

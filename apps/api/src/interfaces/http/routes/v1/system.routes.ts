import type { FastifyInstance } from 'fastify';
import type { TramdsV2Repository } from '../../../../domain/repository.js';
import { AppError } from '../../../../domain/errors.js';
import { timingSafeEqualStr } from '../../../../infrastructure/crypto/phone-cipher.js';

export async function registerSystemRoutes(
  app: FastifyInstance,
  deps: {
    repo: TramdsV2Repository;
    cronSecret: string;
  },
): Promise<void> {
  // Keep-Alive & DB Pooler Readiness Health Check
  app.get('/health', async (_req, reply) => {
    const db = await deps.repo.pingHealth();
    return reply
      .header('Cache-Control', 'no-store')
      .status(db.ok ? 200 : 503)
      .send({
        status: db.ok ? 'ok' : 'degraded',
        service: 'tram-dan-sinh-v2-api',
        database: db,
        memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
  });

  // Daily 02:30 UTC+7 Reputation Sweep & 90-Day Log Retention (Protected by CRON_SECRET)
  app.post(
    '/cron/reputation-sweep',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 hour' } },
    },
    async (req, reply) => {
      const provided =
        (req.headers['x-cron-secret'] as string | undefined) ??
        (req.headers.authorization?.startsWith('Bearer ')
          ? req.headers.authorization.slice(7).trim()
          : undefined);

      if (!provided || !timingSafeEqualStr(provided, deps.cronSecret)) {
        throw new AppError(401, 'UNAUTHORIZED_CRON', 'Khóa CRON_SECRET không hợp lệ.');
      }

      const sweep = await deps.repo.runReputationSweep();
      return reply.status(200).send({
        data: sweep,
        executedAt: new Date().toISOString(),
      });
    },
  );
}

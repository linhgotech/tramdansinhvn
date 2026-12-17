import type { FastifyInstance } from 'fastify';
import { AppError } from '../../../../domain/errors.js';
import type { TramdsV3Repository } from '../../../../domain/repository.js';
import { timingSafeEqualStr } from '../../../../infrastructure/crypto/phone-cipher.js';

export function registerV3SystemRoutes(
  app: FastifyInstance,
  deps: {
    repo: TramdsV3Repository;
    cronSecret: string;
    useDemoRepository: boolean;
  },
) {
  app.get('/api/v3/health', async () => {
    const dbOk = await deps.repo.ping();
    const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    return {
      ok: dbOk,
      version: '3.0.0',
      engine: 'reverse-voice-dispatch',
      repository: deps.useDemoRepository ? 'demo' : 'supabase-postgis',
      memoryRssMb: rssMb,
      timestamp: new Date().toISOString(),
    };
  });

  app.get('/api/v3/price-shields', async (req) => {
    const query = req.query as { provinceCode?: string };
    const shields = await deps.repo.listPriceShields(query.provinceCode);
    return { priceShields: shields };
  });

  app.post('/api/v3/cron/cleanup', async (req) => {
    const provided =
      (req.headers['x-cron-secret'] as string | undefined) ||
      req.headers.authorization?.replace(/^Bearer\s+/i, '').trim() ||
      '';
    if (!provided || !timingSafeEqualStr(provided, deps.cronSecret)) {
      throw new AppError(401, 'UNAUTHORIZED_CRON', 'CRON_SECRET không hợp lệ.');
    }
    return deps.repo.runCleanupExpired();
  });
}

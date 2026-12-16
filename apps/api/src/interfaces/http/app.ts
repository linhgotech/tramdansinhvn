import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import type { AppEnv } from '../../config/env.js';
import { AppError } from '../../domain/errors.js';
import type { TramdsRepository } from '../../domain/repository.js';
import { PhoneCipher } from '../../infrastructure/crypto/phone-cipher.js';
import { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';
import { DemoTramdsRepository } from '../../infrastructure/supabase/demo-repository.js';
import { SupabaseTramdsRepository } from '../../infrastructure/supabase/supabase-repository.js';
import { IncidentService } from '../../application/services/incident.service.js';
import { ProviderService } from '../../application/services/provider.service.js';
import { IoTIngestService } from '../../application/services/iot.service.js';
import { PartnerLeadService } from '../../application/services/partner.service.js';
import { registerIncidentRoutes } from './routes/v1/incidents.routes.js';
import { registerProviderRoutes } from './routes/v1/providers.routes.js';
import { registerIoTRoutes } from './routes/v1/iot.routes.js';
import { registerSystemRoutes } from './routes/v1/system.routes.js';

export async function buildApp(env: AppEnv): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: [
        'req.headers.authorization',
        'req.headers["x-cron-secret"]',
        'req.headers["x-tramds-api-key"]',
        'req.headers["x-tramds-signature"]',
      ],
    },
    trustProxy: true,
    bodyLimit: 256 * 1024, // 256KB JSON ceiling to prevent memory exhaustion on Render 512MB RAM
  });

  // 1. Security Headers (Helmet)
  await app.register(helmet, {
    contentSecurityPolicy: false, // API returns JSON only
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // 2. Strict CORS Whitelist (supports exact origins + safe prefix-wildcard preview domains)
  const matchesAllowedOrigin = (origin: string): boolean => {
    for (const pattern of env.allowedOriginsList) {
      if (pattern === origin) return true;
      if (pattern.includes('*')) {
        const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-zA-Z0-9-]+');
        if (new RegExp(`^${escaped}$`).test(origin)) return true;
      }
    }
    return env.NODE_ENV !== 'production' && origin.startsWith('http://localhost:');
  };

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, true);
        return;
      }
      cb(null, matchesAllowedOrigin(origin));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-device-hash',
      'x-cron-secret',
      'x-tramds-station-code',
      'x-tramds-api-key',
      'x-tramds-timestamp',
      'x-tramds-signature',
    ],
    maxAge: 86_400,
  });

  // 3. Composite Rate Limiting (IP + Device Hash)
  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: '1 minute',
    keyGenerator: (req) => {
      const deviceHeader = req.headers['x-device-hash'];
      const device = typeof deviceHeader === 'string' ? deviceHeader.slice(0, 64) : 'anon';
      return `${req.ip}:${device}`;
    },
    errorResponseBuilder: (_req, context) => ({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${context.after}.`,
      },
    }),
  });

  // 4. Dependency Composition (Clean Architecture)
  const repo: TramdsRepository = env.useDemoRepository
    ? new DemoTramdsRepository()
    : new SupabaseTramdsRepository(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY);

  const phoneCipher = new PhoneCipher(env.PHONE_ENCRYPTION_KEY);
  const turnstile = new TurnstileVerifier(env.TURNSTILE_SECRET_KEY, env.NODE_ENV === 'production');

  const incidentService = new IncidentService(repo, env.SUPABASE_URL ?? '');
  const providerService = new ProviderService(repo, phoneCipher, turnstile);
  const iotService = new IoTIngestService(repo, env.IOT_HMAC_SECRET_DEFAULT);
  const partnerLeadService = new PartnerLeadService(repo, phoneCipher);

  // 5. Global Zero-Leak Error Handler
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu gửi lên chưa đúng định dạng.',
          fields: err.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
      });
    }

    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: {
          code: err.code,
          message: err.message,
        },
      });
    }

    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    if (fastifyErr.statusCode === 429) {
      return reply.status(429).send({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: fastifyErr.message ?? 'Quá nhiều yêu cầu. Vui lòng thử lại sau.',
        },
      });
    }

    req.log.error({ err }, 'Unhandled server error');
    return reply.status(500).send({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút.',
      },
    });
  });

  // 6. Register API v1 Routes
  await app.register(
    async (v1) => {
      await registerSystemRoutes(v1, {
        repo,
        partnerLeadService,
        cronSecret: env.CRON_SECRET,
      });
      await registerIncidentRoutes(v1, incidentService);
      await registerProviderRoutes(v1, providerService);
      await registerIoTRoutes(v1, iotService);
    },
    { prefix: '/api/v1' },
  );

  // Root banner
  app.get('/', async () => ({
    service: 'Trạm Dân Sinh API',
    version: '1.0.0',
    docs: '/api/v1/health',
  }));

  return app;
}

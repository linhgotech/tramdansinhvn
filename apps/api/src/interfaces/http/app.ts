import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import type { AppEnv } from '../../config/env.js';
import { AppError } from '../../domain/errors.js';
import type { TramdsV2Repository } from '../../domain/repository.js';
import { PhoneCipher } from '../../infrastructure/crypto/phone-cipher.js';
import { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';
import { RbacAuthGuard } from '../../infrastructure/security/auth-rbac.js';
import { GeminiVoiceResolver } from '../../infrastructure/ai/gemini-voice.js';
import { DemoTramdsV2Repository } from '../../infrastructure/supabase/demo-repository.js';
import { SupabaseTramdsV2Repository } from '../../infrastructure/supabase/supabase-repository.js';
import { VoiceMatchingService } from '../../application/services/voice.service.js';
import { StationService } from '../../application/services/station.service.js';
import { AdminPortalService } from '../../application/services/admin.service.js';
import { registerSystemRoutes } from './routes/v1/system.routes.js';
import { registerVoiceRoutes } from './routes/v1/voice.routes.js';
import { registerStationRoutes } from './routes/v1/stations.routes.js';
import { registerPartnerRoutes } from './routes/v1/partner.routes.js';
import { registerAdminRoutes } from './routes/v1/admin.routes.js';

export async function buildApp(env: AppEnv): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: [
        'req.headers.authorization',
        'req.headers["x-cron-secret"]',
        'req.headers["x-admin-api-key"]',
        'req.headers["x-webhook-signature"]',
      ],
    },
    trustProxy: true,
    bodyLimit: 720 * 1024, // 720KB JSON ceiling (accommodates <=500KB base64 Opus audio safely on 512MB RAM)
  });

  // 1. Security Headers
  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // 2. Strict CORS Whitelist (supports exact domains + safe wildcard Vercel previews)
  const matchesOrigin = (origin: string): boolean => {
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
      cb(null, matchesOrigin(origin));
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-device-hash',
      'x-cron-secret',
      'x-admin-api-key',
      'x-webhook-timestamp',
      'x-webhook-signature',
    ],
    maxAge: 86_400,
  });

  // 3. Composite Anti-Bot Rate Limiter (IP + Device Hash)
  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
    keyGenerator: (req) => {
      const dev = req.headers['x-device-hash'];
      return `${req.ip}:${typeof dev === 'string' ? dev.slice(0, 64) : 'anon'}`;
    },
    errorResponseBuilder: (_req, ctx) => ({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ${ctx.after}.`,
      },
    }),
  });

  // 4. Clean Architecture Dependency Composition
  const repo: TramdsV2Repository = env.useDemoRepository
    ? new DemoTramdsV2Repository()
    : new SupabaseTramdsV2Repository(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY);

  const phoneCipher = new PhoneCipher(env.PHONE_ENCRYPTION_KEY);
  const turnstile = new TurnstileVerifier(env.TURNSTILE_SECRET_KEY, env.NODE_ENV === 'production');
  const gemini = new GeminiVoiceResolver(env.GEMINI_API_KEY, env.GEMINI_MODEL);
  const authGuard = new RbacAuthGuard(
    repo,
    env.SUPABASE_URL ?? '',
    env.SUPABASE_SERVICE_ROLE_KEY,
    env.ADMIN_BOOTSTRAP_TOKEN,
    env.NODE_ENV === 'production',
  );

  const voiceService = new VoiceMatchingService(repo, gemini, turnstile);
  const stationService = new StationService(repo, phoneCipher, turnstile);
  const adminService = new AdminPortalService(repo, gemini, phoneCipher);

  // 5. Global Zero-Leak Error Handler
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu đầu vào chưa đúng định dạng.',
          fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      });
    }
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: { code: err.code, message: err.message },
      });
    }
    const fastifyErr = err as { statusCode?: number; message?: string };
    if (fastifyErr.statusCode === 429) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMIT_EXCEEDED', message: fastifyErr.message ?? 'Quá nhiều yêu cầu.' },
      });
    }
    req.log.error({ err }, 'Unhandled V2 API error');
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
      await registerSystemRoutes(v1, { repo, cronSecret: env.CRON_SECRET });
      await registerVoiceRoutes(v1, voiceService);
      await registerStationRoutes(v1, stationService);
      await registerPartnerRoutes(v1, {
        stationService,
        partnerWebhookSecret: env.PARTNER_WEBHOOK_SECRET,
      });
      await registerAdminRoutes(v1, { adminService, authGuard });
    },
    { prefix: '/api/v1' },
  );

  app.get('/', async () => ({
    service: 'Trạm Dân Sinh v2.0 — Voice-First & Hyper-Local Station Engine',
    version: '2.0.0',
    health: '/api/v1/health',
  }));

  return app;
}

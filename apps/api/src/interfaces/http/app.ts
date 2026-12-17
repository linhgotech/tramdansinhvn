import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { AppEnv } from '../../config/env.js';
import { AppError } from '../../domain/errors.js';
import type { TramdsV3Repository } from '../../domain/repository.js';
import { ReverseDispatchService } from '../../application/services/dispatch.service.js';
import { GeminiVoiceSignalEngine } from '../../infrastructure/ai/gemini-voice.js';
import { PhoneCipher } from '../../infrastructure/crypto/phone-cipher.js';
import { RbacAuthGuard } from '../../infrastructure/security/auth-rbac.js';
import { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';
import { DemoTramdsV3Repository } from '../../infrastructure/supabase/demo-repository.js';
import { SupabaseTramdsV3Repository } from '../../infrastructure/supabase/supabase-repository.js';
import { registerV3SystemRoutes } from './routes/v3/system.routes.js';
import { registerV3DispatchRoutes } from './routes/v3/dispatch.routes.js';
import { registerV3PartnerRoutes } from './routes/v3/partner.routes.js';
import { registerV3AdminRoutes } from './routes/v3/admin.routes.js';

function isOriginAllowed(origin: string | undefined, allowedList: string[]): boolean {
  if (!origin) return true;
  return allowedList.some((pattern) => {
    if (pattern === '*') return true;
    if (pattern.includes('*')) {
      const regex = new RegExp(
        `^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`,
      );
      return regex.test(origin);
    }
    return pattern === origin;
  });
}

export async function buildApp(env: AppEnv): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV === 'test' ? false : { level: env.LOG_LEVEL },
    bodyLimit: 1_048_576, // 1MB ceiling (Opus audio <= 500KB)
    trustProxy: true,
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    credentials: true,
    origin: (origin, cb) => {
      if (isOriginAllowed(origin, env.allowedOriginsList)) {
        cb(null, true);
      } else {
        cb(new AppError(403, 'CORS_BLOCKED', 'Origin không nằm trong danh sách cho phép.'), false);
      }
    },
  });

  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: '1 minute',
    keyGenerator: (req) => {
      const dev = (req.headers['x-device-hash'] as string | undefined)?.slice(0, 32) ?? '';
      return `${req.ip}:${dev}`;
    },
  });

  const cipher = new PhoneCipher(env.PHONE_ENCRYPTION_KEY);
  const repo: TramdsV3Repository = env.useDemoRepository
    ? new DemoTramdsV3Repository(cipher)
    : new SupabaseTramdsV3Repository(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY);

  const voiceAi = new GeminiVoiceSignalEngine(env.GEMINI_API_KEY, env.GEMINI_MODEL);
  const turnstile = new TurnstileVerifier(env.TURNSTILE_SECRET_KEY, env.NODE_ENV === 'production');
  const authGuard = new RbacAuthGuard(
    repo,
    env.SUPABASE_URL ?? '',
    env.SUPABASE_SERVICE_ROLE_KEY,
    env.ADMIN_BOOTSTRAP_TOKEN,
    env.NODE_ENV === 'production',
  );
  const dispatchService = new ReverseDispatchService(repo, voiceAi, cipher, turnstile);

  registerV3SystemRoutes(app, {
    repo,
    cronSecret: env.CRON_SECRET,
    useDemoRepository: env.useDemoRepository,
  });
  registerV3DispatchRoutes(app, { dispatchService, repo });
  registerV3PartnerRoutes(app, { repo, cipher });
  registerV3AdminRoutes(app, { repo, authGuard });

  // Zero-Trust Global Error Handler (never leaks stack traces)
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: { code: err.code, message: err.message },
      });
    }
    const fastifyErr = err as { statusCode?: number; message?: string };
    const status = fastifyErr.statusCode ?? 500;
    const message =
      status === 429
        ? 'Bạn gửi yêu cầu quá nhanh. Vui lòng chờ giây lát.'
        : status < 500
          ? (fastifyErr.message ?? 'Yêu cầu không hợp lệ.')
          : 'Hệ thống đang bận xử lý. Vui lòng thử lại sau giây lát.';
    return reply.status(status).send({
      error: { code: status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR', message },
    });
  });

  return app;
}

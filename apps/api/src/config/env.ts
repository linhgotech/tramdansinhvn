import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default(
      'https://tramdansinh.mapz.vn,https://tramdansinh.vn,https://www.tramdansinh.vn,https://tramdansinh.vercel.app,https://tramdansinh-*.vercel.app,https://tramdansinhvn.vercel.app,https://tramdansinhvn-*.vercel.app,http://localhost:3000',
    ),
  SUPABASE_URL: z
    .string()
    .transform((v) => v.trim().replace(/^['"]+|['"]+$/g, '').trim())
    .pipe(z.string().url().optional().or(z.literal('')))
    .optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  DATABASE_URL: z.string().optional().default(''),
  DEMO_MODE: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  PHONE_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'PHONE_ENCRYPTION_KEY phải là chuỗi 64 ký tự hex (32 bytes)')
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  TURNSTILE_SECRET_KEY: z.string().optional().default(''),
  CRON_SECRET: z.string().min(16).default('dev-local-cron-secret-change-me-now'),
  PARTNER_WEBHOOK_SECRET: z.string().min(16).default('dev-local-partner-webhook-secret-change-me'),
  ADMIN_BOOTSTRAP_TOKEN: z.string().optional().default(''),
});

export type AppEnv = z.infer<typeof EnvSchema> & {
  allowedOriginsList: string[];
  useDemoRepository: boolean;
};

export function loadEnv(): AppEnv {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const env = parsed.data;
  const hasSupabase = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);

  if (env.NODE_ENV === 'production') {
    if (!hasSupabase) {
      throw new Error('Production requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    }
    if (env.DEMO_MODE) {
      throw new Error('DEMO_MODE cannot be enabled in production.');
    }
    if (
      env.PHONE_ENCRYPTION_KEY ===
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    ) {
      throw new Error('Production requires a unique PHONE_ENCRYPTION_KEY.');
    }
  }

  return {
    ...env,
    allowedOriginsList: env.CORS_ALLOWED_ORIGINS.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    useDemoRepository: env.DEMO_MODE || !hasSupabase,
  };
}

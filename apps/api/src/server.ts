import { loadEnv } from './config/env.js';
import { buildApp } from './interfaces/http/app.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const app = await buildApp(env);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down Trạm Dân Sinh v2.0 API gracefully...');
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
  app.log.info(
    { port: env.PORT, mode: env.useDemoRepository ? 'demo' : 'supabase' },
    'Trạm Dân Sinh v2.0 API ready',
  );
}

main().catch((err) => {
  console.error('Fatal V2 API startup error:', err);
  process.exit(1);
});

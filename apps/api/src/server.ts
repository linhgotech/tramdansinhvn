import { loadEnv } from './config/env.js';
import { buildApp } from './interfaces/http/app.js';

async function main() {
  const env = loadEnv();
  const app = await buildApp(env);

  await app.listen({ host: env.HOST, port: env.PORT });
  app.log.info(
    `Trạm Dân Sinh V3.0 Reverse Voice-Dispatch API listening on http://${env.HOST}:${env.PORT} (repo=${env.useDemoRepository ? 'demo' : 'supabase'})`,
  );
}

main().catch((err) => {
  console.error('Fatal API startup error:', err);
  process.exit(1);
});

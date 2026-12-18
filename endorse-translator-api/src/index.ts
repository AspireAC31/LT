import 'reflect-metadata';
import { loadConfig } from './config/env';
import { createDataSource, initializeDatabase } from './database/data-source';
import { createServer } from './server';

async function main(): Promise<void> {
  const config = loadConfig();
  const dataSource = await initializeDatabase(createDataSource(config.database));
  const server = await createServer(config, dataSource);

  await server.start();
  console.log(`[endorse-translator-api] ${config.env} escuchando en ${server.info.uri} (db=${config.database.type})`);

  const shutdown = async (signal: string) => {
    console.log(`[endorse-translator-api] ${signal} recibido, cerrando...`);
    await server.stop({ timeout: 10_000 });
    await dataSource.destroy();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('[endorse-translator-api] error fatal al iniciar', error);
  process.exit(1);
});

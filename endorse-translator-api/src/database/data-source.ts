import { DataSource, DataSourceOptions } from 'typeorm';
import type { AppConfig } from '../config/env';
import { ALL_MODELS } from '../models';
import { InitialSchema1734480000000 } from './migrations/1734480000000-InitialSchema';
import { SeedTemplates1734480000001 } from './migrations/1734480000001-SeedTemplates';

export const MIGRATIONS = [InitialSchema1734480000000, SeedTemplates1734480000001];

/**
 * - postgres: entorno productivo (Cloud SQL / Postgres gestionado).
 * - sqljs: SQLite en memoria (WASM, sin dependencias nativas) para desarrollo,
 *   demo y pruebas de integración. El esquema se crea con las MISMAS migraciones.
 */
export function createDataSource(db: AppConfig['database']): DataSource {
  const common = {
    entities: ALL_MODELS,
    migrations: MIGRATIONS,
    migrationsRun: false,
    synchronize: false,
    logging: db.logging,
  };

  const options: DataSourceOptions =
    db.type === 'postgres'
      ? { ...common, type: 'postgres', url: db.url, ssl: db.ssl ? { rejectUnauthorized: false } : false }
      : { ...common, type: 'sqljs', autoSave: false };

  return new DataSource(options);
}

export async function initializeDatabase(dataSource: DataSource): Promise<DataSource> {
  await dataSource.initialize();
  await dataSource.runMigrations({ transaction: 'each' });
  return dataSource;
}

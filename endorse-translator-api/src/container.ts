import type { DataSource } from 'typeorm';
import type { AppConfig } from './config/env';
import { AuthController } from './controllers/auth.controller';
import { EndorsementController } from './controllers/endorsement.controller';
import { TemplateController } from './controllers/template.controller';
import { CachedTemplateRepository } from './repositories/cached-template.repository';
import { TemplateRepository, TypeOrmTemplateRepository } from './repositories/template.repository';
import { AuthService } from './services/auth.service';
import { EndorsementService } from './services/endorsement.service';
import { TemplateService } from './services/template.service';
import { TemplateRenderer } from './services/translation/template-renderer';
import type { V1Controllers } from './routes/v1';

/**
 * Composition root: único lugar donde se instancian implementaciones concretas.
 * El resto del código depende de abstracciones (DIP).
 */
export function buildControllers(
  config: AppConfig,
  dataSource: DataSource,
  overrides: { templateRepository?: TemplateRepository } = {},
): V1Controllers {
  const templateRepository =
    overrides.templateRepository ??
    new CachedTemplateRepository(new TypeOrmTemplateRepository(dataSource), config.templateCacheTtlMs);
  const renderer = new TemplateRenderer();

  return {
    auth: new AuthController(new AuthService(config.authClients, config.jwt)),
    endorsement: new EndorsementController(new EndorsementService(templateRepository, renderer)),
    template: new TemplateController(new TemplateService(templateRepository, renderer)),
  };
}
